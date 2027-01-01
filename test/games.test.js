const test = require("node:test");
const assert = require("node:assert");
const games = require("../load.js"); // fails if the manifest names a missing file

for (const game of Object.values(games).filter((each) => each.solve || each.findBoard)) {
  test(`${game.name} has every part the extension needs`, () => {
    assert.ok(game.name);
    for (const part of ["solve", "isSolved", "parseBoard", "formatAnswer", "findBoard", "readBoard", "play"])
      assert.strictEqual(typeof game[part], "function", part);
    for (const { key, label, default: normal, choices, min, max } of game.settings) {
      assert.ok(key && label);
      assert.ok(!["on", "ahead", "daily", "nextPlay", "lastGame"].includes(key), `"${key}" is already used by the extension`);
      const allowed = choices ? choices.some(([value]) => value === normal) : min <= normal && normal <= max;
      assert.ok(allowed, `${key} needs a default that can be chosen`);
    }
  });
}

test("no game can be set to finish under 1 second", () => {
  for (const finishAt of [0, -5, 0.5])
    for (const game of Object.values(games).filter((each) => each.settings.includes(Games.finishAt)))
      assert.strictEqual(Games.settingsOf(game, { [`${game.id}.finishAt`]: finishAt }).finishAt, 1, game.name);
});
