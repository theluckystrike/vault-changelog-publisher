# Vault Changelog Publisher

Vault Changelog Publisher compiles Keep a Changelog files and GitHub release notes straight from the feature, fix, and milestone Markdown notes inside your Obsidian vault. It validates SemVer 2.0.0 tags, highlights breaking changes, and exports clean release digests locally with zero cloud sync and zero telemetry.

<img src="https://raw.githubusercontent.com/theluckystrike/vault-changelog-publisher/HEAD/docs/vault-changelog-publisher.gif" alt="Vault Changelog Publisher compiling milestones, checking SemVer tags, and exporting GitHub release notes" width="720">

## Features

### Keep a Changelog compilation from vault notes

<img src="https://raw.githubusercontent.com/theluckystrike/vault-changelog-publisher/HEAD/docs/changelog-milestone-view.png" alt="Vault Changelog Publisher dashboard grouping feature and fix notes into Keep a Changelog sections" width="720">

Release day usually means digging through pull requests, Slack threads, and half-finished specs to remember what actually shipped. You waste an hour assembling bullets that already existed in your vault notes.

Vault Changelog Publisher scans any note carrying a `version`, `milestone`, or `release` frontmatter property. It classifies every note or inline `- Added:` / `- Fixed:` bullet into the six standard Keep a Changelog 1.1.0 sections (`Added`, `Changed`, `Deprecated`, `Removed`, `Fixed`, and `Security`). Optional `pr` properties turn into clickable GitHub pull request links automatically when you set your repository slug in Settings.

### Strict SemVer 2.0.0 validation and breaking-change flags

<img src="https://raw.githubusercontent.com/theluckystrike/vault-changelog-publisher/HEAD/docs/changelog-semver-validation.png" alt="Vault Changelog Publisher validating SemVer 2.0.0 milestones and highlighting breaking changes" width="720">

A single mistyped version string like `v1.4` or `01.2.0` breaks automated release scripts and confuses downstream users. Missing release dates make older changelogs hard to audit months later.

The built-in SemVer 2.0.0 validator checks every milestone as it compiles. Valid versions sort in strict descending order with `Unreleased` pinned at the top and stable releases ranked ahead of prerelease builds like `1.4.0-rc.1`. Invalid version tags and missing `release_date` fields surface in a clear warning strip before you copy or publish anything. Marking a note with `breaking: true` or adding `[breaking]` to an inline bullet flags the entry clearly so migration steps never get buried.

### Pro GitHub release notes and multi-release digest export

<img src="https://raw.githubusercontent.com/theluckystrike/vault-changelog-publisher/HEAD/docs/changelog-pro-digest.png" alt="Vault Changelog Publisher Pro GitHub release notes, release digest table, and CSV audit log" width="720">

Active products ship past three releases quickly. Maintaining a full `CHANGELOG.md`, pasting GitHub Release bodies with contributor lists, and keeping a spreadsheet audit trail for compliance all eat into shipping time.

NoteMods Pro raises the milestone limit from 3 releases to 100 releases in a single compile pass. One command writes four ready-to-use files into your vault export folder, including a compiled `CHANGELOG.md`, a GitHub Release Markdown body with a dedicated Breaking Changes callout and contributor list, a multi-release digest table, and an RFC-4180 CSV release log.

## Install

Install Vault Changelog Publisher directly in Obsidian through BRAT or a manual GitHub release download.

1. Open Settings, go to Community plugins, and install BRAT if you don't already have it.
2. Open BRAT settings, select Add Beta plugin, and enter `theluckystrike/vault-changelog-publisher`.
3. Enable Vault Changelog Publisher under Community plugins and run `Open changelog publisher` from the command palette.

## Usage

Add frontmatter to individual feature or fix notes, or list inline bullets inside a single milestone note.

```yaml
---
version: 1.4.0
release_date: 2026-11-28
change_type: Added
pr: "#148"
author: Maya
breaking: true
---
Offline conflict resolver for local-first sync.
```

You can also embed a live changelog view inside any release hub note using a `vault-changelog-publisher` code block. Leave the block empty to show all milestones, or put a single version string like `1.4.0` inside the block to render only that release.

```vault-changelog-publisher
1.4.0
```

## Settings

