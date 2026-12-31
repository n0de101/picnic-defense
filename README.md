# Picnic Defense

An original, browser-based picnic defense game inspired by classic Flash-era ant defense games. Protect eight cake slices from an endless stream of ants by placing and upgrading cannons.

## Play

Choose **Build cannon**, then click an open patch of grass. Select a cannon to upgrade or sell it. Click an ant to prioritize it. Slices return to the cake when their carrier is stopped; ants without a slice circle the cake if all remaining slices are being carried.

You start with 200 coins and earn 4 for each ant stopped. The first cannon costs 30, and every cannon on the field makes the next one about 1.5× dearer (30, 45, 70, 100, 150, …), so upgrading is often better value than building. Selling returns 70% of what you invested and lowers the next price. Ants toughen faster the longer the picnic lasts. Only so many ants can be out at once: 12 at first, rising by 2 each ant level to a maximum of 30.

Cannons start on the Heavy, Quick, or Double path, identifiable by their broad, slim, or paired barrels. Double cannons fire a fixed fan of shots around their aim; each shot stops at the first ant it hits. After two upgrades, choose one final specialization: Heavy adds a cluster blast or a slowing hit; Quick gains piercing shots or periodic bursts; Double fires a wider fan or poisons ants hit by its shots. Each specialization has its own cannon detail. Slowed ants have blue rings; poisoned ants have purple dots. Status effects refresh rather than stack. Freezing and poisoning cannons aim at ants without their effect first, then go back to the nearest ant. Clicking an ant still overrides this.

Specialized attacks have distinct effects: poison droplets, ice shards, an explosive burst, a bright piercing beam, and firecracker streaks. These are visual cues; attacks still hit instantly.

- **0**: build a cannon
- **1–3**: choose a displayed upgrade for the selected cannon
- **Space**: pause or resume
- **Esc**: cancel placement or deselect

The game runs locally with any static web server; for example, `npx serve .`. It has no runtime dependencies. Run the game-logic checks with `node --test`.

The theme follows your system setting by default. Use the theme selector to choose light or dark explicitly; your choice is saved in your browser.

The game is deployed to GitHub Pages by the workflow in `.github/workflows/pages.yml`.
