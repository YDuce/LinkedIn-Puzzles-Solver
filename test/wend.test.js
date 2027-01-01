const test = require("node:test");
const assert = require("node:assert");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { solve, isSolved, parseBoard, words } = require("../load.js").wend;

const realBoard = (number) => parseBoard(readFileSync(join(__dirname, `../boards/wend/${number}.txt`), "utf8"));
const wordsOf = (answer) => answer.map(({ word }) => word).sort();

// Repeatable random numbers, so a failure can be run again.
function randomFrom(seed) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}

// Makes a board that is known to have an answer: scramble a path through every cell, cut it into
// pieces and write a word along each.
function makeBoard(size, common, random) {
  const pick = (list) => list[Math.floor(random() * list.length)];
  const cells = size * size;
  const around = (cell) =>
    [cell - size, cell + size, cell % size ? cell - 1 : -1, cell % size < size - 1 ? cell + 1 : -1].filter(
      (next) => next >= 0 && next < cells,
    );
  let path = Array.from({ length: cells }, (_, i) => {
    const row = Math.floor(i / size);
    return row * size + (row % 2 ? size - 1 - (i % size) : i % size);
  });
  for (let i = 0; i < cells * 20; i++) {
    if (random() < 0.5) path.reverse();
    const joinAt = path.indexOf(pick(around(path[0])));
    path = [...path.slice(0, joinAt).reverse(), ...path.slice(joinAt)];
  }
  const letters = Array(cells).fill(".");
  const lengths = [];
  for (let at = 0; cells - at >= 4; at += lengths.at(-1)) {
    lengths.push(Math.min(4 + Math.floor(random() * 7), cells - at));
    const word = pick(common.filter((each) => each.length === lengths.at(-1)));
    [...word].forEach((letter, i) => (letters[path[at + i]] = letter));
  }
  return { rows: size, cols: size, letters: letters.join(""), lengths };
}

test("solves real LinkedIn boards with LinkedIn's words", async () => {
  const answers = {
    19: ["BROCCOLI", "CARDINAL", "GOLDFISH", "LAVENDER", "LEMONADE", "SEAWATER"],
    48: ["ARTICHOKE", "BACKSTROKE", "COOKBOOK", "HOOK", "OUTLOOK", "SUDOKU"],
    183: ["JAZZ", "MAZE", "OOZE", "SIZE", "ZINC"],
    192: ["BREAK", "RELAXATION", "RESPITE", "RESTED"],
    195: ["BACKWARD", "CIRCUITOUS", "ERUDITE", "FINANCIAL", "HEDGE", "PERIOD"],
    202: ["ABDOMEN", "BUMBLEBEES", "DANDELION", "ECLECTIC", "HANDLE"],
    205: ["ARRIVE", "INVOLVE", "VAST", "VAULT"],
    206: ["BARNACLE", "CANTEEN", "CANVAS", "PECAN", "SCAN"],
  };
  for (const [number, expected] of Object.entries(answers)) {
    const board = realBoard(number);
    const answer = await solve(board);
    assert.ok(isSolved(board, answer), number);
    assert.deepStrictEqual(wordsOf(answer), expected);
  }
});

test("keeps accepted words and looks past refused ones", async () => {
  const tea = parseBoard("ATE\n3"); // ATE, or ETA backwards
  const [first] = await solve(tea);
  const [second] = await solve(tea, { wrong: [first] });
  assert.deepStrictEqual(wordsOf([first, second]), ["ATE", "ETA"]);
  const real = realBoard(206);
  const found = (await solve(real)).slice(0, 2);
  const answer = await solve(real, { found });
  assert.ok(isSolved(real, answer) && found.every((entry) => answer.includes(entry)));
});

test("uses the words LinkedIn sent, unless they don't fit the board", async () => {
  const solution = [[17, 23, 29, 28], [12, 6, 0, 1, 2], [25, 26, 27, 33, 34, 35], [3, 4, 5, 11, 10, 16, 22], [7, 13, 19, 18, 24, 30, 31, 32]];
  const board = { ...realBoard(206), solution };
  assert.deepStrictEqual((await solve(board)).map(({ path }) => path), solution);
  const fixed = await solve({ ...board, solution: solution.slice(1) });
  assert.ok(isSolved(board, fixed));
});

test("says so when there is no answer", async () => {
  assert.strictEqual(await solve(parseBoard("XQ\nZJ\n4")), null);
  assert.strictEqual(await solve(parseBoard("CAT")), null, "the word lengths are missing");
});

test("the rule check rejects bad answers", () => {
  const board = parseBoard("CAT\nDOG\n3 3");
  const answer = (...paths) => paths.map((path) => ({ word: path.map((cell) => board.letters[cell]).join(""), path }));
  const good = answer([0, 1, 2], [3, 4, 5]);
  assert.ok(isSolved(board, good));
  assert.ok(!isSolved(board, answer([0, 1, 2])), "leaves letters over");
  assert.ok(!isSolved(board, answer([0, 1, 2], [2, 4, 5])), "uses a letter twice");
  assert.ok(!isSolved(board, answer([0, 4, 2], [3, 1, 5])), "jumps diagonally");
  assert.ok(!isSolved({ ...board, lengths: [2, 4] }, good), "has the wrong lengths");
  assert.ok(!isSolved({ ...board, letters: "COTDAG" }, good), "is for another board");
  assert.ok(!isSolved(parseBoard("CA\n2"), good), "is for a smaller board");
});

for (const size of [5, 6, 7, 8]) {
  test(`solves 50 random ${size}x${size} boards`, async (t) => {
    const { common } = await words();
    const random = randomFrom(size);
    const times = [];
    for (let i = 0; i < 50; i++) {
      const board = makeBoard(size, common, random);
      const started = performance.now();
      const answer = await solve(board);
      times.push(performance.now() - started);
      assert.ok(answer && isSolved(board, answer), JSON.stringify(board));
    }
    times.sort((a, b) => a - b);
    t.diagnostic(`middle ${times[25].toFixed(1)} ms, slowest ${times.at(-1).toFixed(1)} ms`);
  });
}
