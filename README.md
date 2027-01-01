# LinkedIn Puzzles Solver

A Chrome extension that solves LinkedIn's puzzles as soon as the board appears. Zip works today.
Mini Sudoku, Patches, Sumbreak, Tango and Wend have a place in it but are not built yet.

## Install

1. Open `chrome://extensions` and turn on **Developer mode** (top right).
2. Click **Load unpacked** and pick the `extension` folder.
3. Open <https://www.linkedin.com/games/zip/>. The puzzle solves itself.

## Settings

Click the toolbar button for the list of games. Each has an on/off switch, and they start on.
Click a game's name for its settings:

- **Solve when I open it** solves the board as soon as you open the game. It is the same switch as in the list.
- **Finish in** sets the finish time, from 1 to 60 seconds. LinkedIn counts whole seconds and can't save a time of 0.
- **Play daily at** plays the game once a day in a background tab, even if its switch is off. It starts off.
- **Solve a board ahead of time** takes a board you type in. The answer is saved and played when that board appears.

The daily game needs Chrome running and you signed in to LinkedIn. If Chrome is closed or the computer is asleep
at that time, it plays when they are back. The tab closes when the game is done. If something goes wrong, the tab
stays open and the settings say what happened.

**LinkedIn lets you play once a day, so turn a game and its daily time off on days you want to play yourself.**
LinkedIn's rules also ban automation tools, so using this on your account is at your own risk.

## How it works

- `extension/games/` has a folder per game: `solver.js` holds the rules and the search, and `page.js` reads
  the board and plays the answer. [How a game plugs in](extension/games/README.md) says what each must provide.
- `extension/run.js` watches the page and runs the game whose board appears.
- `extension/page-tools.js` has the key presses, clicks and clock that games share.
- `extension/popup.js` is the list of games and their settings.
- `extension/background.js` and `extension/daily.js` play the daily game.
- `extension/clear-stuck-game.js` removes a game LinkedIn could not save because it finished in 0 seconds.

Zip's search walks forward one cell at a time and steps back when an empty cell has no way in or out, when
part of the board is cut off, or when the next number can't be reached. It stops at the first full path.

## Solve a board without the browser

```
node solve.js zip boards/zip/654.txt
```

In a Zip board each cell is 3 characters wide. `.` is an empty cell, `|` is a wall to the right, and `---` on
the line below is a wall underneath. `boards/zip/654.txt` is a real LinkedIn board to copy from.

## Test

```
npm test
```
