// Reads the Sumbreak board off the LinkedIn page and plays the answer by clicking tiles.
//
// LinkedIn's class names are scrambled and change, and its spoken labels change with the language,
// so this only relies on the data-numo attributes and the number drawn on each tile.
(() => {
  const GRID = "[data-numo-rows]";

  const buttonAt = (grid, cell) => grid.querySelector(`[data-numo-index="${cell}"] button`);
  const pickedUp = (grid) => grid.querySelector('[data-numo-index] [aria-pressed="true"]');

  // The numbers are drawn separately from the buttons, so wait for both.
  const findBoard = () => document.querySelector(`${GRID}:has(button):has([data-numo-label])`);

  function readBoard(grid) {
    const rows = Number(grid.dataset.numoRows);
    const cols = Number(grid.dataset.numoColumns);
    const textOf = (cell) => {
      if (!buttonAt(grid, cell)) return "."; // an empty cell has no button
      return grid.querySelector(`[data-numo-svg-cell="${cell}"] [data-numo-label]`)?.textContent.trim() || "?";
    };
    const lines = Array.from({ length: rows }, (_, row) =>
      Array.from({ length: cols }, (_, col) => textOf(row * cols + col)).join(" "),
    );
    const board = Games.all.sumbreak.parseBoard(lines.join("\n"));
    return board.tiles.filter((tile) => tile !== null).length > 1 ? board : null; // one tile means solved
  }

  // Picks up one tile, then clicks the one to drop it on. The page ignores clicks until it has
  // finished loading, so this tries again whenever nothing changed.
  async function mergeTiles(grid, from, to) {
    const isDone = () => !grid.isConnected || !buttonAt(grid, from);
    const giveUpAt = performance.now() + 3000;
    while (!isDone()) {
      if (performance.now() > giveUpAt) return false;
      const before = pickedUp(grid);
      const source = buttonAt(grid, from);
      // Clicking a tile that is already picked up puts it down again.
      const next = before === source ? buttonAt(grid, to) : (before ?? source);
      next.click();
      await PageTools.waitFor(() => isDone() || pickedUp(grid) !== before, 5);
    }
    return true;
  }

  async function play(grid, board, merges, { finishAt }) {
    // The page animates each merge and ignores clicks for 100 ms, but not while the board is hidden.
    // So the board is hidden for the few milliseconds that all merges but the last one take.
    const { display } = grid.style;
    grid.style.display = "none";
    try {
      for (const [from, to] of merges.slice(0, -1)) if (!(await mergeTiles(grid, from, to))) return false;
    } finally {
      grid.style.display = display;
    }
    await PageTools.waitForClock(finishAt);
    return mergeTiles(grid, ...merges.at(-1));
  }

  Games.add("sumbreak", { findBoard, readBoard, play });
})();
