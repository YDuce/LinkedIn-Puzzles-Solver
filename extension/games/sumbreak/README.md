# Sumbreak

Merge the tiles until one is left.

**How it solves:** merges only make numbers bigger, so the smallest number has to merge with something already
beside it. The search only tries those merges, and steps back when the tiles split into two groups.

**How it plays:** the board is hidden for the few milliseconds the merges take, because LinkedIn adds a 100 ms
wait per merge while it is visible.

## Typing a board

Type one line per row, with spaces between tiles: `5`, `+3`, `x2`, or `.` for an empty cell. There are boards to
copy from in `boards/sumbreak/`.
