// The rules of Queens, and a search that places them.
//
// A board is { size, regions }.
//   regions: the number of each cell's color, left to right, top to bottom. Colors count from 0.
// A solution is the cell of each queen, from the top row down.
(() => {
  // Each row keeps its open cells as the bits of one number, so placing a queen rules out cells
  // in a whole row with one step.
  function solve({ size, regions }) {
    const everyColumn = (1 << size) - 1;
    const shapes = Array.from({ length: size }, () => new Int32Array(size)); // shapes[region][row]
    regions.forEach((region, cell) => (shapes[region][Math.floor(cell / size)] |= 1 << (cell % size)));
    const queens = Array(size).fill(-1); // the bit of each row's queen

    // Every row, column and color without a queen needs a cell it can still have one in.
    // Returns the row with the fewest open cells, or -1 if something has none left.
    const tightestRow = (open, regionsLeft) => {
      let best = -1;
      let fewest = Infinity;
      let columns = 0;
      for (let row = 0; row < size; row++) {
        if (queens[row] !== -1) {
          columns |= queens[row];
          continue;
        }
        columns |= open[row];
        let count = 0;
        for (let bits = open[row]; bits; bits &= bits - 1) count++;
        if (count < fewest) [best, fewest] = [row, count];
      }
      if (!fewest || columns !== everyColumn) return -1;
      const hasRoom = (region) => shapes[region].some((shape, row) => shape & open[row]);
      return regionsLeft.every(hasRoom) ? best : -1;
    };

    // Goes to the row with the fewest choices first, and steps back as soon as nothing fits.
    const search = (open, regionsLeft) => {
      if (!regionsLeft.length) return true;
      const row = tightestRow(open, regionsLeft);
      if (row === -1) return false;
      for (let bits = open[row]; bits; bits &= bits - 1) {
        const queen = bits & -bits;
        const region = regionsLeft.find((each) => shapes[each][row] & queen);
        const next = open.map((columns, other) => columns & ~queen & ~shapes[region][other]);
        next[row] = 0;
        // Only the rows right above and below can touch it.
        const touching = (queen << 1) | (queen >> 1);
        if (row > 0) next[row - 1] &= ~touching;
        if (row < size - 1) next[row + 1] &= ~touching;
        queens[row] = queen;
        if (search(next, regionsLeft.filter((each) => each !== region))) return true;
        queens[row] = -1;
      }
      return false;
    };

    const everyRegion = Array.from({ length: size }, (_, region) => region);
    if (!search(Array(size).fill(everyColumn), everyRegion)) return null;
    return queens.map((queen, row) => row * size + Math.log2(queen));
  }

  // Checks an answer against the rules without trusting the search.
  function isSolved({ size, regions }, queens) {
    const different = (list) => new Set(list).size === size;
    const at = queens.map((cell) => [Math.floor(cell / size), cell % size]);
    return (
      queens.length === size &&
      queens.every((cell) => cell >= 0 && cell < size * size) &&
      different(at.map(([row]) => row)) &&
      different(at.map(([, col]) => col)) &&
      different(queens.map((cell) => regions[cell])) &&
      at.every(([row, col], i) => at.slice(i + 1).every(([r, c]) => Math.abs(r - row) > 1 || Math.abs(c - col) > 1))
    );
  }

  // Makes a board from one name per cell, where cells of the same color have the same name.
  function boardFrom(names) {
    const size = Math.sqrt(names.length);
    const colors = [...new Set(names)];
    if (!size || colors.length !== size) throw new Error(`${names.length} cells and ${colors.length} colors do not make a board`);
    return { size, regions: names.map((name) => colors.indexOf(name)) };
  }

  // Reads a board from text: a line per row and a letter per cell, the same letter for the same color.
  function parseBoard(text) {
    const rows = text.split("\n").map((line) => line.replace(/\s/g, "")).filter(Boolean);
    if (rows.some((row) => row.length !== rows.length)) throw new Error("The board is not square");
    return boardFrom([...rows.join("")]);
  }

  // Q for a queen and "." for an empty cell, laid out like the board.
  function formatAnswer({ size }, queens) {
    return queens.map((cell) => Array.from({ length: size }, (_, col) => (col === cell % size ? " Q" : " .")).join("")).join("\n");
  }

  Games.add("queens", { name: "Queens", settings: [Games.finishAt], solve, isSolved, boardFrom, parseBoard, formatAnswer });
})();
