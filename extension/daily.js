// Runs the page of a daily game, where nobody is there to click "Start game" or look at the result.
(() => {
  const startButton = () =>
    document.querySelector('a[href*="skipStartScreen"]') ??
    [...document.querySelectorAll("button, a")].find((el) => /^(start|play|resume)( game)?$/i.test(el.textContent.trim()));

  function clickStart() {
    // Until the page has finished loading, the start link leads to the wrong page. Blocking the
    // link leaves only LinkedIn's own code to act on the click, and the next round tries again.
    const blockLink = (event) => event.preventDefault();
    window.addEventListener("click", blockLink, { once: true });
    startButton()?.click();
    window.removeEventListener("click", blockLink);
  }

  async function playDailyGame(game) {
    const atResults = () => location.pathname.includes("/results");
    const giveUpAt = Date.now() + 120_000;
    while (!atResults() && Date.now() < giveUpAt) {
      if (!game.findBoard()) clickStart();
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
    const signedOut = location.pathname.includes("/guest");
    const result = signedOut ? "Not saved: sign in to LinkedIn." : atResults() ? "Solved." : "Did not finish.";
    chrome.runtime.sendMessage({ result, finished: atResults() && !signedOut });
  }

  if (window !== top) return;
  chrome.runtime.sendMessage({}).then((id) => id && playDailyGame(Games.all[id]));
})();
