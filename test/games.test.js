const test = require("node:test");
const assert = require("node:assert");
const games = require("../load.js"); // fails if the manifest names a missing file

for (const game of Object.values(games).filter((each) => each.solve || each.findBoard)) {
  test(`${game.name} has every part the extension needs`, () => {
    assert.ok(game.name);
    for (const part of ["solve", "isSolved", "parseBoard", "formatAnswer", "findBoard", "readBoard", "play"])
      assert.strictEqual(typeof game[part], "function", part);
    for (const { key, label, default: normal, choices } of game.settings) {
      assert.ok(key && label);
      assert.ok(!["on", "ahead"].includes(key), `"${key}" is already used by the extension`);
      assert.ok(choices.some(([value]) => value === normal), `${key} needs its default among its choices`);
    }
  });
}
