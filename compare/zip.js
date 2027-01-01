// Times different ways to solve Zip on the same boards: node compare/zip.js
// Every answer is checked against the rules. The extension uses the first method.
const { execFileSync } = require("node:child_process");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const zip = require("../load.js").zip;
const { randomFrom, makeBoard } = require("../random-boards/zip.js");

// What the extension used before: the same walk, but it checks the whole board before every step.
function oldNeighbours({ rows, cols, walls }) {
  const blocked = new Set(walls.flatMap(([a, b]) => [`${a},${b}`, `${b},${a}`]));
  return Array.from({ length: rows * cols }, (_, cell) => {
    const col = cell % cols;
    const around = [];
    if (cell >= cols) around.push(cell - cols);
    if (col < cols - 1) around.push(cell + 1);
    if (cell < (rows - 1) * cols) around.push(cell + cols);
    if (col > 0) around.push(cell - 1);
    return around.filter((next) => !blocked.has(`${cell},${next}`));
  });
}

function fullCheck(board) {
  const { numbers } = board;
  const size = board.rows * board.cols;
  const last = Math.max(...numbers);
  const start = numbers.indexOf(1);
  const end = numbers.indexOf(last);
  if (last < 2) return null;

  const neighbours = oldNeighbours(board);
  const visited = new Uint8Array(size);
  const seen = new Uint32Array(size);
  const stack = new Int32Array(size);
  const path = [start];
  let stamp = 0;
  visited[start] = 1;

  const openExits = (cell) => {
    let count = 0;
    for (const next of neighbours[cell]) if (!visited[next]) count++;
    return count;
  };

  // Cells reachable from the head through empty cells. Numbers are walked into,
  // and walked through only if `throughNumbers` is set.
  const flood = (head, throughNumbers) => {
    stamp++;
    let top = 0;
    let count = 0;
    stack[top++] = head;
    seen[head] = stamp;
    while (top) {
      for (const next of neighbours[stack[--top]]) {
        if (visited[next] || seen[next] === stamp) continue;
        seen[next] = stamp;
        count++;
        if (throughNumbers || !numbers[next]) stack[top++] = next;
      }
    }
    return count;
  };

  const canStillFinish = (head, target) => {
    // Every empty cell needs a way in and a way out. The end needs only a way in.
    for (let cell = 0; cell < size; cell++) {
      if (visited[cell]) continue;
      const ways = openExits(cell) + (neighbours[cell].includes(head) ? 1 : 0);
      if (ways < (cell === end ? 1 : 2)) return false;
    }
    // No empty cell may be cut off, and the next number must be reachable
    // without crossing a later number.
    if (flood(head, true) !== size - path.length) return false;
    flood(head, false);
    return seen[numbers.indexOf(target)] === stamp;
  };

  const walk = (head, target) => {
    if (path.length === size) return head === end;
    if (!canStillFinish(head, target)) return false;
    const moves = neighbours[head]
      .filter((next) => !visited[next] && (!numbers[next] || numbers[next] === target))
      .filter((next) => next !== end || path.length === size - 1)
      .sort((a, b) => openExits(a) - openExits(b));
    for (const next of moves) {
      visited[next] = 1;
      path.push(next);
      if (walk(next, numbers[next] ? target + 1 : target)) return true;
      path.pop();
      visited[next] = 0;
    }
    return false;
  };

  return walk(start, 2) ? path : null;
}

// The neighbours of cell c are at c * 4 and up, then -1.
function nbrs({ rows, cols, walls }) {
  const b = new Set(walls.flatMap(([a, c]) => [a * 4096 + c, c * 4096 + a]));
  const nb = new Int16Array(rows * cols * 4).fill(-1);
  for (let c = 0; c < rows * cols; c++) {
    const x = c % cols;
    let k = c * 4;
    for (const n of [
      c >= cols ? c - cols : -1,
      x < cols - 1 ? c + 1 : -1,
      c < (rows - 1) * cols ? c + cols : -1,
      x > 0 ? c - 1 : -1,
    ])
      if (n >= 0 && !b.has(c * 4096 + n)) nb[k++] = n;
  }
  return nb;
}

