# How a game plugs in

Each game is a folder here with two code files. Both call `Games.add("<id>", { ... })`, and the parts are joined.
List both files of a new game in the first list in `manifest.json`. The games that are here are already listed.
A game shows up in the popup, with its switch and settings, once it has `findBoard`. `zip` is the example.

Loading a file must only define things. Don't touch `document`, `chrome` or `PageTools` outside a function,
because the same files also load in the popup, the background worker and Node. Wrap each file in `(() => { ... })()`.

The id is the game's name in its LinkedIn address, like `zip` in `/games/zip/`. A game only runs at its own
address, including inside a frame such as `/games/view/mini-sudoku/desktop`, so it never sees another game's board.

You choose what a board and an answer look like. Both must be plain JSON data, because answers are saved.

## solver.js: the rules, no page

- `name`: shown in the popup, like `"Zip"`.
- `settings`: a list, drawn by the popup. Each is a number, `{ key, label, default, min, max, unit }`, or a list
  to pick from, `{ key, label, default, choices: [[value, text], ...] }`. Use the ready-made `Games.finishAt` for
  the lowest finish time. The keys `on`, `ahead`, `daily`, `nextPlay` and `lastGame` are taken.
- `solve(board)`: returns the answer, or `null` if there is none. It may return a promise.
- `isSolved(board, answer)`: checks the answer against the rules without trusting `solve`. It must return
  `false`, not fail, for an answer to a different board, because that is how a saved answer is matched.
- `parseBoard(text)`: turns a typed board into the same board that `readBoard` gives.
- `formatAnswer(board, answer)`: the answer as text.
- `linkedInNumber`: optional. LinkedIn's number for the game, from the `play:gameState:(member,6,654)` key in
  the page's `localStorage` (6 is Zip). With it, a game that failed to save is cleared on the next visit. Leave it out unless you saw it.

## page.js: reading and playing

- `findBoard()`: returns the board's element, or `null` if this game's board is not on the page or not
  ready. It runs on every page change, so keep it to a quick `querySelector`. Each element is solved once.
- `readBoard(element)`: returns the board, or `null` if it is already solved. It may return a promise.
- `play(element, board, answer, settings)`: makes the moves. Returns a promise of `true`, or `false` if the
  page stopped accepting them. `settings` holds the chosen values, like `{ finishAt: 1 }`. Before the last move,
  `await PageTools.waitForClock(settings.finishAt)`, because LinkedIn can't save a time of 0. If the game's clock
  can be missing from the page, call `const waitUntil = PageTools.startClock()` when the game starts, and
  `await waitUntil(settings.finishAt)` before the last move instead. Don't measure the time passed: LinkedIn
  counts timer ticks, which run late on a busy page, and the game could be saved as 0.

`PageTools` (in `page-tools.js`) has `waitFor(check, ms)`, `press(element, key, keyCode)`, `click(element)`,
`clockSeconds()`, `waitForClock(seconds)` and `startClock()`. Don't write your own loop that checks nonstop: it holds
back LinkedIn's clock, and the game is saved with a shorter time than it took.

## The daily game

Every game gets "Play daily at" in the popup, with nothing to add. `background.js` opens the game's address in a
window of its own, one game at a time. `daily.js` runs in the page and its frames. It clicks "Start game" until
`findBoard` finds a board, then waits for the results. So `findBoard` must return `null` on the start screen,
unless `play` presses the start button itself, as Mini Sudoku does.

## Solving a board ahead

`Games.solveAhead("<id>", board)` takes text or a board object, solves it and saves the answer. When a board
that answer fits appears on LinkedIn, it is played without solving again. The popup's board box calls this.
It works in the popup and the extension's page scripts. In Node, use `node solve.js <id> <file>`.

## Everything else a game has

- `README.md` in its folder: how it is solved, and how to type in a board. Link it from the main README.
- `test/<id>.test.js`: its tests, starting from `require("../load.js")["<id>"]`.
- `boards/<id>/`: real boards, as text.
- `random-boards/<id>.js`: optional, makes random boards for the tests and the speed test.
- `compare/<id>.js`: optional, a speed test against other ways of solving.
