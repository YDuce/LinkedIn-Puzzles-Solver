# LinkedIn Puzzles Solver

A Chrome extension that solves LinkedIn's Zip puzzle as soon as the board appears.

## Install

1. Open `chrome://extensions` and turn on **Developer mode** (top right).
2. Click **Load unpacked** and pick the `extension` folder.
3. Open <https://www.linkedin.com/games/zip/>. The puzzle solves itself.

## Settings

Click the toolbar button to open the panel.

- **Solve when I open Zip** solves the board as soon as you open it. It starts on.
- **Finish in** sets the finish time, from 1 to 60 seconds. LinkedIn counts whole seconds and can't save a time of 0.
- **Play daily at** plays Zip once a day in a background tab, even if the first switch is off. It starts off.

The daily game needs Chrome running and you signed in to LinkedIn. If Chrome is closed or the computer is asleep
at that time, it plays when they are back. The tab closes when the game is done. If something goes wrong, the tab
stays open and the panel says what happened.

**LinkedIn lets you play once a day, so turn both switches off on days you want to play yourself.**
LinkedIn's rules also ban automation tools, so using this on your account is at your own risk.

## How it works

- `extension/page.js` reads the numbers and walls from the page, then plays the answer with arrow keys.
- `extension/solver.js` holds the rules and the search. It walks forward one cell at a time and steps back
  when an empty cell has no way in or out, when part of the board is cut off, or when the next number
  can't be reached. It stops at the first full path.
- `extension/clear-stuck-game.js` removes a game LinkedIn could not save because it finished in 0 seconds.
- `extension/popup.html` and `extension/popup.js` are the settings panel.
- `extension/background.js` runs the daily game.

## Solve a board without the browser

```
node solve.js boards/654.txt
```

Each cell is 3 characters wide. `.` is an empty cell, `|` is a wall to the right, and `---` on the line
below is a wall underneath. `boards/654.txt` is a real LinkedIn board to copy from.

## Test

```
npm test
```
