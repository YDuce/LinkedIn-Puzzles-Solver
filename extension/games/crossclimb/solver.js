// The rules of Crossclimb, and a search that puts the words in order.
//
// A board is { words, clues }, with the first and last entries being the top and bottom rows.
//   words: the answer to each clue. The middle ones are in any order.
//   clues: LinkedIn's clue for each word. Only needed to play the board, so typed boards leave it out.
// A solution is the words from top to bottom, where each differs from the next by one letter.
(() => {
  const oneLetterApart = (a, b) => a.length === b.length && [...a].filter((letter, i) => letter !== b[i]).length === 1;

  // Climb from the top word, and step back when no unused word is one letter away.
  function solve({ words }) {
    const bottom = words.at(-1);
    const climb = (ladder, left) => {
      if (!left.length) return oneLetterApart(ladder.at(-1), bottom) ? [...ladder, bottom] : null;
      for (const word of left) {
        if (!oneLetterApart(ladder.at(-1), word)) continue;
        const found = climb([...ladder, word], left.filter((other) => other !== word));
        if (found) return found;
      }
      return null;
    };
    return words.length < 3 ? null : climb([words[0]], words.slice(1, -1));
  }

  // Checks a ladder against the rules without trusting the search.
  // It also works upside down, as LinkedIn accepts it either way.
  function isSolved({ words }, ladder) {
    const same = (a, b) => a.join() === b.join();
    return (
      same([...ladder].sort(), [...words].sort()) &&
      same([ladder[0], ladder.at(-1)].sort(), [words[0], words.at(-1)].sort()) &&
      ladder.every((word, i) => i === 0 || oneLetterApart(ladder[i - 1], word))
    );
  }

  // Reads one word per line: the top word, the middle words in any order, then the bottom word.
  function parseBoard(text) {
    const words = text.toUpperCase().split(/\s+/).filter(Boolean);
    if (words.some((word) => !/^\p{L}+$/u.test(word))) throw new Error("Type one word per line.");
    return { words };
  }

  const formatAnswer = (board, ladder) => ladder.join("\n");

  Games.add("crossclimb", { name: "Crossclimb", settings: [Games.finishAt], solve, isSolved, parseBoard, formatAnswer });
})();
