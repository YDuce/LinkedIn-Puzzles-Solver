// Times different ways to solve Patches on the same boards: node compare/patches.js
// The extension uses the one in extension/games/patches/solver.js. The others are kept here to compare.
const { readFileSync, readdirSync } = require("node:fs");
const { join } = require("node:path");
const { execFileSync } = require("node:child_process");
const { solve, isSolved, parseBoard, listPatches } = require("../load.js").patches;
const { makeBoard, randomFrom } = require("../random-boards/patches.js");

const corners = ({ top, left, bottom, right }) => ({ top, left, bottom, right });
const overlap = (a, b) => a.top <= b.bottom && b.top <= a.bottom && a.left <= b.right && b.left <= a.right;

// Finish the clue with the fewest patches left, then the next. Stop when a clue has none left
// or a cell can't be covered. This is how most published solvers do it.
function byClue(board) {
  const size = board.rows * board.cols;
  const answer = Array(board.clues.length).fill(null);
  const place = (open, todo, covered) => {
    if (!todo.length) return covered === size;
    const reach = new Uint8Array(size);
    const counts = new Uint16Array(board.clues.length);
    for (const { clue, cells } of open) {
      counts[clue]++;
      for (const cell of cells) reach[cell] = 1;
    }
    if (reach.reduce((sum, each) => sum + each, 0) + covered < size) return false;
    const pick = todo.reduce((best, clue) => (counts[clue] < counts[best] ? clue : best));
    const rest = todo.filter((clue) => clue !== pick);
    for (const patch of open) {
      if (patch.clue !== pick) continue;
      answer[pick] = corners(patch);
      if (place(open.filter((other) => !overlap(patch, other)), rest, covered + patch.cells.length)) return true;
    }
    return false;
  };
  return place(listPatches(board), board.clues.map((_, clue) => clue), 0) ? answer : null;
}

// Fill from the top left: the first empty cell must be the top left corner of a patch.
function inOrder(board) {
  const size = board.rows * board.cols;
  const answer = Array(board.clues.length).fill(null);
  const startingAt = Array.from({ length: size }, () => []);
  for (const patch of listPatches(board)) startingAt[patch.cells[0]].push(patch);
  const covered = new Uint8Array(size);
  const place = (from) => {
    while (from < size && covered[from]) from++;
    if (from === size) return true;
    for (const patch of startingAt[from]) {
      if (patch.cells.some((cell) => covered[cell])) continue;
      for (const cell of patch.cells) covered[cell] = 1;
      answer[patch.clue] = corners(patch);
      if (place(from + 1)) return true;
      for (const cell of patch.cells) covered[cell] = 0;
    }
    return false;
  };
  return place(0) ? answer : null;
}

// The same, but remembering covered areas that failed.
function inOrderRemembering(board) {
  const size = board.rows * board.cols;
  const answer = Array(board.clues.length).fill(null);
  const startingAt = Array.from({ length: size }, () => []);
  for (const patch of listPatches(board)) startingAt[patch.cells[0]].push(patch);
  const covered = new Uint8Array(size);
  const failed = new Set();
  const place = (from) => {
    while (from < size && covered[from]) from++;
    if (from === size) return true;
    const key = covered.join("");
    if (failed.has(key)) return false;
    for (const patch of startingAt[from]) {
      if (patch.cells.some((cell) => covered[cell])) continue;
      for (const cell of patch.cells) covered[cell] = 1;
      answer[patch.clue] = corners(patch);
      if (place(from + 1)) return true;
      for (const cell of patch.cells) covered[cell] = 0;
    }
    failed.add(key);
    return false;
  };
  return place(0) ? answer : null;
}

// The hardest cell first, like the extension, but filtering a plain list of patches at each step
// and remembering covered areas that failed.
function hardestCell(board) {
  const size = board.rows * board.cols;
  const answer = Array(board.clues.length).fill(null);
  const covered = new Uint8Array(size);
  const failed = new Set();

  const place = (open) => {
    const ways = new Uint16Array(size);
    for (const { cells } of open) for (const cell of cells) ways[cell]++;
    let hardest = -1;
    for (let cell = 0; cell < size; cell++)
      if (!covered[cell] && (hardest < 0 || ways[cell] < ways[hardest])) hardest = cell;
    if (hardest < 0) return true;
    const key = covered.join("");
    if (failed.has(key)) return false;
    for (const patch of open) {
      if (!patch.cells.includes(hardest)) continue;
      for (const cell of patch.cells) covered[cell] = 1;
      if (place(open.filter((other) => !overlap(patch, other)))) {
        answer[patch.clue] = corners(patch);
        return true;
      }
      for (const cell of patch.cells) covered[cell] = 0;
    }
    failed.add(key);
    return false;
  };

  return place(listPatches(board)) ? answer : null;
}

const methods = {
  "dancing links (used)": solve,
  "hardest cell, plain lists": hardestCell,
  "hardest clue first": byClue,
  "top left to bottom right": inOrder,
  "top left, remembering": inOrderRemembering,
};
module.exports = { methods };

const folder = join(__dirname, "../boards/patches");
const realBoards = () => readdirSync(folder).map((file) => parseBoard(readFileSync(join(folder, file), "utf8")));
const timed = (method, board) => {
  const started = performance.now();
  const answer = method(board);
  const ms = performance.now() - started;
  if (!answer || !isSolved(board, answer)) throw new Error("Wrong answer");
  return ms;
};
const middle = (times) => times.sort((a, b) => a - b)[Math.floor(times.length / 2)];

if (require.main === module) {
  const [flag, name] = process.argv.slice(2);
  if (flag === "--first") {
    console.log(timed(methods[name], realBoards()[0]));
  } else {
    const random = randomFrom(1);
    const boards = Array.from({ length: 1000 }, (_, i) => makeBoard(6 + (i % 3), [1, 0.4, 0][Math.floor(i / 3) % 3], random));
    const rows = {};
    for (const [name, method] of Object.entries(methods)) {
      // A page solves one board from a cold start, so time the first solve in a new process.
      const first = Array.from({ length: 15 }, () => Number(execFileSync(process.execPath, [__filename, "--first", name])));
      const times = boards.map((board) => timed(method, board));
      rows[name] = { "real board, first solve (ms)": middle(first).toFixed(2), "random, middle (ms)": middle(times).toFixed(2), "random, slowest (ms)": times.at(-1).toFixed(1) };
    }
    console.table(rows);
  }
}
