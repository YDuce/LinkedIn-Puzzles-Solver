// The rules of Zip, and a search that finds the path.
//
// A board is { rows, cols, numbers, walls }.
//   numbers: one entry per cell, left to right, top to bottom. 0 means no number.
//   walls:   pairs of neighbouring cells you cannot move between, like [8, 14].
// A solution is the list of cells in the order the path visits them.
(() => {
  function buildNeighbours({ rows, cols, walls }) {
    const size = rows * cols;
    const blocked = new Set();
    for (const [a, b] of walls) blocked.add(a * size + b).add(b * size + a);
    const neighbours = [];
    for (let cell = 0; cell < size; cell++) {
      const col = cell % cols;
      const around = [];
      if (cell >= cols && !blocked.has(cell * size + cell - cols)) around.push(cell - cols);
      if (col < cols - 1 && !blocked.has(cell * size + cell + 1)) around.push(cell + 1);
      if (cell < size - cols && !blocked.has(cell * size + cell + cols)) around.push(cell + cols);
      if (col > 0 && !blocked.has(cell * size + cell - 1)) around.push(cell - 1);
      neighbours.push(around);
    }
    return neighbours;
  }

  // Depth-first search: walk forward, and step back as soon as the board can no
  // longer be finished. The first full path is the answer, so nothing is compared.
  // `node compare/zip.js` times this against other methods.
  function solve(board) {
    const { numbers } = board;
    const size = board.rows * board.cols;
    const last = Math.max(...numbers);
    const start = numbers.indexOf(1);
    const end = numbers.indexOf(last);
    if (last < 2) return null;

    const neighbours = buildNeighbours(board);
    const cellOf = Array.from({ length: last + 1 }, (_, number) => numbers.indexOf(number));
    const visited = new Uint8Array(size);
    const seen = new Uint32Array(size);
    const path = [start];
    let stamp = 0;
    visited[start] = 1;

    // How many ways each empty cell has in or out: its empty neighbours, and the head if beside it.
    // Every cell needs two. The end needs only one, so it starts with one extra.
    const ways = Uint8Array.from(neighbours, (around) => around.length);
    ways[end]++;
    if (ways.some((count, cell) => count < 2 && cell !== start)) return null;

    // Whether the next number can be reached without crossing a later one, and no empty cell is cut off.
    const allReachable = (head, target) => {
      stamp++;
      let count = 0;
      const numbered = [];
      let stack = [head];
      for (const stopAtNumbers of [true, false]) {
        while (stack.length) {
          for (const next of neighbours[stack.pop()]) {
            if (visited[next] || seen[next] === stamp) continue;
            seen[next] = stamp;
            count++;
            if (stopAtNumbers && numbers[next]) numbered.push(next);
            else stack.push(next);
          }
        }
        if (seen[cellOf[target]] !== stamp) return false;
        stack = numbered;
      }
      return count === size - path.length;
    };

    const walk = (head, target) => {
      if (path.length === size) return true;
      let moves = [];
      let mustVisit = -1; // a neighbour that is lost unless the path goes there now
      for (const next of neighbours[head]) {
        if (visited[next]) continue;
        if (ways[next] === 2) {
          if (mustVisit >= 0) return false;
          mustVisit = next;
        }
        if (numbers[next] && numbers[next] !== target) continue;
        if (next === end && path.length < size - 1) continue;
        moves.push(next);
      }
      if (mustVisit >= 0) moves = moves.includes(mustVisit) ? [mustVisit] : [];
      if (moves.length > 1) {
        // Only a real choice is worth the slower check.
        if (!allReachable(head, target)) return false;
        moves.sort((a, b) => ways[a] - ways[b]);
      }
      for (const next of neighbours[head]) ways[next]--; // the head moves on
      for (const next of moves) {
        visited[next] = 1;
        path.push(next);
        if (walk(next, numbers[next] ? target + 1 : target)) return true;
        path.pop();
        visited[next] = 0;
      }
      for (const next of neighbours[head]) ways[next]++;
      return false;
    };

    return walk(start, 2) ? path : null;
  }

  // Checks a path against the rules without trusting the search.
  function isSolved(board, path) {
    const neighbours = buildNeighbours(board);
    const hit = path.map((cell) => board.numbers[cell]).filter(Boolean);
    return (
      path.length === board.rows * board.cols &&
      new Set(path).size === path.length &&
      path.every((cell, i) => i === 0 || neighbours[path[i - 1]].includes(cell)) &&
      hit.every((number, i) => number === i + 1) &&
      board.numbers[path[0]] === 1 &&
      board.numbers[path.at(-1)] === hit.length
    );
  }

  // Reads a board from text. Each cell is 3 characters wide, then "|" for a wall or a space.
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

  // Shows each cell's step in the path.
  function formatAnswer({ rows, cols }, path) {
    const step = new Map(path.map((cell, i) => [cell, i + 1]));
    return Array.from({ length: rows }, (_, row) =>
      Array.from({ length: cols }, (_, col) => String(step.get(row * cols + col)).padStart(4)).join(""),
    ).join("\n");
  }

  Games.add("zip", { name: "Zip", linkedInNumber: 6, settings: [Games.finishAt], solve, isSolved, parseBoard, formatAnswer });
})();
