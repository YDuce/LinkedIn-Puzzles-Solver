// Reads the words LinkedIn sent with the Crossclimb puzzle, types them in and sorts the rows.
//
// The rows are [data-guess-id], numbered from the top. The middle five can be typed in from the start.
// The top and bottom rows unlock once the middle is right and in order.
(() => {
  const GRID = ".crossclimb__grid";

  const rowsOf = (grid) => [...grid.querySelectorAll("[data-guess-id]")];
  const middleOf = (grid) => [...grid.querySelectorAll("[data-sortable-item]")];
  const inputsOf = (row) => [...row.querySelectorAll("input")];
  const wordIn = (row) => inputsOf(row).map((input) => input.value).join("").toUpperCase();

  // Only the selected row's clue is on the page. Spaces and quote marks may differ from the data.
  const plain = (text) => text.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
  const shownClue = (id = "") => {
    const clue = document.querySelector(id ? `#crossclimb-clue-section-${id}` : '[id^="crossclimb-clue-section-"]');
    return clue && plain(clue.textContent);
  };

  function* puzzlesIn(data) {
    if (!data || typeof data !== "object") return;
    if (Array.isArray(data.rungs) && data.rungs.every((rung) => rung.word && rung.clue)) yield data.rungs;
    for (const part of Object.values(data)) yield* puzzlesIn(part);
  }

  // The puzzle whose clue is on the page, as the page can hold more than one.
  function findPuzzle() {
    const clue = shownClue();
    if (!clue) return null;
    for (const code of document.querySelectorAll("code")) {
      if (!code.textContent.includes('"rungs"')) continue;
      try {
        for (const rungs of puzzlesIn(JSON.parse(code.textContent))) if (rungs.some((rung) => plain(rung.clue) === clue)) return rungs;
      } catch {
        // Not JSON, so not the puzzle.
      }
    }
    return null;
  }

  const puzzles = new WeakMap(); // the grid's puzzle, so the page is searched once

  // LinkedIn's own request for today's game. The end of the address changes when LinkedIn updates the
  // site, so use the one this page sent. The copy here is from December 2026.
  const REQUEST = /\/voyager\/api\/graphql\?.*gameTypeId:2\).*queryId=voyagerIdentityDashGames\./;
  const KNOWN_REQUEST =
    "/voyager/api/graphql?includeWebMetadata=true&variables=(gameTypeId:2)&queryId=voyagerIdentityDashGames.22685dd4999129d6bed79f33e65dcbc5";

  // The words normally come before the board. If they are not on the page, for example because it was
  // already open when the extension was installed, ask LinkedIn for them again, once for each board.
  const asked = new WeakSet();
  async function askForWords(grid) {
    if (asked.has(grid)) return;
    asked.add(grid);
    try {
      const address = performance.getEntriesByType("resource").find(({ name }) => REQUEST.test(name))?.name ?? KNOWN_REQUEST;
      const token = document.cookie.match(/JSESSIONID="?([^";]+)/)?.[1];
      const reply = await fetch(address, { headers: { "csrf-token": token } });
      if (!reply.ok) throw new Error(`LinkedIn answered ${reply.status}`);
      // Leave them where page-data.js does. The page changing makes run.js look for the board again.
      document.documentElement.append(Object.assign(document.createElement("code"), { hidden: true, textContent: await reply.text() }));
      if (!findPuzzle()) throw new Error("LinkedIn's reply does not have the clue on the page");
    } catch (error) {
      console.warn("[Crossclimb solver] Could not get the words for this board from LinkedIn.", error);
    }
  }

  function findBoard() {
    const grid = document.querySelector(GRID);
    if (!grid) return null;
    if (!puzzles.has(grid)) {
      const puzzle = findPuzzle();
      if (!puzzle) {
        if (shownClue()) askForWords(grid);
        return null;
      }
      puzzles.set(grid, puzzle);
    }
    return grid;
  }

  function readBoard(grid) {
    const rungs = puzzles.get(grid);
    const words = rungs.map((rung) => rung.word.toUpperCase());
    if (rowsOf(grid).every((row) => words.includes(wordIn(row)))) return null; // already solved
    return { words, clues: rungs.map((rung) => rung.clue) };
  }

  function type(row, word, from = 0, to = word.length) {
    inputsOf(row).slice(from, to).forEach((input, i) => {
      const letter = word.at(from + i);
      if (input.value.toUpperCase() === letter) return;
      input.focus();
      input.value = letter;
      input.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "insertText", data: letter }));
    });
  }

  // Selects a row to see its clue, then types that clue's word. A wrong word would count as a mistake.
  async function answerRow(row, { words, clues }) {
    const id = row.dataset.guessId;
    PageTools.click(inputsOf(row)[0]);
    inputsOf(row)[0].focus();
    if (!(await PageTools.waitFor(() => shownClue(id), 1000))) return false;
    const word = words[clues.findIndex((clue) => plain(clue) === shownClue(id))];
    if (!word) return false;
    type(row, word);
    return true;
  }

  // LinkedIn lets rows be moved by keyboard: space picks one up, arrows move it, space drops it.
  async function moveUp(grid, row, steps) {
    const handle = row.querySelector("[data-sortable-handle]");
    const list = row.parentElement;
    const target = middleOf(grid).indexOf(row) - steps;
    handle.focus();
    PageTools.press(handle, " ", 32);
    if (!(await PageTools.waitFor(() => row.classList.contains("is-activated"), 1000))) return false;
    for (let i = 0; i < steps; i++) {
      const before = row.style.transform;
      // The list listens for these keys, even when something else on the page has the focus.
      PageTools.press(list, "ArrowUp", 38);
      if (!(await PageTools.waitFor(() => row.style.transform !== before, 1000))) return false;
    }
    PageTools.press(list, " ", 32);
    return PageTools.waitFor(() => middleOf(grid)[target] === row && !row.style.transform, 1000);
  }

  // On the first visit LinkedIn opens "How to play" over the board. Its clock stands still until that is closed.
  function closeHelp() {
    const help = () => document.querySelector(".crossclimb-tutorial-modal");
    help()?.querySelector(".artdeco-modal__dismiss")?.click();
    return PageTools.waitFor(() => !help(), 2000);
  }

  async function play(grid, board, answer, { finishAt }) {
    if (!(await closeHelp())) return false;
    const waitUntil = PageTools.startClock(); // LinkedIn's clock is often not on the page
    for (const row of middleOf(grid)) if (!(await answerRow(row, board))) return false;

    // Either way up is right, so keep a ladder that is already in order.
    const now = middleOf(grid).map(wordIn);
    const ladder = now.join() === answer.slice(1, -1).reverse().join() ? [...answer].reverse() : answer;
    for (const [place, word] of ladder.slice(1, -1).entries()) {
      const at = middleOf(grid).findIndex((row) => wordIn(row) === word);
      if (at < place) return false;
      if (at > place && !(await moveUp(grid, middleOf(grid)[at], at - place))) return false;
    }

    const ends = () => [rowsOf(grid)[0], rowsOf(grid).at(-1)];
    // This takes about a second, but much longer in a background tab on a busy computer.
    if (!(await PageTools.waitFor(() => ends().every((row) => inputsOf(row).length), 20_000))) return false;
    const [top, bottom] = ends();
    type(top, ladder[0]);
    type(bottom, ladder.at(-1), 0, -1);
    // LinkedIn takes a second to unlock these rows, so 1 second costs nothing extra.
    await waitUntil(finishAt);
    type(bottom, ladder.at(-1), -1);
    return PageTools.waitFor(() => !grid.isConnected || ends().every((row) => /--correct\b/.test(row.className)), 2000);
  }

  Games.add("crossclimb", { findBoard, readBoard, play });
})();
