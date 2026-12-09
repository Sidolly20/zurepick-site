ZUREPICK V12: team news, long reads, more depth per page
=========================================================
1. Unzip. Copy EVERY file into the ROOT of your GitHub repo (same place as index.html). Replace when asked.
   The one inside the .github folder goes to .github/workflows/update.yml.
   (If your phone cannot upload that folder: open update.yml on GitHub, tap the pencil, and under the
   "collect-h2h" step paste these three lines, lined up with the others, then commit:
      - run: node collect-news.mjs
        continue-on-error: true
   )
2. Commit.
3. GitHub > Actions > "Update match data" > Run workflow.
4. Hard-refresh a match page, a team page and a league page.

WHAT IS NEW
  Match pages   a long read (3 different layouts, picked per match), a "Team news: latest headlines" block,
                and the "where they stand" panel (table + next fixtures) from the earlier zip.
  Team pages    "Before X's next game", "X team news this week", and "Who is around X" (the five table rows around them).
  League pages  "team news this week" list (appears once there are 3 or more fresh headlines).
  New files     collect-news.mjs, team-news.mjs, match-longread.mjs, team-extras.mjs, team-context.mjs, test-team-news.mjs
  Changed       build-pages.mjs (3 lines), previews.mjs, matchpage.mjs, zp.css (new block at the end), update.yml (one step)

NOTES
  Team news is headlines from a public news feed with a link to each publisher. It is not confirmed injury or line-up data.
  Until the first Action run finishes, no news blocks show (nothing empty is printed). The long reads show straight away.
  Each club is fetched at most once every 6 hours, only if it plays in the next 48 hours, and never more than 40 clubs per run.
  Nothing uses an API key. If the feed is ever blocked, the site builds as normal and the news blocks simply stay hidden.
  To go back: put the old files back and delete the six new ones.
