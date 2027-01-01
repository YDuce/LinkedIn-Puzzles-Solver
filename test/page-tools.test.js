const test = require("node:test");
const assert = require("node:assert");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const vm = require("node:vm");

const code = readFileSync(join(__dirname, "../extension/page-tools.js"), "utf8");

// Waits for 3 seconds on a page whose clock reads `clock`, and says when the wait ended.
function waitOn(t, clock) {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const page = { clock, done: false };
  let onChange;
  const window = {
    document: { querySelector: () => (page.clock === null ? null : { textContent: page.clock }) },
    MutationObserver: class {
      constructor(check) { onChange = check; }
      observe() {}
      disconnect() {}
    },
    setTimeout, clearTimeout, Promise, Number,
  };
  vm.runInNewContext(code, window);
  window.PageTools.waitForClock(3).then(() => (page.done = true));
  page.show = (text) => { page.clock = text; onChange(); };
  page.pass = async (seconds) => {
    for (let i = 0; i < seconds; i++) t.mock.timers.tick(1000);
    await new Promise(setImmediate);
  };
  return page;
}

test("a paused clock never lets a game finish early", async (t) => {
  const page = waitOn(t, "0:00");
  await page.pass(60);
  assert.ok(!page.done);
  page.show("0:03");
  await page.pass(0);
  assert.ok(page.done);
});

test("a missing clock ends the wait after 5 extra seconds", async (t) => {
  const page = waitOn(t, null);
  await page.pass(7);
  assert.ok(!page.done);
  await page.pass(1);
  assert.ok(page.done);
});

test("time the page was frozen is not counted, because LinkedIn doesn't count it either", async () => {
  const document = { hidden: false, querySelector: () => null, addEventListener() {}, removeEventListener() {} };
  const context = { document, performance, setTimeout, clearTimeout, setInterval, clearInterval, location: { pathname: "/" } };
  vm.runInNewContext(readFileSync(join(__dirname, "../extension/page-tools.js"), "utf8"), context);
  const started = performance.now();
  const waitUntil = context.PageTools.startClock();
  while (performance.now() - started < 1200); // the page freezes
  await waitUntil(2);
  assert.ok(performance.now() - started > 2600, `finished after ${Math.round(performance.now() - started)} ms`);
});
