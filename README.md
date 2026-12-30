# Picnic Defense

An original, browser-based picnic defense game inspired by classic Flash-era ant defense games. Protect eight cake slices from an endless stream of ants by placing and upgrading cannons.

## Play

Choose **Build cannon**, then click an open patch of grass. Select a cannon to upgrade or sell it. Click an ant to prioritize it. Ants can pick up dropped slices, so defend those too!

- **0**: build a cannon
- **1–3**: upgrade the selected cannon
- **Space**: pause or resume
- **Esc**: cancel placement or deselect

The game runs locally with any static web server; for example, `npx serve .`. It has no runtime dependencies. Run the game-logic checks with `node --test`.

The theme follows your system setting by default. Use the theme selector to choose light or dark explicitly; your choice is saved in your browser.

The game is deployed to GitHub Pages by the workflow in `.github/workflows/pages.yml`.
