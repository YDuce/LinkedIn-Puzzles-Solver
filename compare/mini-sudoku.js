// Times the Mini Sudoku solver against other ways to solve the same boards: node compare/mini-sudoku.js
const { execFileSync } = require("node:child_process");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { solve, parseBoard, isSolved } = require("../load.js")["mini-sudoku"];

const SIZE = 6;
const CELLS = 36;
const ALL = 0b111111;
const every = [...Array(CELLS).keys()];
const rowOf = (cell) => Math.floor(cell / 6);
const colOf = (cell) => cell % 6;
const regionOf = (cell) => Math.floor(rowOf(cell) / 2) * 2 + Math.floor(colOf(cell) / 3);
const groups = [rowOf, colOf, regionOf].flatMap((of) => [0, 1, 2, 3, 4, 5].map((n) => every.filter((cell) => of(cell) === n)));
const peers = every.map((a) => every.filter((b) => a !== b && groups.some((group) => group.includes(a) && group.includes(b))));
const numberOf = (bit) => 32 - Math.clz32(bit);

// Tries 1 to 6 in each empty cell in order, looking at every related cell each time.
function plain(board) {
  const filled = [...board];
  const fillFrom = (cell) => {
    while (cell < CELLS && filled[cell]) cell++;
    if (cell === CELLS) return true;
    for (let number = 1; number <= 6; number++) {
      if (peers[cell].some((peer) => filled[peer] === number)) continue;
      filled[cell] = number;
      if (fillFrom(cell + 1)) return true;
    }
    filled[cell] = 0;
    return false;
  };
  return fillFrom(0) ? filled : null;
}

// Always fills the cell with the fewest numbers left, so it rarely has to guess.
function fewestChoices(board) {
  const filled = [...board];
  const rows = Array(SIZE).fill(0);
  const cols = Array(SIZE).fill(0);
  const regions = Array(SIZE).fill(0);
  const empty = [];

  for (let cell = 0; cell < CELLS; cell++) {
    if (!filled[cell]) {
      empty.push(cell);
      continue;
    }
    const bit = 1 << (filled[cell] - 1);
    const [row, col, region] = [rowOf(cell), colOf(cell), regionOf(cell)];
    if ((rows[row] | cols[col] | regions[region]) & bit) return null;
    rows[row] |= bit;
    cols[col] |= bit;
    regions[region] |= bit;
  }

  const fill = (left) => {
    if (left === 0) return true;
    let best = 0;
    let choices = 0;
    let fewest = SIZE + 1;
    for (let i = 0; i < left && fewest > 1; i++) {
      const open = ALL & ~(rows[rowOf(empty[i])] | cols[colOf(empty[i])] | regions[regionOf(empty[i])]);
      let count = 0;
      for (let bits = open; bits; bits &= bits - 1) count++;
      if (count === 0) return false;
      if (count < fewest) [best, choices, fewest] = [i, open, count];
    }
    // Swap the cell to the end of the list, so the first `left - 1` are still empty.
    const cell = empty[best];
    empty[best] = empty[left - 1];
    empty[left - 1] = cell;
    const [row, col, region] = [rowOf(cell), colOf(cell), regionOf(cell)];
    for (let bits = choices; bits; bits &= bits - 1) {
      const bit = bits & -bits;
      rows[row] ^= bit;
      cols[col] ^= bit;
      regions[region] ^= bit;
      filled[cell] = 32 - Math.clz32(bit);
      if (fill(left - 1)) return true;
      rows[row] ^= bit;
      cols[col] ^= bit;
      regions[region] ^= bit;
    }
    empty[left - 1] = empty[best];
    empty[best] = cell;
    return false;
  };

  return fill(empty.length) ? filled : null;
}

