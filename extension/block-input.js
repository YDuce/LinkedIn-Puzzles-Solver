// Keeps your own mouse and keyboard off the game while it is being solved. Without this, a mouse resting
// over the board takes over the drag or the selection that the solver is in the middle of. The rest of the
// page, the other tabs and the computer work as usual.
//
// The browser marks what you do as trusted, and nothing a script sends is. This is loaded before LinkedIn's
// own code and listens on the window, so it sees every event first.
(() => {
  // What the page does by itself after these, like opening a link, typing or selecting text, is stopped too.
  const ACTIONS = [
    ...["mousedown", "mouseup", "click", "dblclick", "auxclick", "contextmenu", "dragstart"],
    ...["keydown", "keypress", "keyup", "beforeinput", "paste", "cut"],
  ];
  const MOVES = [
    ...["down", "up", "move", "rawupdate", "over", "out", "enter", "leave", "cancel"].map((each) => `pointer${each}`),
    ...["mousemove", "mouseover", "mouseout", "mouseenter", "mouseleave"],
    ...["touchstart", "touchmove", "touchend", "touchcancel"],
  ];

  let board = null; // the board being solved

  // The game is the board and its buttons, like Undo and Hint. Keys pressed with nothing selected go to
  // the whole page, where a game can listen for them, so those count too. Typing in a search box does not.
  function isForGame({ target }) {
    if (target === document.body || target === document.documentElement || !(target instanceof Node)) return true;
    return (board.closest("main") ?? document.body).contains(target);
  }

  function stop(event) {
    // Leaving the board, for example with the back button, gives control back at once.
    if (!event.isTrusted || !board?.isConnected || !isForGame(event)) return;
    event.stopImmediatePropagation();
    // The browser's own shortcuts, like Ctrl+R and F5, keep working.
    const isShortcut = event.ctrlKey || event.metaKey || event.altKey || /^F\d+$/.test(event.key);
    if (ACTIONS.includes(event.type) && !(event.type.startsWith("key") && isShortcut)) event.preventDefault();
  }
  for (const type of [...ACTIONS, ...MOVES]) window.addEventListener(type, stop, { capture: true, passive: !ACTIONS.includes(type) });

  // Blocks until the function it returns is called, or for `seconds` at most.
  function blockInput(element, seconds) {
    board = element;
    const release = () => {
      clearTimeout(timer);
      if (board === element) board = null;
    };
    const timer = setTimeout(release, seconds * 1000);
    return release;
  }

  globalThis.blockInput = blockInput;
})();
