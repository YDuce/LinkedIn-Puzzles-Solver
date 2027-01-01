// The rules of Patches, and a search that finds the answer.
//
// A board is { rows, cols, clues }.
//   clues: one entry per marked cell, { cell, shape, area }. Cells count left to right, top to bottom.
//     shape: "square", "wide", "tall" or "any".
//     area:  how many cells the patch covers, or 0 when the clue has no number.
// A solution is one patch per clue, in clue order: { top, left, bottom, right }, all inclusive.
// The game can't draw a patch of a single cell, so every patch has at least 2.
(() => {
  const fitsShape = {
    square: (height, width) => height === width,
    wide: (height, width) => width > height,
    tall: (height, width) => height > width,
    any: () => true,
  };

  // Every patch each clue could have. A patch may not cover another clue, so once a patch is too
  // big or reaches another clue, the wider ones are skipped.
  function listPatches({ rows, cols, clues }) {
    const isClue = new Uint8Array(rows * cols);
    for (const { cell } of clues) isClue[cell] = 1;
    const patches = [];
    clues.forEach(({ cell, shape, area }, clue) => {
      const row = Math.floor(cell / cols);
      const col = cell % cols;
      const most = area || rows * cols;
      const reachesClue = (top, left, bottom, right) => {
        for (let r = top; r <= bottom; r++)
          for (let c = left; c <= right; c++) if (isClue[r * cols + c] && r * cols + c !== cell) return true;
        return false;
      };
      for (let top = 0; top <= row; top++)
        for (let left = 0; left <= col; left++)
          for (let bottom = row; bottom < rows; bottom++)
            for (let right = col; right < cols; right++) {
              const height = bottom - top + 1;
              const width = right - left + 1;
              const size = height * width;
              if (size > most || reachesClue(top, left, bottom, right)) break;
              if (size < 2 || (area && size !== area) || !fitsShape[shape](height, width)) continue;
              const cells = [];
              for (let r = top; r <= bottom; r++) for (let c = left; c <= right; c++) cells.push(r * cols + c);
              patches.push({ clue, top, left, bottom, right, cells });
            }
    });
    return patches;
  }

  // Every cell must be covered exactly once, and clue cells are covered only by their own patches,
  // so covering every cell places one patch per clue. This is Knuth's "dancing links" search:
  // take the cell that the fewest patches can still cover, try each of those, and step back when
  // a cell has none left. Each cell heads a linked list of the patches that cover it, so patches
  // are hidden and put back by changing a few links. What is left depends only on which cells are
  // covered, so covered areas that failed are remembered and not searched again. compare/patches.js times it against others.
  function solve(board) {
    const size = board.rows * board.cols;
    const patches = listPatches(board);
    // Nodes 0 to size-1 are the cells, `size` starts the list of uncovered cells, and the rest are
    // one node per cell of each patch. L, R, U, D are the links; `owner` is a node's patch.
    const [L, R, U, D, column, owner] = [[], [], [], [], [], []];
    const count = new Uint16Array(size);
    for (let i = 0; i <= size; i++) {
      L[i] = i ? i - 1 : size;
      R[i] = i === size ? 0 : i + 1;
      U[i] = D[i] = column[i] = i;
    }
    let next = size + 1;
    patches.forEach((patch, p) => {
      const first = next;
      for (const cell of patch.cells) {
        const node = next++;
        column[node] = cell;
        owner[node] = p;
        U[node] = U[cell];
        D[node] = cell;
        D[U[cell]] = node;
        U[cell] = node;
        count[cell]++;
        L[node] = node - 1;
        R[node] = node + 1;
      }
      L[first] = next - 1;
      R[next - 1] = first;
    });
    const hide = (c) => {
      R[L[c]] = R[c];
      L[R[c]] = L[c];
      for (let i = D[c]; i !== c; i = D[i])
        for (let j = R[i]; j !== i; j = R[j]) {
          D[U[j]] = D[j];
          U[D[j]] = U[j];
          count[column[j]]--;
        }
    };
    const show = (c) => {
      for (let i = U[c]; i !== c; i = U[i])
        for (let j = L[i]; j !== i; j = L[j]) {
          count[column[j]]++;
          D[U[j]] = U[D[j]] = j;
        }
      R[L[c]] = L[R[c]] = c;
    };
    const chosen = [];
    const covered = new Uint8Array(size);
    const failed = new Set();
    const place = () => {
      if (R[size] === size) return true;
      const key = covered.join("");
      if (failed.has(key)) return false;
      let c = R[size];
      for (let i = R[c]; i !== size; i = R[i]) if (count[i] < count[c]) c = i;
      hide(c);
      for (let r = D[c]; r !== c; r = D[r]) {
        const patch = patches[owner[r]];
        chosen.push(patch);
        for (const cell of patch.cells) covered[cell] = 1;
        for (let j = R[r]; j !== r; j = R[j]) hide(column[j]);
        if (place()) return true;
        for (let j = L[r]; j !== r; j = L[j]) show(column[j]);
        for (const cell of patch.cells) covered[cell] = 0;
        chosen.pop();
      }
      show(c);
      failed.add(key);
      return false;
    };
    if (!place()) return null;
    const answer = [];
    for (const patch of chosen) answer[patch.clue] = { top: patch.top, left: patch.left, bottom: patch.bottom, right: patch.right };
    return answer;
  }

  // Checks an answer against the rules without trusting the search.
  function isSolved({ rows, cols, clues }, answer) {
    const owner = Array(rows * cols).fill(-1);
    for (const [i, { top, left, bottom, right }] of answer.entries()) {
      if (top < 0 || left < 0 || bottom >= rows || right >= cols) return false;
      for (let r = top; r <= bottom; r++)
        for (let c = left; c <= right; c++) {
          if (owner[r * cols + c] !== -1) return false;
          owner[r * cols + c] = i;
        }
    }
    return (
      answer.length === clues.length &&
      !owner.includes(-1) &&
      clues.every(({ cell, shape, area }, i) => {
        const height = answer[i].bottom - answer[i].top + 1;
        const width = answer[i].right - answer[i].left + 1;
        const size = height * width;
        return owner[cell] === i && size > 1 && fitsShape[shape](height, width) && (!area || size === area);
      })
    );
  }

  // Reads a board saved as text, like boards/patches/289.txt. Cells are separated by spaces and
  // "." is an empty cell. A clue is its number, if it has one, then its shape: s for square,
  // w for wide, t for tall, a for any.
  function parseBoard(text) {
    const shapes = { s: "square", w: "wide", t: "tall", a: "any" };
    const lines = text.trim().split("\n").map((line) => line.trim().split(/\s+/));
    const cols = lines[0].length;
    if (lines.some((line) => line.length !== cols)) throw new Error("Every row needs the same number of cells.");
    const clues = [];
    lines.flat().forEach((mark, cell) => {
      if (mark === ".") return;
      const [, number, shape] = mark.match(/^(\d*)([swta])$/) ?? [];
      if (!shape) throw new Error(`"${mark}" is not a clue.`);
      clues.push({ cell, shape: shapes[shape], area: Number(number) });
    });
    return { rows: lines.length, cols, clues };
  }

  // Draws an answer as text. Cells with the same number are one patch.
  function formatAnswer({ rows, cols }, answer) {
    const numberAt = (r, c) => answer.findIndex((p) => r >= p.top && r <= p.bottom && c >= p.left && c <= p.right) + 1;
    return Array.from({ length: rows }, (_, r) =>
      Array.from({ length: cols }, (_, c) => String(numberAt(r, c)).padStart(3)).join(""),
    ).join("\n");
  }

  Games.add("patches", { name: "Patches", linkedInNumber: 8, settings: [Games.finishAt], solve, isSolved, parseBoard, formatAnswer, listPatches });
})();
