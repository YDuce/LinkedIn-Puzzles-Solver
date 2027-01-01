// The rules of Pinpoint: five clues share a category, and you have five guesses to name it. A wrong guess
// shows the next clue, so the best score is a right first guess. There is no clock.
//
// The category can't be worked out by searching. LinkedIn sends the answers it accepts along with the
// clues, so a board is { clues, solutions } and solving is picking an answer. page.js gets them.
(() => {
  const MAX_LENGTH = 50; // the guess box takes no more than this

  // LinkedIn lists the category's own name first, then single words it also accepts.
  function solve({ clues, solutions }) {
    const guess = solutions.find((each) => each.length <= MAX_LENGTH);
    return guess ? { clues, guess } : null;
  }

  // Without LinkedIn's answers, a typed answer is trusted for a board that shows only its clues.
  const plain = (text) => text.toLowerCase().replaceAll("’", "'").trim();
  const has = (list, text) => list.some((each) => plain(each) === plain(text));
  function isSolved({ clues, solutions }, answer) {
    if (solutions.length) return has(solutions, answer.guess);
    return clues.length > 0 && clues.every((clue) => has(answer.clues, clue));
  }

  // One clue per line, then a line like "Answer: Things you can throw".
  function parseBoard(text) {
    const lines = text.split("\n").map((line) => line.trim()).filter(Boolean);
    const answer = lines.pop()?.match(/^answer:\s*(.+)$/i)?.[1];
    if (!answer || !lines.length) throw new Error('A Pinpoint board is its clues, one per line, then "Answer: ..."');
    return { clues: lines, solutions: [answer] };
  }

  const formatAnswer = (board, answer) => answer.guess;

  // Pinpoint has no clock, so it does not need the longer default.
  Games.add("pinpoint", { name: "Pinpoint", settings: [{ ...Games.finishAt, default: 1 }], solve, isSolved, parseBoard, formatAnswer });
})();
