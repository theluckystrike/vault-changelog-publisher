import { describe, expect, it, vi } from 'vitest';
import { App, type PluginManifest } from 'obsidian';
import VaultChangelogPublisherPlugin from '../src/main';
import { DEFAULT_SETTINGS, normalizeSettings } from '../src/settings';
import { MONTHLY_SPONSOR_URL, ONE_TIME_SPONSOR_URL, PRO_UI } from '../src/pro';
import { renderChangelogReport } from '../src/modal';
import { buildChangelogReport } from '../src/engine';

const MANIFEST: PluginManifest = {
	id: 'vault-changelog-publisher',
	name: 'Vault Changelog Publisher',
	version: '1.0.0',
	minAppVersion: '1.13.4',
	description: 'Local-first Keep-a-Changelog and release-notes compiler',
	author: 'Michael Lip',
	isDesktopOnly: false,
};

describe('vault-changelog-publisher plugin lifecycle and settings', () => {
	it('normalizes settings cleanly', () => {
		const norm = normalizeSettings({
			scopeFolder: ' Releases ',
			scopeTag: '#release',
			repoSlug: '/acme/app/',
			includeUnreleased: false,
		});
		expect(norm.scopeFolder).toBe('Releases');
		expect(norm.scopeTag).toBe('release');
		expect(norm.repoSlug).toBe('acme/app');
		expect(norm.includeUnreleased).toBe(false);
		expect(norm.exportFolder).toBe(DEFAULT_SETTINGS.exportFolder);
	});

	it('exposes the live native GitHub Sponsors tier URLs and pricing copy', () => {
		expect(ONE_TIME_SPONSOR_URL).toBe(
			'https://github.com/sponsors/theluckystrike/sponsorships?tier_id=690565',
		);
		expect(MONTHLY_SPONSOR_URL).toBe(
			'https://github.com/sponsors/theluckystrike/sponsorships?tier_id=690564',
		);
		expect(PRO_UI.priceText).toContain('$29 once (Tier 2, next $49, final $79) or $9 a month');
	});

	it('loads and unloads cleanly with commands and code block processor registered', async () => {
		const app = new App();
		const plugin = new VaultChangelogPublisherPlugin(app, MANIFEST);
		const cmdSpy = vi.spyOn(plugin, 'addCommand');
		const cbSpy = vi.spyOn(plugin, 'registerMarkdownCodeBlockProcessor');
		await plugin.onload();
		expect(cmdSpy).toHaveBeenCalled();
		expect(cbSpy).toHaveBeenCalledWith('vault-changelog-publisher', expect.any(Function));
		plugin.onunload();
		expect(plugin.pro).toBeNull();
	});

	it('renders KPI cards, SemVer badges, and Keep-a-Changelog sections into the DOM', () => {
		const report = buildChangelogReport({
			notes: [
				{
					path: 'Releases/1.0.0.md',
					title: 'Initial release',
					properties: { version: '1.0.0', release_date: '2026-12-01', change_type: 'Added' },
				},
			],
		});
		const host = document.createElement('div');
		renderChangelogReport(host, report);
		expect(host.querySelectorAll('.vcp-kpi-card').length).toBe(4);
		expect(host.querySelectorAll('.vcp-release-card').length).toBe(1);
		expect(host.querySelectorAll('.vcp-semver-ok').length).toBe(1);
	});

	it('renders empty state and warning banners cleanly', () => {
		const emptyReport = buildChangelogReport({ notes: [] });
		const host = document.createElement('div');
		renderChangelogReport(host, emptyReport);
		expect(host.querySelector('.vcp-empty')).not.toBeNull();

		const badReport = buildChangelogReport({
			notes: [{ path: 'Releases/Bad.md', title: 'Oops', properties: { version: 'bad-ver' } }],
		});
		renderChangelogReport(host, badReport);
		expect(host.querySelector('.vcp-semver-bad')).not.toBeNull();
		expect(host.querySelector('.vcp-warnings')).not.toBeNull();
	});
});
