export type ChangeCategory = 'Added' | 'Changed' | 'Deprecated' | 'Removed' | 'Fixed' | 'Security';

export const KEEP_A_CHANGELOG_ORDER: ChangeCategory[] = [
	'Added',
	'Changed',
	'Deprecated',
	'Removed',
	'Fixed',
	'Security',
];

export interface ChangelogSourceNote {
	path: string;
	title: string;
	folder?: string;
	tags?: string[];
	properties?: Record<string, unknown>;
	body?: string;
}

export interface ParsedSemver {
	raw: string;
	normalized: string;
	valid: boolean;
	isUnreleased: boolean;
	major: number;
	minor: number;
	patch: number;
	prerelease: string;
	error: string;
}

export interface ChangelogEntry {
	id: string;
	version: string;
	category: ChangeCategory;
	summary: string;
	notePath: string;
	noteTitle: string;
	prRef: string;
	author: string;
	breaking: boolean;
}

export interface MilestoneRelease {
	version: string;
	semver: ParsedSemver;
	releaseDate: string;
	entryCount: number;
	breakingCount: number;
	sections: Record<ChangeCategory, ChangelogEntry[]>;
	entries: ChangelogEntry[];
}

export interface ChangelogReportInput {
	notes: ChangelogSourceNote[];
	scopeFolder?: string;
	scopeTag?: string;
	milestoneFilter?: string;
	repoSlug?: string;
	includeUnreleased?: boolean;
	isPro?: boolean;
}

export interface ChangelogReport {
	isPro: boolean;
	truncated: boolean;
	truncatedReason: string;
	totalMilestonesScanned: number;
	milestoneCount: number;
	validSemverCount: number;
	invalidVersions: string[];
	totalEntries: number;
	breakingCount: number;
	warnings: string[];
	releases: MilestoneRelease[];
	changelogMarkdown: string;
	githubReleaseMarkdown: string;
	releaseDigestMarkdown: string;
	releaseCsv: string;
}

export const FREE_MILESTONE_CAP = 3;
export const PRO_MILESTONE_CAP = 100;

