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
