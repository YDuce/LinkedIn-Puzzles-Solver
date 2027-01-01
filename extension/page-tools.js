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
  async function waitFor(check, ms) {
    const end = performance.now() + ms;
    while (!check()) {
      if (performance.now() > end) return false;
      await nextTurn();
    }
    return true;
  }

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

  // The seconds on LinkedIn's own clock, which is the time it saves.
  // The "Show clock" setting only makes it invisible, so it can still be read.
  function clockSeconds() {
    const clock = document.querySelector('svg[id^="clock"] + span');
    if (!clock) return null;
    const [minutes, seconds] = clock.textContent.split(":").map(Number);
    return minutes * 60 + seconds;
  }

  // LinkedIn counts whole seconds and can't save a time of 0, so a game's last move waits for its
  // clock. If the clock is ever missing, this gives up after 5 extra seconds and finishes.
  // It reacts to the page changing instead of checking over and over, because that can hold back
  // LinkedIn's clock, and because Chrome slows down timers in a background tab.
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

  globalThis.PageTools = { waitFor, press, click, clockSeconds, waitForClock };
})();
