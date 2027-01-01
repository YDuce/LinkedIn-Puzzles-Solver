// Times different ways to solve Tango on the same boards: node compare/tango.js
// Every answer is checked against the rules. The extension uses the first method.
const { execFileSync } = require("node:child_process");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");

const EMPTY = 0;
const SUN = 1;
const MOON = 2;

// What the extension uses: row by row.
const inExtension = (board) => require("../load.js").tango.solve(board);

// Line by line: fill each cell that is the same in every filling a row or column can still have.
// Every way to fill a line with as many suns as moons and never three alike together.
// A filling is a number whose bits are the suns. A line of 6 has only 14.
const fillings = new Map();
function fillingsOf(length) {
  if (!fillings.has(length)) {
    const all = [];
    for (let suns = 0; suns < 1 << length; suns++) {
      let count = 0;
      let fits = true;
      for (let i = 0; i < length; i++) {
        count += (suns >> i) & 1;
        const three = (suns >> i) & 7;
        if (i + 2 < length && (three === 0 || three === 7)) fits = false;
      }
      if (fits && count * 2 === length) all.push(suns);
    }
    fillings.set(length, all);
  }
  return fillings.get(length);
}

// Each row and column, with the fillings its signs allow.
function buildLines({ rows, cols, equal, cross }) {
  const lines = [];
  for (let row = 0; row < rows; row++) lines.push(Array.from({ length: cols }, (_, col) => row * cols + col));
  for (let col = 0; col < cols; col++) lines.push(Array.from({ length: rows }, (_, row) => row * cols + col));
  const signs = [...equal.map((pair) => [...pair, 0]), ...cross.map((pair) => [...pair, 1])];
  return lines.map((cells) => {
    const inLine = signs
      .map(([a, b, differ]) => [cells.indexOf(a), cells.indexOf(b), differ])
      .filter(([a, b]) => a >= 0 && b >= 0);
    const options = fillingsOf(cells.length).filter((suns) =>
      inLine.every(([a, b, differ]) => (((suns >> a) ^ (suns >> b)) & 1) === differ),
    );
    return { cells, options };
  });
}

// Compares the fillings that still fit each line. A cell that is the same in all of them is
// known, which narrows the line crossing it. Most boards are finished by this alone. If it
// runs dry, it tries each filling of the line with the fewest left.
function lineByLine(board) {
  const { rows, cols } = board;
  const lines = buildLines(board);
  const everyLine = lines.map((_, i) => i);

  const fitting = ({ cells, options }, filled) => {
    let suns = 0;
    let moons = 0;
    for (let i = 0; i < cells.length; i++) {
      if (filled[cells[i]] === SUN) suns |= 1 << i;
      else if (filled[cells[i]] === MOON) moons |= 1 << i;
    }
    return options.filter((option) => (option & suns) === suns && (option & moons) === 0);
  };

  // Fills in everything that is certain. Returns false if the rules can't be met.
  const fillCertain = (filled, todo) => {
    const waiting = new Set(todo);
    for (const index of waiting) {
      waiting.delete(index);
      const line = lines[index];
      const options = fitting(line, filled);
      if (!options.length) return false;
      const alwaysSun = options.reduce((a, b) => a & b);
      const everSun = options.reduce((a, b) => a | b);
      line.cells.forEach((cell, i) => {
        if (filled[cell] !== EMPTY) return;
        if ((alwaysSun >> i) & 1) filled[cell] = SUN;
        else if (!((everSun >> i) & 1)) filled[cell] = MOON;
        else return;
        waiting.add(index < rows ? rows + (cell % cols) : Math.floor(cell / cols));
      });
    }
    return true;
  };

  const search = (filled, todo) => {
    if (!fillCertain(filled, todo)) return null;
    let best = -1;
    let bestOptions = null;
    for (const index of everyLine) {
      if (!lines[index].cells.some((cell) => filled[cell] === EMPTY)) continue;
      const options = fitting(lines[index], filled);
      if (!bestOptions || options.length < bestOptions.length) [best, bestOptions] = [index, options];
    }
    if (!bestOptions) return filled;
    for (const option of bestOptions) {
      const next = [...filled];
      lines[best].cells.forEach((cell, i) => (next[cell] = (option >> i) & 1 ? SUN : MOON));
      const answer = search(next, everyLine);
      if (answer) return answer;
    }
    return null;
  };

  return search([...board.cells], everyLine);
}

