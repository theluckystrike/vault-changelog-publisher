import { describe, expect, it } from 'vitest';
import {
	buildChangelogReport,
	classifyChangeCategory,
	compareSemverDesc,
	FREE_MILESTONE_CAP,
	parseSemver,
	type ChangelogSourceNote,
} from '../src/engine';

describe('parseSemver', () => {
	it('parses valid semver with and without v prefix', () => {
		const a = parseSemver('1.4.2');
		expect(a.valid).toBe(true);
		expect(a.normalized).toBe('1.4.2');
		expect(a.major).toBe(1);
		expect(a.minor).toBe(4);
		expect(a.patch).toBe(2);

		const b = parseSemver('v2.0.0-beta.1');
		expect(b.valid).toBe(true);
		expect(b.normalized).toBe('2.0.0-beta.1');
		expect(b.prerelease).toBe('beta.1');
	});

	it('recognizes Unreleased as a valid special milestone', () => {
		const u = parseSemver('unreleased');
		expect(u.valid).toBe(true);
		expect(u.isUnreleased).toBe(true);
		expect(u.normalized).toBe('Unreleased');
	});

	it('rejects invalid semver strings cleanly', () => {
		expect(parseSemver('1.2').valid).toBe(false);
		expect(parseSemver('01.2.3').valid).toBe(false);
		expect(parseSemver('release-alpha').valid).toBe(false);
		expect(parseSemver('').valid).toBe(false);
	});

	it('sorts Unreleased first, then valid semver descending, stable before prerelease', () => {
		const list = ['1.2.0-rc.1', '1.2.0', '2.0.0', 'Unreleased', '1.10.0'].map(parseSemver);
		list.sort(compareSemverDesc);
		expect(list.map((v) => v.normalized)).toEqual([
			'Unreleased',
			'2.0.0',
			'1.10.0',
			'1.2.0',
			'1.2.0-rc.1',
		]);
	});
});

describe('classifyChangeCategory', () => {
	it('maps explicit categories and aliases accurately', () => {
		expect(classifyChangeCategory('feat')).toBe('Added');
		expect(classifyChangeCategory('bugfix')).toBe('Fixed');
		expect(classifyChangeCategory('cve')).toBe('Security');
		expect(classifyChangeCategory('refactor')).toBe('Changed');
		expect(classifyChangeCategory('deprecate')).toBe('Deprecated');
		expect(classifyChangeCategory('remove')).toBe('Removed');
	});

	it('falls back to tags and note title keywords', () => {
		expect(classifyChangeCategory('', ['security'], 'Token check')).toBe('Security');
		expect(classifyChangeCategory('', [], 'Fix crash on startup')).toBe('Fixed');
		expect(classifyChangeCategory('', [], 'New command palette view')).toBe('Added');
	});
});

