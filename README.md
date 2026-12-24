# Tetris PWA

A zero-dependency, offline-capable Progressive Web App for playing Tetris, built with vanilla HTML, CSS, and ES-module JavaScript.

## Features

- Classic 10×20 board with all 7 tetrominoes and **SRS rotation + wall kicks**
- **7-bag randomizer** for fair piece distribution
- **Ghost piece** drop preview, **Hold** slot, and 3-piece **Next** queue
- Guideline scoring (100 / 300 / 500 / 800 × level), soft & hard drop bonuses, level speed-up every 10 lines
- Local **high score** persistence (`localStorage`)
- **Pause** overlay, line-clear flash animation (`prefers-reduced-motion` aware), and instant restart
- **Keyboard** and **mobile touch** controls (buttons + swipe gestures on the board)
- **Installable PWA** with versioned cache-first Service Worker for full offline play

## Controls

| Action | Keyboard | Touch |
| --- | --- | --- |
| Move Left / Right | `←` / `→` or `A` / `D` | Left / Right buttons or swipe |
| Rotate CW | `↑` or `X` | Rotate CW button or tap board |
| Rotate CCW | `Z` | Rotate CCW button |
| Soft Drop | `↓` or `S` | Down button or swipe down |
| Hard Drop | `Space` | Drop button |
| Hold Piece | `C` or `Shift` | Hold button |
| Pause / Resume | `P` or `Escape` | Pause button |

## Run Locally

```bash
cd tetris-pwa
npm run serve
```

Then open `http://localhost:8080` in your browser. Service workers work on `localhost` and HTTPS origins, so you can test offline mode and install the app directly.

## Tests

```bash
npm test
```

## Regenerate Icons

The PNG icons in `icons/` are generated using only Node's built-in `zlib` module:

```bash
npm run icons
```
