// The rules of Tango, and a search that fills the board.
//
// A board is { rows, cols, cells, equal, cross }.
//   cells: one entry per cell, left to right, top to bottom. 0 is empty, 1 is a sun, 2 is a moon.
//   equal: pairs of neighbouring cells joined by "=", like [12, 18].
//   cross: pairs of neighbouring cells joined by "x".
// A solution is the same list of cells with no empty ones left.
(() => {
  const EMPTY = 0;
  const SUN = 1;
  const MOON = 2;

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
  function solve(board) {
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

  // Checks an answer against the rules without trusting the search.
  function isSolved({ rows, cols, cells, equal, cross }, answer) {
    const lineIsFine = (line) =>
      line.filter((value) => value === SUN).length * 2 === line.length &&
      line.every((value, i) => i < 2 || value !== line[i - 1] || value !== line[i - 2]);
    const row = (r) => answer.slice(r * cols, (r + 1) * cols);
    const col = (c) => answer.filter((_, cell) => cell % cols === c);
    return (
      answer.length === rows * cols &&
      answer.every((value) => value === SUN || value === MOON) &&
      cells.every((value, cell) => value === EMPTY || value === answer[cell]) &&
      Array.from({ length: rows }, (_, r) => row(r)).every(lineIsFine) &&
      Array.from({ length: cols }, (_, c) => col(c)).every(lineIsFine) &&
      equal.every(([a, b]) => answer[a] === answer[b]) &&
      cross.every(([a, b]) => answer[a] !== answer[b])
    );
  }

  // Reads a board from text. Each cell is 3 characters wide: S is a sun, M is a moon, "." is empty. The 4th character is the
  // sign to its right, "=" or "x". Between two rows of cells is a line with the sign under each cell.
  function parseBoard(text) {
    const lines = text.replace(/\r/g, "").replace(/\n+$/, "").split("\n");
    const cellLines = lines.filter((_, i) => i % 2 === 0);
    const rows = cellLines.length;
    const cols = Math.max(...cellLines.map((line) => Math.ceil(line.trimEnd().length / 4)));
    const cells = [];
    const equal = [];
    const cross = [];
    const addSign = (sign, pair) => {
      if (sign === "=") equal.push(pair);
      if (sign === "x") cross.push(pair);
    };
    for (let cell = 0; cell < rows * cols; cell++) {
      const row = Math.floor(cell / cols);
      const at = (cell % cols) * 4;
      const value = [".", "S", "M"].indexOf(cellLines[row].slice(at, at + 3).trim());
      if (value < 0) throw new Error(`Row ${row + 1}, column ${(cell % cols) + 1} is not S, M or "."`);
      cells.push(value);
      addSign(cellLines[row][at + 3], [cell, cell + 1]);
      addSign((lines[row * 2 + 1] ?? "").slice(at, at + 3).trim(), [cell, cell + cols]);
    }
    return { rows, cols, cells, equal, cross };
  }

  // S for a sun and M for a moon, laid out like the board.
  function formatAnswer({ rows, cols }, answer) {
    return Array.from({ length: rows }, (_, row) =>
      answer.slice(row * cols, (row + 1) * cols).map((value) => ` ${".SM"[value]}`).join(""),
    ).join("\n");
  }

  Games.add("tango", { name: "Tango", settings: [Games.finishAt], solve, isSolved, parseBoard, formatAnswer });
})();
