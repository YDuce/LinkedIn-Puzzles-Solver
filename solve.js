// Solves a board saved as text: node solve.js zip boards/zip/654.txt
const { readFileSync } = require("node:fs");
const games = require("./load.js");

async function main([id, file]) {
  const built = Object.values(games).filter((game) => game.solve);
  const game = built.find((each) => each.id === id);
  if (!game || !file) return `Usage: node solve.js <game> <file>\nGames: ${built.map((each) => each.id).join(", ")}`;
  const board = game.parseBoard(readFileSync(file, "utf8"));
  const started = performance.now();
  const answer = await game.solve(board);
  const ms = (performance.now() - started).toFixed(1);
  if (!answer) return "This board has no solution.";
  console.log(`${game.formatAnswer(board, answer)}\n\nSolved in ${ms} ms.`);
}

main(process.argv.slice(2)).then((problem) => {
  if (!problem) return;
  console.error(problem);
  process.exitCode = 1;
});
