# התרופה האחרונה · The Last Cure

2D top-down zombie survival game for the browser (Phaser 3 + TypeScript + Vite). The UI is in Hebrew, right-to-left.

- Design and stages: [PLAN.md](PLAN.md)
- What's done and what's next: [PROGRESS.md](PROGRESS.md)
- QA reports: `docs/qa/reports/`

## Requirements
Node.js **24 LTS** (recommended; see `.nvmrc`) or 22.13+. Node 20 and odd-numbered releases are not supported by the toolchain (Vite 8, Vitest 5, ESLint 10). npm 10+.

## Commands
| Command | What it does |
|---|---|
| `npm install` | install dependencies |
| `npx playwright install chromium` | one-time: download the browser used by e2e tests |
| `npm run dev` | dev server at http://localhost:5173 (debug tools on) |
| `npm run build` | type-check + production build into `dist/` |
| `npm run preview` | serve the production build at http://localhost:4173 |
| `npm run typecheck` | TypeScript only |
| `npm run lint` | ESLint |
| `npm test` | unit tests (Vitest) |
| `npm run test:e2e` | browser smoke tests (Playwright; builds and serves automatically) |
| `npm run check` | everything above in sequence |

## URL parameters (for QA)
| Param | Example | Effect |
|---|---|---|
| `seed` | `?seed=12345` | fixes the RNG seed (numbers or any text). Same seed → same run. |
| `debug` | `?debug=1` | enables the debug panel and `window.__tlc` in a production build (always on in `npm run dev`) |
| `day`, `hour` | `?day=3&hour=6` | start time (default Day 1, 18:00) |
| `lang` | `?lang=en` | English strings, dev/debug only (default Hebrew) |

## Debug tools
- **Debug panel**: press the <kbd>`</kbd> key (Backquote; uses the physical key, so it also works with a Hebrew keyboard layout). It has pause/resume, speed ×1/×10/×60, jump to day/hour, and set seed (reloads).
- **Console API** `window.__tlc`: `ready()`, `seed()`, `locale()`, `time()`, `pause()`, `resume()`, `setSpeed(x)`, `jumpTo({day, hour, minute})`, `advanceMinutes(m)`, `rngSample(label, n)`.

## Time scale
1 in-game hour = 2 real minutes. The prologue (90 in-game min) and the first night are compressed; see `src/core/config.ts`.

## Font
Pixel font: a Latin+Hebrew subset of GNU Unifont 18.0.02, under GPLv2+ with the Font Embedding Exception. See `public/assets/fonts/LICENSE-unifont.txt`.
