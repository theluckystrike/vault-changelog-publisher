import type { App } from 'obsidian';
import type { SponsorsManager } from './license/index';
import {
	showWhatProAdds,
	type WhatProDemoFeature,
	type WhatProModal,
} from './license/github-obsidian';
import { buildChangelogReport, type ChangelogSourceNote } from './engine';
import { PRO_UI, SPONSORS } from './pro';
import { PRO_FEATURES } from './pro-features';

const SAMPLE_NOTES: ChangelogSourceNote[] = [
	{
		path: 'Releases/1.4.0-Sync.md',
		title: 'Offline conflict resolver',
		folder: 'Releases',
		tags: ['release'],
		properties: {
			version: '1.4.0',
			release_date: '2026-11-28',
			change_type: 'Added',
			pr: '#148',
			author: 'Maya',
			breaking: true,
		},
	},
	{
		path: 'Releases/1.4.0-Fix.md',
		title: 'Fix YAML date parsing on Windows',
		folder: 'Releases',
		tags: ['release'],
		properties: {
			version: '1.4.0',
			release_date: '2026-11-28',
			change_type: 'Fixed',
			pr: '#152',
			author: 'Liam',
		},
	},
];

function demoText(el: HTMLElement, label: string, body: string): void {
	el.createEl('p', { text: label, cls: 'setting-item-description' });
	el.createEl('pre', { text: body });
}

const DEMOS: Record<string, WhatProDemoFeature['demo']> = {
	'full-release-history': (el) => {
		demoText(
			el,
			'Compile up to 100 milestones in one pass without truncating older releases.',
			'Free cap: 3 milestones | Pro cap: 100 milestones',
		);
	},
	'github-release-notes': (el) => {
		const report = buildChangelogReport({ notes: SAMPLE_NOTES, repoSlug: 'acme/app', isPro: true });
		demoText(el, 'GitHub Release notes with Breaking Changes callout.', report.githubReleaseMarkdown);
	},
	'release-digest-export': (el) => {
		const report = buildChangelogReport({ notes: SAMPLE_NOTES, isPro: true });
		demoText(el, 'Release digest summary table written straight into your vault.', report.releaseDigestMarkdown);
	},
};

export function whatProFeatures(): WhatProDemoFeature[] {
	return PRO_FEATURES.map((f) => ({
		...f,
		demo: DEMOS[f.id] ?? ((el: HTMLElement) => void el.createEl('p', { text: f.line })),
	}));
}

export function openWhatPro(
	app: App,
	pro: SponsorsManager | null,
	pluginId: string,
	pluginName: string,
): WhatProModal {
	return showWhatProAdds(
		app,
		pro,
		{
			pluginId,
			pluginName,
			features: whatProFeatures(),
			priceText: PRO_UI.priceText,
		},
		SPONSORS,
	);
}
