# Mini Sudoku

Fill the 6x6 board so that no number repeats in a row, column or box.

**How it solves:** it tries the numbers that fit in each empty cell, in order, and steps back when none do.

**How it plays:** the board is on the page before you press "Solve now", so it is solved first. Then the solver
presses the button and fills every cell but the last at once.

**Speed test:** `node compare/mini-sudoku.js` times it against four other methods.

## Typing a board

Type the 36 cells in order, with `.` for an empty cell. Copy from `boards/mini-sudoku/507.txt`.
