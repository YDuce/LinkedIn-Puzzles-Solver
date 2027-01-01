// Runs the page of a daily game, where nobody is there to click "Start game" or look at the result.
(() => {
  // Some games sit in a frame, with a button. The others have a link that adds ?skipStartScreen=true to
  // the address. After that, LinkedIn puts it in its other links too, like "Reset", so then only the text tells.
  const startButton = () =>
    document.querySelector("#launch-footer-start-button") ??
    (location.search.includes("skipStartScreen") ? null : document.querySelector('a[href*="skipStartScreen"]')) ??
    [...document.querySelectorAll("button, a")].find((el) => /^(start|play|resume)( game)?$/i.test(el.textContent.trim()));

  // A game in a frame shows its results there, at the same address. The others go to a results page.
  const inFrame = () => document.querySelector('[class*="pr-game-results"]') !== null;
  const atResults = () => location.pathname.includes("/results") || inFrame();
  const isGuest = () => location.pathname.includes("/guest") || document.querySelector('[class*="guest-streak"]') !== null;
  const NOT_SAVED = "LinkedIn did not save it. A longer finish time may help."; // it refuses times that are too short
  const rest = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  function clickStart() {
    // Until the page has finished loading, the start link leads to the wrong page. Blocking the
    // link leaves only LinkedIn's own code to act on the click, and the next round tries again.
    const blockLink = (event) => event.preventDefault();
    window.addEventListener("click", blockLink, { once: true });
    startButton()?.click();
    window.removeEventListener("click", blockLink);
  }

  // LinkedIn opens the results page only after it has saved the game. In a frame it notes each game it has
  // saved here instead, with the time, so this game's notes change when it is saved. The notes look like
  // play:urn:li:fsd_game:(member,7,507):isSavedToApi, where 7 is Mini Sudoku and 507 the puzzle.
  const NUMBERS = { pinpoint: 1, crossclimb: 2, "mini-sudoku": 7 };
  const savedGames = ({ id }) =>
    JSON.stringify(Object.entries(localStorage).filter(([key]) => key.match(/,(\d+),-?\d+\):isSavedToApi$/)?.[1] === String(NUMBERS[id])).sort());

  // run.js can send these as soon as the page loads, so this listens before it asks anything.
  let solvedAt = null;
  let wasDone = false; // solved before this visit
  document.addEventListener("puzzle-solver-daily-solved", () => (solvedAt = Date.now()));
  document.addEventListener("puzzle-solver-already-solved", () => (wasDone = true));

  async function playDailyGame(game) {
    const savedBefore = savedGames(game);
    let giveUpAt = Date.now() + 120_000;
    while (!atResults() && !wasDone && Date.now() < giveUpAt) {
      if (solvedAt) giveUpAt = Math.min(giveUpAt, solvedAt + 60_000); // LinkedIn tries a few times to save
      else {
        if (!top.document.hasFocus()) chrome.runtime.sendMessage({ toFront: true });
        if (!game.findBoard()) clickStart();
      }
      await rest(1000);
    }
    // The results can show in a frame before the game is saved. A game solved before today's visit has no new note.
    const isSaved = () => !inFrame() || !solvedAt || savedGames(game) !== savedBefore;
    for (let tries = 0; atResults() && !isSaved() && tries < 15; tries++) await rest(1000);

    let result = "Solved.";
    if (wasDone) result = "Solved already.";
    else if (!atResults()) result = solvedAt ? NOT_SAVED : "Did not finish.";
    else if (isGuest()) result = "Not saved: sign in to LinkedIn.";
    else if (!isSaved()) result = NOT_SAVED;
    chrome.runtime.sendMessage({ result, finished: result.startsWith("Solved") });
  }

  // This runs in every frame, and only the one with the game finds a start button and results.
  chrome.runtime.sendMessage({}).then((id) => id && PageTools.isAt(Games.all[id]) && playDailyGame(Games.all[id]));
})();
