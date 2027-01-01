# LinkedIn Puzzles Solver

A Chrome extension that solves LinkedIn's puzzles as soon as the board appears: Crossclimb, Mini Sudoku, Patches,
Pinpoint, Queens, Sumbreak, Tango, Wend and Zip. It can also play them by itself once a day.

## Install

1. Open `chrome://extensions` and turn on **Developer mode** (top right).
2. Click **Load unpacked** and pick the `extension` folder.
3. Open <https://www.linkedin.com/games/zip/>. The puzzle solves itself.

While a game is being solved it ignores your mouse and keyboard, so a mouse left over the board can't get in the
way. The rest of the page and your computer work as usual, and you get the game back as soon as it is done.

## Settings

Click the toolbar button for the list of games. Each has an on/off switch, and they start on.
Click a game's name for its settings:

- **Solve when I open it** solves the board as soon as you open the game. It is the same switch as in the list.
- **Finish in** sets the finish time, from 1 to 60 seconds. It starts at 2, because LinkedIn refused to save some games
  at 1. Pinpoint has no clock, so it starts at 1.
- **Play daily at** plays the game once a day in a background tab, even if its switch is off. It starts off.
- **Solve a board ahead of time** takes a board you type in. The answer is saved and played when that board appears.

**Play all daily at**, under the list of games, sets one time for every game that is switched on. To leave a game
out, click it and turn off its own **Play daily at**. Games that are due together play one after another.

The daily game needs Chrome running and you signed in to LinkedIn. If Chrome is closed or the computer is asleep
at that time, it plays when they are back. The tab closes when the game is done. If something goes wrong, the tab
stays open and the settings say what happened.

**LinkedIn lets you play once a day, so turn a game and its daily time off on days you want to play yourself.**
LinkedIn's rules also ban automation tools, so using this on your account is at your own risk.

## The games

Each game has its own page. It says how the game is solved and how to type in a board.

- [Crossclimb](extension/games/crossclimb/README.md)
- [Mini Sudoku](extension/games/mini-sudoku/README.md)
- [Patches](extension/games/patches/README.md)
- [Pinpoint](extension/games/pinpoint/README.md)
- [Queens](extension/games/queens/README.md)
- [Sumbreak](extension/games/sumbreak/README.md)
- [Tango](extension/games/tango/README.md)
- [Wend](extension/games/wend/README.md)
- [Zip](extension/games/zip/README.md)

## Solve a board without the browser

```
node solve.js zip boards/zip/654.txt
```

## What is where

- `extension/` is what Chrome loads.
  - `games/` has a folder per game: `solver.js` finds the answer and `page.js` reads the board and plays it.
    [How a game plugs in](extension/games/README.md) explains how to add one.
  - `run.js` watches the page and runs the game whose board appears.
  - `page-tools.js` has the key presses, clicks and clock that games share.
  - `block-input.js` keeps your mouse and keyboard off a game while it is being solved.
  - `clear-stuck-game.js` clears a game that LinkedIn failed to save, so it can be played again.
  - `popup.html` and `popup.js` are the settings panel.
  - `background.js`, `daily.js` and `background-tab.js` play the daily games. `background.js` also gives the
    solver to LinkedIn tabs that were already open when the extension was reloaded.
- `boards/` has saved boards for each game.
- `test/` has the tests, and `random-boards/` makes random boards for them.
- `compare/` has the speed tests, which time each solver against other ways of solving.

## Test

```
npm test
```
