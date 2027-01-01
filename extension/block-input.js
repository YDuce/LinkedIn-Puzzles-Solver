// Keeps your own mouse and keyboard off the game while it is being solved. Without this, a mouse resting
// over the board takes over the drag or the selection that the solver is in the middle of. You can still click
// and type in the rest of the page, and the other tabs and the computer work as usual.
//
// The browser marks what you do as trusted, and nothing a script sends is. This is loaded before LinkedIn's
// own code and listens on the window, so it sees every event first.
(() => {
  const MOVES = [
    ...["mousemove", "mouseover", "mouseout", "mouseenter", "mouseleave", "touchmove"],
    ...["pointermove", "pointerrawupdate", "pointerover", "pointerout", "pointerenter", "pointerleave"],
  ];
  const PRESSES = ["pointerdown", "pointerup", "pointercancel", "touchstart", "touchend", "touchcancel"];
  // What the browser does by itself after these, like opening a link, typing or selecting text, is stopped too.
  const ACTIONS = [
    ...["mousedown", "mouseup", "click", "dblclick", "auxclick", "contextmenu", "dragstart"],
    ...["keydown", "keypress", "keyup", "beforeinput", "paste", "cut"],
  ];

  let board = null; // the board being solved

  // LinkedIn stops a game's clock when its page loses the focus or gets covered, and the last move waits for that
  // clock. So while a game is being solved the page is not told, and the clock runs on.
  function keepClockRunning(event) {
    if (event.isTrusted && board?.isConnected && (event.target === window || event.target === document)) event.stopImmediatePropagation();
  }
  for (const type of ["blur", "visibilitychange"]) window.addEventListener(type, keepClockRunning, { capture: true });

  // The game is the board and its buttons, like Undo and Hint. A game can listen for keys on the whole
  // page, whatever is selected, so keys only count as meant for something else in a text box outside the game.
  const isKey = (type) => type.startsWith("key");
  function isForGame({ type, target }) {
    if (!(target instanceof Element) || (board.closest("main") ?? document.body).contains(target)) return true;
    return isKey(type) && !target.matches("input, textarea, select") && !target.isContentEditable;
  }

  function stop(event) {
    // Leaving the board, for example with the back button, gives control back at once.
    if (!event.isTrusted || !board?.isConnected) return;
    // A mouse moving anywhere on the page ends a drag in Wend, even in LinkedIn's top bar.
    if (!MOVES.includes(event.type) && !isForGame(event)) return;
    event.stopImmediatePropagation();
    // The browser's own shortcuts, like Ctrl+R and F5, keep working.
    const isShortcut = event.ctrlKey || event.metaKey || event.altKey || /^F\d+$/.test(event.key);
    if (ACTIONS.includes(event.type) && !(isKey(event.type) && isShortcut)) event.preventDefault();
  }
  for (const type of [...MOVES, ...PRESSES, ...ACTIONS]) window.addEventListener(type, stop, { capture: true, passive: !ACTIONS.includes(type) });

  // Blocks until the function it returns is called, or for `seconds` at most.
  function blockInput(element, seconds) {
    board = element;
    window.dispatchEvent(new Event("focus")); // starts the clock again if the page was left before this
    const release = () => {
      clearTimeout(timer);
      if (board === element) board = null;
    };
    const timer = setTimeout(release, seconds * 1000);
    return release;
  }

  globalThis.blockInput = blockInput;
})();