const SEMVER_RE =
	/^v?(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?(?:\+([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?$/;

function asString(value: unknown, fallback = ''): string {
	if (typeof value === 'string') return value.trim();
	if (typeof value === 'number' || typeof value === 'boolean') return String(value);
	return fallback;
}

function normalizeTag(tag: string): string {
	return tag.trim().replace(/^#/, '').toLowerCase();
}

function csvCell(value: string | number | boolean): string {
	const s = String(value);
	if (/[",\r\n]/.test(s)) {
		return `"${s.replace(/"/g, '""')}"`;
	}
	return s;
}

export function parseSemver(rawInput: string): ParsedSemver {
	const raw = rawInput.trim();
	if (!raw) {
		return {
			raw,
			normalized: '',
			valid: false,
			isUnreleased: false,
			major: 0,
			minor: 0,
			patch: 0,
			prerelease: '',
			error: 'Empty version string',
		};
	}
	if (/^unreleased$/i.test(raw)) {
		return {
			raw,
			normalized: 'Unreleased',
			valid: true,
			isUnreleased: true,
			major: Number.MAX_SAFE_INTEGER,
			minor: 0,
			patch: 0,
			prerelease: '',
			error: '',
		};
	}

	const match = SEMVER_RE.exec(raw);
	if (!match) {
		return {
			raw,
			normalized: raw,
			valid: false,
			isUnreleased: false,
			major: -1,
			minor: -1,
			patch: -1,
			prerelease: '',
			error: `Invalid SemVer 2.0.0 version: ${raw}`,
		};
	}

	const major = Number(match[1]);
	const minor = Number(match[2]);
	const patch = Number(match[3]);
	const prerelease = match[4] ?? '';
	const normalized = `${major}.${minor}.${patch}${prerelease ? `-${prerelease}` : ''}`;

	return {
		raw,
		normalized,
		valid: true,
		isUnreleased: false,
		major,
		minor,
		patch,
		prerelease,
		error: '',
	};
}

export function compareSemverDesc(a: ParsedSemver, b: ParsedSemver): number {
	if (a.isUnreleased !== b.isUnreleased) return a.isUnreleased ? -1 : 1;
	if (a.valid !== b.valid) return a.valid ? -1 : 1;
	if (!a.valid && !b.valid) return a.raw.localeCompare(b.raw);
	if (a.major !== b.major) return b.major - a.major;
	if (a.minor !== b.minor) return b.minor - a.minor;
	if (a.patch !== b.patch) return b.patch - a.patch;
	if (a.prerelease === b.prerelease) return 0;
	if (!a.prerelease) return -1;
	if (!b.prerelease) return 1;
	return b.prerelease.localeCompare(a.prerelease);
}

export function classifyChangeCategory(
	rawCategory: unknown,
	tags: string[] = [],
	title = '',
): ChangeCategory {
	const raw = asString(rawCategory).toLowerCase();
	const normTags = tags.map(normalizeTag);
	const lowerTitle = title.toLowerCase();

	const check = (val: string): ChangeCategory | null => {
		if (/^(added|add|feat|feature|new)$/.test(val)) return 'Added';
		if (/^(changed|change|chore|perf|refactor|update|improved|improvement)$/.test(val)) return 'Changed';
		if (/^(deprecated|deprecate)$/.test(val)) return 'Deprecated';
		if (/^(removed|remove|delete|deleted)$/.test(val)) return 'Removed';
		if (/^(fixed|fix|bug|bugfix|hotfix)$/.test(val)) return 'Fixed';
		if (/^(security|sec|cve|vuln)$/.test(val)) return 'Security';
		return null;
	};

	const fromRaw = check(raw);
	if (fromRaw) return fromRaw;

	for (const t of normTags) {
		const fromTag = check(t);
		if (fromTag) return fromTag;
	}

	if (/\b(fix|bug|crash|regression)\b/.test(lowerTitle)) return 'Fixed';
	if (/\b(security|cve|xss|csrf|auth)\b/.test(lowerTitle)) return 'Security';
	if (/\b(deprecat)\b/.test(lowerTitle)) return 'Deprecated';
	if (/\b(remov|drop)\b/.test(lowerTitle)) return 'Removed';
	if (/\b(chang|updat|migrat|refactor|improv)\b/.test(lowerTitle)) return 'Changed';
	return 'Added';
}

function noteMatchesScope(
	note: ChangelogSourceNote,
	folderFilter: string,
	tagFilter: string,
): boolean {
	if (folderFilter) {
		const normFolder = folderFilter.replace(/^\/+|\/+$/g, '').toLowerCase();
		const noteFolder = (note.folder ?? '').replace(/^\/+|\/+$/g, '').toLowerCase();
		const pathLower = note.path.toLowerCase();
		if (
			noteFolder !== normFolder &&
			!noteFolder.startsWith(`${normFolder}/`) &&
			!pathLower.startsWith(`${normFolder}/`)
		) {
			return false;
		}
	}
	if (tagFilter) {
		const wanted = normalizeTag(tagFilter);
		const tags = (note.tags ?? []).map(normalizeTag);
		if (!tags.includes(wanted)) return false;
	}
	return true;
}

function emptySections(): Record<ChangeCategory, ChangelogEntry[]> {
	return {
		Added: [],
		Changed: [],
		Deprecated: [],
		Removed: [],
		Fixed: [],
		Security: [],
	};
}

function formatEntryBullet(entry: ChangelogEntry, repoSlug: string): string {
	const breakingPrefix = entry.breaking ? '**BREAKING** ' : '';
	let suffix = '';
	if (entry.prRef) {
		const num = entry.prRef.replace(/^#/, '');
		if (repoSlug && /^\d+$/.test(num)) {
			suffix = ` ([#${num}](https://github.com/${repoSlug}/pull/${num}))`;
		} else {
			suffix = ` (${entry.prRef.startsWith('#') ? entry.prRef : `#${entry.prRef}`})`;
		}
	}
	return `- ${breakingPrefix}${entry.summary}${suffix}`;
}

function buildKeepAChangelogMarkdown(releases: MilestoneRelease[], repoSlug: string): string {
	const lines: string[] = [
		'# Changelog',
		'',
		'All notable changes to this project are documented in this file.',
		'',
	];

	for (const rel of releases) {
		const heading = rel.semver.isUnreleased
			? '## [Unreleased]'
			: `## [${rel.version}]${rel.releaseDate ? ` - ${rel.releaseDate}` : ''}`;
		lines.push(heading, '');

		for (const cat of KEEP_A_CHANGELOG_ORDER) {
			const items = rel.sections[cat];
			if (items.length === 0) continue;
			lines.push(`### ${cat}`, '');
			for (const item of items) {
				lines.push(formatEntryBullet(item, repoSlug));
			}
			lines.push('');
		}
	}

	return lines.join('\n').trim();
}

function buildGithubReleaseMarkdown(releases: MilestoneRelease[], repoSlug: string): string {
	const target = releases.find((r) => !r.semver.isUnreleased) ?? releases[0];
	if (!target) return '';

	const lines: string[] = [
		`# Release ${target.version}${target.releaseDate ? ` (${target.releaseDate})` : ''}`,
		'',
	];

	const breakingItems = target.entries.filter((e) => e.breaking);
	if (breakingItems.length > 0) {
		lines.push('## Breaking Changes', '');
		for (const item of breakingItems) {
			lines.push(formatEntryBullet(item, repoSlug));
		}
		lines.push('');
	}

	for (const cat of KEEP_A_CHANGELOG_ORDER) {
		const items = target.sections[cat];
		if (items.length === 0) continue;
		lines.push(`## ${cat}`, '');
		for (const item of items) {
			lines.push(formatEntryBullet(item, repoSlug));
		}
		lines.push('');
	}

	const authors = [...new Set(target.entries.map((e) => e.author).filter(Boolean))].sort();
	if (authors.length > 0) {
		lines.push('## Contributors', '', authors.map((a) => `- ${a}`).join('\n'));
	}

	return lines.join('\n').trim();
}

function buildReleaseDigestMarkdown(releases: MilestoneRelease[]): string {
	const lines: string[] = [
		'# Release Digest',
		'',
		'| Version | Date | SemVer | Entries | Breaking | Added | Fixed | Security |',
		'| --- | --- | --- | --- | --- | --- | --- | --- |',
	];
	for (const rel of releases) {
		lines.push(
			`| ${rel.version} | ${rel.releaseDate || 'Unreleased'} | ${rel.semver.valid ? 'OK' : 'INVALID'} | ${rel.entryCount} | ${rel.breakingCount} | ${rel.sections.Added.length} | ${rel.sections.Fixed.length} | ${rel.sections.Security.length} |`,
		);
	}
	return lines.join('\n');
}

function buildReleaseCsv(releases: MilestoneRelease[]): string {
	const header = ['Version', 'ReleaseDate', 'SemVerValid', 'Category', 'Breaking', 'Summary', 'PR', 'Author', 'NotePath'].join(',');
	const rows: string[] = [];
	for (const rel of releases) {
		for (const e of rel.entries) {
			rows.push(
				[
					rel.version,
					rel.releaseDate,
					rel.semver.valid,
					e.category,
					e.breaking,
					e.summary,
					e.prRef,
					e.author,
					e.notePath,
				]
					.map(csvCell)
					.join(','),
			);
		}
	}
	return [header, ...rows].join('\r\n');
}

export function buildChangelogReport(input: ChangelogReportInput): ChangelogReport {
	const folderFilter = (input.scopeFolder ?? '').trim();
	const tagFilter = normalizeTag(input.scopeTag ?? '');
	const milestoneFilter = (input.milestoneFilter ?? '').trim();
	const repoSlug = (input.repoSlug ?? '').trim();
	const includeUnreleased = input.includeUnreleased ?? true;
	const isPro = Boolean(input.isPro);

	const scopedNotes = input.notes.filter((n) => noteMatchesScope(n, folderFilter, tagFilter));

	const releaseMap = new Map<
		string,
		{ semver: ParsedSemver; releaseDate: string; entries: ChangelogEntry[] }
	>();
	const warnings: string[] = [];

	const ensureBucket = (rawVersion: string, releaseDate: string) => {
		const semver = parseSemver(rawVersion);
		const key = semver.valid ? semver.normalized : rawVersion.trim();
		let bucket = releaseMap.get(key);
		if (!bucket) {
			bucket = { semver, releaseDate, entries: [] };
			releaseMap.set(key, bucket);
		} else if (!bucket.releaseDate && releaseDate) {
			bucket.releaseDate = releaseDate;
		}
		return bucket;
	};

	for (const note of scopedNotes) {
		const props = note.properties ?? {};
		const rawVersion = asString(props.version ?? props.milestone ?? props.release);
		if (!rawVersion) continue;

		const releaseDate = asString(props.release_date ?? props.releaseDate ?? props.date);
		const defaultAuthor = asString(props.author ?? props.owner);
		const defaultPr = asString(props.pr ?? props.issue);
		const defaultBreaking = Boolean(props.breaking);
		const bucket = ensureBucket(rawVersion, releaseDate);

		// Parse inline change bullets: - Added: New export modal (#42) [breaking]
		const body = note.body ?? '';
		const bulletRe = /^-\s*(Added|Changed|Deprecated|Removed|Fixed|Security|Feat|Fix):\s*(.+)$/gim;
		let match: RegExpExecArray | null;
		let inlineCount = 0;

		while ((match = bulletRe.exec(body)) !== null) {
			inlineCount += 1;
			const cat = classifyChangeCategory(match[1], note.tags, note.title);
			let text = (match[2] ?? '').trim();
			let breaking = defaultBreaking;
			if (/\[breaking\]/i.test(text)) {
				breaking = true;
				text = text.replace(/\[breaking\]/gi, '').trim();
			}
			let prRef = defaultPr;
			const prMatch = /\((#\d+)\)\s*$/.exec(text);
			if (prMatch?.[1]) {
				prRef = prMatch[1];
				text = text.slice(0, prMatch.index).trim();
			}
			bucket.entries.push({
				id: `${note.path}#inline-${inlineCount}`,
				version: bucket.semver.normalized || rawVersion,
				category: cat,
				summary: text,
				notePath: note.path,
				noteTitle: note.title,
				prRef,
				author: defaultAuthor,
				breaking,
			});
		}

		// If no inline change bullets, treat the note itself as a single change entry
		if (inlineCount === 0) {
			const summary = asString(props.summary ?? props.changelog) || note.title;
			const cat = classifyChangeCategory(
				props.change_type ?? props.category ?? props.type,
				note.tags,
				note.title,
			);
			bucket.entries.push({
				id: `${note.path}#note`,
				version: bucket.semver.normalized || rawVersion,
				category: cat,
				summary,
				notePath: note.path,
				noteTitle: note.title,
				prRef: defaultPr,
				author: defaultAuthor,
				breaking: defaultBreaking,
			});
		}
	}

	let allReleases: MilestoneRelease[] = [...releaseMap.entries()]
		.map(([version, bucket]) => {
			const sections = emptySections();
			const sortedEntries = [...bucket.entries].sort((a, b) => a.summary.localeCompare(b.summary));
			for (const entry of sortedEntries) {
				sections[entry.category].push(entry);
			}
			return {
				version,
				semver: bucket.semver,
				releaseDate: bucket.releaseDate,
				entryCount: sortedEntries.length,
				breakingCount: sortedEntries.filter((e) => e.breaking).length,
				sections,
				entries: sortedEntries,
			};
		})
		.filter((r) => (includeUnreleased ? true : !r.semver.isUnreleased))
		.filter((r) => (!milestoneFilter ? true : r.version.toLowerCase() === milestoneFilter.toLowerCase()))
		.sort((a, b) => compareSemverDesc(a.semver, b.semver));

	const invalidVersions = allReleases.filter((r) => !r.semver.valid).map((r) => r.version);
	for (const inv of invalidVersions) {
		warnings.push(`Invalid SemVer milestone: ${inv}`);
	}
	for (const rel of allReleases) {
		if (!rel.semver.isUnreleased && !rel.releaseDate) {
			warnings.push(`Milestone ${rel.version} is missing a release_date property.`);
		}
	}

	const totalMilestonesScanned = allReleases.length;
	const cap = isPro ? PRO_MILESTONE_CAP : FREE_MILESTONE_CAP;
	const truncated = totalMilestonesScanned > cap;
	const truncatedReason = truncated
		? isPro
			? `Showing first ${PRO_MILESTONE_CAP} of ${totalMilestonesScanned} milestones.`
			: `Free tier compiles up to ${FREE_MILESTONE_CAP} milestones (${totalMilestonesScanned} scanned). Upgrade to Pro for up to ${PRO_MILESTONE_CAP} milestones.`
		: '';

	const releases = allReleases.slice(0, cap);
	const validSemverCount = releases.filter((r) => r.semver.valid).length;
	const totalEntries = releases.reduce((s, r) => s + r.entryCount, 0);
	const breakingCount = releases.reduce((s, r) => s + r.breakingCount, 0);

	const changelogMarkdown = buildKeepAChangelogMarkdown(releases, repoSlug);
	const githubReleaseMarkdown = isPro ? buildGithubReleaseMarkdown(releases, repoSlug) : '';
	const releaseDigestMarkdown = isPro ? buildReleaseDigestMarkdown(releases) : '';
	const releaseCsv = isPro ? buildReleaseCsv(releases) : '';

	return {
		isPro,
		truncated,
		truncatedReason,
		totalMilestonesScanned,
		milestoneCount: releases.length,
		validSemverCount,
		invalidVersions,
		totalEntries,
		breakingCount,
		warnings,
		releases,
		changelogMarkdown,
		githubReleaseMarkdown,
		releaseDigestMarkdown,
		releaseCsv,
	};
}
