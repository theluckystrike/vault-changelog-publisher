import { Modal, type App } from 'obsidian';
import { KEEP_A_CHANGELOG_ORDER, type ChangelogReport } from './engine';
import type VaultChangelogPublisherPlugin from './main';
import {
	GITHUB_RELEASE_PRO_LEAD,
	isPro,
	proNotice,
	RELEASE_HISTORY_PRO_LEAD,
} from './pro';

export function renderChangelogReport(container: HTMLElement, report: ChangelogReport): void {
	container.empty();
	const root = container.createDiv({ cls: 'vcp-root' });

	const header = root.createDiv({ cls: 'vcp-header' });
	header.createEl('h3', { text: 'Vault Changelog Publisher', cls: 'vcp-title' });
	header.createSpan({
		text: `${report.milestoneCount} releases | ${report.totalEntries} entries`,
		cls: 'vcp-subtitle',
	});

	if (report.truncated) {
		root.createDiv({ text: report.truncatedReason, cls: 'vcp-banner' });
	}

	if (report.warnings.length > 0) {
		const warnBox = root.createDiv({ cls: 'vcp-warnings' });
		for (const w of report.warnings) {
			warnBox.createDiv({ text: w, cls: 'vcp-warning-item' });
		}
	}

	const kpiGrid = root.createDiv({ cls: 'vcp-kpi-grid' });
	const kpis = [
		{ label: 'Milestones', value: String(report.milestoneCount) },
		{ label: 'Valid SemVer', value: `${report.validSemverCount}/${report.milestoneCount}` },
		{ label: 'Entries', value: String(report.totalEntries) },
		{ label: 'Breaking', value: String(report.breakingCount) },
	];
	for (const kpi of kpis) {
		const card = kpiGrid.createDiv({ cls: 'vcp-kpi-card' });
		card.createDiv({ text: kpi.label, cls: 'vcp-kpi-label' });
		card.createDiv({ text: kpi.value, cls: 'vcp-kpi-value' });
	}

	if (report.releases.length === 0) {
		root.createDiv({
			text: 'No release notes matched this scope. Add version or milestone frontmatter to feature and fix notes.',
			cls: 'vcp-empty',
		});
		return;
	}

	const list = root.createDiv({ cls: 'vcp-release-list' });
	for (const rel of report.releases) {
		const card = list.createDiv({ cls: 'vcp-release-card' });
		const top = card.createDiv({ cls: 'vcp-release-top' });
		top.createEl('strong', {
			text: `${rel.version}${rel.releaseDate ? ` (${rel.releaseDate})` : ''}`,
		});
		top.createSpan({
			text: rel.semver.valid ? 'SEMVER OK' : 'INVALID SEMVER',
			cls: `vcp-semver-badge ${rel.semver.valid ? 'vcp-semver-ok' : 'vcp-semver-bad'}`,
		});

		for (const cat of KEEP_A_CHANGELOG_ORDER) {
			const items = rel.sections[cat];
			if (items.length === 0) continue;
			card.createDiv({ text: cat, cls: 'vcp-cat-heading' });
			const ul = card.createEl('ul', { cls: 'vcp-entry-list' });
			for (const entry of items) {
				ul.createEl('li', {
					text: `${entry.breaking ? '[BREAKING] ' : ''}${entry.summary}${entry.prRef ? ` (${entry.prRef})` : ''}`,
				});
			}
		}
	}
}

export class VaultChangelogPublisherModal extends Modal {
	private plugin: VaultChangelogPublisherPlugin;
	private showGithubPreview = false;

	constructor(app: App, plugin: VaultChangelogPublisherPlugin) {
		super(app);
		this.plugin = plugin;
	}

	onOpen(): void {
		this.plugin.openModals.add(this);
		void this.render();
	}

	onClose(): void {
		this.plugin.openModals.delete(this);
		this.contentEl.empty();
	}

	private async render(): Promise<void> {
		const { contentEl } = this;
		contentEl.empty();

		const report = await this.plugin.evaluateCurrentVault();
		if (report.truncated && !isPro()) { proNotice(RELEASE_HISTORY_PRO_LEAD); }

		const toolbar = contentEl.createDiv({ cls: 'vcp-toolbar' });
		const copyBtn = toolbar.createEl('button', { text: 'Copy Keep-a-Changelog Markdown' });
		copyBtn.addEventListener('click', () => {
			void this.plugin.copyChangelogMarkdown();
		});

		const ghBtn = toolbar.createEl('button', { text: 'Preview GitHub Release (Pro)' });
		ghBtn.addEventListener('click', () => {
			this.showGithubPreview = true;
			if (this.showGithubPreview && !isPro()) { proNotice(GITHUB_RELEASE_PRO_LEAD); }
			else {
				void this.plugin.exportReleaseDigestToVault();
			}
		});

		const exportBtn = toolbar.createEl('button', { text: 'Export release digest (Pro)' });
		exportBtn.addEventListener('click', () => {
			void this.plugin.exportReleaseDigestToVault();
		});

		const body = contentEl.createDiv();
		renderChangelogReport(body, report);
	}
}
