// Reads the Mini Sudoku board off the LinkedIn page and plays the answer with the number buttons.
//
// The board is already on the page behind the "Solve now" screen, so it is read and solved before
// that button is pressed and the clock starts.
(() => {
  const GRID = "[data-sudoku-grid]";
  const PRINTED = "sudoku-cell-prefilled"; // the numbers the puzzle starts with
  const START = "#launch-footer-start-button";
  const BUTTONS = "button[data-number]"; // on the page once the game has started

  const cellsOf = (grid) => [...grid.querySelectorAll("[data-cell-idx]")];
  // Pencilled notes are not an answer, so a cell with notes counts as empty.
  const numberIn = (cell) => (cell.querySelector(".sudoku-cell-notes") ? 0 : Number(cell.textContent.trim()));

  function findBoard() {
    const grid = document.querySelector(GRID);
    return grid?.querySelector(`.${PRINTED}`) ? grid : null;
  }

  // Only the printed numbers count. Numbers typed by hand may be wrong, so play replaces them.
  function readBoard(grid) {
    const cells = cellsOf(grid);
    const shown = cells.map(numberIn);
    if (Games.all["mini-sudoku"].isSolved(shown, shown)) return null;
    return cells.map((cell, i) => (cell.classList.contains(PRINTED) ? shown[i] : 0));
  }

  // Picks a cell, then presses a number. The page takes these straight away but draws them later,
  // so the whole board can be sent without waiting.
  function put(cell, number) {
    for (const type of ["mousedown", "mouseup"]) cell.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true }));
    document.querySelector(`button[data-number="${number}"]`)?.click();
  }

  // With Notes on, a number would only be pencilled in.
  function turnNotesOff() {
    const notes = document.querySelector('[data-control-btn="notes"]');
    if (notes?.querySelector('[class*="text--active"]')) notes.click();
  }

  async function play(grid, board, answer, { finishAt }) {
    document.querySelector(START)?.click();
    const startedAt = performance.now();
    if (!(await PageTools.waitFor(() => document.querySelector(BUTTONS), 5000))) return false;
    const cells = cellsOf(grid);
    const isRight = (cell) => numberIn(cells[cell]) === answer[cell];
    const fill = async (list) => {
      const done = () => !grid.isConnected || list.every(isRight);
      for (let tries = 0; tries < 20; tries++) {
        // The page ignores presses until it has finished loading, so send again what is missing.
        turnNotesOff();
        for (const cell of list) if (!isRight(cell)) put(cells[cell], answer[cell]);
        if (await PageTools.waitFor(done, 200)) return true;
      }
      return false;
    };

    const empty = [...answer.keys()].filter((cell) => !isRight(cell));
    const last = empty.pop();
    if (!(await fill(empty))) return false;
    await PageTools.waitForClock(finishAt, startedAt); // the clock is only on the page with "Show clock" on
    return fill([last]);
  }

  Games.add("mini-sudoku", { findBoard, readBoard, play });
})();
