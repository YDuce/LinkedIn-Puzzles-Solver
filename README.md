# LinkedIn Puzzles Solver

A Chrome extension that solves LinkedIn's puzzles as soon as the board appears. Patches and Zip work today.
Mini Sudoku, Sumbreak, Tango and Wend have a place in it but are not built yet.

## Install

1. Open `chrome://extensions` and turn on **Developer mode** (top right).
2. Click **Load unpacked** and pick the `extension` folder.
3. Open <https://www.linkedin.com/games/zip/>. The puzzle solves itself.

The toolbar button lists the games, each with its own on/off switch. They start on.
Click a game's name for its settings.

LinkedIn counts whole seconds, and a time of 0 may not save. So the Zip solver fills the board right away but
holds the last move until the clock shows 1 second. Zip's settings let you pick a longer time.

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

Patches lists every rectangle each clue allows, then takes the empty cell that the fewest of them can cover,
tries those, and drops whatever overlaps. It remembers which covered areas failed so it never repeats one.

## Solve a board without the browser

```
node solve.js zip boards/zip/654.txt
```

In a Zip board each cell is 3 characters wide. `.` is an empty cell, `|` is a wall to the right, and `---` on
the line below is a wall underneath. `boards/zip/654.txt` is a real LinkedIn board to copy from.

In a Patches board the cells are separated by spaces and `.` is an empty cell. A clue is its number, if it has
one, then its shape: `s` square, `w` wide, `t` tall, `a` any. So `5w` is a wide patch of 5 cells and `t` is a tall
patch of any size. `boards/patches/289.txt` is a real LinkedIn board to copy from.

## Test

```
npm test
```
