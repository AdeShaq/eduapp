# Attenda brand

One idea: **the line that moved**. The bar across the A is a class. When the class moves, the bar moves.

| Where | What |
| --- | --- |
| `attenda-guidelines.pdf`, `pages/` | The guidelines book, 20 pages, as a PDF and as pictures |
| `logo/` | SVG files. `logo` is the mark with the name, `mark` is the A alone, `mark-moved` is for news. Each comes on light, on dark, black and white |
| `mockups/` | Sign, hall screen, notice board, phone, desk sign, stickers, mug and book |
| `brand.js` | Every value: mark, colours, type, voice. Change it here and rebuild |
| `guidelines.js`, `scenes.js`, `pattern.js` | The pages, the rendered objects and the timetable pattern |
| `icons.mjs` | Draws the app's icon files |

## Rules worth remembering

- Orange marks only what is new or has moved. Words are never orange, and words on orange are black.
- Say what changed, then where to be. Never blame anyone.

## Render again

```bash
bash build.sh                                                   # logos, mockups, pages, PDF
NODE_PATH=$(npm root -g) node icons.mjs ../assets/images        # app icons, needs Playwright
```

It needs Node 22, Chrome and ffmpeg.

## Pictures, codes and licences

- The mockups are computer renders, not photographs. **No image here is AI-generated.**
- The lecturer, courses, rooms and dates are made up. The QR code holds the app's real link format with the example code H4KX9P, which joins no real course.
- Barlow and Barlow Condensed: SIL Open Font License. three.js: MIT. The licences are in `assets/`.
- Colours are for screens. Ask a printer for a proof first.
