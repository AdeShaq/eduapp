# Brand

Built on one idea: **the line that moved**. The E is a day of classes, and the bar is a class that has just moved.

The name is not settled. It lives only in `brand.js`, so nothing here prints one yet.

| Where | What |
| --- | --- |
| `brand.js` | Every value: mark, colours, type, voice |
| `logo/` | The mark as SVG, on light, on dark, black and white. `mark` is the logo and matches the app icon. `mark-moved` is for news. `mark-small` is for 24 px and under |
| `pattern.js` | The timetable pattern |
| `scenes.js`, `mockup.js` | Rendered objects |
| `system.html` | The overview page |
| `preview/` | Rendered pictures |

## Rules

- Orange marks what is new or has moved, once per layout. It is too weak against the blue or the light grey for text, so type on orange is black.
- The app icon stays as it is.

## Render again

Run these inside `brand/`. They need Node 22, Chrome, ffmpeg and Playwright.

```bash
node export.mjs
node render.mjs still mockups.html --at 0,1 --size 1200x1000 --scale 1.5 --out preview/mockups
NODE_PATH=$(npm root -g) node system.mjs
```

## Licences

Barlow and Barlow Condensed: SIL Open Font License. three.js: MIT. Both licences are in `assets/`.
The pictures are computer renders, not photographs, and none is AI-generated. Class names and rooms are examples.