Open Settings and select Vault Changelog Publisher to configure vault scanning. Scope folder and Scope tag narrow compilation to your release notes so daily notes and drafts stay out of your changelog.

GitHub repository slug accepts an `owner/repo` string to turn `#123` references into full pull request URLs. Include Unreleased milestone toggles whether `[Unreleased]` notes appear at the top. Export folder sets where NoteMods Pro writes compiled Markdown files and RFC-4180 CSV logs.

## FAQ

### Does Vault Changelog Publisher modify my feature or fix notes

No. Scanning frontmatter, validating SemVer versions, and grouping Keep a Changelog bullets are strictly read-only. The plugin only writes new files inside your configured export folder when you run the Pro export command.

### Can I mix single-item notes and inline milestone bullets in the same release

Yes. If a milestone note contains inline `- Added:`, `- Changed:`, `- Fixed:`, or `- Security:` lines, the compiler extracts each line as its own entry. Separate feature notes pointing to the same `version` merge into that milestone automatically.

### How does SemVer sorting handle prereleases

Prerelease tags like `2.0.0-beta.1` validate under SemVer 2.0.0 and sort immediately below the corresponding stable `2.0.0` release. Any non-SemVer string is flagged in the warning strip so you can fix it before publishing.

## NoteMods Pro

The free MIT core handles Keep a Changelog compilation, SemVer 2.0.0 validation, breaking-change flags, embedded milestone blocks, and clipboard Markdown copy for up to 3 milestones with no account required. NoteMods Pro raises the limit to 100 milestones and writes GitHub Release notes, multi-release digests, and RFC-4180 CSV release logs directly into your vault.

NoteMods Pro costs $29 once (Tier 2, next $49, final $79) or $9 a month, and one sponsorship activates Pro across every NoteMods plugin.

- [Sponsor $29 once on GitHub Sponsors](https://github.com/sponsors/theluckystrike/sponsorships?tier_id=690565) for lifetime Tier 2 Pro access.
- [Sponsor $9 a month on GitHub Sponsors](https://github.com/sponsors/theluckystrike/sponsorships?tier_id=690564) for monthly Pro access.

## Payment, account and network

The core features are free. Pro features need a GitHub Sponsors sponsorship of theluckystrike: $9 a month or more, or $29 once. A total payment of $29 meets the payment requirement for Pro without further payment. Sign-in and the checks below still apply. Your notes stay readable and editable with or without Pro.

[One payment turns on Pro in every NoteMods plugin](https://notemods.com/pro/).

GitHub handles the payment. Sponsor at https://notemods.com/pro/go?p=vault-changelog-publisher&s=readme. You need no account for the free features. Pro needs the GitHub account that sponsors.

Until you select "Sign in with GitHub" in the settings, Vault Changelog Publisher makes no network requests. Sign in uses the GitHub device flow. Vault Changelog Publisher sends its public client ID and the scope `read:user` to `https://github.com/login/device/code` and shows you a code. While you enter the code at https://github.com/login/device, it asks `https://github.com/login/oauth/access_token` every few seconds to check the sign-in status. The scope permits profile reads only. GitHub needs this access to show the sponsorship tier. It grants no repository scope and no write access.

After sign in, Vault Changelog Publisher sends one query to `https://api.github.com/graphql`. It checks if the signed-in account sponsors theluckystrike. It asks for the tier and the total payment to theluckystrike. The plugin reuses a successful check for 7 days. Failed checks can retry after 6 hours. Select Refresh to request an earlier check. It sends no note content, file names or other vault data, and it has no telemetry.

After a successful check, Pro can work offline for up to 14 days. Sign out or a negative sponsorship answer turns Pro off. The plugin stores the GitHub token through the secret storage API of Obsidian. It does not put the token in its saved settings or its local sponsorship data. The local storage of this device keeps your GitHub login, the tier and the time of the last check. Sign out clears the token. You can also revoke the access in your GitHub settings, under Applications.

## Support

Report bugs or request release-notes features on the [Vault Changelog Publisher GitHub repository](https://github.com/theluckystrike/vault-changelog-publisher/issues). You can also browse the [NoteMods documentation](https://notemods.com/docs/vault-changelog-publisher/) and starter vault templates at [notemods.com](https://notemods.com/starter-vault/).