// No look ahead: walks on until it is stuck.
function plain(board) {
  const { numbers } = board,
    size = board.rows * board.cols,
    nb = nbrs(board),
    last = Math.max(...numbers),
    end = numbers.indexOf(last);
  const vis = new Uint8Array(size),
    path = [numbers.indexOf(1)];
  vis[path[0]] = 1;
  const walk = (h, t) => {
    if (path.length === size) return h === end;
    for (let k = h * 4; k < h * 4 + 4; k++) {
      const n = nb[k];
      if (n < 0) break;
      if (vis[n] || (numbers[n] && numbers[n] !== t)) continue;
      vis[n] = 1;
      path.push(n);
      if (walk(n, numbers[n] ? t + 1 : t)) return true;
      path.pop();
      vis[n] = 0;
    }
    return false;
  };
  return walk(path[0], 2) ? path : null;
}

// Logic: every cell has two lines, no loops, numbers in order. Draws every line that is certain, and guesses only when stuck.
function logic(board) {
  const { numbers, cols } = board,
    size = board.rows * board.cols,
    nb = nbrs(board);
  const last = Math.max(...numbers),
    start = numbers.indexOf(1),
    end = numbers.indexOf(last);
  if (last < 2) return null;
  const ea = [],
    eb = [],
    inc = Array.from({ length: size }, () => []);
  for (let c = 0; c < size; c++)
    for (let k = c * 4; k < c * 4 + 4 && nb[k] >= 0; k++)
      if (nb[k] > c) {
        inc[c].push(ea.length);
        inc[nb[k]].push(ea.length);
        ea.push(c);
        eb.push(nb[k]);
      }
  const E = ea.length,
    state = new Int8Array(E),
    on = new Int8Array(size),
    unk = Int8Array.from(inc, (x) => x.length),
    need = new Int8Array(size).fill(2);
  need[start] = need[end] = 1;
  const other = Int16Array.from({ length: size }, (_, i) => i),
    near = Uint8Array.from(numbers);
  let lines = 0;
  const undo = [],
    queue = [];
  // other[e]: far end of the piece that ends at e. near[e]: number closest to that end.
  const dir = (e) => {
    const a = near[e],
      b = near[other[e]];
    return a > b && b ? 1 : a < b ? -1 : a === 1 ? 1 : a === last ? -1 : 0;
  };
  const canJoin = (a, b) => {
    if (other[a] === b) return false;
    const x = near[a],
      y = near[b];
    if (x && y) {
      const d = y - x;
      if (d !== 1 && d !== -1) return false;
      const p = dir(a),
        q = dir(b);
      if ((p && p !== d) || (q && q !== -d)) return false;
    }
    // joining the two outer ends finishes the path, allowed only when it is complete
    if (
      (other[a] === start || other[a] === end) &&
      on[other[a]] + (other[a] === a ? 1 : 0) === 1 &&
      (other[b] === start || other[b] === end) &&
      on[other[b]] + (other[b] === b ? 1 : 0) === 1 &&
      lines !== size - 2
    )
      return false;
    return true;
  };
  const set = (e, v) => {
    const a = ea[e],
      b = eb[e];
    state[e] = v;
    unk[a]--;
    unk[b]--;
    if (v === 1) {
      const oa = other[a],
        ob = other[b];
      undo.push(near[oa], near[ob], oa, ob, e);
      const na = near[oa],
        nbb = near[ob],
        ia = near[a],
        ib = near[b];
      if (!na) near[oa] = ib;
      if (!nbb) near[ob] = ia;
      other[oa] = ob;
      other[ob] = oa;
      on[a]++;
      on[b]++;
      lines++;
      queue.push(oa, ob);
    } else undo.push(e);
    queue.push(a, b);
  };
  const back = (mark) => {
    while (undo.length > mark) {
      const e = undo.pop(),
        a = ea[e],
        b = eb[e];
      if (state[e] === 1) {
        const ob = undo.pop(),
          oa = undo.pop();
        near[ob] = undo.pop();
        near[oa] = undo.pop();
        on[a]--;
        on[b]--;
        lines--;
        other[oa] = a;
        other[a] = oa;
        other[ob] = b;
        other[b] = ob;
      }
      state[e] = 0;
      unk[a]++;
      unk[b]++;
    }
  };
  const settle = () => {
    while (queue.length) {
      const c = queue.pop(),
        n = need[c] - on[c];
      if (n < 0 || unk[c] < n) {
        queue.length = 0;
        return false;
      }
      if (!unk[c]) continue;
      if (n === 0) {
        for (const e of inc[c]) if (!state[e]) set(e, -1);
        continue;
      }
      for (const e of inc[c])
        if (!state[e]) {
          const a = ea[e],
            b = eb[e];
          if (!canJoin(a, b)) set(e, -1);
        }
      const m = need[c] - on[c];
      if (unk[c] < m) {
        queue.length = 0;
        return false;
      }
      if (unk[c] === m)
        for (const e of inc[c])
          if (!state[e]) {
            if (on[ea[e]] >= need[ea[e]] || on[eb[e]] >= need[eb[e]] || !canJoin(ea[e], eb[e])) {
              queue.length = 0;
              return false;
            }
            set(e, 1);
          }
    }
    return true;
  };
  const walk = () => {
    if (lines === size - 1) return true;
    const h = on[start] ? other[start] : start;
    for (const e of inc[h])
      if (!state[e]) {
        const m = undo.length;
        set(e, 1);
        if (settle() && walk()) return true;
        back(m);
        set(e, -1);
        return settle() && walk();
      }
    return false;
  };
  for (let c = 0; c < size; c++) queue.push(c);
  if (!settle() || !walk()) return null;
  const path = [start];
  let prev = -1,
    c = start;
  while (path.length < size) {
    let nx = -1;
    for (const e of inc[c])
      if (state[e] === 1) {
        const n = ea[e] === c ? eb[e] : ea[e];
        if (n !== prev) nx = n;
      }
    if (nx < 0) return null;
    prev = c;
    c = nx;
    path.push(c);
  }
  return path;
}

