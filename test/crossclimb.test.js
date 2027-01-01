const test = require("node:test");
const assert = require("node:assert");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { solve, isSolved, parseBoard } = require("../load.js").crossclimb;

test("solves the real LinkedIn board, Crossclimb 975", () => {
  const board = parseBoard(readFileSync(join(__dirname, "../boards/crossclimb/975.txt"), "utf8"));
  assert.deepStrictEqual(solve(board), ["NAIL", "TAIL", "TALL", "TELL", "TEAL", "HEAL", "HEAD"]);
});

test("steps back from a wrong turn", () => {
  // SHARE is next to both STARE and SHORE, but going there first leaves SHORE out.
  const words = ["STARE", "SHARE", "STORE", "SHORE", "SHARK", "SPARK"];
  assert.deepStrictEqual(solve({ words }), ["STARE", "STORE", "SHORE", "SHARE", "SHARK", "SPARK"]);
});

test("says so when there is no solution", () => {
  assert.strictEqual(solve({ words: ["NAIL", "TALL", "HEAD"] }), null);
  assert.strictEqual(solve({ words: [] }), null);
});

test("the rule check rejects bad ladders", () => {
  const board = { words: ["NAIL", "TALL", "TAIL", "TELL"] };
  assert.ok(isSolved(board, ["NAIL", "TAIL", "TALL", "TELL"]));
  assert.ok(isSolved(board, ["TELL", "TALL", "TAIL", "NAIL"]), "upside down is fine");
  assert.ok(!isSolved(board, ["NAIL", "TALL", "TAIL", "TELL"]), "changes two letters at once");
  assert.ok(!isSolved(board, ["NAIL", "TAIL", "TALL"]), "leaves a word out");
  assert.ok(!isSolved({ words: ["TALL", "NAIL", "TAIL", "TELL"] }, ["NAIL", "TAIL", "TALL", "TELL"]), "has the wrong ends");
  assert.ok(!isSolved({ words: ["FALL", "CALL", "BALL"] }, ["NAIL", "TAIL", "TALL", "TELL"]), "is for another board");
});

test("refuses a typed board that is not words", () => {
  assert.throws(() => parseBoard("1 2 3"));
});

// Repeatable random numbers, so a failure can be run again.
function randomFrom(seed) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}

// Makes a ladder of made-up words by changing one letter at a time, then mixes up the middle.
function makeBoard(random) {
  const length = 4 + Math.floor(random() * 3);
  const letter = () => String.fromCharCode(65 + Math.floor(random() * 26));
  const words = [Array.from({ length }, letter).join("")];
  while (words.length < 7) {
    const next = [...words.at(-1)];
    next[Math.floor(random() * length)] = letter();
    if (!words.includes(next.join(""))) words.push(next.join(""));
  }
  const middle = words.slice(1, -1);
  const mixed = [];
  while (middle.length) mixed.push(...middle.splice(Math.floor(random() * middle.length), 1));
  return { words: [words[0], ...mixed, words.at(-1)] };
}

// The other way to do it: try every order of the middle words until one fits.
function solveByTryingAll(board) {
  const orders = (words) =>
    words.length ? words.flatMap((word, i) => orders(words.toSpliced(i, 1)).map((rest) => [word, ...rest])) : [[]];
  const ladders = orders(board.words.slice(1, -1)).map((middle) => [board.words[0], ...middle, board.words.at(-1)]);
  return ladders.find((ladder) => isSolved(board, ladder));
}

test("solves 1000 random boards, and compares the two methods", (t) => {
  const random = randomFrom(1);
  const boards = Array.from({ length: 1000 }, () => makeBoard(random));
  for (const [name, method] of Object.entries({ "stepping back": solve, "trying every order": solveByTryingAll })) {
    const started = performance.now();
    const ladders = boards.map(method);
    t.diagnostic(`${name}: ${((performance.now() - started) / boards.length).toFixed(4)} ms a board`);
    ladders.forEach((ladder, i) => assert.ok(ladder && isSolved(boards[i], ladder), JSON.stringify(boards[i])));
  }
});
