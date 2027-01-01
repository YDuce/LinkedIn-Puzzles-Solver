// LinkedIn keeps your board and time in the browser and loads them again on your next visit.
// If a finished game failed to save, every visit shows the finished board and sends the same old
// time again. The solver then has nothing to play, so changing the finish time does nothing.
// This removes what was kept before LinkedIn reads it, so the solver plays from an empty board.
// Games LinkedIn did save are safe, because it loads those from your account.
async function clearStuckGames() {
  if (location.pathname.includes("/results")) return;
  const stored = await chrome.storage.local.get();
  // Only ask about the daily tab if a game is off, because this has to finish before LinkedIn reads.
  const allOn = Games.ready().every((game) => Games.isOn(game, stored));
  const dailyGame = allOn ? null : await chrome.runtime.sendMessage({});
  // Keys look like play:gameState:(member,6,654). 6 is Zip and 654 is the puzzle number, which is negative
  // for the starter puzzles of a new account. Signed in, Mini Sudoku uses play:urn:li:fsd_game:(member,7,507)
  // instead, and adds :isSavedToApi to that name once LinkedIn has saved the game.
  const numbers = Games.ready()
    .filter((game) => game.linkedInNumber && (Games.isOn(game, stored) || game.id === dailyGame))
    .map((game) => String(game.linkedInNumber));
  for (const key of Object.keys(localStorage)) {
    const [, number] = key.match(/^play:(?:gameState|timeElapsed|urn:li:fsd_game):\(.*,(\d+),-?\d+\)$/) ?? [];
    if (numbers.includes(number) && !localStorage.getItem(`${key}:isSavedToApi`)) localStorage.removeItem(key);
  }
}
clearStuckGames();