// Cell by cell from the top left: keeps each different way the lines can leave the part already done.
// With `count` it returns how many answers the board has, up to 2.
function sweep(board, count) {
  const { rows, cols, numbers } = board,
    size = rows * cols;
  const last = Math.max(...numbers);
  if (last < 2) return null;
  const wall = new Set(board.walls.flatMap(([a, b]) => [a * 4096 + b, b * 4096 + a]));
  const W = cols + 1;
  // m: the slot at the other end of each line, -1 or -2 if it ends at the first or last number, -9 if there is no line.
  // n: the number closest to this end. Slot x = line going down in column x; slot cols = line going right
  let layer = new Map([["", { m: new Int8Array(W).fill(-9), n: new Uint8Array(W), p: null, o: 0, ways: 1 }]]);
  const dir = (s, e) => {
    const m = s.m[e];
    if (m === -1) return 1;
    if (m === -2) return -1;
    const a = s.n[e],
      b = s.n[m];
    return !a || !b ? 0 : a > b ? 1 : a < b ? -1 : 0;
  };
  const fits = (s, e, v) => {
    const a = s.n[e];
    if (!a) return true;
    const d = v - a;
    if (d !== 1 && d !== -1) return false;
    const p = dir(s, e);
    return !p || p === d;
  };
  for (let c = 0; c < size; c++) {
    const x = c % cols,
      v = numbers[c],
      ending = v === 1 ? -1 : v === last ? -2 : 0,
      d = ending ? 1 : 2;
    const canR = x < cols - 1 && !wall.has(c * 4096 + c + 1),
      canD = c + cols < size && !wall.has(c * 4096 + c + cols);
    const next = new Map();
    const add = (s, m, n, o) => {
      const key = String.fromCharCode(...m.map((z) => z + 9), ...n);
      const same = next.get(key);
      if (same) same.ways += s.ways;
      else next.set(key, { m, n, p: s, o, ways: s.ways });
    };
    for (const s of layer.values()) {
      const U = s.m[x] !== -9,
        L = s.m[cols] !== -9,
        k = U + L;
      if (k > d) continue;
      if (k === 2) {
        const a = x,
          b = cols;
        if (s.m[a] === b) continue;
        const na = s.n[a],
          nB = s.n[b];
        if (v) {
          if (!fits(s, a, v) || !fits(s, b, v) || (na && nB && na === nB)) continue;
        } else if (na && nB) {
          if (!fits(s, a, nB) || !fits(s, b, na)) continue;
        }
        const ma = s.m[a],
          mb = s.m[b];
        if (ma < 0 && mb < 0 && c !== size - 1) continue;
        const m = s.m.slice(),
          n = s.n.slice();
        if (ma >= 0) {
          m[ma] = mb;
          if (!na) n[ma] = v || nB;
        }
        if (mb >= 0) {
          m[mb] = ma;
          if (!nB) n[mb] = v || na;
        }
        m[a] = m[b] = -9;
        n[a] = n[b] = 0;
        add(s, m, n, 0);
      } else if (k === 1) {
        const e = U ? x : cols,
          me = s.m[e],
          ne = s.n[e];
        if (v && !fits(s, e, v)) continue;
        if (ending) {
          if (me < 0) {
            if (c !== size - 1) continue;
          }
          const m = s.m.slice(),
            n = s.n.slice();
          if (me >= 0) {
            m[me] = ending;
            if (!ne) n[me] = v;
          }
          m[e] = -9;
          n[e] = 0;
          add(s, m, n, 0);
        } else
          for (const [o, ok, bit] of [
            [cols, canR, 1],
            [x, canD, 2],
          ]) {
            if (!ok) continue;
            const m = s.m.slice(),
              n = s.n.slice();
            m[e] = -9;
            n[e] = 0;
            m[o] = me;
            n[o] = v || ne;
            if (me >= 0) {
              m[me] = o;
              if (!ne) n[me] = v;
            }
            add(s, m, n, bit);
          }
      } else if (ending) {
        for (const [o, ok, bit] of [
          [cols, canR, 1],
          [x, canD, 2],
        ]) {
          if (!ok) continue;
          const m = s.m.slice(),
            n = s.n.slice();
          m[o] = ending;
          n[o] = v;
          add(s, m, n, bit);
        }
      } else {
        if (!canR || !canD) continue;
        const m = s.m.slice(),
          n = s.n.slice();
        m[x] = cols;
        m[cols] = x;
        n[x] = n[cols] = v;
        add(s, m, n, 3);
      }
    }
    layer = next;
    if (!layer.size) return count ? 0 : null;
  }
  let s = [...layer.values()][0];
  if (count) return Math.min(s.ways, 2);
  const adj = Array.from({ length: size }, () => []);
  for (let c = size - 1; c >= 0; c--, s = s.p) {
    if (s.o & 1) {
      adj[c].push(c + 1);
      adj[c + 1].push(c);
    }
    if (s.o & 2) {
      adj[c].push(c + cols);
      adj[c + cols].push(c);
    }
  }
  const path = [numbers.indexOf(1)];
  let prev = -1,
    c = path[0];
  while (path.length < size) {
    const n = adj[c].find((z) => z !== prev);
    if (n === undefined) return null;
    prev = c;
    c = n;
    path.push(c);
  }
  return path;
}

