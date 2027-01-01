// LinkedIn keeps your moves in the browser and redraws them when the page loads.
// A game finished in 0 seconds can't be saved, but its moves stay behind, so every
// visit shows a finished board and sends 0 seconds again. Such a game has moves and no time.
// This removes it before LinkedIn reads it, so the board starts empty.
async function clearStuckGames() {
  const stored = await chrome.storage.local.get();
  // Only ask about the daily tab if a game is off, because this has to finish before LinkedIn reads.
  const allOn = Games.ready().every((game) => Games.isOn(game, stored));
  const dailyGame = allOn ? null : await chrome.runtime.sendMessage({});
  // Keys look like play:gameState:(member,6,654). 6 is Zip and 654 is the puzzle number.
  const numbers = Games.ready()
    .filter((game) => game.linkedInNumber && (Games.isOn(game, stored) || game.id === dailyGame))
    .map((game) => String(game.linkedInNumber));
  for (const key of Object.keys(localStorage)) {
    const [, number] = key.match(/^play:gameState:\(.*,(\d+),\d+\)$/) ?? [];
    if (!numbers.includes(number)) continue;
    if (localStorage.getItem(key.replace("gameState", "timeElapsed"))) continue;
    localStorage.removeItem(key);
    console.log("[Puzzle solver] Cleared a game that was stuck at 0 seconds.");
  }
}
clearStuckGames();
