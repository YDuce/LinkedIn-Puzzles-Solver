// Gets today's Pinpoint clues and answers from LinkedIn, and types the answer.
(() => {
  const INPUT = '.pinpoint__input, main input[type="text"]';

  // LinkedIn's own request for today's game. The end of the address changes when LinkedIn updates the
  // site, so use the one this page just sent. The copy here is from December 2026.
  const REQUEST = /\/voyager\/api\/graphql\?.*gameTypeId:1\).*queryId=voyagerIdentityDashGames\./;
  const KNOWN_REQUEST =
    "/voyager/api/graphql?includeWebMetadata=true&variables=(gameTypeId:1)&queryId=voyagerIdentityDashGames.22685dd4999129d6bed79f33e65dcbc5";

  const pageRequest = () => performance.getEntriesByType("resource").find(({ name }) => REQUEST.test(name))?.name;

  async function loadPuzzle(address) {
    const token = document.cookie.match(/JSESSIONID="?([^";]+)/)?.[1];
    const reply = await fetch(address, { headers: { "csrf-token": token } });
    if (!reply.ok) throw new Error(`LinkedIn answered ${reply.status}`);
    let puzzle;
    JSON.parse(await reply.text(), (key, value) => {
      if (key === "blueprintGamePuzzle" && Array.isArray(value?.solutions)) puzzle = value;
      return value;
    });
    if (!puzzle) throw new Error("LinkedIn's reply has no Pinpoint game");
    return { clues: puzzle.clues, solutions: puzzle.solutions };
  }

  const isShown = (text) =>
    [...document.querySelectorAll("main *")].some((each) => each.textContent.trim() === text.trim());

  // Asking takes about 130 ms, so ask as soon as the page has, before Start is pressed.
  let early;
  let boardSeenAt;
  function findBoard() {
    const address = early ? null : pageRequest();
    if (address) early = loadPuzzle(address).catch(() => null);
    return [...document.querySelectorAll(INPUT)].find((input) => !input.disabled) ?? null;
  }

  const fits = ({ clues }) => PageTools.waitFor(() => isShown(clues[0]), 1000);

  async function readBoard() {
    boardSeenAt = performance.now();
    // LinkedIn can turn a request down for a moment, and a page left open overnight may hold another day's
    // answer, which would be wrong here. So ask again before giving up.
    let problem;
    for (let tries = 0; tries < 4; tries++) {
      if (tries > 1) await new Promise((resolve) => setTimeout(resolve, 1000));
      try {
        const puzzle = (tries === 0 && (await early)) || (await loadPuzzle(pageRequest() ?? KNOWN_REQUEST));
        if (isShown(puzzle.solutions[0])) return null; // already solved
        if (await fits(puzzle)) return puzzle;
        problem = "The clues on the page are not today's. Reload the page.";
      } catch (error) {
        problem = error;
      }
    }
    console.warn("[Pinpoint solver] Could not get today's answer from LinkedIn.", problem);
    // A typed board can still fit the clues that are showing.
    const clues = [...document.querySelectorAll(".pinpoint__card--clue")].map((card) => card.textContent.trim());
    return { clues, solutions: [] };
  }

  async function play(input, board, { guess }, { finishAt }) {
    // Pinpoint shows no clock, so count from when the guess box appeared.
    const left = boardSeenAt + finishAt * 1000 - performance.now();
    if (left > 0) await new Promise((resolve) => setTimeout(resolve, left));

    const isOver = () => input.disabled || !input.isConnected;
    // The box empties when a guess is taken. Only send it again if the page ignored it, because a wrong one costs a clue.
    for (let tries = 0; tries < 5; tries++) {
      input.value = guess;
      input.dispatchEvent(new Event("input", { bubbles: true }));
      if (input.form) input.form.requestSubmit();
      else PageTools.press(input, "Enter", 13);
      if (await PageTools.waitFor(() => isOver() || input.value !== guess, 200)) break;
    }
    return PageTools.waitFor(isOver, 1000);
  }

  Games.add("pinpoint", { findBoard, readBoard, play });
})();
