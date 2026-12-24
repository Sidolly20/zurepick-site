ZurePick AI Picker replacement

WHAT THIS IS
ai-betting-assistant.html is the new AI slip builder. It replaces the live AI Picker
page at zurepick.com/ai-betting-assistant.html.

HOW TO INSTALL
1. Pull the latest changes from GitHub to your computer first.
2. Copy ai-betting-assistant.html into the repo root, replacing the existing file.
3. Commit and push straight away. If the push is rejected, pull and push again.
4. Wait one build cycle (about 10 minutes), then open zurepick.com/ai-betting-assistant.html
   in a private window.

WHAT IT DOES
- Reads the site's own daily files (data/YYYY-MM-DD.json), so no new feed is needed.
- Shows Today, Tomorrow and Mixed, with the number of games for each.
- Profiles: Soft 80%, Hard 75%, Bold 60%.
- Target odds: 2, 3, 5, 10, 20, 60 and 100 (each profile offers only its own targets).
- Locks each game 15 minutes before kick-off, using Lagos time.
- Build, Shuffle, Swap, Remove, Undo, Why this pick, stake, return, combined chance,
  how it can land, daily stake limit, copy text, slip image and share link.
- Refreshes the prices every minute and keeps the slip on the newest prices.

KNOWN LIMITS
- The page has no site header or footer. Add the site navigation before launch if you
  want it to match the other pages.
- Large targets (20, 60, 100) need many games with prices. On a quiet day the page says
  so and shows the highest odds the profile can reach.
- Bold slips carry a warning. Keep it visible.
