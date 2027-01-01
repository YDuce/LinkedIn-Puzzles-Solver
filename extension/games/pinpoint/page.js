// Gets today's Pinpoint clues and answers from LinkedIn, and types the answer.
(() => {
  const INPUT = '.pinpoint__input, main input[type="text"]';

  // LinkedIn's own request for today's game. The end of the address changes when LinkedIn updates the
  // site, so use the one this page just sent. The copy here is from December 2026.
  const REQUEST = /\/voyager\/api\/graphql\?.*gameTypeId:1\).*queryId=voyagerIdentityDashGames\./;
  const KNOWN_REQUEST =
    "/voyager/api/graphql?includeWebMetadata=true&variables=(gameTypeId:1)&queryId=voyagerIdentityDashGames.22685dd4999129d6bed79f33e65dcbc5";

  async function loadPuzzle() {
    const sent = performance.getEntriesByType("resource").map(({ name }) => name);
    const token = document.cookie.match(/JSESSIONID="?([^";]+)/)?.[1];
    const reply = await fetch(sent.find((address) => REQUEST.test(address)) ?? KNOWN_REQUEST, { headers: { "csrf-token": token } });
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

  async function readBoard() {
    try {
      const puzzle = await loadPuzzle();
      if (isShown(puzzle.solutions[0])) return null; // already solved
      // A page left open overnight shows yesterday's clues, and today's answer would be wrong there.
      if (await PageTools.waitFor(() => isShown(puzzle.clues[0]), 2000)) return puzzle;
      console.warn("[Pinpoint solver] The clues on the page are not today's. Reload the page.");
    } catch (error) {
      console.warn("[Pinpoint solver] Could not get today's answer from LinkedIn.", error);
    }
    // A typed board can still fit the clues that are showing.
    const clues = [...document.querySelectorAll(".pinpoint__card--clue")].map((card) => card.textContent.trim());
    return { clues, solutions: [] };
  }

  async function play(input, board, { guess }) {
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

  const findBoard = () => [...document.querySelectorAll(INPUT)].find((input) => !input.disabled) ?? null;

  Games.add("pinpoint", { findBoard, readBoard, play });
})();
