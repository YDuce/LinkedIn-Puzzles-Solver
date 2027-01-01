// The list of games. Each game adds itself here. games/README.md says what a game provides.
// This loads in the page, the popup, the background worker and Node.
(() => {
  const all = {};

  // A game's solver.js and page.js each add their own parts.
  function add(id, parts) {
    all[id] ??= { id, settings: [] };
    Object.assign(all[id], parts);
  }

  // Games that can read and play a board. The rest are placeholders.
  const ready = () => Object.values(all).filter((game) => game.findBoard);

  // When a game finishes. LinkedIn counts whole seconds, and refuses to save a time that is too short:
  // signed in, Patches was refused at 1 second and Tango was saved at 2.
  const finishAt = {
    key: "finishAt",
    label: "Finish in",
    unit: "seconds",
    default: 2,
    min: 1,
    max: 60,
  };

  // Everything is stored as "<game>.<key>", like "zip.on" and "zip.finishAt". Games start on.
  // "<game>.daily" is { on, time }. background.js adds "<game>.nextPlay" and "<game>.lastGame".
  const isOn = (game, stored) => stored[`${game.id}.on`] ?? true;
  // Numbers are kept within their limits, so no game can be set to finish under 1 second.
  const settingsOf = (game, stored) =>
    Object.fromEntries(
      game.settings.map(({ key, default: normal, min = -Infinity, max = Infinity, choices }) => {
        const value = stored[`${game.id}.${key}`] ?? normal;
        return [key, choices ? value : Math.min(max, Math.max(min, value))];
      }),
    );

  // Solves a board before it is seen on LinkedIn. The board is text, or a board object.
  // The answer is kept, and played when a board it fits appears.
  async function solveAhead(id, input) {
    const game = all[id];
    const board = typeof input === "string" ? game.parseBoard(input) : input;
    const answer = await game.solve(board);
    if (!answer) return null;
    const key = `${id}.ahead`;
    const { [key]: saved = [] } = await chrome.storage.local.get(key);
    await chrome.storage.local.set({ [key]: [answer, ...saved].slice(0, 10) });
    return game.formatAnswer(board, answer);
  }
  const savedAnswer = (game, board, stored) => stored[`${game.id}.ahead`]?.find((answer) => game.isSolved(board, answer));

  globalThis.Games = { all, add, ready, finishAt, isOn, settingsOf, solveAhead, savedAnswer };
})();
