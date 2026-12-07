ZUREPICK FINAL PACK - how to install
====================================
1. Unzip this file.
2. Copy ALL the files into the ROOT of your GitHub repo (same place as index.html and build-pages.mjs). Replace when asked.
3. Commit and push.
4. GitHub > Actions > "Update match data" > Run workflow. Wait until it is green.
5. Check the Action log:
   - "Evidence-based match indexation: ... indexed"  (about 223, it was about 101)
   - "Sitemap dates (kept / moved / new)"            (first run all "new", then mostly "kept")
6. On your phone: refresh zurepick.com (close the tab and reopen if you still see the old look).
   Open zurepick.com/favicon.ico: it must show your logo.
7. Google Search Console: URL Inspection > https://zurepick.com/ > Request indexing. Re-submit sitemap.xml.

WHAT IS IN HERE
  zp.css                 the new look AND new layouts: scoreboard-ticket match cards (coloured time rail by state:
                         dark = upcoming, red = live, green = won, dark red = lost, grey = postponed) and the
                         boarding-pass Banker of the Day card. No pages, text, links or data moved.
  ai-picker.js           AI Picker upgrades: Stress test, "Swap the weakest leg", live slip tracker + "Share status".
  31 .html pages         old pages with a broken favicon setup, now fixed.
  evidence-indexation.mjs  more match pages open for Google (3 of 5 evidence blocks, cap 400). Thin pages stay closed.
  sitemap-lastmod.mjs    NEW: sitemap dates only change when a page really changed.
  build-pages.mjs        2 lines added to use sitemap-lastmod.mjs.
  ai-assistant.src.html  source template now noindex.
  test-content-enrichment.mjs  test cap updated to the new page cap.

TO GO BACK TO THE OLD LOOK: put your old zp.css and ai-picker.js back and push.
