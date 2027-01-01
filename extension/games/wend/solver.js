// The rules of Wend, and a search that finds the words.
//
// A board is { rows, cols, letters, lengths, solution }.
//   letters: one character per cell, left to right, top to bottom. "." is a grey cell with no letter.
//   lengths: how many letters each hidden word has, in any order.
//   solution: the hidden words as lists of cells, when LinkedIn's page gave them. Otherwise left out.
// An answer is a list of { word, path }, where the path is the cells the word passes through, in order.
(() => {
  const HOLE = ".";

  function buildNeighbours({ rows, cols, letters }) {
    return Array.from({ length: rows * cols }, (_, cell) => {
      const col = cell % cols;
      const around = [];
      if (cell >= cols) around.push(cell - cols);
      if (col < cols - 1) around.push(cell + 1);
      if (cell < (rows - 1) * cols) around.push(cell + cols);
      if (col > 0) around.push(cell - 1);
      return letters[cell] === HOLE ? [] : around.filter((next) => letters[next] !== HOLE);
    });
  }

  // words.txt has one word per line, common words first, then an empty line and the rest.
  // It is large, so it loads only when a Wend board is solved or its page is open.
  let lists;
  async function loadWords() {
    const text = globalThis.chrome?.runtime
      ? await (await fetch(chrome.runtime.getURL("games/wend/words.txt"))).text()
      : require("node:fs").readFileSync(`${__dirname}/words.txt`, "utf8");
    const [common, rest] = text.trim().split(/\r?\n\r?\n/).map((part) => part.split(/\r?\n/));
    return { common, all: [...common, ...rest] };
  }
  const words = () => (lists ??= loadWords());

  // Keeps the words the board has the right lengths and letters for, as a tree of letters.
  // Few words survive, so this is much quicker than a tree of the whole list.
  function buildTree(letters, lengths, words) {
    const code = (text, i) => text.charCodeAt(i) - 65;
    const onBoard = new Int8Array(26);
    for (let i = 0; i < letters.length; i++) if (letters[i] !== HOLE) onBoard[code(letters, i)]++;
    const wanted = new Set(lengths);
    const left = new Int8Array(26);
    const tree = { next: [] };
    words.forEach((word, rank) => {
      if (!wanted.has(word.length)) return;
      left.set(onBoard);
      for (let i = 0; i < word.length; i++) if (--left[code(word, i)] < 0) return;
      let node = tree;
      for (let i = 0; i < word.length; i++) node = node.next[code(word, i)] ??= { next: [] };
      // The list runs from common to rare. Rarer words cost more.
      node.cost ??= Math.log(rank + 100);
    });
    return tree;
  }

  // Every way to trace a listed word on the board.
  function findPlacements({ letters }, neighbours, tree) {
    const codes = [...letters].map((letter) => letter.charCodeAt(0) - 65);
    const used = new Uint8Array(codes.length);
    const path = [];
    const placements = [];
    const walk = (cell, parent) => {
      const node = parent.next[codes[cell]];
      if (!node) return;
      used[cell] = 1;
      path.push(cell);
      if (node.cost !== undefined) placements.push({ path: [...path], cost: node.cost });
      for (const next of neighbours[cell]) if (!used[next]) walk(next, node);
      path.pop();
      used[cell] = 0;
    };
    codes.forEach((_, cell) => letters[cell] !== HOLE && walk(cell, tree));
    return placements;
  }

  // Picks words that cover every letter once. LinkedIn accepts only its own words, and several sets
  // can fit, so this returns the set with the most common words. `words` runs from common to rare.
  function search(board, words, found, wrong) {
    const letters = [...board.letters];
    const lengths = [...board.lengths];
    for (const { path } of found) {
      for (const cell of path) letters[cell] = HOLE;
      lengths.splice(lengths.indexOf(path.length), 1);
    }
    const rest = { ...board, letters: letters.join(""), lengths };
    const open = letters.flatMap((letter, cell) => (letter === HOLE ? [] : [cell]));
    if (open.length !== lengths.reduce((sum, length) => sum + length, 0)) return null;

    const banned = new Set(wrong.map(({ path }) => String(path)));
    const placements = findPlacements(rest, buildNeighbours(rest), buildTree(rest.letters, lengths, words))
      .filter(({ path }) => !banned.has(String(path)))
      .sort((a, b) => a.cost - b.cost);
    const through = letters.map(() => []); // the placements that use each cell
    const cheapest = []; // the lowest cost of a word of each length
    for (const placement of placements) {
      for (const cell of placement.path) through[cell].push(placement);
      cheapest[placement.path.length] ??= placement.cost;
    }
    if (lengths.some((length) => cheapest[length] === undefined)) return null;

    const wordsLeft = [];
    for (const length of lengths) wordsLeft[length] = (wordsLeft[length] ?? 0) + 1;
    const covered = new Uint8Array(letters.length);
    const chosen = [];
    let best = null;
    let bestCost = Infinity;
    const fits = ({ path }) => {
      if (!wordsLeft[path.length]) return false;
      for (const cell of path) if (covered[cell]) return false;
      return true;
    };

    // `floor` is the lowest total cost this branch could still end with.
    const choose = (floor, cellsLeft) => {
      if (!cellsLeft) {
        best = chosen.map(({ path }) => path);
        bestCost = floor;
        return;
      }
      // Work on the cell with the fewest words through it.
      let options = null;
      for (const cell of open) {
        if (covered[cell]) continue;
        const here = [];
        for (const placement of through[cell]) {
          if (floor + placement.cost - cheapest[placement.path.length] >= bestCost || !fits(placement)) continue;
          here.push(placement);
          if (options && here.length >= options.length) break;
        }
        if (!here.length) return;
        if (!options || here.length < options.length) options = here;
      }
      for (const placement of options) {
        const { path, cost } = placement;
        const next = floor + cost - cheapest[path.length];
        if (next >= bestCost) continue;
        for (const cell of path) covered[cell] = 1;
        wordsLeft[path.length]--;
        chosen.push(placement);
        choose(next, cellsLeft - path.length);
        chosen.pop();
        wordsLeft[path.length]++;
        for (const cell of path) covered[cell] = 0;
      }
    };
    choose(lengths.reduce((sum, length) => sum + cheapest[length], 0), open.length);
    return best && [...found, ...best.map((path) => ({ word: path.map((cell) => board.letters[cell]).join(""), path }))];
  }

  // `found` and `wrong` hold words LinkedIn has already accepted or refused.
  // Rare words are only tried when the common ones can't fill the board.
  async function solve(board, { found = [], wrong = [] } = {}) {
    const given = board.solution?.map((path) => ({ word: path.map((cell) => board.letters[cell]).join(""), path }));
    if (given && !wrong.length && isSolved(board, given)) return given;
    const { common, all } = await words();
    return search(board, common, found, wrong) ?? search(board, all, found, wrong);
  }

  // Checks an answer against the rules without trusting the search. It can't know LinkedIn's words.
  function isSolved(board, answer) {
    const neighbours = buildNeighbours(board);
    const cells = answer.flatMap(({ path }) => path);
    const sorted = (list) => String([...list].sort((a, b) => a - b));
    return (
      cells.length === [...board.letters].filter((letter) => letter !== HOLE).length &&
      new Set(cells).size === cells.length &&
      answer.every(({ word, path }) => word === path.map((cell) => board.letters[cell]).join("") && !word.includes(HOLE)) &&
      answer.every(({ path }) => path.every((cell, i) => i === 0 || neighbours[path[i - 1]].includes(cell))) &&
      sorted(answer.map(({ word }) => word.length)) === sorted(board.lengths)
    );
  }

  // Reads a board from text: a line of letters per row, "." for a grey cell, then the word lengths:
  //   CAT
  //   .SO
  //   2 3
  function parseBoard(text) {
    const lines = text.toUpperCase().split("\n").map((line) => line.trim()).filter(Boolean);
    const rows = lines.filter((line) => !/\d/.test(line)).map((line) => line.replace(/\s/g, ""));
    const cols = Math.max(...rows.map((row) => row.length));
    return {
      rows: rows.length,
      cols,
      letters: rows.map((row) => row.padEnd(cols, HOLE)).join(""),
      lengths: (lines.filter((line) => /\d/.test(line)).join(" ").match(/\d+/g) ?? []).map(Number),
    };
  }

  // Shows where each word starts and which way it goes.
  function formatAnswer({ cols }, answer) {
    const arrows = { [-cols]: "↑", [cols]: "↓", [-1]: "←", 1: "→" };
    const longest = Math.max(...answer.map(({ word }) => word.length));
    return answer
      .map(({ word, path }) => {
        const steps = path.slice(1).map((cell, i) => arrows[cell - path[i]]).join("");
        return `${word.padEnd(longest)}  row ${Math.floor(path[0] / cols) + 1}, column ${(path[0] % cols) + 1}  ${steps}`;
      })
      .join("\n");
  }

  Games.add("wend", { name: "Wend", linkedInNumber: 4, settings: [Games.finishAt], words, solve, isSolved, parseBoard, formatAnswer });
})();
