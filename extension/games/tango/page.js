// Reads the Tango board off the LinkedIn page and plays the answer with mouse clicks.
//
// LinkedIn's class names are scrambled and change, so this only relies on data-trail-grid,
// data-cell-idx, aria-disabled and the data-testid names of the symbols and signs.
(() => {
  const EMPTY = 0;
  const SUN = 1;
  const MOON = 2;

  const cellsOf = (grid) => [...grid.querySelectorAll("[data-cell-idx]")];
  const valueOf = (cell) =>
    cell.querySelector('[data-testid="cell-zero"]') ? SUN : cell.querySelector('[data-testid="cell-one"]') ? MOON : EMPTY;

  function readBoard(grid) {
    const cells = cellsOf(grid);
    const cols = getComputedStyle(grid).gridTemplateColumns.split(" ").length;
    const signs = { equal: [], cross: [] };
    cells.forEach((cell, i) => {
      // A sign sits inside the cell before it, on the edge it shares with the next cell.
      for (const sign of cell.querySelectorAll('[data-testid="edge-equal"], [data-testid="edge-cross"]')) {
        const box = cell.getBoundingClientRect();
        const at = sign.getBoundingClientRect();
        const right = at.x + at.width / 2 - (box.x + box.width / 2);
        const down = at.y + at.height / 2 - (box.y + box.height / 2);
        const next = Math.abs(right) > Math.abs(down) ? i + Math.sign(right) : i + Math.sign(down) * cols;
        signs[sign.dataset.testid === "edge-equal" ? "equal" : "cross"].push([i, next]);
      }
    });
    const board = {
      rows: cells.length / cols,
      cols,
      // Only the given cells are locked. Anything else was put there by the player and may be wrong.
      cells: cells.map((cell) => (cell.getAttribute("aria-disabled") === "true" ? valueOf(cell) : EMPTY)),
      ...signs,
    };
    return Games.all.tango.isSolved(board, cells.map(valueOf)) ? null : board;
  }

  // A left click turns empty into a sun, a sun into a moon, and a moon into empty.
  // A right click turns empty straight into a moon.
  function click(cell, button) {
    for (const type of ["mousedown", "mouseup"])
      cell.dispatchEvent(new MouseEvent(type, { button, bubbles: true, cancelable: true }));
  }

  // Clicks every wrong cell at once, then again for any that still need it.
  async function fill(grid, answer, wanted) {
    const cells = cellsOf(grid);
    for (let tries = 0; tries < 20; tries++) {
      const wrong = wanted.filter((i) => valueOf(cells[i]) !== answer[i]);
      if (!wrong.length || !grid.isConnected) return true;
      const before = wrong.map((i) => valueOf(cells[i]));
      wrong.forEach((i, n) => click(cells[i], before[n] === EMPTY && answer[i] === MOON ? 2 : 0));
      // The page ignores clicks until it has finished loading, so go round again if nothing changed.
      await PageTools.waitFor(() => wrong.every((i, n) => valueOf(cells[i]) !== before[n]) || !grid.isConnected, 100);
    }
    return false;
  }

  async function play(grid, board, answer, { finishAt }) {
    const cells = cellsOf(grid);
    const wrong = [...cells.keys()].filter((i) => valueOf(cells[i]) !== answer[i]);
    const last = wrong.pop();
    if (!(await fill(grid, answer, wrong))) return false;
    await PageTools.waitForClock(finishAt);
    return fill(grid, answer, [last]);
  }

  const findBoard = () => document.querySelector('[data-trail-grid]:has([id^="tango-cell-"])');

  Games.add("tango", { findBoard, readBoard, play });
})();
