// Reads the Zip board off the LinkedIn page and plays the answer with arrow keys.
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
    for (let i = 1; i < path.length; i++) {
      if (i === path.length - 1) await PageTools.waitForClock(finishAt);
      const done = () => isFilled(cells[path[i]]) || !grid.isConnected;
      let tries = 0;
      do {
        // The page ignores keys until it has finished loading, so try again if nothing moved.
        if (tries++ === 20) return false;
        move(grid, path[i - 1], path[i], cols);
      } while (!(await PageTools.waitFor(done, 100)));
    }
    return true;
  }

  Games.add("zip", { findBoard: () => document.querySelector(GRID), readBoard, play });
})();
