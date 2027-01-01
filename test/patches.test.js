const test = require("node:test");
const assert = require("node:assert");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { solve, isSolved, parseBoard } = require("../load.js").patches;
const { methods } = require("../compare/patches.js");
const { makeBoard, randomFrom } = require("../random-boards/patches.js");

test("solves the real LinkedIn board, Patches 289", () => {
  const board = parseBoard(readFileSync(join(__dirname, "../boards/patches/289.txt"), "utf8"));
  assert.strictEqual(board.clues.length, 18);
  assert.deepStrictEqual(board.clues.slice(0, 4), [
    { cell: 0, shape: "any", area: 5 },
    { cell: 7, shape: "wide", area: 5 },
    { cell: 10, shape: "any", area: 4 },
    { cell: 11, shape: "tall", area: 0 },
  ]);
  const answer = solve(board);
  assert.ok(isSolved(board, answer));
  // What LinkedIn accepted for the first clues.
  assert.deepStrictEqual(answer.slice(0, 2), [
    { top: 0, left: 0, bottom: 4, right: 0 },
    { top: 0, left: 3, bottom: 0, right: 7 },
  ]);
});

test("the shape of a clue decides the answer", () => {
  assert.deepStrictEqual(solve(parseBoard("w .\n. w")), [
    { top: 0, left: 0, bottom: 0, right: 1 },
    { top: 1, left: 0, bottom: 1, right: 1 },
  ]);
  assert.deepStrictEqual(solve(parseBoard("t .\n. t")), [
    { top: 0, left: 0, bottom: 1, right: 0 },
    { top: 0, left: 1, bottom: 1, right: 1 },
  ]);
});

test("says so when there is no solution", () => {
  assert.strictEqual(solve(parseBoard("3a .\n. .")), null);
  assert.strictEqual(solve(parseBoard("a a\na .")), null, "would need a patch of one cell");
});

test("the rule check rejects bad answers", () => {
  const board = parseBoard("2w .\n. a");
  const row = (r) => ({ top: r, left: 0, bottom: r, right: 1 });
  const column = (c) => ({ top: 0, left: c, bottom: 1, right: c });
  assert.ok(isSolved(board, [row(0), row(1)]));
  assert.ok(!isSolved(board, [row(1), row(0)]), "patches on the wrong clues");
  assert.ok(!isSolved(board, [column(0), column(1)]), "wrong shape");
  assert.ok(!isSolved(board, [row(0)]), "leaves cells empty");
  assert.ok(!isSolved(parseBoard("a . . ."), [row(0), row(1)]), "answer to another board");
  assert.ok(!isSolved(board, [row(0), column(1)]), "patches overlap");
  assert.ok(!isSolved(parseBoard("2a .\n. a"), [{ ...row(0), bottom: 1 }, row(1)]), "wrong size");
});

test("rejects text that is not a board", () => {
  assert.throws(() => parseBoard("4a .\n."), /same number of cells/);
  assert.throws(() => parseBoard("4x .\n. ."), /"4x" is not a clue/);
});

for (const size of [5, 6, 7, 8, 10]) {
  for (const numbered of [1, 0.4, 0]) {
    test(`solves 200 random ${size}x${size} boards, ${numbered * 100}% numbered`, (t) => {
      const random = randomFrom(size);
      const times = [];
      for (let i = 0; i < 200; i++) {
        const board = makeBoard(size, numbered, random);
        const started = performance.now();
        const answer = solve(board);
        times.push(performance.now() - started);
        assert.ok(answer && isSolved(board, answer), JSON.stringify(board));
      }
      times.sort((a, b) => a - b);
      t.diagnostic(`middle ${times[100].toFixed(2)} ms, slowest ${times.at(-1).toFixed(1)} ms`);
    });
  }
}

// The methods in compare/patches.js are only worth timing if each one gets a right answer.
for (const [name, method] of Object.entries(methods)) {
  test(`${name} solves the same boards`, () => {
    const random = randomFrom(1);
    for (let i = 0; i < 50; i++) {
      const board = makeBoard(6, [1, 0.4, 0][i % 3], random);
      assert.ok(isSolved(board, method(board)), JSON.stringify(board));
    }
    assert.strictEqual(method(parseBoard("3a .\n. .")), null);
  });
}
