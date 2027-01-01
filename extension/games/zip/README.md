# Zip

Draw one path through every cell, hitting the numbers in order and never crossing a wall.

**How it solves:** it walks forward one cell at a time. It steps back when an empty cell has no way in or out,
when part of the board is cut off, or when the next number can't be reached. It stops at the first full path.

**How it plays:** each straight line is drawn with one click.

**Speed test:** `node compare/zip.js` times it against four other ways on the same boards.

## Typing a board

Each cell is 3 characters wide. `.` is an empty cell, `|` is a wall to the right, and `---` on the line below is
a wall underneath. Copy from `boards/zip/654.txt`, a real LinkedIn board.
