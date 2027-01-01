const test = require("node:test");
const assert = require("node:assert");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { solve, isSolved } = require("../extension/solver.js");
const { parseBoard } = require("../solve.js");

// Repeatable random numbers, so a failure can be run again.
function randomFrom(seed) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}

// Makes a board that is known to have an answer: scramble a full path, then
// put numbers along it and walls where it does not go.
function makeBoard(size, numberCount, wallCount, random) {
  const cells = size * size;
  const around = (cell) =>
    [cell - size, cell + size, cell % size ? cell - 1 : -1, cell % size < size - 1 ? cell + 1 : -1].filter(
      (next) => next >= 0 && next < cells,
    );
  const pick = (list) => list[Math.floor(random() * list.length)];
  let path = Array.from({ length: cells }, (_, i) => {
    const row = Math.floor(i / size);
    return row * size + (row % 2 ? size - 1 - (i % size) : i % size);
  });
  for (let i = 0; i < cells * 20; i++) {
    if (random() < 0.5) path.reverse();
    const joinAt = path.indexOf(pick(around(path[0])));
    path = [...path.slice(0, joinAt).reverse(), ...path.slice(joinAt)];
  }
  const middle = path.slice(1, -1).map((_, i) => i + 1);
  while (middle.length > numberCount - 2) middle.splice(Math.floor(random() * middle.length), 1);
  const numbers = Array(cells).fill(0);
  [0, ...middle, cells - 1].forEach((step, i) => (numbers[path[step]] = i + 1));

  const step = new Map(path.map((cell, i) => [cell, i]));
  const free = [];
  for (let a = 0; a < cells; a++)
    for (const b of around(a)) if (a < b && Math.abs(step.get(a) - step.get(b)) > 1) free.push([a, b]);
  const walls = [];
  while (walls.length < wallCount && free.length)
    walls.push(free.splice(Math.floor(random() * free.length), 1)[0]);
  return { rows: size, cols: size, numbers, walls };
}

test("solves the real LinkedIn board, Zip 654", () => {
  const board = parseBoard(readFileSync(join(__dirname, "../boards/654.txt"), "utf8"));
  assert.deepStrictEqual(board.walls, [[8, 14], [12, 13], [15, 16], [19, 20], [21, 27], [22, 23]]);
  assert.ok(isSolved(board, solve(board)));
});

test("says so when there is no solution", () => {
  assert.strictEqual(solve({ rows: 2, cols: 2, numbers: [1, 0, 0, 2], walls: [] }), null);
});

test("the rule check rejects bad paths", () => {
  const board = { rows: 2, cols: 2, numbers: [1, 2, 0, 0], walls: [] };
  assert.ok(isSolved(board, [0, 2, 3, 1]));
  assert.ok(!isSolved(board, [0, 1, 3, 2]), "ends on the wrong cell");
  assert.ok(!isSolved(board, [0, 2, 3]), "leaves a cell empty");
  assert.ok(!isSolved(board, [0, 3, 2, 1]), "jumps diagonally");
  assert.ok(!isSolved({ ...board, walls: [[2, 3]] }, [0, 2, 3, 1]), "goes through a wall");
});

for (const size of [5, 6, 7, 8]) {
  test(`solves 300 random ${size}x${size} boards`, (t) => {
    const random = randomFrom(size);
    const times = [];
    for (let i = 0; i < 300; i++) {
      const board = makeBoard(size, 6 + Math.floor(random() * 8), Math.floor(random() * 12), random);
      const started = performance.now();
      const path = solve(board);
      times.push(performance.now() - started);
      assert.ok(path && isSolved(board, path), JSON.stringify(board));
    }
    times.sort((a, b) => a - b);
    t.diagnostic(`middle ${times[150].toFixed(2)} ms, slowest ${times.at(-1).toFixed(1)} ms`);
  });
}