// Crosses out numbers the way a person does, and guesses only when that gets stuck.
function crossOut(board) {
  // `open` holds the numbers left in each cell as bits, and `placed` marks the finished cells.
  const place = (state, cell, bit) => {
    if (!(state.open[cell] & bit)) return false;
    state.open[cell] = bit;
    state.placed[cell] = true;
    for (const peer of peers[cell]) {
      if (!(state.open[peer] & bit)) continue;
      const left = (state.open[peer] &= ~bit);
      if (!left) return false;
      if (!(left & (left - 1)) && !state.placed[peer] && !place(state, peer, left)) return false;
    }
    return true;
  };
  const finish = (state) => {
    for (let moved = true; moved; ) {
      moved = false;
      for (const group of groups) {
        let once = 0;
        let twice = 0;
        for (const cell of group) {
          twice |= once & state.open[cell];
          once |= state.open[cell];
        }
        if (once !== ALL) return null;
        for (let bits = once & ~twice; bits; bits &= bits - 1) {
          const bit = bits & -bits;
          const cell = group.find((each) => state.open[each] & bit);
          if (cell === undefined) return null;
          if (state.placed[cell]) continue;
          if (!place(state, cell, bit)) return null;
          moved = true;
        }
      }
    }
    const cell = state.placed.indexOf(false);
    if (cell < 0) return state.open.map(numberOf);
    for (let bits = state.open[cell]; bits; bits &= bits - 1) {
      const copy = { open: [...state.open], placed: [...state.placed] };
      const answer = place(copy, cell, bits & -bits) && finish(copy);
      if (answer) return answer;
    }
    return null;
  };
  const state = { open: Array(CELLS).fill(ALL), placed: Array(CELLS).fill(false) };
  for (const cell of every) if (board[cell] && !place(state, cell, 1 << (board[cell] - 1))) return null;
  return finish(state);
}

// Knuth's dancing links: picks 36 of 216 "number in cell" choices that meet all 144 rules exactly once.
function dancingLinks(board) {
  const RULES = 144;
  const [left, right, up, down, rule, size, choice] = [[], [], [], [], [], [], []];
  for (let i = 0; i <= RULES; i++) {
    left[i] = i ? i - 1 : RULES;
    right[i] = i < RULES ? i + 1 : 0;
    up[i] = down[i] = rule[i] = i;
    size[i] = 0;
  }
  for (const cell of every) {
    for (let n = 0; n < 6; n++) {
      if (board[cell] && board[cell] !== n + 1) continue;
      let first = -1;
      for (const head of [1 + cell, 37 + rowOf(cell) * 6 + n, 73 + colOf(cell) * 6 + n, 109 + regionOf(cell) * 6 + n]) {
        const node = left.length;
        [rule[node], choice[node], up[node], down[node]] = [head, cell * 6 + n, up[head], head];
        down[up[head]] = node;
        up[head] = node;
        size[head]++;
        if (first < 0) first = left[node] = right[node] = node;
        else {
          [left[node], right[node]] = [left[first], first];
          right[left[first]] = node;
          left[first] = node;
        }
      }
    }
  }
  const cover = (head) => {
    right[left[head]] = right[head];
    left[right[head]] = left[head];
    for (let i = down[head]; i !== head; i = down[i])
      for (let j = right[i]; j !== i; j = right[j]) {
        up[down[j]] = up[j];
        down[up[j]] = down[j];
        size[rule[j]]--;
      }
  };
  const uncover = (head) => {
    for (let i = up[head]; i !== head; i = up[i])
      for (let j = left[i]; j !== i; j = left[j]) {
        size[rule[j]]++;
        up[down[j]] = j;
        down[up[j]] = j;
      }
    right[left[head]] = head;
    left[right[head]] = head;
  };
  const chosen = [];
  const search = () => {
    if (right[0] === 0) return true;
    let head = right[0];
    for (let j = right[head]; j; j = right[j]) if (size[j] < size[head]) head = j;
    cover(head);
    for (let i = down[head]; i !== head; i = down[i]) {
      chosen.push(choice[i]);
      for (let j = right[i]; j !== i; j = right[j]) cover(rule[j]);
      if (search()) return true;
      for (let j = left[i]; j !== i; j = left[j]) uncover(rule[j]);
      chosen.pop();
    }
    uncover(head);
    return false;
  };
  if (!search()) return null;
  const answer = [];
  for (const each of chosen) answer[Math.floor(each / 6)] = (each % 6) + 1;
  return answer;
}

