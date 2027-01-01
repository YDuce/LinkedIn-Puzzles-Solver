// Watches the page for the board of any game that is on, then solves and plays it.
(() => {
  const handled = new WeakSet();
  let stored = {}; // a copy of the saved settings, so a board never waits for them

  async function solveOnPage(game) {
    const element = game.findBoard();
    if (!element || handled.has(element)) return;
    handled.add(element);
    // The solver gives up within a few seconds if the page stops reacting. The 15 is in case it does not.
    const release = blockInput(element, (Games.settingsOf(game, stored).finishAt ?? 0) + 15);
    try {
      await solveBoard(game, element);
    } finally {
      release();
    }
  }

  async function solveBoard(game, element) {
    const started = performance.now();
    const label = `[${game.name} solver ${chrome.runtime.getManifest().version}]`;
    const board = await game.readBoard(element);
    if (!board) return; // already solved
    const answer = Games.savedAnswer(game, board, stored) ?? (await game.solve(board));
    if (!answer) return console.warn(`${label} No answer found. The board may have been read wrong.`, board);
    const solvedAt = performance.now();
    const settings = Games.settingsOf(game, stored);
    const ok = await game.play(element, board, answer, settings);
    const ms = (from, to) => `${Math.round(to - from)} ms`;
    if (ok)
      console.log(
        `${label} Read and solved in ${ms(started, solvedAt)}. Finished after ${ms(started, performance.now())}. ` +
          `Game clock: ${PageTools.clockSeconds() ?? "missing"}.`,
        settings,
      );
    else return console.warn(`${label} The page stopped accepting moves.`);
    // LinkedIn takes a moment to end the game, and a key pressed before that could still change the board.
    await PageTools.waitFor(() => !element.isConnected, 2000);
  }

  // Games share markup, so the address decides which one this is. A game's id is its name there:
  // /games/zip/, or /games/view/mini-sudoku/desktop for a board inside a frame.
  const isHere = (game) => location.pathname.split("/").includes(game.id);

  let dailyGame = null; // the game this tab was opened to play, if it is a daily tab
  const gamesOn = () => Games.ready().filter((game) => Games.isOn(game, stored) || game.id === dailyGame);
  const run = () => {
    // After the extension is reloaded, a new copy takes over in this tab (see background.js) and this one is cut off.
    if (!chrome.runtime?.id) return watcher.disconnect();
    for (const game of gamesOn().filter(isHere)) solveOnPage(game).catch((error) => console.error(`[${game.name} solver]`, error));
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
