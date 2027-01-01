// Solves a board saved as text: node solve.js boards/654.txt
const { readFileSync } = require("node:fs");
const { solve } = require("./extension/solver.js");

// Each cell is 3 characters wide, then "|" for a wall or a space.
// Between two rows of cells is a line with "---" under each cell that has a wall below it.
function parseBoard(text) {
  const lines = text.replace(/\r/g, "").replace(/\n+$/, "").split("\n");
  const cellLines = lines.filter((_, i) => i % 2 === 0);
  const rows = cellLines.length;
  const cols = Math.max(...cellLines.map((line) => Math.ceil(line.trimEnd().length / 4)));
  const numbers = [];
  const walls = [];
  for (let cell = 0; cell < rows * cols; cell++) {
    const row = Math.floor(cell / cols);
    const at = (cell % cols) * 4;
    numbers.push(Number(cellLines[row].slice(at, at + 3).replace(".", "")));
    if (cellLines[row][at + 3] === "|") walls.push([cell, cell + 1]);
    if (lines[row * 2 + 1]?.slice(at, at + 3).includes("-")) walls.push([cell, cell + cols]);
  }
  return { rows, cols, numbers, walls };
}

module.exports = { parseBoard };

if (require.main === module) {
  const board = parseBoard(readFileSync(process.argv[2], "utf8"));
  const started = performance.now();
  const path = solve(board);
  const ms = (performance.now() - started).toFixed(1);
  if (!path) {
    console.log("This board has no solution.");
    process.exit(1);
  }
  const step = new Map(path.map((cell, i) => [cell, i + 1]));
  for (let row = 0; row < board.rows; row++) {
    console.log(Array.from({ length: board.cols }, (_, col) => String(step.get(row * board.cols + col)).padStart(4)).join(""));
  }
  console.log(`\nSolved in ${ms} ms. Each cell shows its step in the path.`);
}
