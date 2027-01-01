// Random Patches boards, shared by the tests and compare/patches.js.

// Repeatable random numbers, so a failure can be run again.
function randomFrom(seed) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}

// Makes a board that is known to have an answer: cut the grid in two again and again, then put
// a clue somewhere in each piece. `numbered` is the share of clues that show their number.
function makeBoard(size, numbered, random) {
  const between = (low, high) => low + Math.floor(random() * (high - low + 1));
  const clues = [];
  const cut = (top, left, height, width) => {
    const area = height * width;
    const cuts = [];
    for (let h = 1; h < height; h++) if (h * width > 1 && (height - h) * width > 1) cuts.push([h, width]);
    for (let w = 1; w < width; w++) if (height * w > 1 && height * (width - w) > 1) cuts.push([height, w]);
    if (cuts.length && (area > 8 || (area > 3 && random() < 0.4))) {
      const [h, w] = cuts[between(0, cuts.length - 1)];
      cut(top, left, h, w);
      if (h < height) cut(top + h, left, height - h, width);
      else cut(top, left + w, height, width - w);
      return;
    }
    const exact = height === width ? "square" : width > height ? "wide" : "tall";
    clues.push({
      cell: between(top, top + height - 1) * size + between(left, left + width - 1),
      shape: random() < 0.5 ? exact : "any",
      area: random() < numbered ? area : 0,
    });
  };
  cut(0, 0, size, size);
  return { rows: size, cols: size, clues };
}

module.exports = { randomFrom, makeBoard };
