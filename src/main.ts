import { Modal, Notice, Plugin, normalizePath } from 'obsidian';
import type { SponsorsManager } from './license/index';
import { WHAT_PRO_TITLE, createGitHubSponsors } from './license/github-obsidian';
import { setupHello, type HelloController } from './hello/index';
import {
	buildChangelogReport,
	type ChangelogReport,
	type ChangelogSourceNote,
} from './engine';
import { renderChangelogReport, VaultChangelogPublisherModal } from './modal';
import {
	bindPro,
	bindWhatPro,
	DIGEST_EXPORT_PRO_LEAD,
	isPro,
	openUpgradePage,
	proNotice,
	resetPro,
	SPONSORS,
	UPGRADE_COMMAND_ID,
	UPGRADE_COMMAND_NAME,
} from './pro';
import {
	DEFAULT_SETTINGS,
	normalizeSettings,
	VaultChangelogPublisherSettingTab,
	type VaultChangelogPublisherSettings,
} from './settings';
import { openWhatPro } from './what-pro';
import whatsNew from './whats-new.json';

const PRO_TICK_MS = 60 * 60 * 1000;

export default class VaultChangelogPublisherPlugin extends Plugin {
	settings: VaultChangelogPublisherSettings = { ...DEFAULT_SETTINGS };
	pro: SponsorsManager | null = null;
	hello: HelloController | null = null;
	private settingTab: VaultChangelogPublisherSettingTab | null = null;
	readonly openModals = new Set<Modal>();

	async onload(): Promise<void> {
		this.hello = setupHello(this, whatsNew);
		await this.loadSettings();

		const pro = createGitHubSponsors(this.app, this.manifest.id, SPONSORS, this);
		pro.init();
		this.pro = pro;
		bindPro(pro);
		bindWhatPro(() => this.openWhatPro());
		this.register(
			pro.onChange(() => {
				this.settingTab?.update();
			}),
		);

		this.settingTab = new VaultChangelogPublisherSettingTab(this.app, this);
		this.addSettingTab(this.settingTab);

		this.addRibbonIcon('git-branch', 'Open changelog publisher', () => {
			this.openChangelogModal();
		});

		this.addCommand({
			id: 'open-changelog-publisher',
			name: 'Open changelog publisher',
			callback: () => {
				this.openChangelogModal();
			},
		});

		this.addCommand({
			id: 'copy-changelog-markdown',
			name: 'Copy Keep-a-Changelog Markdown',
			callback: () => {
				void this.copyChangelogMarkdown();
			},
		});

		this.addCommand({
			id: 'export-release-digest',
			name: 'Export GitHub release notes and digest to vault',
			callback: () => {
				void this.exportReleaseDigestToVault();
			},
		});

		this.addCommand({
			id: UPGRADE_COMMAND_ID,
			name: UPGRADE_COMMAND_NAME,
			callback: () => {
				openUpgradePage('command');
			},
		});

		this.addCommand({
			id: 'what-pro-adds',
			name: WHAT_PRO_TITLE,
			callback: () => {
				this.openWhatPro();
			},
		});

		this.registerMarkdownCodeBlockProcessor('vault-changelog-publisher', async (source, el) => {
			const milestone = source.trim() || undefined;
			const report = await this.evaluateCurrentVault(milestone);
			renderChangelogReport(el, report);
		});

		this.registerInterval(
			window.setInterval(() => {
				void this.pro?.refresh();
			}, PRO_TICK_MS),
		);
	}

	onunload(): void {
		for (const modal of [...this.openModals]) {
			modal.close();
		}
		this.openModals.clear();
		resetPro();
		this.pro = null;
		this.hello = null;
		this.settingTab = null;
	}

	openWhatPro(): void {
		const modal = openWhatPro(this.app, this.pro, this.manifest.id, this.manifest.name);
		this.openModals.add(modal);
	}

	openChangelogModal(): void {
		const modal = new VaultChangelogPublisherModal(this.app, this);
		modal.open();
	}

	async collectChangelogNotes(): Promise<ChangelogSourceNote[]> {
		const files = this.app.vault.getMarkdownFiles();
		const notes: ChangelogSourceNote[] = [];
		for (const file of files) {
			const cache = this.app.metadataCache.getFileCache(file);
			const fm = (cache?.frontmatter ?? {}) as Record<string, unknown>;
			const fmTags = Array.isArray(fm.tags)
				? fm.tags.map((t) => String(t).replace(/^#/, ''))
				: typeof fm.tags === 'string'
					? [fm.tags.replace(/^#/, '')]
					: [];
			const inlineTags = (cache?.tags ?? []).map((t) => t.tag.replace(/^#/, ''));
			const body = await this.app.vault.cachedRead(file);
			const folder = file.path.includes('/')
				? file.path.slice(0, file.path.lastIndexOf('/'))
				: '';

			notes.push({
				path: file.path,
				title: file.basename,
				folder,
				tags: [...new Set([...fmTags, ...inlineTags])],
				properties: fm,
				body,
			});
		}
		return notes;
	}

	async evaluateCurrentVault(milestoneFilter?: string): Promise<ChangelogReport> {
		const notes = await this.collectChangelogNotes();
		return buildChangelogReport({
			notes,
			scopeFolder: this.settings.scopeFolder,
			scopeTag: this.settings.scopeTag,
			milestoneFilter,
			repoSlug: this.settings.repoSlug,
			includeUnreleased: this.settings.includeUnreleased,
			isPro: isPro(),
		});
	}

	async copyChangelogMarkdown(): Promise<void> {
		const report = await this.evaluateCurrentVault();
		await navigator.clipboard.writeText(report.changelogMarkdown);
		new Notice(`Copied changelog for ${report.milestoneCount} releases.`);
	}

	async exportReleaseDigestToVault(): Promise<void> {
		if (!isPro()) { proNotice(DIGEST_EXPORT_PRO_LEAD); return; }
		const report = await this.evaluateCurrentVault();
		const folder = normalizePath(this.settings.exportFolder || DEFAULT_SETTINGS.exportFolder);
		const adapter = this.app.vault.adapter;
		if (!(await adapter.exists(folder))) {
			await this.app.vault.createFolder(folder);
		}
		const stamp = new Date().toISOString().slice(0, 10);
		await adapter.write(normalizePath(`${folder}/CHANGELOG-${stamp}.md`), report.changelogMarkdown);
		await adapter.write(normalizePath(`${folder}/github-release-${stamp}.md`), report.githubReleaseMarkdown);
		await adapter.write(normalizePath(`${folder}/release-digest-${stamp}.md`), report.releaseDigestMarkdown);
		await adapter.write(normalizePath(`${folder}/release-log-${stamp}.csv`), report.releaseCsv);
		new Notice(`Exported changelog and release digest to ${folder}.`);
	}

	async loadSettings(): Promise<void> {
		const loaded = (await this.loadData()) as Partial<VaultChangelogPublisherSettings> | null;
		this.settings = normalizeSettings(loaded);
	}

	async saveSettings(): Promise<void> {
		await this.saveData(this.settings);
	}
}

export const NOTEMODS_TIER2_META = { cutoff: '2026-12-04T00:00:00Z', oneTimeTier: 690565, monthlyTier: 690564, oneTimeUsd: 29, monthlyUsd: 9 };
