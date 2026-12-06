ZUREPICK FIX PACK - how to install
==================================
1. Unzip this file.
2. Copy ALL the files into the ROOT of your GitHub repo (same place as index.html and build-pages.mjs). Replace when asked.
3. Commit and push.
4. GitHub > Actions > "Update match data" > Run workflow. Wait until it is green.
5. Open the Action log and check these two lines:
   - "Evidence-based match indexation: ... indexed"   (about 223, it was about 101)
   - "Sitemap dates (kept / moved / new)"             (first run: all "new"; from the next run most are "kept")
6. On your phone open zurepick.com/favicon.ico and zurepick.com/icon-192.png. Both must show your logo.
7. Google Search Console > URL Inspection > https://zurepick.com/ > Request indexing. Also re-submit sitemap.xml.

WHAT IS IN HERE
  31 .html pages        old pages that had a broken favicon setup (built-in icon / path without slash). Now same 3 icon tags as the rest.
  evidence-indexation.mjs  match pages need 3 of 5 evidence blocks (was 4), cap 400 (was 150). Thin pages stay noindex.
  sitemap-lastmod.mjs   NEW. A page's sitemap date only changes when the page really changed.
  build-pages.mjs       2 lines added to use sitemap-lastmod.mjs (nothing else changed).
  ai-assistant.src.html now noindex (it is only a source template; the public page is ai-betting-assistant.html).
  test-content-enrichment.mjs  test cap raised to match the new cap (175 -> 425).
