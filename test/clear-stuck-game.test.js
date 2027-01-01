const test = require("node:test");
const assert = require("node:assert");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const vm = require("node:vm");
require("../load.js");

const code = readFileSync(join(__dirname, "../extension/clear-stuck-game.js"), "utf8");

// Loads a LinkedIn page with these kept items and returns the keys that are left.
async function keysAfterVisit(kept, { stored = {}, dailyGame = null, pathname = "/games/patches/" } = {}) {
  const localStorage = { ...kept };
  Object.defineProperty(localStorage, "removeItem", { value: (key) => delete localStorage[key] });
  Object.defineProperty(localStorage, "getItem", { value: (key) => localStorage[key] ?? null });
  const chrome = { storage: { local: { get: async () => stored } }, runtime: { sendMessage: async () => dailyGame } };
  await vm.runInNewContext(code.replace(/clearStuckGames\(\);\s*$/, "(clearStuckGames())"), { Games, chrome, localStorage, location: { pathname }, Object, String });
  return Object.keys(localStorage);
}

const patches = { "play:gameState:(me,8,289)": "[]", "play:timeElapsed:(me,8,289)": "1009" };

test("a finished game that failed to save is cleared, with or without a time", async () => {
  assert.deepStrictEqual(await keysAfterVisit(patches), []);
  for (const number of [3, 4, 5, 6, 7, 8, 9]) assert.deepStrictEqual(await keysAfterVisit({ [`play:gameState:(me,${number},1)`]: "[]" }), []);
});

test("starter puzzles have negative numbers, and are cleared too", async () => {
  assert.deepStrictEqual(await keysAfterVisit({ "play:gameState:(me,5,-99992)": "[]", "play:timeElapsed:(me,5,-99992)": "1089" }), []);
});

test("Mini Sudoku's own way of keeping a game is cleared, unless LinkedIn saved it", async () => {
  const game = { "play:urn:li:fsd_game:(me,7,507)": "{}" };
  assert.deepStrictEqual(await keysAfterVisit(game), []);
  const saved = { ...game, "play:urn:li:fsd_game:(me,7,507):isSavedToApi": "true" };
  assert.deepStrictEqual(await keysAfterVisit(saved), Object.keys(saved));
});

test("a game that is off keeps its board, unless it is being played daily", async () => {
  const stored = { "patches.on": false };
  assert.deepStrictEqual(await keysAfterVisit(patches, { stored }), Object.keys(patches));
  assert.deepStrictEqual(await keysAfterVisit(patches, { stored, dailyGame: "patches" }), []);
});

test("the results page and LinkedIn's other data are left alone", async () => {
  assert.deepStrictEqual(await keysAfterVisit(patches, { pathname: "/games/patches/results/" }), Object.keys(patches));
  const other = { "play:tutorial:patches": "true", "play:shareData:(me,8,289)": "{}", theme: "dark" };
  assert.deepStrictEqual(await keysAfterVisit(other), Object.keys(other));
});
