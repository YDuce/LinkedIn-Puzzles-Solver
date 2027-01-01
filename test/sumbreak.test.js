const test = require("node:test");
const assert = require("node:assert");
const { readdirSync, readFileSync } = require("node:fs");
const { join } = require("node:path");
const { solve, isSolved, parseBoard, formatAnswer } = require("../load.js").sumbreak;

// Repeatable random numbers, so a failure can be run again.
function randomFrom(seed) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}

// Makes a board that is known to have an answer: start from the last tile and split tiles apart.
function makeBoard(size, wildcardChance, random) {
  const cells = size * size;
  const tiles = Array(cells).fill(null);
  const pick = (list) => list[Math.floor(random() * list.length)];
  tiles[Math.floor(random() * cells)] = 3 * 2 ** (size * 2);
  for (let tries = 0; tries < cells * 50; tries++) {
    const cell = Math.floor(random() * cells);
    const value = tiles[cell];
    const col = cell % size;
    const empty = [cell - size, cell + size, col ? cell - 1 : -1, col < size - 1 ? cell + 1 : -1].filter((next) => tiles[next] === null);
    if (typeof value !== "number" || !empty.length) continue;
    const amount = 1 + Math.floor(random() * 4);
    let parts = null;
    if (random() >= wildcardChance) parts = value % 2 ? null : [value / 2, value / 2];
    else if (random() < 0.4) parts = value % 2 ? null : [value / 2, "×2"];
    else if (value > amount) parts = [value - amount, `+${amount}`];
    if (!parts) continue;
    if (random() < 0.5) parts.reverse();
    [tiles[cell], tiles[pick(empty)]] = parts;
  }
  return { rows: size, cols: size, tiles };
}

const folder = join(__dirname, "../boards/sumbreak");
for (const file of readdirSync(folder)) {
  test(`solves the real LinkedIn board, Sumbreak ${file.replace(".txt", "")}`, () => {
    const board = parseBoard(readFileSync(join(folder, file), "utf8"));
    assert.ok(isSolved(board, solve(board)));
  });
}

test("reads typed boards, and refuses ones it can't read", () => {
  assert.deepStrictEqual(parseBoard("1 +3\n x2 .\n"), { rows: 2, cols: 2, tiles: [1, "+3", "×2", null] });
  assert.throws(() => parseBoard("1 ?\n1 1"), /tile "\?"/);
  assert.throws(() => parseBoard("1 1\n1"), /same number/);
});

test("lists the merges", () => {
  const board = parseBoard("1 1 +3");
  assert.strictEqual(
    formatAnswer(board, [[0, 1], [1, 2]]),
    "1. 1 (row 1, column 1) onto 1 (row 1, column 2) makes 2\n2. 2 (row 1, column 2) onto +3 (row 1, column 3) makes 5",
  );
});

test("says so when there is no solution", () => {
  for (const text of ["1 2", "1 . 1", "1 .\n. 1", "+1 x2", "1 1 1"]) assert.strictEqual(solve(parseBoard(text)), null, text);
});

test("handles a wildcard that makes a number smaller", () => {
  const board = parseBoard("1 3 +-2"); // the smallest number has no partner until the 3 shrinks
  assert.ok(isSolved(board, solve(board)));
  assert.strictEqual(solve(parseBoard("2 +-2")), null, "the game refuses results below 1");
});

test("the rule check rejects bad merges, and answers to other boards", () => {
  const board = parseBoard("1 1\n2 4");
  assert.ok(isSolved(board, [[0, 1], [1, 0], [0, 2], [2, 3]]) === false, "merges into an empty cell");
  assert.ok(isSolved(board, [[1, 0], [0, 2], [2, 3]]));
  assert.ok(!isSolved(board, [[1, 0], [0, 2]]), "stops early");
  assert.ok(!isSolved(parseBoard("1 2\n3 1"), [[0, 3]]), "merges diagonally");
  assert.ok(!isSolved(board, [[0, 2]]), "merges different numbers");
  assert.ok(!isSolved(parseBoard("1 1"), [[7, 8], [1, 2]]), "belongs to a bigger board");
});

for (const [size, wildcardChance] of [[3, 0.3], [4, 0.3], [5, 0], [5, 0.3]]) {
  test(`solves 300 random ${size}x${size} boards, ${wildcardChance ? "with" : "without"} wildcards`, (t) => {
    const random = randomFrom(size);
    const times = [];
    for (let i = 0; i < 300; i++) {
      const board = makeBoard(size, wildcardChance, random);
      const started = performance.now();
      const merges = solve(board);
      times.push(performance.now() - started);
      assert.ok(merges && isSolved(board, merges), JSON.stringify(board));
    }
    times.sort((a, b) => a - b);
    t.diagnostic(`middle ${times[150].toFixed(2)} ms, slowest ${times.at(-1).toFixed(1)} ms`);
  });
}
