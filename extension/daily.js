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
  const rest = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  function clickStart() {
    // Until the page has finished loading, the start link leads to the wrong page. Blocking the
    // link leaves only LinkedIn's own code to act on the click, and the next round tries again.
    const blockLink = (event) => event.preventDefault();
    window.addEventListener("click", blockLink, { once: true });
    startButton()?.click();
    window.removeEventListener("click", blockLink);
  }

  // On a first visit LinkedIn opens "How to play" over Crossclimb and only starts its clock once someone
  // closes it, so the game would be saved with no time. This marks it as seen, as closing it does.
  function skipHowToPlay(game) {
    if (game.id === "crossclimb") localStorage["play:tutorial:crossclimb"] ??= "true";
  }

  async function playDailyGame(game) {
    skipHowToPlay(game);
    const giveUpAt = Date.now() + 120_000;
    while (!atResults() && Date.now() < giveUpAt) {
      if (!game.findBoard()) clickStart();
      await rest(1000);
    }
    if (inFrame()) await rest(3000); // the results can show before LinkedIn has saved them
    const result = !atResults() ? "Did not finish." : isGuest() ? "Not saved: sign in to LinkedIn." : "Solved.";
    chrome.runtime.sendMessage({ result, finished: result === "Solved." });
  }

  // This runs in every frame, and only the one with the game finds a start button and results.
  chrome.runtime.sendMessage({}).then((id) => id && PageTools.isAt(Games.all[id]) && playDailyGame(Games.all[id]));
})();
