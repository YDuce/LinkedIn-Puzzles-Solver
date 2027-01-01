const test = require("node:test");
const assert = require("node:assert");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { solve, isSolved, parseBoard } = require("../load.js").tango;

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

test("solves the real LinkedIn board, Tango 815", () => {
  const board = parseBoard(readFileSync(join(__dirname, "../boards/tango/815.txt"), "utf8"));
  assert.deepStrictEqual(board.equal, [[12, 18], [29, 35]]);
  assert.deepStrictEqual(board.cross, [[0, 6], [17, 23]]);
  assert.strictEqual(countAnswers(board, 2), 1);
  assert.ok(isSolved(board, solve(board)));
});

test("reads signs beside a cell as well as below it", () => {
  const board = parseBoard(" S = .   .   .\n         x\n .   .   . x M\n\n .   .   .   .\n\n .   .   .   .\n");
  assert.deepStrictEqual([board.rows, board.cols, board.cells[0], board.cells[7]], [4, 4, 1, 2]);
  assert.deepStrictEqual([board.equal, board.cross], [[[0, 1]], [[2, 6], [6, 7]]]);
});

test("says so when there is no solution", () => {
  const threeSuns = empty(6);
  threeSuns.cells.fill(1, 0, 3);
  assert.strictEqual(solve(threeSuns), null);
  assert.strictEqual(solve({ ...empty(6), equal: [[0, 1], [1, 2]] }), null);
  assert.strictEqual(solve({ ...empty(6), equal: [[0, 1]], cross: [[0, 1]] }), null);
});

test("the rule check rejects bad answers", () => {
  const good = [1, 1, 2, 2, 2, 2, 1, 1, 1, 1, 2, 2, 2, 2, 1, 1];
  const board = empty(4);
  assert.ok(isSolved(board, good));
  assert.ok(!isSolved(board, [...good.slice(0, 15), 0]), "leaves a cell empty");
  assert.ok(!isSolved(board, [...good.slice(0, 15), 2]), "too many moons");
  assert.ok(!isSolved({ ...board, cells: [2, ...Array(15).fill(0)] }, good), "changes a given cell");
  assert.ok(!isSolved({ ...board, equal: [[1, 2]] }, good), "breaks an = sign");
  assert.ok(!isSolved({ ...board, cross: [[0, 1]] }, good), "breaks an x sign");
  const threeAlike = [1, 1, 1, 2, 2, 2, 2, 2, 2, 1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 2, 1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 2, 1, 1, 1];
  assert.ok(!isSolved(empty(6), threeAlike), "three alike together");
});

test("solves 300 random 6x6 boards, each with one answer", (t) => {
  const random = randomFrom(6);
  const times = [];
  for (let i = 0; i < 300; i++) {
    const { board, full } = makeBoard(6, Math.floor(random() * 11), random);
    const started = performance.now();
    const answer = solve(board);
    times.push(performance.now() - started);
    assert.deepStrictEqual(answer, full, JSON.stringify(board));
    assert.ok(isSolved(board, answer));
  }
  times.sort((a, b) => a - b);
  t.diagnostic(`middle ${times[150].toFixed(3)} ms, slowest ${times.at(-1).toFixed(2)} ms`);
});
