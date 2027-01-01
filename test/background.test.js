const test = require("node:test");
const assert = require("node:assert");
const vm = require("node:vm");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const games = require("../load.js");
const manifest = require("../extension/manifest.json");

const event = () => {
  const listeners = [];
  return { addListener: (listener) => listeners.push(listener), fire: (...args) => listeners.forEach((listener) => listener(...args)) };
};

// Runs background.js with two open LinkedIn tabs. Tab 1 can't be reached. In tab 2 the page and its game
// frame have no working copy of the solver, and another frame already has one.
test("open LinkedIn tabs get the solver when the extension is installed or reloaded", async () => {
  const added = [];
  const area = { get: async () => ({}), set: async () => {}, remove: async () => {} };
  const chrome = {
    runtime: { getManifest: () => manifest, onInstalled: event(), onStartup: event(), onMessage: event() },
    storage: { local: area, session: area, onChanged: event() },
    alarms: { onAlarm: event(), clear: async () => {}, create: async () => {} },
    action: { setBadgeText: async () => {}, setBadgeBackgroundColor: async () => {} },
    tabs: { query: async () => [{ id: 1 }, { id: 2 }], onRemoved: event() },
    scripting: {
      executeScript: async ({ target, files, world, func }) => {
        if (target.tabId === 1) throw new Error("Cannot access contents of the page");
        if (func) return [0, 3, 4].map((frameId) => ({ frameId, result: frameId !== 4 }));
        added.push({ files, world, frames: target.frameIds });
      },
    },
  };
  const Games = { all: games, ready: () => [], isOn: () => true };
  vm.runInNewContext(readFileSync(join(__dirname, "../extension/background.js"), "utf8"), { chrome, Games, importScripts() {} });
  chrome.runtime.onInstalled.fire({ reason: "update" });
  await new Promise((resolve) => setTimeout(resolve, 20));

  const expected = manifest.content_scripts.filter(({ js }) => !["clear-stuck-game.js", "background-tab.js"].includes(js[0]));
  assert.strictEqual(
    JSON.stringify(added),
    JSON.stringify(expected.map(({ js, world = "ISOLATED", all_frames }) => ({ files: js, world, frames: all_frames ? [0, 3] : [0] }))),
  );
});
