// Shows on the toolbar button whether any game is on, and plays games once a day in a background tab.
importScripts(...chrome.runtime.getManifest().content_scripts[0].js);

async function showState() {
  const stored = await chrome.storage.local.get();
  const on = Games.ready().some((game) => Games.isOn(game, stored));
  await chrome.action.setBadgeText({ text: on ? "ON" : "OFF" });
  await chrome.action.setBadgeBackgroundColor({ color: on ? "#1a7f37" : "#6e7781" });
}

// Before there were other games, Zip's settings had no game name in front.
async function moveOldSettings() {
  const old = await chrome.storage.local.get(["on", "finishAt", "daily"]);
  await chrome.storage.local.set(Object.fromEntries(Object.entries(old).map(([key, value]) => [`zip.${key}`, value])));
  await chrome.storage.local.remove([...Object.keys(old), "nextPlay", "lastGame"]);
}

// The next time the clock reads `time`, like "09:00".
function nextTime(time) {
  const [hours, minutes] = time.split(":").map(Number);
  const next = new Date();
  next.setHours(hours, minutes, 0, 0);
  if (next <= new Date()) next.setDate(next.getDate() + 1);
  return next.getTime();
}

// Each game has its own alarm, named after it.
async function planNextGame(id) {
  const { [`${id}.daily`]: daily } = await chrome.storage.local.get(`${id}.daily`);
  await chrome.alarms.clear(id);
  if (!daily?.on) return chrome.storage.local.remove(`${id}.nextPlay`);
  const nextPlay = nextTime(daily.time);
  await chrome.storage.local.set({ [`${id}.nextPlay`]: nextPlay });
  await chrome.alarms.create(id, { when: nextPlay });
}

// Plays every game whose planned time has come. The time is saved, so a game that was missed while
// Chrome was closed or the computer was asleep is played once when they are back.
let checking = null;
function playDueGames() {
  checking ??= (async () => {
    const stored = await chrome.storage.local.get();
    for (const { id } of Games.ready()) {
      const isDue = stored[`${id}.nextPlay`] <= Date.now();
      await planNextGame(id);
      if (isDue) await openGame(id);
    }
  })().finally(() => (checking = null));
  return checking;
}

async function openGame(id) {
  const url = `https://www.linkedin.com/games/${id}/`;
  let tab;
  try {
    tab = await chrome.tabs.create({ url, active: false });
  } catch {
    // Chrome is running without a window.
    [tab] = (await chrome.windows.create({ url, focused: false })).tabs;
  }
  await chrome.storage.session.set({ [tab.id]: id });
  await chrome.storage.local.set({ [`${id}.lastGame`]: { at: Date.now(), result: "Did not finish." } });
}

// The page asks which daily game its tab was opened for, and reports how the game went.
// The tab is closed only if the game finished, so a problem stays visible.
chrome.runtime.onMessage.addListener((message, { tab }, reply) => {
  (async () => {
    await checking; // the page can ask before its new tab has been noted down
    const key = String(tab?.id);
    const { [key]: id = null } = await chrome.storage.session.get(key);
    reply(id);
    if (!id || !message.result) return;
    await chrome.storage.session.remove(key);
    await chrome.storage.local.set({ [`${id}.lastGame`]: { at: Date.now(), result: message.result } });
    if (message.finished) await chrome.tabs.remove(tab.id);
  })();
  return true; // the reply comes later
});

chrome.runtime.onInstalled.addListener(() => moveOldSettings().then(showState).then(playDueGames));
chrome.runtime.onStartup.addListener(() => showState().then(playDueGames));
chrome.alarms.onAlarm.addListener(playDueGames);
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== "local") return;
  showState();
  for (const key of Object.keys(changes)) if (key.endsWith(".daily")) planNextGame(key.slice(0, -".daily".length));
});
