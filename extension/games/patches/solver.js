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

  // Every patch each clue could have. A patch may not cover another clue.
  function listPatches({ rows, cols, clues }) {
    const clueAt = new Set(clues.map(({ cell }) => cell));
    const patches = [];
    clues.forEach(({ cell, shape, area }, clue) => {
      const row = Math.floor(cell / cols);
      const col = cell % cols;
      for (let top = 0; top <= row; top++)
        for (let left = 0; left <= col; left++)
          for (let bottom = row; bottom < rows; bottom++)
            for (let right = col; right < cols; right++) {
              const height = bottom - top + 1;
              const width = right - left + 1;
              if (height * width < 2 || (area && height * width !== area)) continue;
              if (!fitsShape[shape](height, width)) continue;
              const cells = [];
              for (let r = top; r <= bottom; r++) for (let c = left; c <= right; c++) cells.push(r * cols + c);
              if (cells.some((each) => each !== cell && clueAt.has(each))) continue;
              patches.push({ clue, top, left, bottom, right, cells });
            }
    });
    return patches;
  }

  const overlap = (a, b) => a.top <= b.bottom && b.top <= a.bottom && a.left <= b.right && b.left <= a.right;

  // Every cell must be covered exactly once. So take the empty cell that the fewest patches
  // can still cover, try each of those, and drop every patch that overlaps the one placed.
  // A cell that no patch can cover ends the branch. Clue cells are covered only by their own
  // patches, so this places one patch per clue without checking for it.
  // What is left to do depends only on which cells are covered, so a set of covered cells that
  // failed once is never searched again.
  function solve(board) {
    const size = board.rows * board.cols;
    const answer = Array(board.clues.length).fill(null);
    const covered = new Uint8Array(size);
    const failed = new Set();

    const place = (open) => {
      const ways = new Uint16Array(size);
      for (const { cells } of open) for (const cell of cells) ways[cell]++;
      let hardest = -1;
      for (let cell = 0; cell < size; cell++)
        if (!covered[cell] && (hardest < 0 || ways[cell] < ways[hardest])) hardest = cell;
      if (hardest < 0) return true;
      const key = covered.join("");
      if (failed.has(key)) return false;
      for (const patch of open) {
        if (!patch.cells.includes(hardest)) continue;
        for (const cell of patch.cells) covered[cell] = 1;
        if (place(open.filter((other) => !overlap(patch, other)))) {
          const { top, left, bottom, right } = patch;
          answer[patch.clue] = { top, left, bottom, right };
          return true;
        }
        for (const cell of patch.cells) covered[cell] = 0;
      }
      failed.add(key);
      return false;
    };

    return place(listPatches(board)) ? answer : null;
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

  Games.add("patches", { name: "Patches", settings: [Games.finishAt], solve, isSolved, parseBoard, formatAnswer });
})();
