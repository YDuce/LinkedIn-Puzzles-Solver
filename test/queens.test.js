const test = require("node:test");
const assert = require("node:assert");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { solve, isSolved, parseBoard, play } = require("../load.js").queens;

// Repeatable random numbers, so a failure can be run again.
function randomFrom(seed) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}

// Tries every column in every row, with none of the solver's shortcuts.
function everyAnswer({ size, regions }, limit = Infinity) {
  const found = [];
  const place = (queens) => {
    const row = queens.length;
    if (row === size) return found.push(queens);
    for (let col = 0; col < size && found.length < limit; col++) {
      const cell = row * size + col;
      const clash = queens.some(
        (other, r) => other % size === col || regions[other] === regions[cell] || (r === row - 1 && Math.abs((other % size) - col) < 2),
      );
      if (!clash) place([...queens, cell]);
    }
  };
  place([]);
  return found;
}

// Makes a board with one answer, like LinkedIn's: place queens, grow a color around each, then
// give away cells that allow a second answer until only the first is left.
function makeBoard(size, random) {
  const pick = (list) => list[Math.floor(random() * list.length)];
  const around = (cell) =>
    [cell - size, cell + size, cell % size ? cell - 1 : -1, cell % size < size - 1 ? cell + 1 : -1].filter(
      (next) => next >= 0 && next < size * size,
    );
  const shuffled = (list) => list.map((item) => [random(), item]).sort(([a], [b]) => a - b).map(([, item]) => item);
  const inOnePiece = (regions, region) => {
    const cells = regions.flatMap((each, cell) => (each === region ? [cell] : []));
    const seen = new Set([cells[0]]);
    for (const cell of seen) for (const next of around(cell)) if (regions[next] === region) seen.add(next);
    return seen.size === cells.length;
  };
  while (true) {
    let columns;
    do columns = shuffled([...Array(size).keys()]);
    while (columns.some((col, row) => row && Math.abs(col - columns[row - 1]) < 2));
    const queens = columns.map((col, row) => row * size + col);

    // Uneven colors, because LinkedIn's boards have a few tiny ones and a few huge ones.
    const pull = queens.map(() => random() ** 4);
    const regions = Array(size * size).fill(-1);
    queens.forEach((cell, region) => (regions[cell] = region));
    while (regions.includes(-1)) {
      const edges = regions.flatMap((region, cell) =>
        region === -1 ? [] : around(cell).flatMap((next) => (regions[next] === -1 ? [[next, region]] : [])),
      );
      let left = random() * edges.reduce((sum, [, region]) => sum + pull[region], 0);
      const [cell, region] = edges.find((edge) => (left -= pull[edge[1]]) <= 0) ?? edges[0];
      regions[cell] = region;
    }
    for (let tries = 0; tries < 200; tries++) {
      const other = everyAnswer({ size, regions }, 2).find((answer) => answer.some((cell, i) => cell !== queens[i]));
      if (!other) return { board: { size, regions }, queens };
      const cell = pick(other.filter((each) => !queens.includes(each)));
      const before = regions[cell];
      const options = around(cell).map((next) => regions[next]).filter((region) => region !== before);
      if (!options.length) continue;
      regions[cell] = pick(options);
      if (!inOnePiece(regions, before)) regions[cell] = before;
    }
  }
}

test("solves the real LinkedIn board, Queens 975", () => {
  const board = parseBoard(readFileSync(join(__dirname, "../boards/queens/975.txt"), "utf8"));
  const answer = solve(board);
  assert.ok(isSolved(board, answer));
  assert.deepStrictEqual(everyAnswer(board), [answer]);
});

test("says so when there is no solution", () => {
  assert.strictEqual(solve(parseBoard("AB\nAB")), null);
  assert.strictEqual(solve(parseBoard("AAA\nBBB\nCCC")), null);
});

