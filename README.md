# Hassaan Tariq: portfolio

A static site (HTML, CSS and plain JavaScript, no build step).

- `index.html`: home. Name, photo, selected work with a cursor preview, about, contact.
- `projects.html`: a rotating 3D ring of projects. Drag to spin, hover to pause, arrow keys, click to open.
- `fixforflex.html`: the old FLEX page shatters into FixForFlex as you scroll, then a working grade planner.
- `allclear.html`: the detection footage grows to full screen, then the alert levels, a draggable path diagram and the full demo.
- `typetracker.html`: app screenshots stack as you scroll.

## Live user count

`data/stats.json` holds FixForFlex's user numbers. `.github/workflows/update-stats.yml` runs `scripts/update-stats.mjs` every day at 06:00 Pakistan time: it reads the Chrome Web Store listing and the Firefox Add-ons API, keeps the last good numbers if a source fails, and commits the file. The site shows Chrome users plus Firefox installs, rounded down to the nearest ten (for example "160+"). Run it by hand from the Actions tab with "Run workflow".

## Run it locally

```
python -m http.server 8000
```

then open http://localhost:8000. (Opening the files directly works too, but the live user count needs a server.)

## Assets

Font: Schibsted Grotesk (SIL Open Font License). Screenshots in `assets/img` have names and photos replaced; TypeTracker screenshots use sample data.