const methods = {
  "in order, with bits (used)": solve,
  "in order, plain": plain,
  "fewest choices first": fewestChoices,
  "crossing out": crossOut,
  "dancing links": dancingLinks,
};
module.exports = { methods };

// Random boards, each with one answer and no number that could be left out.
const HARD = `..1..2.6...3......6.25.....2..5.4...
.5...3..2.........4..65..2..35.....1
4..2......6...6.45........4.5.3.1...
.2....6.3..2...4...1..5.4..6.3......
5........46..62........3.5..4..2.5.6
...6......255.......4..1.651.4.....6
6.351........6..4......3.........164
.6....3....2..1...6...2....4.5.1....
....4....1.21...2...5....13........5
..1....6..5.43.........5...23...4...
..6....1...2.4...5....21...2.4..5...
...6..24..3.......623......2..45....
2.6.1..4......2....6..4...3.6..1.3..
...516.......3.4.......1..5....4.2..
...4.3..6.......4.1....2......2.1..5
.3...5.62.1....5..1...6..1...3..5...
.41...5.......5...61.4..3..14..5...2
61......4......21..5......61...45...
2.4..3..........14..5........2..1.4.
.....51...3..1.2...46.1.6.......4.2.
..6.5....2........5...61..53..32....
.4.3......65........654.2......1...4
.4..1.5.....25......6...6..4...156..
23......5......4...16.5..6.1.4.....3
.....243........3....1.41..6.......3
...3...425....425..5.....1.4.......3
.6......3.1...25..4.....5....4.1....
..31.......2.36....4.5....2...4....1
4..615......1..5...6.......3.2.5...6
..1.2.5........4...36...3...62.....4
.5....3..1.....2.1.4....5.4....1....
5.1....2....64...2....3.....24...3..
53..1........1......6.53.6....2...3.
.......5.3.6..6.4.2...353.2.6.......
.2..1....6...5......34........346.5.
6........43..45..3........1...2...6.
....14.5....53..2............3.254..
...2....564..1..5.5.2.....132...4...
....45...6...2...31.......21..6..5..
.6.5.3........4....1...262.....51...`.split("\n");

// A page solves one board and stops, so what counts is the first solve in a fresh start.
// Running this file with a method and a board does exactly that.
if (require.main === module) {
  const [name, typed] = process.argv.slice(2);
  if (name) {
    const board = parseBoard(typed);
    const started = performance.now();
    const answer = methods[name](board);
    const ms = performance.now() - started;
    if (!isSolved(board, answer)) throw new Error(`${name} got ${typed} wrong`);
    console.log(ms);
  } else {
    const real = readFileSync(join(__dirname, "../boards/mini-sudoku/507.txt"), "utf8");
    const run = (method, board) => Number(execFileSync(process.execPath, [__filename, method, board]));
    const sorted = (times) => times.sort((a, b) => a - b);
    console.log("First solve after a fresh start, in ms".padEnd(40), "507", "  hard boards", " slowest");
    // Taking turns keeps a busy moment on this computer from counting against one method.
    const names = Object.keys(methods);
    const times = Object.fromEntries(names.map((method) => [method, { real: [], hard: [] }]));
    for (const board of HARD)
      for (const method of names) {
        times[method].real.push(run(method, real));
        times[method].hard.push(run(method, board));
      }
    for (const method of names) {
      const [onReal, onHard] = [sorted(times[method].real), sorted(times[method].hard)];
      const middle = Math.floor(HARD.length / 2);
      console.log(method.padEnd(39), onReal[middle].toFixed(2), onHard[middle].toFixed(2).padStart(11), onHard.at(-1).toFixed(2).padStart(9));
    }
  }
}
