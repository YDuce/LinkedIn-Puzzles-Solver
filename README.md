# LinkedIn Puzzles Solver

A Chrome extension that solves LinkedIn's puzzles as soon as the board appears. Tango and Zip work today.
Mini Sudoku, Patches, Sumbreak and Wend have a place in it but are not built yet.

## Install

1. Open `chrome://extensions` and turn on **Developer mode** (top right).
2. Click **Load unpacked** and pick the `extension` folder.
3. Open <https://www.linkedin.com/games/zip/>. The puzzle solves itself.

The toolbar button lists the games, each with its own on/off switch. They start on.
Click a game's name for its settings.

LinkedIn counts whole seconds, and a time of 0 may not save. So the solver fills the board right away but
holds the last move until the clock shows 1 second. Each game's settings let you pick a longer time.

You can also solve a board ahead: type it into the box in the game's settings. The answer is saved and played
when that board appears.

**LinkedIn lets you play once a day, so turn it off on days you want to play yourself.**
LinkedIn's rules also ban automation tools, so using this on your account is at your own risk.

## How it works

- `extension/games/` has a folder per game: `solver.js` holds the rules and the search, and `page.js` reads
  the board and plays the answer. [How a game plugs in](extension/games/README.md) says what each must provide.
- `extension/run.js` watches the page and runs the game whose board appears.
- `extension/page-tools.js` has the key presses, clicks and clock that games share.
- `extension/popup.js` is the list of games and their settings.
- `extension/clear-stuck-game.js` removes a game LinkedIn could not save because it finished in 0 seconds.

Zip's search walks forward one cell at a time and steps back when an empty cell has no way in or out, when
part of the board is cut off, or when the next number can't be reached. It stops at the first full path.

Tango's search goes row by row. Each row takes one of the 14 legal fillings that fits its symbols and signs,
and it steps back when a filling breaks a rule with the rows above. `node compare/tango.js` times it against
three other ways on the same boards.

## Solve a board without the browser

```
node solve.js zip boards/zip/654.txt
```

In a Zip board each cell is 3 characters wide. `.` is an empty cell, `|` is a wall to the right, and `---` on
the line below is a wall underneath. `boards/zip/654.txt` is a real LinkedIn board to copy from.

In a Tango board each cell is 3 characters wide too. `S` is a sun, `M` is a moon and `.` is empty. `=` or `x`
goes right after a cell or on the line below it. `boards/tango/815.txt` is a real LinkedIn board to copy from.

## Test

```
npm test
```
