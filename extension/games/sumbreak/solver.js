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
    const size = board.tiles.length;
    const smallestFirst = board.tiles.every(grows);
    const merges = [];
    const deadEnds = new Set();

    // Each tile is a kind and a value, in plain number lists, which is about twice as fast as the tiles themselves.
    const [EMPTY, NUMBER, ADD, TIMES] = [0, 1, 2, 3];
    const kinds = new Uint8Array(size);
    const values = new Float64Array(size);
    board.tiles.forEach((tile, cell) => {
      if (tile === null) return;
      kinds[cell] = isNumber(tile) ? NUMBER : tile[0] === "+" ? ADD : TIMES;
      values[cell] = isNumber(tile) ? tile : amountOf(tile);
    });
    let left = board.tiles.filter((tile) => tile !== null).length;

    // What the number in `cell` makes with the tile beside it, or 0 if they can't merge.
    const made = (cell, next) => {
      if (kinds[next] === EMPTY) return 0;
      if (kinds[next] === NUMBER) return values[cell] === values[next] ? values[cell] * 2 : 0;
      return Math.max(0, kinds[next] === ADD ? values[cell] + values[next] : values[cell] * values[next]);
    };

    // Tiles can't cross empty cells, so all of them must stay in one group.
    const seen = new Uint8Array(size);
    const stack = new Uint8Array(size);
    const inOneGroup = () => {
      seen.fill(0);
      const start = kinds.findIndex((kind) => kind !== EMPTY);
      let top = 0;
      let count = 1;
      stack[top++] = start;
      seen[start] = 1;
      while (top) {
        for (const next of neighbours[stack[--top]]) {
          if (seen[next] || kinds[next] === EMPTY) continue;
          seen[next] = 1;
          stack[top++] = next;
          count++;
        }
      }
      return count === left;
    };

    // The smallest number with the fewest merges, or -1 if one of the smallest has none.
    const pickCell = () => {
      let smallest = Infinity;
      for (let cell = 0; cell < size; cell++) if (kinds[cell] === NUMBER && values[cell] < smallest) smallest = values[cell];
      let best = -1;
      let fewest = Infinity;
      for (let cell = 0; cell < size; cell++) {
        if (kinds[cell] !== NUMBER || values[cell] !== smallest) continue;
        let count = 0;
        for (const next of neighbours[cell]) if (made(cell, next)) count++;
        if (!count) return -1;
        if (count < fewest) [best, fewest] = [cell, count];
      }
      return best;
    };

    const tryMerge = (from, to, result) => {
      const [fromKind, fromValue, toKind, toValue] = [kinds[from], values[from], kinds[to], values[to]];
      kinds[from] = EMPTY;
      values[from] = 0;
      kinds[to] = NUMBER;
      values[to] = result;
      left--;
      merges.push([from, to]);
      if (search()) return true;
      merges.pop();
      left++;
      kinds[from] = fromKind;
      values[from] = fromValue;
      kinds[to] = toKind;
      values[to] = toValue;
      return false;
    };

    const tryCell = (cell) => {
      for (const next of neighbours[cell]) {
        const result = made(cell, next);
        if (result && (tryMerge(cell, next, result) || tryMerge(next, cell, result))) return true;
      }
      return false;
    };

    const search = () => {
      if (left === 1) return kinds.includes(NUMBER);
      if (!inOneGroup()) return false;
      const cells = smallestFirst ? [pickCell()] : [...kinds.keys()].filter((cell) => kinds[cell] === NUMBER);
      if (cells[0] === -1) return false;
      const key = `${values.join()} ${kinds.join("")}`;
      if (deadEnds.has(key)) return false;
      if (cells.some(tryCell)) return true;
      deadEnds.add(key);
      return false;
    };

    return left && search() ? merges : null;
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

  Games.add("sumbreak", { name: "Sumbreak", linkedInNumber: 9, settings: [Games.finishAt], solve, isSolved, parseBoard, formatAnswer });
})();
