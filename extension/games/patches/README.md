# Patches

Cover the board with rectangles, one for each clue, that match the clue's size and shape.

**How it solves:** it lists every rectangle each clue allows. Then it takes the empty cell that the fewest of
them can cover, and tries those.

**Speed test:** `node compare/patches.js` times it against other ways on the same boards.

## Typing a board

Cells are separated by spaces, and `.` is an empty cell. A clue is its number, if it has one, then its shape: `s`
square, `w` wide, `t` tall, `a` any. So `5w` is a wide patch of 5 cells, and `t` is a tall patch of any size. Copy
from `boards/patches/289.txt`, a real LinkedIn board.
