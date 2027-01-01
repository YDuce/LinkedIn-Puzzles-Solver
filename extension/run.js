// Watches the page for the board of any game that is on, then solves and plays it.
(() => {
  const handled = new WeakSet();
  const STOPPED = "stopped"; // the page stopped accepting moves
  let retries = 5;
  let hasPlayed = false;
  let stored = {}; // a copy of the saved settings, so a board never waits for them

  async function solveOnPage(game) {
    const element = game.findBoard();
    if (!element || handled.has(element)) return;
    handled.add(element);
    // The solver gives up within a few seconds if the page stops reacting. The 15 is in case it does not.
    const release = blockInput(element, (Games.settingsOf(game, stored).finishAt ?? 0) + 15);
    let stopped;
    try {
      stopped = (await solveBoard(game, element)) === STOPPED;
    } finally {
      release();
    }
    // The page drops a move if it is left at that moment. In a daily game nobody is there to start over, so this
    // does. By then daily.js has brought the tab back to the front.
    if (stopped && game.id === dailyGame && retries-- > 0) {
      await new Promise((resolve) => setTimeout(resolve, 1000));
      handled.delete(element);
      run();
    }
  }

  async function solveBoard(game, element) {
    const started = performance.now();
    const label = `[${game.name} solver ${chrome.runtime.getManifest().version}]`;
    const board = await game.readBoard(element);
    if (!board) {
      // LinkedIn stays on a game that was solved before this visit, so tell daily.js there is nothing to wait for.
      // This can run before it is known whether this is a daily tab, so it is always sent.
      if (!hasPlayed) document.dispatchEvent(new Event("puzzle-solver-already-solved"));
      else if (game.id === dailyGame) document.dispatchEvent(new Event("puzzle-solver-daily-solved"));
      return;
    }
    const answer = Games.savedAnswer(game, board, stored) ?? (await game.solve(board));
    if (!answer) return console.warn(`${label} No answer found. The board may have been read wrong.`, board);
    const solvedAt = performance.now();
    const settings = Games.settingsOf(game, stored);
    hasPlayed = true;
    const ok = await game.play(element, board, answer, settings);
    if (ok && game.id === dailyGame) document.dispatchEvent(new Event("puzzle-solver-daily-solved")); // for background-tab.js
    const ms = (from, to) => `${Math.round(to - from)} ms`;
    if (ok)
      console.log(
        `${label} Read and solved in ${ms(started, solvedAt)}. Finished after ${ms(started, performance.now())}. ` +
          `Game clock: ${PageTools.clockSeconds() ?? "missing"}.`,
        settings,
      );
    else {
      console.warn(`${label} The page stopped accepting moves.`);
      return STOPPED;
    }
    // LinkedIn takes a moment to end the game, and a key pressed before that could still change the board.
    await PageTools.waitFor(() => !element.isConnected, 2000);
  }

  let dailyGame = null; // the game this tab was opened to play, if it is a daily tab
  const gamesOn = () => Games.ready().filter((game) => Games.isOn(game, stored) || game.id === dailyGame);
  const run = () => {
    // After the extension is reloaded, a new copy takes over in this tab (see background.js) and this one is cut off.
    if (!chrome.runtime?.id) return watcher.disconnect();
    for (const game of gamesOn().filter(PageTools.isAt)) solveOnPage(game).catch((error) => console.error(`[${game.name} solver]`, error));
  };

  // LinkedIn swaps pages without reloading, so keep watching for a board.
  const watcher = new MutationObserver(run);
  function start() {
    watcher.disconnect();
    if (!gamesOn().length) return;
    watcher.observe(document, { childList: true, subtree: true });
    // The address can change after the board is already there, with no other change to the page.
    navigation.addEventListener("currententrychange", run);
    run();
  }

  chrome.storage.local.get().then((saved) => {
    stored = saved;
    start();
  });
  chrome.runtime.sendMessage({}).then((id) => {
    dailyGame = id;
    if (id) start();
  });
  chrome.storage.onChanged.addListener((changes) => {
    for (const [key, { newValue }] of Object.entries(changes)) stored[key] = newValue;
    start();
  });
})();
