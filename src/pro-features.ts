import type { WhatProFeature } from './license/github-obsidian';

export const PRO_FEATURES: WhatProFeature[] = [
	{
		id: 'full-release-history',
		line: 'Compile up to 100 milestones in one pass instead of the 3-release free cap.',
		gate: {
			file: 'src/modal.ts',
			text: 'if (report.truncated && !isPro()) { proNotice(RELEASE_HISTORY_PRO_LEAD); }',
		},
	},
	{
		id: 'github-release-notes',
		line: 'Generate GitHub Release notes with Breaking Changes callouts and linked PR references.',
		gate: {
			file: 'src/modal.ts',
			text: 'if (this.showGithubPreview && !isPro()) { proNotice(GITHUB_RELEASE_PRO_LEAD); }',
		},
	},
	{
		id: 'release-digest-export',
		line: 'Write CHANGELOG.md, GitHub Release Markdown, and RFC-4180 CSV release logs into your vault.',
		gate: {
			file: 'src/main.ts',
			text: 'if (!isPro()) { proNotice(DIGEST_EXPORT_PRO_LEAD); return; }',
		},
	},
];
