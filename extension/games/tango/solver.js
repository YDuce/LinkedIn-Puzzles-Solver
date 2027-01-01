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

  // Goes row by row. Each row takes a whole filling that fits its given cells and signs, and is
  // checked against the rows above. A row of 6 has only 14 legal fillings, so few are ever tried.
  // A filling is a number whose bits are the suns. compare/tango.js times this against other ways.
  function solve({ rows, cols, cells, equal, cross }) {
    const full = (1 << cols) - 1;
    const fits = [];
    for (let suns = 0; suns <= full; suns++) {
      let count = 0;
      for (let i = 0; i < cols; i++) count += (suns >> i) & 1;
      const moons = ~suns & full;
      if (count * 2 === cols && !(suns & (suns >> 1) & (suns >> 2)) && !(moons & (moons >> 1) & (moons >> 2))) fits.push(suns);
    }
    // Per row: cells that must be suns or moons, and signs to the right and to the row above.
    const need = Array.from({ length: rows }, () => ({ sun: 0, moon: 0, same: 0, differ: 0, sameUp: 0, differUp: 0 }));
    cells.forEach((value, cell) => {
      if (value) need[(cell / cols) | 0][value === SUN ? "sun" : "moon"] |= 1 << cell % cols;
    });
    for (const [pairs, name] of [[equal, "same"], [cross, "differ"]])
      for (const [a, b] of pairs) {
        const [low, high] = a < b ? [a, b] : [b, a];
        if (high - low === 1) need[(low / cols) | 0][name] |= 1 << low % cols;
        else need[(high / cols) | 0][`${name}Up`] |= 1 << high % cols;
      }
    const options = need.map(({ sun, moon, same, differ }) =>
      fits.filter((suns) => {
        const change = suns ^ (suns >> 1);
        return (suns & sun) === sun && !(suns & moon) && !(change & same) && (change & differ) === differ;
      }),
    );
    const chosen = Array(rows).fill(0);
    const counts = Array(cols).fill(0);
    const half = rows / 2;
    const place = (row) => {
      if (row === rows) return true;
      const { sameUp, differUp } = need[row];
      const up = row ? chosen[row - 1] : 0;
      const upTwo = row > 1 ? chosen[row - 2] : ~up;
      for (const suns of options[row]) {
        const change = suns ^ up;
        if (change & sameUp || (change & differUp) !== differUp) continue;
        if (suns & up & upTwo || ~suns & ~up & ~upTwo & full) continue;
        let ok = true;
        for (let i = 0; i < cols; i++) {
          counts[i] += (suns >> i) & 1;
          if (counts[i] > half || row + 1 - counts[i] > half) ok = false;
        }
        chosen[row] = suns;
        if (ok && place(row + 1)) return true;
        for (let i = 0; i < cols; i++) counts[i] -= (suns >> i) & 1;
      }
      return false;
    };
    if (!place(0)) return null;
    return cells.map((_, cell) => ((chosen[(cell / cols) | 0] >> cell % cols) & 1 ? SUN : MOON));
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

  // Reads a board from text. Each cell is 3 characters wide: S is a sun, M is a moon, "." is empty.
  // The 4th character is the sign to its right, "=" or "x". Between two rows of cells is a line with
  // the sign under each cell.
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

  Games.add("tango", { name: "Tango", linkedInNumber: 5, settings: [Games.finishAt], solve, isSolved, parseBoard, formatAnswer });
})();
