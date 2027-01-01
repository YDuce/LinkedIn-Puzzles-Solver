// Times other ways of finding the words on the real boards: node compare/wend.js
// Each way is the solver with one part swapped, so nothing else differs. It stops if that part is gone.
const { readFileSync, readdirSync } = require("node:fs");
const { join } = require("node:path");

const source = readFileSync(join(__dirname, "../extension/games/wend/solver.js"), "utf8");
const swap = (...pairs) =>
  pairs.reduce((text, [from, to]) => {
    if (!text.includes(from)) throw new Error(`The solver no longer has: ${from}`);
    return text.replace(from, () => to);
  }, source);

const ways = {
  "fewest words through a cell first (kept)": source,
  "cells in reading order": swap(["if (!options || here.length < options.length) options = here;", "options = here; break;"]),
  "first set that fits, common or not": swap(
    ["      if (!cellsLeft) {", "      if (best) return;\n      if (!cellsLeft) {"],
    ["      for (const placement of options) {", "      for (const placement of options) {\n        if (best) return;"],
  ),
  "a tree of the whole word list": swap(
    ["if (!wanted.has(word.length)) return;", ""],
    ["if (--left[code(word, i)] < 0) return;", ";"],
  ),
};

const boardsIn = join(__dirname, "../boards/wend");

async function main() {
  for (const [name, code] of Object.entries(ways)) {
    let wend;
    new Function("Games", "require", "__dirname", code)({ add: (_, game) => (wend = game) }, require, join(__dirname, "../extension/games/wend"));
    const boards = readdirSync(boardsIn).map((file) => wend.parseBoard(readFileSync(join(boardsIn, file), "utf8")));
    const times = [];
    for (let round = 0; round < 15; round++)
      for (const board of boards) {
        const started = performance.now();
        if (!wend.isSolved(board, await wend.solve(board))) throw new Error(`${name} got a board wrong`);
        if (round >= 5) times.push(performance.now() - started); // the first rounds only warm up
      }
    times.sort((a, b) => a - b);
    console.log(`${name.padEnd(42)} middle ${times[times.length >> 1].toFixed(1)} ms, slowest ${times.at(-1).toFixed(1)} ms`);
  }
}
main();
