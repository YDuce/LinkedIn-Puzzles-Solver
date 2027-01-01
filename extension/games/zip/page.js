// Reads the Zip board off the LinkedIn page and plays the answer with mouse clicks.
//
// LinkedIn's class names are scrambled and change, so this only relies on
// data-trail-grid, data-cell-idx, data-cell-content and the thick wall borders.
(() => {
  const GRID = "[data-trail-grid]";
  const MIN_WALL_WIDTH = 4; // pixels. Walls are 12 wide, normal grid lines about 1.

  const cellsOf = (grid) => [...grid.querySelectorAll("[data-cell-idx]")];
  const isFilled = (cell) => cell.querySelector('[data-testid="filled-cell"]') !== null;

  function readBoard(grid) {
    const cells = cellsOf(grid);
    if (cells.every(isFilled)) return null; // already solved
    const cols = getComputedStyle(grid).gridTemplateColumns.split(" ").length;
    const numbers = cells.map((cell) => Number(cell.querySelector("[data-cell-content]")?.textContent ?? 0));
    const walls = [];
    cells.forEach((cell, i) => {
      for (const part of cell.querySelectorAll("div")) {
        const line = getComputedStyle(part, "::after");
        if (line.content === "none") continue;
        const thick = (side) => parseFloat(line[`border${side}Width`]) >= MIN_WALL_WIDTH;
        if (thick("Top")) walls.push([i, i - cols]);
        if (thick("Bottom")) walls.push([i, i + cols]);
        if (thick("Left")) walls.push([i, i - 1]);
        if (thick("Right")) walls.push([i, i + 1]);
      }
    });
    return { rows: cells.length / cols, cols, numbers, walls };
  }

  function move(grid, from, to, cols) {
    const [key, keyCode] = {
      [-cols]: ["ArrowUp", 38],
      [cols]: ["ArrowDown", 40],
      [-1]: ["ArrowLeft", 37],
      1: ["ArrowRight", 39],
    }[to - from];
    PageTools.press(grid, key, keyCode);
  }

  async function play(grid, { cols }, path, { finishAt }) {
    const cells = cellsOf(grid);
    const filledCount = () => cells.filter(isFilled).length;
    if (filledCount() > 1) {
      PageTools.click(cells[path[0]]); // clicking number 1 clears any path that was already drawn
      if (!(await PageTools.waitFor(() => filledCount() === 1, 1000))) return false;
    }
    // Clicking a cell in line with the end of the path draws the whole straight line to it.
    const turnsAt = (i) => i === path.length - 1 || path[i + 1] - path[i] !== path[i] - path[i - 1];
    const isDrawn = (i) => isFilled(cells[path[i]]) || !grid.isConnected;
    let clicksWork = true;
    for (let from = 0, to = 1; to < path.length; to++) {
      if (!turnsAt(to)) continue;
      if (to === path.length - 1) await PageTools.waitForClock(finishAt);
      if (clicksWork) {
        PageTools.click(cells[path[to]]);
        await null; // the page normally redraws in this moment, which skips a slower wait
        clicksWork = await PageTools.waitFor(() => isDrawn(to), 100);
      }
      // If a click did nothing, draw the rest cell by cell with arrow keys.
      for (let i = from + 1; i <= to && !clicksWork; i++) {
        // The page ignores keys until it has finished loading, so try again if nothing moved.
        for (let tries = 0; !isDrawn(i); tries++) {
          if (tries === 20) return false;
          move(grid, path[i - 1], path[i], cols);
          await PageTools.waitFor(() => isDrawn(i), 100);
        }
      }
      from = to;
    }
    return true;
  }

  Games.add("zip", { findBoard: () => document.querySelector(GRID), readBoard, play });
})();
