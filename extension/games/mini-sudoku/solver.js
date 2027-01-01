// The rules of Mini Sudoku, and a search that fills the board.
//
// A board is a list of 36 numbers, left to right, top to bottom. 0 means an empty cell.
// Every row, column and region (2 rows by 3 columns) must hold 1 to 6 with no repeats.
// A solution is the same list with every cell filled in.
(() => {
  const SIZE = 6;
  const CELLS = SIZE * SIZE;
  const ALL = 0b111111; // one bit per number: bit 0 is 1, bit 5 is 6
  const rowOf = (cell) => Math.floor(cell / SIZE);
  const colOf = (cell) => cell % SIZE;
  const regionOf = (cell) => Math.floor(rowOf(cell) / 2) * 2 + Math.floor(colOf(cell) / 3);

  // Goes through the empty cells in order and tries each number that still fits, stepping back when none
  // does. What each row, column and region has used is kept as bits, so finding what fits is one step.
  // Smarter searches guess less but take longer to get going, and a page only solves one board:
  // `node compare/mini-sudoku.js` compares them. Returns null if the board breaks the rules or can't be filled.
  function solve(board) {
    const filled = [...board];
    const rows = Array(SIZE).fill(0);
    const cols = Array(SIZE).fill(0);
    const regions = Array(SIZE).fill(0);
    const empty = [];

    for (let cell = 0; cell < CELLS; cell++) {
      if (!filled[cell]) {
        empty.push(cell);
        continue;
      }
      const bit = 1 << (filled[cell] - 1);
      const [row, col, region] = [rowOf(cell), colOf(cell), regionOf(cell)];
      if ((rows[row] | cols[col] | regions[region]) & bit) return null;
      rows[row] |= bit;
      cols[col] |= bit;
      regions[region] |= bit;
    }

    const fillFrom = (i) => {
      if (i === empty.length) return true;
      const cell = empty[i];
      const row = rowOf(cell);
      const col = colOf(cell);
      const region = regionOf(cell);
      for (let bits = ALL & ~(rows[row] | cols[col] | regions[region]); bits; bits &= bits - 1) {
        const bit = bits & -bits;
        rows[row] ^= bit;
        cols[col] ^= bit;
        regions[region] ^= bit;
        filled[cell] = 32 - Math.clz32(bit);
        if (fillFrom(i + 1)) return true;
        rows[row] ^= bit;
        cols[col] ^= bit;
        regions[region] ^= bit;
      }
      return false;
    };

    return fillFrom(0) ? filled : null;
  }

  // Checks an answer against the rules without trusting the search.
  function isSolved(board, answer) {
    const holdsAll = (groupOf) => {
      const seen = new Set(answer.map((number, cell) => `${groupOf(cell)}:${number}`));
      return seen.size === CELLS;
    };
    return (
      answer.length === CELLS &&
      answer.every((number) => Number.isInteger(number) && number >= 1 && number <= SIZE) &&
      board.every((number, cell) => !number || number === answer[cell]) &&
      [rowOf, colOf, regionOf].every(holdsAll)
    );
  }

  // Reads a board typed as text. Any layout works, such as 6 lines or one line of 36,
  // as long as the cells are in order. "." or "0" is an empty cell.
  function parseBoard(text) {
    const cells = text.replace(/\s/g, "");
    if (!/^[.0-6]{36}$/.test(cells)) throw new Error("A Mini Sudoku board needs 36 cells, each 1 to 6 or . for empty.");
    return [...cells].map((cell) => (cell === "." ? 0 : Number(cell)));
  }

  const formatAnswer = (board, answer) =>
    Array.from({ length: SIZE }, (_, row) => answer.slice(row * SIZE, (row + 1) * SIZE).join(" ")).join("\n");

  Games.add("mini-sudoku", { name: "Mini Sudoku", linkedInNumber: 7, settings: [Games.finishAt], solve, isSolved, parseBoard, formatAnswer });
})();
