// Random Tango boards for the tests and for compare/tango.js.
const { solve } = require("../load.js").tango;

const empty = (size) => ({ rows: size, cols: size, cells: Array(size * size).fill(0), equal: [], cross: [] });

// Repeatable random numbers, so a failure can be run again.
function randomFrom(seed) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}

// Tries every symbol in every cell, with none of the solver's shortcuts.
function countAnswers(board, limit) {
  const { rows, cols } = board;
  const cells = [...board.cells];
  const fitsLine = (line) => {
    if ([1, 2].some((value) => line.filter((v) => v === value).length > line.length / 2)) return false;
    return line.every((value, i) => i < 2 || !value || value !== line[i - 1] || value !== line[i - 2]);
  };
  const fits = (cell) => {
    const row = Math.floor(cell / cols);
    const signs = (pairs, ok) => pairs.every(([a, b]) => !cells[a] || !cells[b] || ok(cells[a], cells[b]));
    return (
      fitsLine(cells.slice(row * cols, (row + 1) * cols)) &&
      fitsLine(Array.from({ length: rows }, (_, r) => cells[r * cols + (cell % cols)])) &&
      signs(board.equal, (a, b) => a === b) &&
      signs(board.cross, (a, b) => a !== b)
    );
  };
  let found = 0;
  const fill = (cell) => {
    if (cell === cells.length) return ++found >= limit;
    if (board.cells[cell]) return fits(cell) && fill(cell + 1);
    for (const value of [1, 2]) {
      cells[cell] = value;
      if (fits(cell) && fill(cell + 1)) return true;
    }
    cells[cell] = 0;
    return false;
  };
  fill(0);
  return found;
}

// Makes a board with one answer, like LinkedIn's: start from a full board with some signs,
// then empty cells for as long as the answer stays the only one.
function makeBoard(size, signCount, random) {
  const shuffle = (list) => list.map((item) => [random(), item]).sort(([a], [b]) => a - b).map(([, item]) => item);
  let full = null;
  while (!full) {
    const start = empty(size);
    for (const cell of shuffle([...start.cells.keys()]).slice(0, size)) start.cells[cell] = random() < 0.5 ? 1 : 2;
    full = solve(start);
  }
  const pairs = [];
  for (let cell = 0; cell < size * size; cell++) {
    if (cell % size < size - 1) pairs.push([cell, cell + 1]);
    if (cell + size < size * size) pairs.push([cell, cell + size]);
  }
  const signs = shuffle(pairs).slice(0, signCount);
  const board = {
    ...empty(size),
    cells: [...full],
    equal: signs.filter(([a, b]) => full[a] === full[b]),
    cross: signs.filter(([a, b]) => full[a] !== full[b]),
  };
  for (const cell of shuffle([...board.cells.keys()])) {
    board.cells[cell] = 0;
    if (countAnswers(board, 2) > 1) board.cells[cell] = full[cell];
  }
  return { board, full };
}

module.exports = { empty, randomFrom, countAnswers, makeBoard };
