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
- **Finish in** sets the finish time, from 1 to 60 seconds. LinkedIn counts whole seconds and can't save a time of 0.
- **Play daily at** plays the game once a day in a background tab, even if its switch is off. It starts off.
- **Solve a board ahead of time** takes a board you type in. The answer is saved and played when that board appears.

**Play all daily at**, under the list of games, sets one time for every game that is switched on. To leave a game
out, click it and turn off its own **Play daily at**. Games that are due together play one after another.

The daily game needs Chrome running and you signed in to LinkedIn. If Chrome is closed or the computer is asleep
at that time, it plays when they are back. The tab closes when the game is done. If something goes wrong, the tab
stays open and the settings say what happened.

**LinkedIn lets you play once a day, so turn a game and its daily time off on days you want to play yourself.**
LinkedIn's rules also ban automation tools, so using this on your account is at your own risk.

## How it works

- `extension/games/` has a folder per game: `solver.js` holds the rules and the search, and `page.js` reads
  the board and plays the answer. [How a game plugs in](extension/games/README.md) says what each must provide.
- `extension/run.js` watches the page and runs the game whose board appears.
- `extension/block-input.js` keeps your mouse and keyboard off the game while it is being solved.
- `extension/page-tools.js` has the key presses, clicks and clock that games share.
- `extension/popup.js` is the list of games and their settings.
- `extension/background.js` and `extension/daily.js` play the daily game. `extension/background-tab.js` lets a
  game finish in a tab Chrome isn't drawing.
- `extension/background.js` also gives the solver to LinkedIn tabs that were already open when the extension was
  installed or reloaded, as Chrome only does that for pages loaded later.
- `extension/clear-stuck-game.js` removes the board and time LinkedIn keeps in the browser for games that are on, so a game that failed to save can be played again.

Zip's search walks forward one cell at a time and steps back when an empty cell has no way in or out, when
part of the board is cut off, or when the next number can't be reached. It stops at the first full path.
`node compare/zip.js` times it against four other ways on the same boards. Each straight line is drawn with one click.

Queens' search places one color's queen at a time, smallest color first, and steps back when a color has no
cell left. It was the fastest of five methods timed on the same boards.

Tango's search goes row by row. Each row takes one of the 14 legal fillings that fits its symbols and signs,
and it steps back when a filling breaks a rule with the rows above. `node compare/tango.js` times it against
three other ways on the same boards.

Mini Sudoku's search tries the numbers that fit in each empty cell, in order, and steps back when none do.
`node bench/mini-sudoku.js` times it against four other methods. The board is on the page before you press
"Solve now", so it is solved first, then the solver presses the button and fills every cell but the last at once.

Patches lists every rectangle each clue allows, then takes the empty cell that the fewest of them can cover and
tries those. `node bench/patches.js` times this against other ways of solving the same boards.

Sumbreak's merges only make numbers bigger, so the smallest number has to merge with something already beside
it. The search only tries those merges, and steps back when the tiles split into two groups. The board is hidden
for the few milliseconds the merges take, because LinkedIn adds a 100 ms wait per merge while it is visible.

LinkedIn sends Wend's hidden words with the letters, and `games/wend/page-data.js` reads them from the page. If
they are missing or don't fit the board, the solver searches for them. The search first drops every word the board has no letters for, then finds each way to trace the rest. It
fills the cell with the fewest words through it first, and keeps the set with the most common words. If
LinkedIn refuses a word, it keeps the accepted ones and looks for others. `games/wend/words.txt` is the word list.

LinkedIn sends Crossclimb's words to your browser together with the clues, so nothing is guessed or looked up
on another site. The solver reads those words, types each one next to its clue and puts them in order.

Pinpoint has nothing to search. LinkedIn sends the accepted answers to the browser along with the clues, so the
solver asks LinkedIn for today's game the same way the page does, and types the first answer. It uses no other
site. The answer is ready before you press Start, and is sent after 1 second, or the longer time you pick.
If LinkedIn ever stops sending the answers, you can type a board into Pinpoint's settings: the clues, one per
line, then `Answer: Things you can throw`.

## Solve a board without the browser

```
node solve.js zip boards/zip/654.txt
```

In a Zip board each cell is 3 characters wide. `.` is an empty cell, `|` is a wall to the right, and `---` on
the line below is a wall underneath. `boards/zip/654.txt` is a real LinkedIn board to copy from.

In a Queens board each cell is one letter, and cells of the same color have the same letter. Spaces are ignored.
`boards/queens/975.txt` is a real LinkedIn board to copy from.

In a Tango board each cell is 3 characters wide too. `S` is a sun, `M` is a moon and `.` is empty. `=` or `x`
goes right after a cell or on the line below it. `boards/tango/815.txt` is a real LinkedIn board to copy from.

A Mini Sudoku board is 36 cells in order, with `.` for an empty cell, like `boards/mini-sudoku/507.txt`.

In a Patches board the cells are separated by spaces and `.` is an empty cell. A clue is its number, if it has
one, then its shape: `s` square, `w` wide, `t` tall, `a` any. So `5w` is a wide patch of 5 cells and `t` is a tall
patch of any size. `boards/patches/289.txt` is a real LinkedIn board to copy from.

A Sumbreak board has one line per row, with spaces between tiles: `5`, `+3`, `x2`, or `.` for an empty cell.

In a Wend board each row is a line of letters with `.` for a grey cell, and the last line is the word lengths.
`boards/wend/206.txt` is one to copy from. The boards other than 206 come from
[AWA Games' archive](https://awa.games/linkedin-games/wend/).

A Crossclimb board is one word per line: the top word, the middle words in any order, then the bottom word.

## Test

```
npm test
```
