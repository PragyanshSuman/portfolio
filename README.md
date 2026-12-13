# Pragyansh Suman · Portfolio

### [**Visit the live site →** portfolio.prags-codes.workers.dev](https://portfolio.prags-codes.workers.dev/)

An audio-reactive, comic-book style portfolio. Press **Start Experience** and the whole page (cards, headings, the background grid and the footer visualizer) moves to the beat.

## What's inside

- **Experience**: internships at Yudu Robotics and BoldTrack
- **Selected work**: seven shipped projects (Aura, SRM Compass, Nudge, ForgeAI, LexiLeap, Sambhal, FoodShare Pro), each with a full case file
- **Toolkit, origin story and contact**

## Tech

Plain HTML, CSS and JavaScript, with no framework and no build step.

- Web Audio API (`AnalyserNode`) drives CSS custom properties (`--bass`, `--mid`, `--treble`, `--hit`) that the styles react to
- Project cards and case files are rendered from [`projects-data.js`](projects-data.js)
- Cover art for projects without screenshots is hand-written SVG in [`assets/projects/`](assets/projects)

## Run locally

```sh
python -m http.server 5500
# open http://localhost:5500
```

Serve it over HTTP rather than opening `index.html` directly: browsers block audio analysis for `file://` pages.

## Deploy

Hosted on Cloudflare Workers as a static site. [`wrangler.jsonc`](wrangler.jsonc) serves the repo folder as-is (no build step), and [`.assetsignore`](.assetsignore) keeps the README, tooling and config out of the published site.

```sh
npx wrangler deploy
```

## Music

"Paper Skies" (`assets/audio/paper-skies.mp3`) is an original piece made for this site: gentle piano arpeggios, a string pad, celesta sparkles and an airy lead over soft drums, in a cinematic anime-film mood (78 BPM, D major). It is synthesized entirely in code by [`tools/compose-track.py`](tools/compose-track.py) (NumPy + SciPy), so there are no samples and no third-party rights. To regenerate it:

```sh
python tools/compose-track.py paper-skies.wav
ffmpeg -i paper-skies.wav -b:a 160k assets/audio/paper-skies.mp3
```

## Edit the projects

Add or change an entry in `projects-data.js`. The grid, the case-file view and the prev/next navigation all update from it.
