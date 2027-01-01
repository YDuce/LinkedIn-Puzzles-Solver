// Reads the Wend board off the LinkedIn page and plays the answer by dragging through each word.
//
// LinkedIn's class names are scrambled and change, so this only relies on data-trail-grid and its
// data-cell attributes, and on the data-testid of the word rows under the board.
(() => {
  const ROW = '[data-testid^="wend-word-list-slots-"]';
  const cellsOf = (grid) => [...grid.querySelectorAll("[data-cell-idx]")];
  const isLocked = (cell) => cell.dataset.cellIsLocked === "true"; // part of a word LinkedIn accepted
  const isDrawn = (cell) => cell.dataset.cellWordColor !== undefined;

  function findBoard() {
    Games.all.wend.words(); // start loading the words before the board is up
    return document.querySelector(ROW) && document.querySelector("[data-trail-grid]");
  }

  // Words that are already accepted are left out, so a half-played board is a smaller board.
  function readBoard(grid) {
    const cells = cellsOf(grid);
    if (cells.every((cell) => cell.dataset.cellIsHole || isLocked(cell))) return null; // already solved
    const cols = getComputedStyle(grid).gridTemplateColumns.split(" ").length;
    const letters = cells.map((cell) => (isLocked(cell) ? "." : cell.textContent.trim().toUpperCase() || ".")).join("");
    const lengths = [...document.querySelectorAll(ROW)]
      .filter((row) => !row.closest("[data-locked=true]"))
      .map((row) => row.children.length);
    return { rows: cells.length / cols, cols, letters, lengths };
  }

  function point(cell, type, buttons) {
    const { x, y, width, height } = cell.getBoundingClientRect();
    const at = { bubbles: true, cancelable: true, clientX: x + width / 2, clientY: y + height / 2, isPrimary: true, pointerId: 1, buttons };
    cell.dispatchEvent(new PointerEvent(`pointer${type}`, at));
    cell.dispatchEvent(new MouseEvent(`mouse${type}`, at));
  }

  // Clicking a word that was not accepted removes it. Dragging over one would join the two.
  // The page misses a click that is let go in the same instant, so this holds it for a moment.
  async function clearWrongWords(cells) {
    const inTheWay = (cell) => isDrawn(cell) && !isLocked(cell);
    for (const cell of cells) {
      for (let tries = 0; inTheWay(cell) && tries < 20; tries++) {
        point(cell, "down", 1);
        await PageTools.waitFor(() => false, 10);
        point(cell, "up", 0);
        await PageTools.waitFor(() => !inTheWay(cell), 100);
      }
    }
    return !cells.some(inTheWay);
  }

  async function play(grid, board, answer, { finishAt }) {
    const cells = cellsOf(grid);

    // Drags through a word and waits for `beforeLast` before letting go. Returns whether LinkedIn took
    // it, which shows within a few milliseconds, or null if the page stopped reacting.
    async function trace(path, beforeLast) {
      for (const [i, cell] of path.entries()) {
        let tries = 0;
        do {
          // The page ignores the mouse until it has finished loading, so try again if nothing moved.
          if (tries++ === 20) return null;
          point(cells[cell], i ? "move" : "down", 1);
        } while (!(await PageTools.waitFor(() => isDrawn(cells[cell]), 100)));
      }
      await beforeLast();
      point(cells[path.at(-1)], "up", 0);
      return PageTools.waitFor(() => isLocked(cells[path[0]]) || !grid.isConnected, 250);
    }

    const found = [];
    const wrong = [];
    while (answer) {
      for (const entry of answer.filter((each) => !found.includes(each))) {
        if (!(await clearWrongWords(cells))) return false;
        const isLast = found.length === board.lengths.length - 1;
        const taken = await trace(entry.path, async () => isLast && PageTools.waitForClock(finishAt));
        if (taken === null) return false;
        (taken ? found : wrong).push(entry);
      }
      if (found.length === board.lengths.length) return true;
      // Some words fit the board but are not LinkedIn's. Keep the accepted ones and look for others.
      answer = await Games.all.wend.solve(board, { found, wrong });
    }
    return false;
  }

  Games.add("wend", { findBoard, readBoard, play });
})();
