# LinkedIn Puzzles Solver

A Chrome extension that solves LinkedIn's puzzles.

## Install

1. Open `chrome://extensions` and turn on **Developer mode** (top right).
2. Click **Load unpacked** and pick the `extension` folder.
3. Open a [LinkedIn game](https://www.linkedin.com/games/). It solves itself.

After an update, click the reload arrow on the extension's card.

## Settings

Click the toolbar button, then a game's name.

- **Solve when I open it**: on or off.
- **Finish in**: 1 to 60 seconds. Signed in, LinkedIn won't save a 1, so most start at 2.
- **Play daily at**: plays once a day in its own window, even if the switch above is off. Covering that window makes the games slower.
- **Solve a board ahead of time**: type in a board, and its answer is played when that board appears.

**Play all daily at**, under the list of games, sets one time for every game that is on.

Daily games need Chrome running and you signed in to LinkedIn. A missed game plays when Chrome is back. If one
fails, its tab stays open and the settings say why.

**You get one try a day, so turn a game off if you want to play it yourself.**
LinkedIn bans automation tools. Use this at your own risk.

## Games

How each one is solved, and how to type in a board:
[Crossclimb](extension/games/crossclimb/README.md),
[Mini Sudoku](extension/games/mini-sudoku/README.md),
[Patches](extension/games/patches/README.md),
[Pinpoint](extension/games/pinpoint/README.md),
[Queens](extension/games/queens/README.md),
[Sumbreak](extension/games/sumbreak/README.md),
[Tango](extension/games/tango/README.md),
[Wend](extension/games/wend/README.md),
[Zip](extension/games/zip/README.md).

## Code

- `extension/`: what Chrome loads. [How to add a game](extension/games/README.md).
- `boards/`: saved boards.
- `test/`: tests. Run `npm test`.
- `random-boards/`: makes boards for the tests.
- `compare/`: speed tests.

Solve a board without the browser: `node solve.js zip boards/zip/654.txt`
