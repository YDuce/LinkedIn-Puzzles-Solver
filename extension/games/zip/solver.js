// The rules of Zip, and a search that finds the path.
//
// A board is { rows, cols, numbers, walls }.
//   numbers: one entry per cell, left to right, top to bottom. 0 means no number.
//   walls:   pairs of neighbouring cells you cannot move between, like [8, 14].
// A solution is the list of cells in the order the path visits them.
(() => {
  function buildNeighbours({ rows, cols, walls }) {
    const blocked = new Set(walls.flatMap(([a, b]) => [`${a},${b}`, `${b},${a}`]));
    return Array.from({ length: rows * cols }, (_, cell) => {
      const col = cell % cols;
      const around = [];
      if (cell >= cols) around.push(cell - cols);
      if (col < cols - 1) around.push(cell + 1);
      if (cell < (rows - 1) * cols) around.push(cell + cols);
      if (col > 0) around.push(cell - 1);
      return around.filter((next) => !blocked.has(`${cell},${next}`));
    });
  }

  // Depth-first search: walk forward, and step back as soon as the board can no
  // longer be finished. The first full path is the answer, so nothing is compared.
  function solve(board) {
    const { numbers } = board;
    const size = board.rows * board.cols;
    const last = Math.max(...numbers);
    const start = numbers.indexOf(1);
    const end = numbers.indexOf(last);
    if (last < 2) return null;

    const neighbours = buildNeighbours(board);
    const visited = new Uint8Array(size);
    const seen = new Uint32Array(size);
    const stack = new Int32Array(size);
    const path = [start];
    let stamp = 0;
    visited[start] = 1;

    const openExits = (cell) => {
      let count = 0;
      for (const next of neighbours[cell]) if (!visited[next]) count++;
      return count;
    };

    // Cells reachable from the head through empty cells. Numbers are walked into,
    // and walked through only if `throughNumbers` is set.
    const flood = (head, throughNumbers) => {
      stamp++;
      let top = 0;
      let count = 0;
      stack[top++] = head;
      seen[head] = stamp;
      while (top) {
        for (const next of neighbours[stack[--top]]) {
          if (visited[next] || seen[next] === stamp) continue;
          seen[next] = stamp;
          count++;
          if (throughNumbers || !numbers[next]) stack[top++] = next;
        }
      }
      return count;
    };

    const canStillFinish = (head, target) => {
      // Every empty cell needs a way in and a way out. The end needs only a way in.
      for (let cell = 0; cell < size; cell++) {
        if (visited[cell]) continue;
        const ways = openExits(cell) + (neighbours[cell].includes(head) ? 1 : 0);
        if (ways < (cell === end ? 1 : 2)) return false;
      }
      // No empty cell may be cut off, and the next number must be reachable
      // without crossing a later number.
      if (flood(head, true) !== size - path.length) return false;
      flood(head, false);
      return seen[numbers.indexOf(target)] === stamp;
    };

    const walk = (head, target) => {
      if (path.length === size) return head === end;
      if (!canStillFinish(head, target)) return false;
      const moves = neighbours[head]
        .filter((next) => !visited[next] && (!numbers[next] || numbers[next] === target))
        .filter((next) => next !== end || path.length === size - 1)
        .sort((a, b) => openExits(a) - openExits(b));
      for (const next of moves) {
        visited[next] = 1;
        path.push(next);
        if (walk(next, numbers[next] ? target + 1 : target)) return true;
        path.pop();
        visited[next] = 0;
      }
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
