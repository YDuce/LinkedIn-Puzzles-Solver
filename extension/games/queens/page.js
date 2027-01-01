// Reads the Queens board off the LinkedIn page and plays the answer with mouse clicks.
//
// LinkedIn's class names are scrambled and change, and its labels are translated, so this only relies
// on the board's id, data-cell-idx, each cell's background color and the data-testid of the symbols.
(() => {
  const cellsOf = (grid) => [...grid.querySelectorAll("[data-cell-idx]")];
  const hasQueen = (cell) => cell.querySelector('[data-testid="queen-svg"]') !== null;
  const hasCross = (cell) => cell.querySelector('[data-testid="cross-svg"]') !== null;

  function readBoard(grid) {
    const cells = cellsOf(grid);
    const { boardFrom, isSolved } = Games.all.queens;
    const board = boardFrom(cells.map((cell) => getComputedStyle(cell).backgroundColor));
    const queens = [...cells.keys()].filter((i) => hasQueen(cells[i]));
    return isSolved(board, queens) ? null : board;
  }

  function click(cell) {
    for (const type of ["mousedown", "mouseup"]) cell.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true }));
  }

  async function play(grid, board, answer, { finishAt }) {
    const cells = cellsOf(grid);
    // A click turns empty into a cross, a cross into a queen, and a queen into empty.
    const clicksLeft = (i) => {
      if (!answer.includes(i)) return hasQueen(cells[i]) ? 1 : 0; // crosses can stay
      return hasQueen(cells[i]) ? 0 : hasCross(cells[i]) ? 1 : 2;
    };
    // Clicks all the given cells at once, until none needs more than `left` clicks. The page has to
    // redraw a cell before its next click counts.
    const clickDown = async (list, left) => {
      for (let tries = 0; tries < 20; tries++) {
        const todo = list.filter((i) => clicksLeft(i) > left);
        if (!todo.length || !grid.isConnected) return true;
        const before = todo.map(clicksLeft);
        todo.forEach((i) => click(cells[i]));
        // The page ignores clicks until it has finished loading, so go round again if nothing changed.
        await PageTools.waitFor(() => todo.every((i, n) => clicksLeft(i) !== before[n]) || !grid.isConnected, 100);
      }
      return false;
    };

    const wrong = [...cells.keys()].filter(clicksLeft);
    const last = wrong.pop();
    if (!(await clickDown([...wrong, last], 1)) || !(await clickDown(wrong, 0))) return false;
    await PageTools.waitForClock(finishAt);
    return clickDown([last], 0);
  }

  Games.add("queens", { findBoard: () => document.querySelector("#queens-game-board [data-trail-grid]"), readBoard, play });
})();
