const test = require("node:test");
const assert = require("node:assert");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { solve, isSolved, parseBoard } = require("../load.js").tango;
const { empty, randomFrom, countAnswers, makeBoard } = require("../random-boards/tango.js");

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