const methods = {
  "walk, checks at choices": zip.solve,
  "walk, checks every step": fullCheck,
  "walk, no look ahead": plain,
  logic,
  "cell by cell": sweep,
};

function boardsOf(size) {
  if (size === "654") return [zip.parseBoard(readFileSync(join(__dirname, "../boards/zip/654.txt"), "utf8"))];
  const random = randomFrom(Number(size));
  const boards = [];
  while (boards.length < 15) {
    const board = makeBoard(Number(size), 6 + Math.floor(random() * 10), Math.floor(random() * 16), random);
    if (sweep(board, true) === 1) boards.push(board); // LinkedIn's boards have one answer
  }
  return boards;
}

const timed = (method, board) => {
  const started = performance.now();
  const path = methods[method](board);
  const ms = performance.now() - started;
  if (!path || !zip.isSolved(board, path)) throw new Error(`${method} gave a wrong answer`);
  return ms;
};

// The extension solves one board per page, so the first run in a fresh process is what counts.
if (process.argv[2]) {
  const [, , method, board] = process.argv;
  console.log(timed(method, JSON.parse(board)));
} else {
  for (const size of ["654", "6", "7", "8"]) {
    const boards = boardsOf(size);
    console.log(size === "654" ? "\nLinkedIn's Zip 654" : `\n${size}x${size}, boards with one answer`);
    for (const method of Object.keys(methods)) {
      if (method === "walk, no look ahead" && size > 6 && size !== "654") continue; // takes minutes
      const first = Array.from({ length: 15 }, (_, i) =>
        Number(execFileSync(process.execPath, [__filename, method, JSON.stringify(boards[i % boards.length])])),
      ).sort((a, b) => a - b);
      console.log(
        `  ${method.padEnd(24)} first run: middle ${first[7].toFixed(2)} ms, slowest ${first[14].toFixed(2)} ms`,
      );
    }
  }
}
