// Chrome never draws a tab you are not looking at, so requestAnimationFrame does nothing there. LinkedIn
// waits for it before it opens the results of some games, so a daily game in a background tab was solved
// but never finished. While a daily game's tab is hidden, this runs those steps on a timer instead.
// Tabs you open yourself are left alone: daily.js marks the daily ones in sessionStorage, which each tab
// has its own copy of.
// This runs as part of LinkedIn's page, because the extension's other scripts can't change its functions.
(() => {
  const draw = window.requestAnimationFrame.bind(window);
  const cancelDraw = window.cancelAnimationFrame.bind(window);
  const FRAME = 16; // milliseconds
  const timers = new Map();
  let lastId = 1e9; // far above Chrome's own ids, so the two can't be mixed up

  window.requestAnimationFrame = (callback) => {
    if (!document.hidden || !sessionStorage.getItem("puzzleSolverDaily")) return draw(callback);
    const id = ++lastId;
    const step = () => {
      timers.delete(id);
      callback(performance.now());
    };
    timers.set(id, setTimeout(step, FRAME));
    return id;
  };
  window.cancelAnimationFrame = (id) => {
    if (!timers.has(id)) return cancelDraw(id);
    clearTimeout(timers.get(id));
    timers.delete(id);
  };
})();
