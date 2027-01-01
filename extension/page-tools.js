// What every game needs to act on a LinkedIn page.
(() => {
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
  // Checks nonstop for 50 ms, as most reactions are that quick, then every 10 ms. Checking nonstop
  // for longer holds back LinkedIn's clock, and the game is then saved with a shorter time.
  async function waitFor(check, ms) {
    const start = performance.now();
    while (!check()) {
      const waited = performance.now() - start;
      if (waited > ms) return false;
      await (waited < 50 ? nextTurn() : new Promise((resolve) => setTimeout(resolve, 10)));
    }
    return true;
  }

  // Games share markup, so the address decides which one this is. A game's id is its name there:
  // /games/zip/, or /games/view/mini-sudoku/desktop for a board inside a frame.
  const isAt = (game) => location.pathname.split("/").includes(game.id);

  // press(grid, "ArrowUp", 38)
  function press(element, key, keyCode) {
    for (const type of ["keydown", "keyup"])
      element.dispatchEvent(new KeyboardEvent(type, { key, code: key, keyCode, which: keyCode, bubbles: true, cancelable: true }));
  }

  function click(element) {
    const { x, y, width, height } = element.getBoundingClientRect();
    const at = { bubbles: true, cancelable: true, clientX: x + width / 2, clientY: y + height / 2, isPrimary: true, pointerId: 1 };
    element.dispatchEvent(new PointerEvent("pointerdown", { ...at, buttons: 1 }));
    element.dispatchEvent(new MouseEvent("mousedown", { ...at, buttons: 1 }));
    element.dispatchEvent(new PointerEvent("pointerup", at));
    element.dispatchEvent(new MouseEvent("mouseup", at));
    element.dispatchEvent(new MouseEvent("click", at));
  }

  // The seconds on LinkedIn's own clock, which is the time it saves. In most games "Show clock"
  // only makes it invisible, so it can still be read. In a few it is not on the page at all.
  function clockSeconds() {
    const clock = document.querySelector('svg[id^="clock"] + span, .timer-text');
    if (!clock) return null;
    const [minutes, seconds] = clock.textContent.split(":").map(Number);
    return minutes * 60 + seconds;
  }

  // LinkedIn counts whole seconds and can't save a time of 0, so a game's last move waits for its
  // clock. Without a clock this counts from `startedAt` (from performance.now()), plus a margin for
  // a late tick. With neither, it gives up after 5 extra seconds and finishes.
  const LATE_TICK = 250; // milliseconds
  function waitForClock(seconds, startedAt = Infinity) {
    const passed = () => clockSeconds() ?? (performance.now() - startedAt - LATE_TICK) / 1000;
    return new Promise((resolve) => {
      const check = () => {
        if (passed() >= seconds) stop();
      };
      const stop = () => {
        observer.disconnect();
        clearInterval(timer);
        clearTimeout(giveUp);
        resolve();
      };
      // Chrome slows timers down in background tabs, so this also checks when the page changes.
      const observer = new MutationObserver(check);
      observer.observe(document, { childList: true, subtree: true, characterData: true });
      const timer = setInterval(check, 10);
      const giveUp = setTimeout(stop, (seconds + 5) * 1000);
      check();
    });
  }

  globalThis.PageTools = { isAt, waitFor, press, click, clockSeconds, waitForClock };
})();
