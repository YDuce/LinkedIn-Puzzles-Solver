// Chrome doesn't draw a tab you are not looking at, so requestAnimationFrame does nothing there. After some
// games LinkedIn waits for it before it opens the results, so a daily game in a background tab was solved
// but never finished. Once run.js says a daily game is solved, this runs those steps on a timer instead.
// It waits until then because Chrome also limits how long a background tab may work on timers, and doing
// this during the game slows the game down. Other tabs, and tabs you are looking at, work as always.
// This runs as part of LinkedIn's page, because the extension's other scripts can't change its functions.
(() => {
  const draw = window.requestAnimationFrame.bind(window);
  const cancelDraw = window.cancelAnimationFrame.bind(window);
  const waiting = new Map(); // what was asked for while hidden, by Chrome's id
  let solved = false;
  let timer;

  function runWaiting() {
    timer = undefined;
    if (!document.hidden) return; // Chrome draws again and runs these itself
    const now = [...waiting];
    for (const [id, callback] of now) {
      if (!waiting.delete(id)) continue; // cancelled by one before it
      cancelDraw(id);
      callback(performance.now());
    }
  }
  const schedule = () => {
    if (solved && waiting.size) timer ??= setTimeout(runWaiting, 16);
  };

  window.requestAnimationFrame = (callback) => {
    if (!document.hidden) return draw(callback);
    const id = draw((time) => waiting.delete(id) && callback(time));
    waiting.set(id, callback);
    schedule();
    return id;
  };
  window.cancelAnimationFrame = (id) => {
    waiting.delete(id);
    cancelDraw(id);
  };
  document.addEventListener("puzzle-solver-daily-solved", () => {
    solved = true;
    schedule();
  });
})();
