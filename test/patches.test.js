const test = require("node:test");
const assert = require("node:assert");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { solve, isSolved, parseBoard } = require("../load.js").patches;

// Repeatable random numbers, so a failure can be run again.
function randomFrom(seed) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}

// Makes a board that is known to have an answer: cut the grid in two again and again, then put
// a clue somewhere in each piece. `numbered` is the share of clues that show their number.
function makeBoard(size, numbered, random) {
  const between = (low, high) => low + Math.floor(random() * (high - low + 1));
  const clues = [];
  const cut = (top, left, height, width) => {
    const area = height * width;
    const cuts = [];
    for (let h = 1; h < height; h++) if (h * width > 1 && (height - h) * width > 1) cuts.push([h, width]);
    for (let w = 1; w < width; w++) if (height * w > 1 && height * (width - w) > 1) cuts.push([height, w]);
    if (cuts.length && (area > 8 || (area > 3 && random() < 0.4))) {
      const [h, w] = cuts[between(0, cuts.length - 1)];
      cut(top, left, h, w);
      if (h < height) cut(top + h, left, height - h, width);
      else cut(top, left + w, height, width - w);
      return;
    }
    const exact = height === width ? "square" : width > height ? "wide" : "tall";
    clues.push({
      cell: between(top, top + height - 1) * size + between(left, left + width - 1),
      shape: random() < 0.5 ? exact : "any",
      area: random() < numbered ? area : 0,
    });
  };
  cut(0, 0, size, size);
  return { rows: size, cols: size, clues };
}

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
