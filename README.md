# Lantern Grove

A small browser game: place frogs on lily pads and keep a lantern alight through ten nights of moths.

## Play

Choose a frog, click an empty lily pad, then begin the night. Moths steal flames and flee to the shore. Shoo a thief and its spark drifts back.

- **1–3**: choose a frog
- **N**: begin the next night
- **Space**: pause or resume
- **Esc**: deselect

The theme follows your system setting by default. The theme selector saves an explicit light or dark choice in your browser.

## Develop

No runtime dependencies. Serve the folder with any static web server (for example `python -m http.server`) and run tests with `node --test`.

Pushes to `main` deploy to GitHub Pages through `.github/workflows/pages.yml`.
