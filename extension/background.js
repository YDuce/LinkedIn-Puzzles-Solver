// Shows on the toolbar button whether any game is on.
importScripts(...chrome.runtime.getManifest().content_scripts[0].js);

async function showState() {
  const stored = await chrome.storage.local.get();
  const on = Games.ready().some((game) => Games.isOn(game, stored));
  await chrome.action.setBadgeText({ text: on ? "ON" : "OFF" });
  await chrome.action.setBadgeBackgroundColor({ color: on ? "#1a7f37" : "#6e7781" });
}

// Before version 0.3 there was only Zip, and its settings had no game name in front.
async function moveOldSettings() {
  const { on, finishAt } = await chrome.storage.local.get(["on", "finishAt"]);
  if (on !== undefined) await chrome.storage.local.set({ "zip.on": on });
  if (finishAt !== undefined) await chrome.storage.local.set({ "zip.finishAt": finishAt });
  await chrome.storage.local.remove(["on", "finishAt"]);
}

chrome.runtime.onInstalled.addListener(() => moveOldSettings().then(showState));
chrome.runtime.onStartup.addListener(showState);
chrome.storage.onChanged.addListener(showState);
