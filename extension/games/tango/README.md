# Tango

Fill the board with suns and moons: equal numbers in every row and column, and never three in a row. `=` means
two cells match, and `x` means they differ.

**How it solves:** it goes row by row. Each row takes one of the 14 legal fillings that fits its symbols and
signs, and it steps back when a filling breaks a rule with the rows above.

**Speed test:** `node compare/tango.js` times it against three other ways on the same boards.

## Typing a board

Each cell is 3 characters wide. `S` is a sun, `M` is a moon and `.` is empty. `=` or `x` goes right after a cell
or on the line below it. Copy from `boards/tango/815.txt`, a real LinkedIn board.
