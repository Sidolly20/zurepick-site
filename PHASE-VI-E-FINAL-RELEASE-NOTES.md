# ZurePick Phase VI-E — Final Release Candidate Notes

## Corrections included

1. **Stable asset cache versioning:** replaced the timestamp-based global cache token with a SHA-256 content fingerprint over the runtime assets. A one-time migration manifest (`asset-version.json`) retains the existing published cache token while the underlying assets are unchanged, avoiding mass edits to generated HTML. Future runtime asset changes produce a new stable token.
2. **Pick Lab discovery:** the build now adds `pick-lab.html` to the sitemap only when the page exists, is indexable, and has a self-referencing canonical. The Odds & Tools page now links contextually to Pick Lab.
3. **Publishing regression checks:** the scheduled publishing workflow now runs the Phase VI-D and VI-E tests plus release-governance tests before publishing. The new checks do not change prediction logic or trigger a deployment by themselves.

## Validation performed

- Full Node test suite: 220 tests passed, 0 failed.
- Phase VI-D / VI-E / release-governance checks: passed (6 SERP tests, 30 Search Performance assertions, 9 release-governance assertions).
- Production static-site build: completed (`Built 156 pages; history 2949 matches`).
- SEO audit: 747 HTML pages, 156 indexable candidates, 591 noindex pages, 155 sitemap URLs, 3,099 JSON-LD blocks, 0 errors, 0 warnings.
- Security audit: 1,213 files scanned, 0 errors. Warning: no dependency lockfile is present.
- Data integrity audit: 65 JSON files, 48 snapshots, 7,628 fixtures, 10,965 results, 2,949 history entries; 0 errors.
- Performance release gate: 7/7 checks passed.
- Final release delta against the prior VI-E archive: exactly 8 files (5 modified, 3 added), plus this release note.

## Deployment and data caveats

- No GitHub commit, push, Actions run, or live deployment was performed during this work.
- Live provider authentication and fresh production football-data collection were not tested. Existing data-quality gates remain in place and may withhold predictions when stored data is stale.
- Search Console growth and experiment outcomes require subsequent comparable exports; no ranking or traffic improvement is claimed.
- The small patch ZIP is intended to be overlaid onto the existing ZurePick repository. Do not use it as a replacement for the full website repository.
