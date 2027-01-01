// The rules of Queens, and a search that places them.
//
// A board is { size, regions }.
//   regions: the number of each cell's color, left to right, top to bottom. Colors count from 0.
// A solution is the cell of each queen, from the top row down.
(() => {
  // Places one color's queen at a time, and steps back when a color has no cell left. Small colors
  // go first: they have few choices, and each queen rules out most of what the big ones have.
  function solve({ size, regions }) {
    const colors = Array.from({ length: size }, () => []);
    regions.forEach((region, cell) => colors[region].push(cell));
    colors.sort((a, b) => a.length - b.length);

    const EMPTY = -9; // far enough from every column to touch none
    const columns = Array(size + 2).fill(EMPTY); // each row's queen, with a spare row above and below
    const taken = Array(size).fill(false); // columns that have a queen

    const place = (next) => {
      if (next === size) return true;
      for (const cell of colors[next]) {
        const row = Math.floor(cell / size) + 1;
        const col = cell % size;
        if (taken[col] || columns[row] !== EMPTY) continue;
        if (Math.abs(columns[row - 1] - col) < 2 || Math.abs(columns[row + 1] - col) < 2) continue;
        columns[row] = col;
        taken[col] = true;
        if (place(next + 1)) return true;
        columns[row] = EMPTY;
        taken[col] = false;
      }
      return false;
    };

    return place(0) ? columns.slice(1, -1).map((col, row) => row * size + col) : null;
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

  Games.add("queens", { name: "Queens", linkedInNumber: 3, settings: [Games.finishAt], solve, isSolved, boardFrom, parseBoard, formatAnswer });
})();
