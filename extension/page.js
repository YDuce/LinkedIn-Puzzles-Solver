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

  // The seconds on LinkedIn's own clock, which is the time it saves.
  // The "Show clock" setting only makes it invisible, so it can still be read.
  function clockSeconds() {
    const clock = document.querySelector('svg[id^="clock"] + span');
    if (!clock) return null;
    const [minutes, seconds] = clock.textContent.split(":").map(Number);
    return minutes * 60 + seconds;
  }

  // LinkedIn counts whole seconds and can't save a time of 0, so the last move waits for its
  // clock. If the clock is ever missing, this gives up after 5 extra seconds and finishes.
  function waitForClock(seconds) {
    return new Promise((resolve) => {
      const check = () => {
        if (clockSeconds() >= seconds) stop();
      };
      const stop = () => {
        observer.disconnect();
        clearTimeout(giveUp);
        resolve();
      };
      const observer = new MutationObserver(check);
      observer.observe(document, { childList: true, subtree: true, characterData: true });
      const giveUp = setTimeout(stop, (seconds + 5) * 1000);
      check();
    });
  }

  async function play(grid, path, cols, finishAt) {
    const cells = cellsOf(grid);
    const filledCount = () => cells.filter(isFilled).length;
    if (filledCount() > 1) {
      click(cells[path[0]]);
      if (!(await waitFor(() => filledCount() === 1, 1000))) return false;
    }
    for (let i = 1; i < path.length; i++) {
      if (i === path.length - 1) await waitForClock(finishAt);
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
    const ok = await play(grid, path, board.cols, finishAt);
    const ms = (from, to) => `${Math.round(to - from)} ms`;
    const { version } = chrome.runtime.getManifest();
    if (ok)
      console.log(
        `[Zip solver ${version}] Read and solved in ${ms(started, solvedAt)}. Finished after ${ms(started, performance.now())}, ` +
          `set to ${finishAt} s. Game clock: ${clockSeconds() ?? "missing"}.`,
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

  // In the daily tab nobody is there to click "Start game" or look at the result.
  const startButton = () =>
    document.querySelector('a[href*="skipStartScreen"]') ??
    [...document.querySelectorAll("button, a")].find((el) => /^(start|play|resume)( game)?$/i.test(el.textContent.trim()));

  function clickStart() {
    // Until the page has finished loading, this link leads to the wrong page. If LinkedIn's
    // own code did not handle the click, block it and try again on the next round.
    const blockLink = (event) => event.preventDefault();
    window.addEventListener("click", blockLink, { once: true });
    startButton()?.click();
    window.removeEventListener("click", blockLink);
  }

  async function playDailyGame() {
    const atResults = () => location.pathname.includes("/results");
    const giveUpAt = Date.now() + 120_000;
    while (!atResults() && Date.now() < giveUpAt) {
      if (!document.querySelector(GRID)) clickStart();
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
    const signedOut = location.pathname.includes("/guest");
    const result = signedOut ? "Not saved: sign in to LinkedIn." : atResults() ? "Solved." : "Did not finish.";
    chrome.runtime.sendMessage({ result, finished: atResults() && !signedOut });
  }

  (async () => {
    const isDaily = await chrome.runtime.sendMessage({});
    const { on = true } = await chrome.storage.local.get("on");
    setOn(on || isDaily);
    chrome.storage.onChanged.addListener((changes) => changes.on && setOn(changes.on.newValue || isDaily));
    if (isDaily && window === top) playDailyGame();
  })();
})();
