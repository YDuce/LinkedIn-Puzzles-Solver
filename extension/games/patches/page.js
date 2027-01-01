// Reads the Patches board off the LinkedIn page and draws the answer with mouse events.
//
// LinkedIn's class names are scrambled and change, and its labels are translated, so this only
// relies on data-trail-grid, data-cell-idx, data-shape and the data-testid of numbers and patches.
(() => {
  const SHAPES = {
    PatchesShapeConstraint_SQUARE: "square",
    PatchesShapeConstraint_HORIZONTAL_RECT: "wide",
    PatchesShapeConstraint_VERTICAL_RECT: "tall",
    PatchesShapeConstraint_UNKNOWN: "any",
  };

  const findBoard = () => document.querySelector('[data-shape^="PatchesShapeConstraint"]')?.closest("[data-trail-grid]") ?? null;

  const cellsOf = (grid) => [...grid.querySelectorAll("[data-cell-idx]")];

  function readBoard(grid) {
    const cells = cellsOf(grid);
    const cols = getComputedStyle(grid).gridTemplateColumns.split(" ").length;
    const clues = [];
    cells.forEach((element, cell) => {
      const name = element.querySelector("[data-shape]")?.dataset.shape;
      if (!name) return;
      if (!SHAPES[name]) throw new Error(`Unknown Patches shape: ${name}`);
      const number = element.querySelector('[data-testid^="patches-clue-number"]');
      clues.push({ cell, shape: SHAPES[name], area: Number(number?.textContent ?? 0) });
    });
    const board = { rows: cells.length / cols, cols, clues };
    return isFinished(grid, board) ? null : board;
  }

  const overlaysOf = (grid) => [...grid.parentElement.querySelectorAll('[data-testid^="region-overlay-"]')];

  // The patches already drawn on the page, for example from an earlier visit.
  function readDrawn(grid, { rows, cols }) {
    const box = grid.getBoundingClientRect();
    return overlaysOf(grid).map((overlay) => {
      const { top, left, bottom, right } = overlay.getBoundingClientRect();
      const row = (y) => Math.round(((y - box.top) / box.height) * rows);
      const col = (x) => Math.round(((x - box.left) / box.width) * cols);
      return { top: row(top), left: col(left), bottom: row(bottom) - 1, right: col(right) - 1 };
    });
  }

  function isFinished(grid, board) {
    const drawn = readDrawn(grid, board);
    const holds = (patch, cell) => {
      const row = Math.floor(cell / board.cols);
      const col = cell % board.cols;
      return row >= patch.top && row <= patch.bottom && col >= patch.left && col <= patch.right;
    };
    const answer = board.clues.map(({ cell }) => drawn.find((patch) => holds(patch, cell)));
    return answer.every(Boolean) && Games.all.patches.isSolved(board, answer);
  }

  // LinkedIn ignores a drag unless the pointer's position inside its cell also changes by more
  // than 10 pixels. So a drag starts near one corner of a cell and ends near the opposite corner.
  function mouse(type, cell, along) {
    const { x, y, width, height } = cell.getBoundingClientRect();
    const at = { clientX: x + width * along, clientY: y + height * along };
    cell.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, buttons: type === "mouseup" ? 0 : 1, ...at }));
  }
  function drag(from, to) {
    mouse("mousedown", from, 0.1);
    mouse("mousemove", to, 0.9);
    mouse("mouseup", to, 0.9);
  }

  // Draws the answer, after removing any drawn patch that is not part of it.
  async function play(grid, board, answer, { finishAt }) {
    const cells = cellsOf(grid);
    const same = (a) => (b) => a.top === b.top && a.left === b.left && a.bottom === b.bottom && a.right === b.right;

    // Acts until the number of drawn patches is right. The page ignores the mouse until it has
    // finished loading, so this tries again if nothing changed. The grid goes away at the end.
    async function until(count, act) {
      const done = () => overlaysOf(grid).length === count || !grid.isConnected;
      for (let tries = 0; tries < 20; tries++) {
        act();
        if (await PageTools.waitFor(done, 100)) return true;
      }
      return false;
    }

    const drawn = readDrawn(grid, board);
    let count = drawn.length;
    for (const patch of drawn.filter((each) => !answer.some(same(each))))
      if (!(await until(--count, () => PageTools.click(cells[patch.top * board.cols + patch.left])))) return false;

    const missing = answer.filter((each) => !drawn.some(same(each)));
    for (const [i, { top, left, bottom, right }] of missing.entries()) {
      if (i === missing.length - 1) await PageTools.waitForClock(finishAt);
      const draw = () => drag(cells[top * board.cols + left], cells[bottom * board.cols + right]);
      if (!(await until(++count, draw))) return false;
    }
    return true;
  }

  Games.add("patches", { findBoard, readBoard, play });
})();
