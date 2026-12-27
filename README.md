# Tetris PWA

A zero-dependency, offline-capable Progressive Web App for playing classic **Tetris** and **Block Blast**, built with vanilla HTML, CSS, and ES-module JavaScript.

## Features

### Game Modes
- Switch seamlessly between **Tetris** and **Block Blast** via the mode switcher below the top bar
- Both game states stay preserved in memory while switching (Tetris pauses automatically when you leave it)
- The last selected mode is remembered in `localStorage`

### Tetris
- Classic 10×20 board with all 7 tetrominoes and **SRS rotation + wall kicks**
- **7-bag randomizer** for fair piece distribution
- **Ghost piece** drop preview, **Hold** slot, and 3-piece **Next** queue
- Guideline scoring (100 / 300 / 500 / 800 × level), soft & hard drop bonuses, level speed-up every 10 lines
- Local **high score** persistence (`localStorage`)
- **Pause** overlay, line-clear flash animation (`prefers-reduced-motion` aware), and instant restart

### Block Blast
- 8×8 grid with 3-piece tray refills (no rotation) and guaranteed playable piece when space allows
- Simultaneous row & column clears with placement and clear previews
- Scoring: 1 pt per placed cell, `10 × n × (n + 1) / 2 × combo` for `n` cleared lines, +300 all-clear bonus
- Combo increments on clearing moves and resets after 3 non-clearing moves
- Drag-and-drop (with lift offset on touch) and full keyboard support
- Separate **high score** persistence (`localStorage`)

### PWA & Controls
- **Keyboard** and **mobile touch** controls
- **Installable PWA** with versioned cache-first Service Worker for full offline play

## Controls

### Tetris
| Action | Keyboard | Touch |
| --- | --- | --- |
| Move Left / Right | `←` / `→` or `A` / `D` | Left / Right buttons or swipe |
| Rotate CW | `↑` or `X` | Rotate CW button or tap board |
| Rotate CCW | `Z` | Rotate CCW button |
| Soft Drop | `↓` or `S` | Down button or swipe down |
| Hard Drop | `Space` | Drop button |
| Hold Piece | `C` or `Shift` | Hold button |
| Pause / Resume | `P` or `Escape` | Pause button |

### Block Blast
| Action | Keyboard | Touch / Mouse |
| --- | --- | --- |
| Select piece | `1` / `2` / `3` | Press & hold piece in tray |
| Move / aim | `←` / `→` / `↑` / `↓` or `WASD` | Drag piece over 8×8 grid |
| Place piece | `Space` or `Enter` | Release on valid cells |
| Deselect | `Escape` | Release off-board / invalid |
| Restart (Game Over) | `R` | Restart / Play Again button |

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
