const test = require("node:test");
const assert = require("node:assert");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { solve, isSolved, parseBoard } = require("../load.js").zip;
const { randomFrom, makeBoard } = require("../random-boards/zip.js");

test("solves the real LinkedIn board, Zip 654", () => {
  const board = parseBoard(readFileSync(join(__dirname, "../boards/zip/654.txt"), "utf8"));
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
