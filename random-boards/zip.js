// Random Zip boards that are known to have an answer.

// Repeatable random numbers, so a failure can be run again.
function randomFrom(seed) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}

// Makes a board that is known to have an answer: scramble a full path, then
// put numbers along it and walls where it does not go.
function makeBoard(size, numberCount, wallCount, random) {
  const cells = size * size;
  const around = (cell) =>
    [cell - size, cell + size, cell % size ? cell - 1 : -1, cell % size < size - 1 ? cell + 1 : -1].filter(
      (next) => next >= 0 && next < cells,
    );
  const pick = (list) => list[Math.floor(random() * list.length)];
  let path = Array.from({ length: cells }, (_, i) => {
    const row = Math.floor(i / size);
    return row * size + (row % 2 ? size - 1 - (i % size) : i % size);
  });
  for (let i = 0; i < cells * 20; i++) {
    if (random() < 0.5) path.reverse();
    const joinAt = path.indexOf(pick(around(path[0])));
    path = [...path.slice(0, joinAt).reverse(), ...path.slice(joinAt)];
  }
  const middle = path.slice(1, -1).map((_, i) => i + 1);
  while (middle.length > numberCount - 2) middle.splice(Math.floor(random() * middle.length), 1);
  const numbers = Array(cells).fill(0);
  [0, ...middle, cells - 1].forEach((step, i) => (numbers[path[step]] = i + 1));

  const step = new Map(path.map((cell, i) => [cell, i]));
  const free = [];
  for (let a = 0; a < cells; a++)
    for (const b of around(a)) if (a < b && Math.abs(step.get(a) - step.get(b)) > 1) free.push([a, b]);
  const walls = [];
  while (walls.length < wallCount && free.length) walls.push(free.splice(Math.floor(random() * free.length), 1)[0]);
  return { rows: size, cols: size, numbers, walls };
}

module.exports = { randomFrom, makeBoard };
