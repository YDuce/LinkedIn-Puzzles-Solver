# Queens

Place one queen in every row, column and color, with no two touching.

**How it solves:** it places one color's queen at a time, smallest color first, and steps back when a color has
no cell left. It was the fastest of five methods timed on the same boards.

## Typing a board

Each cell is one letter, and cells of the same color have the same letter. Spaces are ignored. Copy from
`boards/queens/975.txt`, a real LinkedIn board.
