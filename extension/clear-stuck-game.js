// LinkedIn keeps your Zip path in the browser and redraws it when the page loads.
// A game finished in 0 seconds can't be saved, but its full path stays behind, so every
// visit shows a finished board and sends 0 seconds again. Such a game has a path and no time.
// This removes it before LinkedIn reads it, so the board starts empty.
chrome.storage.local.get("on").then(async ({ on = true }) => {
  if (!on && !(await chrome.runtime.sendMessage({}))) return; // off, and not the daily tab
  // Keys look like play:gameState:(member,6,654). 6 is Zip and 654 is the puzzle number.
  for (const key of Object.keys(localStorage)) {
    if (!/^play:gameState:\(.*,6,\d+\)$/.test(key)) continue;
    if (localStorage.getItem(key.replace("gameState", "timeElapsed"))) continue;
    localStorage.removeItem(key);
    console.log("[Zip solver] Cleared a game that was stuck at 0 seconds.");
  }
});
