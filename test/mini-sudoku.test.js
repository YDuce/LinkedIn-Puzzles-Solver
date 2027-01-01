const test = require("node:test");
const assert = require("node:assert");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { solve, isSolved, parseBoard, formatAnswer } = require("../load.js")["mini-sudoku"];
const { methods } = require("../compare/mini-sudoku.js");

// Repeatable random numbers, so a failure can be run again.
function randomFrom(seed) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}

// Counts answers by trying every number in order, stopping at 2. Shares no code with the solver.
function countAnswers(board, cell = 0) {
  if (cell === 36) return 1;
  if (board[cell]) return countAnswers(board, cell + 1);
  const [row, col] = [Math.floor(cell / 6), cell % 6];
  let count = 0;
  for (let number = 1; number <= 6 && count < 2; number++) {
    const clash = board.some((other, i) => {
      const [r, c] = [Math.floor(i / 6), i % 6];
      const sameRegion = Math.floor(r / 2) === Math.floor(row / 2) && Math.floor(c / 3) === Math.floor(col / 3);
      return other === number && (r === row || c === col || sameRegion);
    });
    if (clash) continue;
    board[cell] = number;
    count += countAnswers(board, cell + 1);
    board[cell] = 0;
  }
  return count;
}

// Shuffles a finished board, then removes numbers for as long as only one answer is left.
function makeBoard(random) {
  const shuffle = (list) => {
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  };
  const rows = shuffle([0, 1, 2]).flatMap((band) => shuffle([0, 1]).map((row) => band * 2 + row));
  const cols = shuffle([0, 1]).flatMap((stack) => shuffle([0, 1, 2]).map((col) => stack * 3 + col));
  const numbers = shuffle([1, 2, 3, 4, 5, 6]);
  const answer = rows.flatMap((r) => cols.map((c) => numbers[((r % 2) * 3 + Math.floor(r / 2) + c) % 6]));
  const board = [...answer];
  for (const cell of shuffle([...board.keys()])) {
    board[cell] = 0;
    if (countAnswers(board) !== 1) board[cell] = answer[cell];
  }
  return { board, answer };
}

test("solves the real LinkedIn board, Mini Sudoku 507", () => {
  const board = parseBoard(readFileSync(join(__dirname, "../boards/mini-sudoku/507.txt"), "utf8"));
  assert.strictEqual(countAnswers([...board]), 1);
  assert.ok(isSolved(board, solve(board)));
});

test("solves 300 random boards with as few numbers as possible", (t) => {
  const random = randomFrom(6);
  const times = [];
  for (let i = 0; i < 300; i++) {
    const { board, answer } = makeBoard(random);
    const started = performance.now();
    const found = solve(board);
    times.push(performance.now() - started);
    assert.deepStrictEqual(found, answer, board.join(""));
    assert.ok(isSolved(board, found));
  }
  times.sort((a, b) => a - b);
  t.diagnostic(`middle ${times[150].toFixed(3)} ms, slowest ${times.at(-1).toFixed(2)} ms`);
});

test("every other solving method gives the same answers", () => {
  const random = randomFrom(7);
  for (let i = 0; i < 50; i++) {
    const { board, answer } = makeBoard(random);
    for (const [name, method] of Object.entries(methods)) assert.deepStrictEqual(method(board), answer, name);
  }
});

test("says so when there is no solution", () => {
  assert.strictEqual(solve(parseBoard("11" + ".".repeat(34))), null, "the same number twice in a row");
  assert.strictEqual(solve(parseBoard("12345." + ".....6" + ".".repeat(24))), null, "nothing fits in a cell");
});

test("the rule check rejects bad answers", () => {
  const board = parseBoard(readFileSync(join(__dirname, "../boards/mini-sudoku/507.txt"), "utf8"));
  const answer = solve(board);
  const swap = (a, b) => answer.map((number, i) => (i === a ? answer[b] : i === b ? answer[a] : number));
  assert.ok(!isSolved(board, board), "has empty cells");
  assert.ok(!isSolved(board, swap(3, 4)), "repeats a number in a column");
  assert.ok(!isSolved(board, answer.map((number) => (number % 6) + 1)), "changes the printed numbers");
  const noRegions = Array.from({ length: 36 }, (_, i) => ((Math.floor(i / 6) + (i % 6)) % 6) + 1);
  assert.ok(!isSolved(Array(36).fill(0), noRegions), "repeats a number in a region");
});

test("reads typed boards", () => {
  assert.deepStrictEqual(parseBoard("1.0" + ".".repeat(33)).slice(0, 3), [1, 0, 0]);
  const answer = solve(parseBoard(".".repeat(36)));
  assert.deepStrictEqual(parseBoard(formatAnswer([], answer)), answer);
  assert.throws(() => parseBoard("123"));
  assert.throws(() => parseBoard("7" + ".".repeat(35)));
});
