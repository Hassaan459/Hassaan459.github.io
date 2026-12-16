# Hassaan Tariq: portfolio

A static site (HTML, CSS and plain JavaScript, no build step) that shows two projects:

- **FixForFlex**, a browser extension for FAST-NUCES's FLEX student portal, with a before/after slider and a working grade planner.
- **AllClear**, a blind-zone warning system for reversing cameras, with the processed footage, the full 38-second demo and an interactive "is it in the car's path?" diagram.

## Run it locally

Open `index.html` in a browser, or serve the folder:

```
python -m http.server 8000
```

then go to http://localhost:8000.

## Files

- `index.html`: the page
- `styles.css`: all styles
- `main.js`: before/after slider, grade planner, AllClear diagram and demo player
- `assets/`: font (Schibsted Grotesk, SIL Open Font License), screenshots, photo and videos

## Publishing

Any static host works: GitHub Pages, Netlify, Vercel or Cloudflare Pages. Point it at the repository root.
