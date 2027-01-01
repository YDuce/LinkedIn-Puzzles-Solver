const test = require("node:test");
const assert = require("node:assert");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { solve, isSolved, parseBoard } = require("../load.js").pinpoint;

// Pinpoint 975 as LinkedIn sent it, with the first of its many accepted answers.
const real = {
  clues: ["Ball", "New Year’s Eve party", "Water balloon", "Paper airplane", "A stick (when playing fetch)"],
  solutions: ["Things you can throw", "Things you can throw", "throw", "threw", "throws", "throwing", "thrown", "toss"],
};
const typed = parseBoard(readFileSync(join(__dirname, "../boards/pinpoint/975.txt"), "utf8"));

test("solves the real LinkedIn board, Pinpoint 975", () => {
  assert.strictEqual(solve(real).guess, "Things you can throw");
  assert.ok(isSolved(real, solve(real)));
});

test("a typed board gives the same clues and answer", () => {
  assert.deepStrictEqual(typed.clues, real.clues);
  assert.ok(isSolved(real, solve(typed)));
});

test("a typed answer fits the board from its first clue, when LinkedIn's answers are missing", () => {
  const answer = solve(typed);
  assert.ok(isSolved({ clues: ["Ball"], solutions: [] }, answer));
  assert.ok(isSolved({ clues: ["Ball", "New Year's Eve party"], solutions: [] }, answer), "either apostrophe");
  assert.ok(!isSolved({ clues: ["Ball", "Bat"], solutions: [] }, answer), "another day's board");
  assert.ok(!isSolved({ clues: [], solutions: [] }, answer), "no clues to compare");
});

test("rejects an answer LinkedIn would not accept", () => {
  assert.ok(!isSolved(real, { clues: real.clues, guess: "Party supplies" }));
  assert.ok(isSolved(real, { clues: real.clues, guess: "THROW" }));
});

test("says so when there is no answer", () => {
  assert.strictEqual(solve({ clues: ["Ball"], solutions: [] }), null);
  assert.throws(() => parseBoard("Ball\nWater balloon"), /Answer/);
});

test("skips an answer too long for the guess box", () => {
  assert.strictEqual(solve({ clues: ["Ball"], solutions: ["x".repeat(51), "throw"] }).guess, "throw");
});