describe('buildChangelogReport', () => {
	const sampleNotes: ChangelogSourceNote[] = [
		{
			path: 'Releases/1.4.0-Export.md',
			title: 'CSV export engine',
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
			path: 'Releases/1.4.0-Bug.md',
			title: 'Fix YAML date parsing',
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
		{
			path: 'Releases/1.3.0-Milestone.md',
			title: 'v1.3.0 Milestone',
			folder: 'Releases',
			tags: ['release'],
			properties: {
				version: '1.3.0',
				release_date: '2026-10-12',
			},
			body: [
				'- Added: Dark mode badge tokens (#120)',
				'- Security: Sanitize imported filenames (#122) [breaking]',
			].join('\n'),
		},
		{
			path: 'Notes/Scratch.md',
			title: 'Scratchpad',
			folder: 'Notes',
			tags: ['daily'],
		},
	];

	it('groups notes and inline bullets by milestone and ignores non-release notes', () => {
		const report = buildChangelogReport({ notes: sampleNotes, isPro: false });
		expect(report.milestoneCount).toBe(2);
		expect(report.totalEntries).toBe(4);
		expect(report.breakingCount).toBe(2);
		expect(report.releases[0]?.version).toBe('1.4.0');
		expect(report.releases[1]?.version).toBe('1.3.0');
	});

	it('renders Keep a Changelog Markdown with PR links when repoSlug is provided', () => {
		const report = buildChangelogReport({
			notes: sampleNotes,
			repoSlug: 'acme/obsidian-kit',
			isPro: false,
		});
		expect(report.changelogMarkdown).toContain('## [1.4.0] - 2026-11-28');
		expect(report.changelogMarkdown).toContain('### Added');
		expect(report.changelogMarkdown).toContain('https://github.com/acme/obsidian-kit/pull/148');
		expect(report.changelogMarkdown).toContain('**BREAKING**');
	});

	it('flags invalid SemVer strings and missing release dates in warnings', () => {
		const notes: ChangelogSourceNote[] = [
			{
				path: 'Releases/Bad.md',
				title: 'Broken tag',
				properties: { version: 'v1.2-bad' },
			},
		];
		const report = buildChangelogReport({ notes, isPro: false });
		expect(report.invalidVersions).toEqual(['v1.2-bad']);
		expect(report.warnings.length).toBeGreaterThanOrEqual(2);
	});

	it('filters by scopeFolder, scopeTag, and milestoneFilter', () => {
		const report = buildChangelogReport({
			notes: sampleNotes,
			scopeFolder: 'Releases',
			scopeTag: 'release',
			milestoneFilter: '1.3.0',
		});
		expect(report.milestoneCount).toBe(1);
		expect(report.releases[0]?.version).toBe('1.3.0');
	});

	it('can exclude Unreleased milestones when includeUnreleased is false', () => {
		const notes: ChangelogSourceNote[] = [
			...sampleNotes,
			{
				path: 'Releases/Next.md',
				title: 'Upcoming feature',
				properties: { version: 'Unreleased', change_type: 'Added' },
			},
		];
		const withU = buildChangelogReport({ notes, includeUnreleased: true });
		expect(withU.releases[0]?.version).toBe('Unreleased');
		const withoutU = buildChangelogReport({ notes, includeUnreleased: false });
		expect(withoutU.releases.some((r) => r.version === 'Unreleased')).toBe(false);
	});

	it('enforces Free cap of 3 milestones and keeps Pro outputs empty', () => {
		const many: ChangelogSourceNote[] = Array.from({ length: 5 }, (_, i) => ({
			path: `Releases/v1.${i}.0.md`,
			title: `Feature ${i}`,
			properties: { version: `1.${i}.0`, release_date: `2026-0${i + 1}-01`, change_type: 'Added' },
		}));
		const report = buildChangelogReport({ notes: many, isPro: false });
		expect(report.totalMilestonesScanned).toBe(5);
		expect(report.milestoneCount).toBe(FREE_MILESTONE_CAP);
		expect(report.truncated).toBe(true);
		expect(report.githubReleaseMarkdown).toBe('');
		expect(report.releaseDigestMarkdown).toBe('');
		expect(report.releaseCsv).toBe('');
	});

	it('generates GitHub Release notes, digest table, and RFC-4180 CSV for Pro', () => {
		const report = buildChangelogReport({
			notes: sampleNotes,
			repoSlug: 'acme/app',
			isPro: true,
		});
		expect(report.githubReleaseMarkdown).toContain('# Release 1.4.0');
		expect(report.githubReleaseMarkdown).toContain('## Breaking Changes');
		expect(report.githubReleaseMarkdown).toContain('## Contributors');
		expect(report.releaseDigestMarkdown).toContain('| Version | Date | SemVer |');
		expect(report.releaseCsv).toContain('Version,ReleaseDate,SemVerValid,Category');
		expect(report.releaseCsv).toContain('1.4.0,2026-11-28,true,Added,true');
	});

	it('escapes quotes and commas in RFC-4180 CSV export', () => {
		const notes: ChangelogSourceNote[] = [
			{
				path: 'Releases/Q.md',
				title: 'Add "strict", fast parser',
				properties: { version: '1.0.0', release_date: '2026-12-01', change_type: 'Added' },
			},
		];
		const report = buildChangelogReport({ notes, isPro: true });
		expect(report.releaseCsv).toContain('"Add ""strict"", fast parser"');
	});

	it('handles empty vault cleanly', () => {
		const report = buildChangelogReport({ notes: [] });
		expect(report.milestoneCount).toBe(0);
		expect(report.totalEntries).toBe(0);
		expect(report.warnings).toEqual([]);
	});
});
