# ZurePick Phase VI-E — Final Release Candidate Notes

## Controlled match-page indexation rollout

- Added a reviewed allow-list of 25 completed match reports in `data/indexable-match-pages.json`.
- A report is indexable only if it is a completed fixture with a score-led match-report H1, at least 900 visible words, at least 10 substantive headings, a self-canonical URL, a meta description of 80–160 characters, `WebPage` + `BreadcrumbList` + `FAQPage` structured data, and distinct market, recent-form and result/score sections.
- Each approved report must have an existing indexable competition landing page. The report is linked from that competition hub under “Recent completed … match reports”.
- The pilot is capped at 25 pages. All other 372 match pages remain `noindex,follow`; upcoming, live, thin, incomplete and unapproved pages remain excluded from the sitemap.
- The build revalidates the register every time and fails closed: a page that no longer meets the criteria is returned to `noindex` and removed from the sitemap.
- These are engineering and editorial quality gates, not a guarantee that Google will index or rank any URL. Search Console monitoring and human editorial review remain necessary.

## Previous release corrections retained

1. **Stable asset cache versioning:** uses a SHA-256 content fingerprint over runtime assets instead of a timestamp-based global cache token.
2. **Pick Lab discovery:** the build includes `pick-lab.html` in the sitemap only when it exists, is indexable and self-canonical; the Odds & Tools page links contextually to it.
3. **Publishing regression checks:** the scheduled workflow runs Phase VI-D/VI-E and release-governance tests, plus SEO, crawl/indexing and page-quality audits before publishing.

## Validation performed

- Full Node test suite: **227 passed, 0 failed**.
- Phase VI-D / VI-E / release-governance checks: passed.
- Production static-site build: completed; 181 pages in the build set; 2,949 history entries.
- Match-indexation pilot: **25 indexed, 0 withheld** in the local build.
- SEO audit: 747 HTML pages, 181 indexable, 566 noindex, 180 sitemap URLs, 0 errors, 0 warnings.
- Crawl/indexing audit: 100% sitemap coverage for indexable canonicals, 0 noindex URLs in sitemap, 0 blocking errors. One review warning remains for the intentional `football-predictions-today.html` canonical alias to the homepage.
- Security audit: 1,219 files scanned, 0 errors. Warning: no dependency lockfile is present.
- Data integrity audit: 66 JSON files, 48 snapshots, 7,628 fixtures, 10,965 results and 2,949 history entries; 0 errors.
- Performance release gate: 7/7 checks passed in the prior acceptance run.
- All 25 approved match reports were verified to have an index directive, self-canonical, sitemap entry and contextual link from their competition page.

## Deployment and data caveats

- No GitHub commit, push, Actions run or live deployment was performed during this work.
- The local feed audit still reports stale provider data: 480 upcoming fixtures are withheld by the existing freshness gate. The scheduled workflow must refresh feeds using configured provider secrets; if fresh data is unavailable, the safety gate should continue withholding predictions.
- The secondary football-data provider had not been collected in the local environment; the OpenFootball results feed was older than 24 hours.
- Search Console growth and experiment outcomes require subsequent comparable exports. No ranking or traffic improvement is claimed.
- The small overlay patch is intended for the existing ZurePick repository. Do not use it as a replacement for the full website repository.