test("the rule check rejects bad answers", () => {
  const board = parseBoard("AABB\nAABB\nCCDD\nCCDD");
  assert.ok(isSolved(board, [1, 7, 8, 14]));
  assert.ok(!isSolved(board, [1, 7, 8]), "leaves out a queen");
  assert.ok(!isSolved(board, [1, 7, 8, 13]), "two in a column");
  assert.ok(!isSolved(board, [1, 3, 8, 14]), "two in a row");
  assert.ok(!isSolved(board, [0, 5, 10, 15]), "queens touch");
  assert.ok(!isSolved(parseBoard("AABB\nAABB\nCCDD\nCCCD"), [1, 7, 8, 14]), "two in a color");
  assert.ok(!isSolved(parseBoard("AAAAA\nBBBBB\nCCCCC\nDDDDD\nEEEEE"), [1, 7, 8, 14]), "answers a smaller board");
});

test("rejects text that is not a board", () => {
  for (const text of ["", "AB\nA", "AB\nCD", "AA\nAA"]) assert.throws(() => parseBoard(text), text);
  assert.deepStrictEqual(parseBoard(" r r g\r\n r g b\r\n b b b\r\n\r\n"), { size: 3, regions: [0, 0, 1, 0, 1, 2, 2, 2, 2] });
});

test("agrees with trying everything on 2000 random boards, solvable or not", () => {
  const random = randomFrom(1);
  let none = 0;
  for (let i = 0; i < 2000; i++) {
    const size = 4 + (i % 4);
    const regions = Array.from({ length: size * size }, (_, cell) => (cell < size ? cell : Math.floor(random() * size)));
    const answer = solve({ size, regions });
    if (answer) assert.ok(isSolved({ size, regions }, answer));
    else none++;
    assert.strictEqual(answer !== null, everyAnswer({ size, regions }, 1).length > 0, JSON.stringify(regions));
  }
  assert.ok(none > 100 && none < 1900, `${none} without an answer`);
});

// Making a big board with one answer is slow, so there are fewer of those.
for (const [size, count] of [[7, 100], [8, 100], [9, 100], [10, 50], [11, 10]]) {
  test(`solves ${count} random ${size}x${size} boards, each with one answer`, (t) => {
    const random = randomFrom(size);
    const times = [];
    for (let i = 0; i < count; i++) {
      const { board, queens } = makeBoard(size, random);
      const started = performance.now();
      const answer = solve(board);
      times.push(performance.now() - started);
      assert.deepStrictEqual(answer, queens, JSON.stringify(board));
      assert.ok(isSolved(board, answer));
    }
    times.sort((a, b) => a - b);
    t.diagnostic(`middle ${times[count / 2].toFixed(3)} ms, slowest ${times.at(-1).toFixed(2)} ms`);
  });
}

// Stands in for LinkedIn's page, which redraws just after a click and counts only the last click before that.
test("plays one click per redraw, clears wrong queens, and holds the last click", async (t) => {
  const answer = [0, 13, 19, 30, 34, 44, 49, 63];
  let now = Array(64).fill("empty");
  for (const cell of [1, 20, 63]) now[cell] = "queen-svg";
  for (const cell of [2, 13]) now[cell] = "cross-svg";
  let clicks = 0;
  let clicksAtWait = 0;
  const cells = now.map((_, i) => ({
    querySelector: (selector) => (selector.includes(now[i]) ? {} : null),
    dispatchEvent({ type }) {
      if (type !== "mouseup") return;
      clicks++;
      const next = { empty: "cross-svg", "cross-svg": "queen-svg", "queen-svg": "empty" }[now[i]];
      const redrawn = now.with(i, next);
      queueMicrotask(() => (now = redrawn));
    },
  }));
  globalThis.MouseEvent = class { constructor(type) { this.type = type; } };
  globalThis.PageTools = { waitFor: async (check) => check(), waitForClock: async () => (clicksAtWait = clicks) };
  t.after(() => { delete globalThis.MouseEvent; delete globalThis.PageTools; });
  assert.ok(await play({ isConnected: true, querySelectorAll: () => cells }, null, answer, { finishAt: 1 }));
  assert.deepStrictEqual([...now.keys()].filter((i) => now[i] === "queen-svg"), answer);
  assert.strictEqual(clicks, 15, "one click for each change");
  assert.strictEqual(clicksAtWait, 14);
});
