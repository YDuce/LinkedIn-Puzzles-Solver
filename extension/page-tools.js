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
  const rest = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  // Checks nonstop for 50 ms, as most reactions are that quick, then every 10 ms. Checking nonstop
  // for longer holds back LinkedIn's clock, and the game is then saved with a shorter time.
  async function waitFor(check, ms) {
    const start = performance.now();
    while (!check()) {
      const waited = performance.now() - start;
      if (waited > ms) return false;
      await (waited < 50 ? nextTurn() : rest(10));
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

  // LinkedIn refuses to save a time that is too short, so a game's last move waits for its clock.
  // If the clock is missing, this gives up after 5 extra seconds and finishes. LinkedIn pauses its
  // clock when the window loses focus. Then this keeps waiting, as finishing would send a short time.
  // It reacts to the page changing, because Chrome slows down timers in a background tab.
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
      const stopIfMissing = () => {
        if (clockSeconds() === null) stop();
        else giveUp = setTimeout(stopIfMissing, 1000);
      };
      let giveUp = setTimeout(stopIfMissing, (seconds + 5) * 1000);
      check();
    });
  }

  // For games whose clock can be missing from the page. Call it when the game starts, then call what it
  // returns before the last move. LinkedIn counts in steps of half a second, and starts each step after the
  // last one is done. So time the page was frozen is never counted, and this has to lose it too.
  function startClock() {
    let counted = 0;
    let timer;
    const go = () => (timer ??= setTimeout(step, 500));
    const stop = () => (timer = clearTimeout(timer));
    const step = () => {
      counted += 0.5;
      stop();
      go();
    };
    // LinkedIn's timer stops when you switch to another tab. In a tab opened in the background it runs.
    const onSwitch = () => (document.hidden ? stop() : go());
    document.addEventListener("visibilitychange", onSwitch);
    go();
    return async function waitUntil(seconds) {
      while (clockSeconds() === null && counted < seconds) await rest(10);
      document.removeEventListener("visibilitychange", onSwitch);
      stop();
      if (clockSeconds() === null) await rest(50); // let LinkedIn's count go first
      else await waitForClock(seconds);
    };
  }

  globalThis.PageTools = { isAt, waitFor, press, click, clockSeconds, waitForClock, startClock };
})();
