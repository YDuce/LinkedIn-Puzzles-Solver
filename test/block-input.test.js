const test = require("node:test");
const assert = require("node:assert");
const vm = require("node:vm");
const fs = require("node:fs");
const path = require("node:path");

// Just enough of a page to load the script in. `send` returns what happened to an event.
function makePage() {
  class Element {
    constructor(parent = null, isTextBox = false) {
      Object.assign(this, { parent, isConnected: true, matches: () => isTextBox });
    }
    contains(node) {
      for (; node; node = node.parent) if (node === this) return true;
      return false;
    }
    closest() {
      return this.parent;
    }
  }
  const body = new Element();
  const game = new Element(body); // <main>
  const listeners = {};
  const window = { addEventListener: (type, listener) => (listeners[type] = listener), dispatchEvent: () => true };
  const page = { window, Element, Event, document: { body, documentElement: new Element() }, setTimeout, clearTimeout };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, "../extension/block-input.js"), "utf8"), page);
  const send = (type, target, more = {}) => {
    const done = { reached: true, prevented: false };
    listeners[type]({
      type,
      target,
      isTrusted: true,
      ...more,
      stopImmediatePropagation: () => (done.reached = false),
      preventDefault: () => (done.prevented = true),
    });
    return done;
  };
  return { block: page.blockInput, board: new Element(game), beside: new Element(body), searchBox: new Element(body, true), body, window, document: page.document, send };
}
const passed = { reached: true, prevented: false };
const blocked = { reached: false, prevented: true };

test("real input on the game is blocked only while it is being solved", () => {
  const { block, board, body, send } = makePage();
  assert.deepStrictEqual(send("mousedown", board), passed);
  const release = block(board, 10);
  for (const type of ["mousedown", "click", "keydown"]) assert.deepStrictEqual(send(type, board), blocked, type);
  for (const type of ["mousemove", "pointermove"]) assert.strictEqual(send(type, board).reached, false, type);
  assert.deepStrictEqual(send("keydown", body), blocked);
  release();
  assert.deepStrictEqual(send("mousedown", board), passed);
});

test("the solver's own events, the rest of the page and browser shortcuts still work", () => {
  const { block, board, beside, searchBox, send } = makePage();
  const release = block(board, 10);
  assert.deepStrictEqual(send("mousedown", board, { isTrusted: false }), passed);
  for (const type of ["pointerdown", "mousedown", "click"]) assert.deepStrictEqual(send(type, beside), passed, type);
  assert.deepStrictEqual(send("keydown", searchBox), passed);
  assert.deepStrictEqual(send("keydown", beside), blocked); // Mini Sudoku takes keys whatever is selected
  assert.deepStrictEqual(send("mousemove", beside), { reached: false, prevented: false }); // it would end a drag in Wend
  assert.strictEqual(send("keydown", board, { key: "r", ctrlKey: true }).prevented, false);
  assert.strictEqual(send("keydown", board, { key: "F5" }).prevented, false);
  release();
});

test("control comes back when the board goes away or time runs out", async () => {
  const { block, board, send } = makePage();
  block(board, 0.02);
  board.isConnected = false;
  assert.deepStrictEqual(send("click", board), passed);
  board.isConnected = true;
  assert.deepStrictEqual(send("click", board), blocked);
  await new Promise((resolve) => setTimeout(resolve, 60));
  assert.deepStrictEqual(send("click", board), passed);
});

test("LinkedIn is not told that its page was left while a game is being solved, so its clock runs on", () => {
  const { block, board, window, document, send } = makePage();
  assert.strictEqual(send("blur", window).reached, true);
  const release = block(board, 10);
  assert.strictEqual(send("blur", window).reached, false);
  assert.strictEqual(send("visibilitychange", document).reached, false);
  assert.strictEqual(send("blur", board).reached, true, "leaving a cell or a text box is part of the game");
  release();
  assert.strictEqual(send("blur", window).reached, true);
});
