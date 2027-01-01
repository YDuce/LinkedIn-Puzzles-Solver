// The rules of Sumbreak, and a search that finds the merges.
//
// A board is { rows, cols, tiles }, with one tile per cell, left to right, top to bottom.
//   5     a number. It merges with an equal number beside it, and they become their sum.
//   "+3"  a wildcard. It merges with any number beside it, and adds 3 to it.
//   "×2"  a wildcard that multiplies.
//   null  an empty cell. Nothing ever moves into one.
// A solution is a list of merges [from, to]. The result lands on `to`, and `from` becomes empty.
(() => {
  const isNumber = (tile) => typeof tile === "number";

  const amountOf = (wildcard) => Number(wildcard.slice(1));

  function apply(number, wildcard) {
    const made = wildcard[0] === "+" ? number + amountOf(wildcard) : number * amountOf(wildcard);
    return made >= 1 ? made : null; // the game refuses anything below 1
  }

  // Every wildcard seen so far makes numbers bigger, but the game would also accept one like "+-2".
  const grows = (tile) => isNumber(tile) || tile === null || amountOf(tile) > (tile[0] === "+" ? 0 : 1);

  // What two tiles make together, or null if they can't merge.
  function merge(a, b) {
    if (a == null || b == null) return null;
    if (isNumber(a) && isNumber(b)) return a === b ? a + b : null;
    if (isNumber(a)) return apply(a, b);
    if (isNumber(b)) return apply(b, a);
    return null;
  }

  function buildNeighbours({ rows, cols }) {
    return Array.from({ length: rows * cols }, (_, cell) => {
      const col = cell % cols;
      const around = [];
      if (cell >= cols) around.push(cell - cols);
      if (col < cols - 1) around.push(cell + 1);
      if (cell < (rows - 1) * cols) around.push(cell + cols);
      if (col > 0) around.push(cell - 1);
      return around;
    });
  }

  // Merges only ever make numbers bigger. So whatever the smallest number merges with first is
  // already beside it now, and that merge can be made right away without losing any answer.
  // Each step therefore only tries the merges of one smallest number, the one with the fewest.
  // If a wildcard could make a number smaller that no longer holds, so every merge is tried.
  function solve(board) {
    const neighbours = buildNeighbours(board);
    const tiles = [...board.tiles];
    const merges = [];
    const deadEnds = new Set();
    let left = tiles.filter((tile) => tile !== null).length;

    // Tiles can't cross empty cells, so all of them must stay in one group.
    const inOneGroup = () => {
      const start = tiles.findIndex((tile) => tile !== null);
      const seen = new Set([start]);
      for (const cell of seen) for (const next of neighbours[cell]) if (tiles[next] !== null) seen.add(next);
      return seen.size === left;
    };

    const partnersOf = (cell) => neighbours[cell].filter((next) => merge(tiles[cell], tiles[next]) !== null);

    // The [cell, partner] pairs worth trying next.
    const pairsToTry = () => {
      const numbers = tiles.flatMap((tile, cell) => (isNumber(tile) ? [cell] : []));
      const pairsOf = (cell) => partnersOf(cell).map((partner) => [cell, partner]);
      if (!tiles.every(grows)) return numbers.flatMap(pairsOf);
      const smallest = Math.min(...numbers.map((cell) => tiles[cell]));
      return numbers
        .filter((cell) => tiles[cell] === smallest)
        .map(pairsOf)
        .reduce((best, pairs) => (pairs.length < best.length ? pairs : best));
    };

    const search = () => {
      if (left === 1) return tiles.some(isNumber);
      const key = tiles.join();
      if (deadEnds.has(key)) return false;
      if (inOneGroup() && tiles.some(isNumber)) {
        for (const [cell, partner] of pairsToTry()) {
          for (const [from, to] of [[cell, partner], [partner, cell]]) {
            const before = [tiles[from], tiles[to]];
            tiles[to] = merge(...before);
            tiles[from] = null;
            left--;
            merges.push([from, to]);
            if (search()) return true;
            merges.pop();
            left++;
            [tiles[from], tiles[to]] = before;
          }
        }
      }
      deadEnds.add(key);
      return false;
    };

    return search() ? merges : null;
  }

  // Plays the merges by the rules without trusting the search.
  function isSolved(board, merges) {
    const neighbours = buildNeighbours(board);
    const tiles = [...board.tiles];
    for (const [from, to] of merges) {
      const made = merge(tiles[from], tiles[to]);
      if (made === null || !neighbours[from].includes(to)) return false;
      tiles[to] = made;
      tiles[from] = null;
    }
    const last = tiles.filter((tile) => tile !== null);
    return last.length === 1 && isNumber(last[0]);
  }

  // One line per row, with spaces between the tiles and "." for an empty cell. ×2 can be typed as x2.
  function parseBoard(text) {
    const lines = text.trim().split("\n").map((line) => line.trim().split(/\s+/));
    const cols = lines[0].length;
    const tiles = lines.flat().map((tile) => {
      if (tile === ".") return null;
      if (/^\d+$/.test(tile)) return Number(tile);
      if (/^[+×xX*]-?\d+$/.test(tile)) return tile.replace(/^[xX*]/, "×");
      throw new Error(`Can't read the Sumbreak tile "${tile}". Tiles look like 5, +3, x2 or "." for empty.`);
    });
    if (lines.some((line) => line.length !== cols)) throw new Error("Every row of a Sumbreak board needs the same number of tiles.");
    return { rows: lines.length, cols, tiles };
  }

  // Lists the merges in order.
  function formatAnswer(board, merges) {
    const tiles = [...board.tiles];
    const place = (cell) => `row ${Math.floor(cell / board.cols) + 1}, column ${(cell % board.cols) + 1}`;
    return merges
      .map(([from, to], i) => {
        const line = `${i + 1}. ${tiles[from]} (${place(from)}) onto ${tiles[to]} (${place(to)})`;
        tiles[to] = merge(tiles[from], tiles[to]);
        tiles[from] = null;
        return `${line} makes ${tiles[to]}`;
      })
      .join("\n");
  }

  Games.add("sumbreak", { name: "Sumbreak", settings: [Games.finishAt], solve, isSolved, parseBoard, formatAnswer });
})();
