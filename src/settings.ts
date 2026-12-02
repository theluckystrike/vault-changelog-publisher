import { PluginSettingTab, type App, type Setting, type SettingDefinitionItem } from 'obsidian';
import { helloSettingItems } from './hello/settings';
import {
	proNoticeKind,
	renderProValueCard,
	sponsorsSettingItemsWithWhatPro,
} from './license/github-obsidian';
import type VaultChangelogPublisherPlugin from './main';
import { PLUGIN_ID, PRO_UI } from './pro';

export interface VaultChangelogPublisherSettings {
	scopeFolder: string;
	scopeTag: string;
	repoSlug: string;
	includeUnreleased: boolean;
	exportFolder: string;
}

export const DEFAULT_SETTINGS: VaultChangelogPublisherSettings = {
	scopeFolder: '',
	scopeTag: '',
	repoSlug: '',
	includeUnreleased: true,
	exportFolder: 'Release-Digests',
};

export function normalizeSettings(
	raw: Partial<VaultChangelogPublisherSettings> | null | undefined,
): VaultChangelogPublisherSettings {
	return {
		scopeFolder: typeof raw?.scopeFolder === 'string' ? raw.scopeFolder.trim() : '',
		scopeTag: typeof raw?.scopeTag === 'string' ? raw.scopeTag.trim().replace(/^#/, '') : '',
		repoSlug: typeof raw?.repoSlug === 'string' ? raw.repoSlug.trim().replace(/^\/+|\/+$/g, '') : '',
		includeUnreleased:
			typeof raw?.includeUnreleased === 'boolean'
				? raw.includeUnreleased
				: DEFAULT_SETTINGS.includeUnreleased,
		exportFolder:
			typeof raw?.exportFolder === 'string' && raw.exportFolder.trim()
				? raw.exportFolder.trim()
				: DEFAULT_SETTINGS.exportFolder,
	};
}

export class VaultChangelogPublisherSettingTab extends PluginSettingTab {
	private plugin: VaultChangelogPublisherPlugin;

	constructor(app: App, plugin: VaultChangelogPublisherPlugin) {
		super(app, plugin);
		this.plugin = plugin;
	}

	getSettingDefinitions(): SettingDefinitionItem[] {
		return [
			...(this.plugin.hello ? helloSettingItems(this.plugin.hello) : []),
			{
				name: 'Changelog defaults',
				items: [
					{
						name: 'Scope folder',
						desc: 'Optional folder path containing release and feature notes.',
						control: { type: 'text', key: 'scopeFolder', placeholder: 'Releases' },
					},
					{
						name: 'Scope tag',
						desc: 'Optional tag filter without the leading hash.',
						control: { type: 'text', key: 'scopeTag', placeholder: 'release' },
					},
					{
						name: 'GitHub repository slug',
						desc: 'Optional owner/repo used to turn #123 references into pull request links.',
						control: { type: 'text', key: 'repoSlug', placeholder: 'owner/repo' },
					},
					{
						name: 'Include Unreleased milestone',
						desc: 'Show an [Unreleased] section at the top of compiled changelogs.',
						control: { type: 'toggle', key: 'includeUnreleased' },
					},
					{
						name: 'Export folder',
						desc: 'Vault folder where Pro writes CHANGELOG.md, GitHub release notes, and CSV logs.',
						control: { type: 'text', key: 'exportFolder', placeholder: 'Release-Digests' },
					},
				],
			},
			{
				name: 'Pro catalog value',
				visible: () => !this.plugin.pro || proNoticeKind(this.plugin.pro) === 'pitch',
				render: (setting: Setting) => {
					setting.settingEl.empty();
					renderProValueCard(setting.settingEl, {
						pluginId: PLUGIN_ID,
						surface: 'settings',
						detail: PRO_UI.proSummary,
					});
				},
			},
			...(this.plugin.pro
				? sponsorsSettingItemsWithWhatPro(this.plugin.pro, PRO_UI, () => this.plugin.openWhatPro())
				: []),
		];
	}

	getControlValue(key: string): unknown {
		return (this.plugin.settings as unknown as Record<string, unknown>)[key];
	}

	async setControlValue(key: string, value: unknown): Promise<void> {
		const next: Record<string, unknown> = { ...this.plugin.settings, [key]: value };
		this.plugin.settings = normalizeSettings(next);
		await this.plugin.saveSettings();
	}
}
