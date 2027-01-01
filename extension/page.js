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

  // Waits for the page to react without the delay that setTimeout adds.
  const nextTurn = () =>
    new Promise((resolve) => {
      const { port1, port2 } = new MessageChannel();
      port1.onmessage = () => {
        port1.close();
        resolve();
      };
      port2.postMessage(null);
    });
  async function waitFor(check, ms) {
    const end = performance.now() + ms;
    while (!check()) {
      if (performance.now() > end) return false;
      await nextTurn();
    }
    return true;
  }

  function press(grid, from, to, cols) {
    const [key, keyCode] = {
      [-cols]: ["ArrowUp", 38],
      [cols]: ["ArrowDown", 40],
      [-1]: ["ArrowLeft", 37],
      1: ["ArrowRight", 39],
    }[to - from];
    for (const type of ["keydown", "keyup"])
      grid.dispatchEvent(new KeyboardEvent(type, { key, code: key, keyCode, which: keyCode, bubbles: true, cancelable: true }));
  }

  // Clicking number 1 clears any path that was already drawn.
  function click(cell) {
    const { x, y, width, height } = cell.getBoundingClientRect();
    const at = { bubbles: true, cancelable: true, clientX: x + width / 2, clientY: y + height / 2, isPrimary: true, pointerId: 1 };
    cell.dispatchEvent(new PointerEvent("pointerdown", { ...at, buttons: 1 }));
    cell.dispatchEvent(new MouseEvent("mousedown", { ...at, buttons: 1 }));
    cell.dispatchEvent(new PointerEvent("pointerup", at));
    cell.dispatchEvent(new MouseEvent("mouseup", at));
    cell.dispatchEvent(new MouseEvent("click", at));
  }

  // The seconds shown on the game's own clock, or null if it can't be found.
  // Other times can be on the page, such as when a message was sent, so this only
  // accepts a time that sits right next to the clock icon.
  function clockSeconds() {
    const clock = [...document.querySelectorAll('svg[id^="clock"] + span')].find((el) =>
      /^\d+:\d\d$/.test(el.textContent.trim()),
    );
    if (!clock) return null;
    const [minutes, seconds] = clock.textContent.trim().split(":").map(Number);
    return minutes * 60 + seconds;
  }

  // LinkedIn counts whole seconds, so a faster finish is sent as a time of 0.
  // This holds back the last move until our own timer and the game's clock both reach
  // `seconds`. If the clock can't be found, our timer waits 1.5 seconds extra, because the
  // game's clock can start after the board appears.
  function waitForClock(seconds, boardSeenAt) {
    const reached = () => {
      const ourTimer = (performance.now() - boardSeenAt) / 1000;
      const clock = clockSeconds();
      return clock === null ? ourTimer >= seconds + 1.5 : ourTimer >= seconds && clock >= seconds;
    };
    return waitFor(reached, seconds * 1000 + 5000);
  }

  async function play(grid, path, cols, finishAt, boardSeenAt) {
    const cells = cellsOf(grid);
    const filledCount = () => cells.filter(isFilled).length;
    if (filledCount() > 1) {
      click(cells[path[0]]);
      if (!(await waitFor(() => filledCount() === 1, 1000))) return false;
    }
    for (let i = 1; i < path.length; i++) {
      if (i === path.length - 1) await waitForClock(finishAt, boardSeenAt);
      const done = () => isFilled(cells[path[i]]) || !grid.isConnected;
      let tries = 0;
      do {
        // The page ignores keys until it has finished loading, so try again if nothing moved.
        if (tries++ === 20) return false;
        press(grid, path[i - 1], path[i], cols);
      } while (!(await waitFor(done, 100)));
    }
    return true;
  }

  const handled = new WeakSet();
  async function run() {
    const grid = document.querySelector(GRID);
    if (!grid || handled.has(grid)) return;
    handled.add(grid);

    const started = performance.now();
    if (cellsOf(grid).every(isFilled)) return; // already solved
    const board = readBoard(grid);
    const path = Zip.solve(board);
    if (!path) return console.warn("[Zip solver] No path found. The board may have been read wrong.", board);
    const solvedAt = performance.now();
    const { finishAt = 1 } = await chrome.storage.local.get("finishAt");
    const ok = await play(grid, path, board.cols, finishAt, started);
    const ms = (from, to) => `${Math.round(to - from)} ms`;
    const { version } = chrome.runtime.getManifest();
    if (ok)
      console.log(
        `[Zip solver ${version}] Read and solved in ${ms(started, solvedAt)}. Finished after ${ms(started, performance.now())}, ` +
          `set to ${finishAt} s. Game clock: ${clockSeconds() ?? "not found"}.`,
      );
    else console.warn("[Zip solver] The page stopped accepting moves.");
  }

  // LinkedIn swaps pages without reloading, so keep watching for a board.
  const watcher = new MutationObserver(run);
  function setOn(on) {
    watcher.disconnect();
    if (!on) return;
    watcher.observe(document, { childList: true, subtree: true });
    run();
  }
  chrome.storage.local.get("on").then(({ on = true }) => setOn(on));
  chrome.storage.onChanged.addListener(({ on }) => on && setOn(on.newValue));
})();
