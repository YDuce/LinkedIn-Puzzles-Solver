const test = require("node:test");
const assert = require("node:assert");
const vm = require("node:vm");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");

const read = (file) => readFileSync(join(__dirname, "../extension", file), "utf8");

// Opens the daily tab of a game whose board is on the page from the start and already solved, and returns what
// daily.js reports. `isOn` is the game's own switch. If it is on, run.js looks at the board at once, before it
// knows that this is a daily tab.
async function reportsFrom(isOn) {
  const board = {};
  const game = { id: "zip", name: "Zip", settings: [], findBoard: () => board, readBoard: () => null }; // null means solved
  const reports = [];
  const document = Object.assign(new EventTarget(), { hasFocus: () => true, querySelector: () => null, querySelectorAll: () => [] });
  const chrome = {
    runtime: {
      id: "extension",
      getManifest: () => ({ version: "1" }),
      // Each answer comes in a task of its own, in the order of the questions, as it does in Chrome.
      sendMessage: (message) => (message.result ? reports.push([message.result, message.finished]) : new Promise((resolve) => setTimeout(resolve, 5, "zip"))),
    },
    storage: { local: { get: async () => ({}) }, onChanged: { addListener() {} } },
  };
  const page = {
    chrome, document, Event, clearTimeout, performance, console, localStorage: {}, navigation: { addEventListener() {} },
    setTimeout: (...args) => setTimeout(...args).unref(), // a page that never gives up must not keep the test going
    location: { pathname: "/games/zip/", search: "" },
    Games: { all: { zip: game }, ready: () => [game], isOn: () => isOn, settingsOf: () => ({}), savedAnswer: () => null },
    PageTools: { isAt: () => true, waitFor: async () => true },
    MutationObserver: class { observe() {} disconnect() {} },
    blockInput: () => () => {},
  };
  page.top = page.window = page;
  vm.createContext(page);
  for (const file of ["run.js", "daily.js"]) vm.runInContext(read(file), page);
  await new Promise((resolve) => setTimeout(resolve, 1500));
  return reports;
}

for (const isOn of [true, false])
  test(`a daily game that was already solved is reported right away, with its own switch ${isOn ? "on" : "off"}`, async () => {
    assert.deepStrictEqual(await reportsFrom(isOn), [["Solved already.", true]]);
  });