// Shared by the two methods below: may `value` go in `cell`, given what is filled around it?
function allowed({ rows, cols, signs }, filled, cell, value) {
  for (const [next, differ] of signs[cell]) if (filled[next] && (filled[next] !== value) !== differ) return false;
  const row = (cell / cols) | 0;
  const col = cell % cols;
  for (const [start, step, length, at] of [[row * cols, 1, cols, col], [col, cols, rows, row]]) {
    const is = (i) => i >= 0 && i < length && filled[start + i * step] === value;
    if ((is(at - 1) && (is(at - 2) || is(at + 1))) || (is(at + 1) && is(at + 2))) return false;
    let count = 0;
    for (let i = 0; i < length; i++) if (i !== at && is(i)) count++;
    if (count * 2 >= length) return false;
  }
  return true;
}
function withSigns(board) {
  const signs = board.cells.map(() => []);
  for (const [pairs, differ] of [[board.equal, false], [board.cross, true]])
    for (const [a, b] of pairs) {
      signs[a].push([b, differ]);
      signs[b].push([a, differ]);
    }
  return { ...board, signs };
}

// Cell by cell: try a sun, then a moon, and step back when neither is allowed.
function cellByCell(input) {
  const board = withSigns(input);
  const filled = [...board.cells];
  const place = (cell) => {
    while (cell < filled.length && filled[cell]) cell++;
    if (cell === filled.length) return true;
    for (const value of [SUN, MOON]) {
      if (!allowed(board, filled, cell, value)) continue;
      filled[cell] = value;
      if (place(cell + 1)) return true;
      filled[cell] = EMPTY;
    }
    return false;
  };
  return place(0) ? filled : null;
}

// Like a person: fill any cell where only one symbol is allowed, and guess when there is none.
function forcedMoves(input) {
  const board = withSigns(input);
  const search = (filled) => {
    let guess = -1;
    for (let moved = true; moved; ) {
      moved = false;
      guess = -1;
      for (let cell = 0; cell < filled.length; cell++) {
        if (filled[cell]) continue;
        const sun = allowed(board, filled, cell, 1);
        const moon = allowed(board, filled, cell, 2);
        if (!sun && !moon) return null;
        if (sun && moon) guess = cell;
        else {
          filled[cell] = sun ? 1 : 2;
          moved = true;
        }
      }
    }
    if (guess < 0) return filled;
    for (const value of [SUN, MOON]) {
      const next = [...filled];
      next[guess] = value;
      const answer = search(next);
      if (answer) return answer;
    }
    return null;
  };
  return search([...board.cells]);
}

const methods = { "in extension": inExtension, "line by line": lineByLine, "cell by cell": cellByCell, "forced moves": forcedMoves };
module.exports = { methods };

if (require.main === module) {
  const { tango } = require("../load.js");
  const time = (solve, board) => {
    const started = performance.now();
    const answer = solve(board);
    const ms = performance.now() - started;
    if (!answer || !tango.isSolved(board, answer)) throw new Error(`Wrong answer: ${JSON.stringify(board)}`);
    return ms;
  };
  const middle = (list) => list.sort((a, b) => a - b)[list.length >> 1];
  const real = tango.parseBoard(readFileSync(join(__dirname, "../boards/tango/815.txt"), "utf8"));
  const only = process.argv[2];
  if (only) console.log(time(methods[only], real));
  else {
    // The extension solves one board per page, so the first solve in a new process matters most.
    const { makeBoard, randomFrom } = require("../random-boards/tango.js");
    const random = randomFrom(6);
    const boards = Array.from({ length: 300 }, () => makeBoard(6, Math.floor(random() * 11), random).board);
    for (const [name, solve] of Object.entries(methods)) {
      const first = Array.from({ length: 15 }, () => Number(execFileSync(process.execPath, [__filename, name])));
      for (const board of boards) time(solve, board); // warm up
      const times = boards.map((board) => time(solve, board));
      const worst = Math.max(...times);
      console.log(`${name.padEnd(13)} first solve ${middle(first).toFixed(2)} ms | 300 boards: middle ${middle(times).toFixed(3)}, slowest ${worst.toFixed(2)} ms`);
    }
  }
}
