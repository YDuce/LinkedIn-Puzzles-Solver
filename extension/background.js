// Shows ON or OFF on the toolbar button, and plays Zip once a day in a background tab.
const ZIP = "https://www.linkedin.com/games/zip/";

async function showState() {
  const { on = true } = await chrome.storage.local.get("on");
  await chrome.action.setBadgeText({ text: on ? "ON" : "OFF" });
  await chrome.action.setBadgeBackgroundColor({ color: on ? "#1a7f37" : "#6e7781" });
}

// The next time the clock reads `time`, like "09:00".
function nextTime(time) {
  const [hours, minutes] = time.split(":").map(Number);
  const next = new Date();
  next.setHours(hours, minutes, 0, 0);
  if (next <= new Date()) next.setDate(next.getDate() + 1);
  return next.getTime();
}

async function planNextGame() {
  const { daily } = await chrome.storage.local.get("daily");
  await chrome.alarms.clear("daily");
  if (!daily?.on) return chrome.storage.local.remove("nextPlay");
  const nextPlay = nextTime(daily.time);
  await chrome.storage.local.set({ nextPlay });
  await chrome.alarms.create("daily", { when: nextPlay });
}

// Plays if the planned time has come. The time is saved, so a game that was missed while
// Chrome was closed or the computer was asleep is played once when they are back.
let checking = null;
function playIfDue() {
  checking ??= (async () => {
    const { nextPlay } = await chrome.storage.local.get("nextPlay");
    if (nextPlay && Date.now() < nextPlay) return chrome.alarms.create("daily", { when: nextPlay });
    if (!nextPlay) return;
    await planNextGame();
    await openGame();
  })().finally(() => (checking = null));
  return checking;
}

async function openGame() {
  let tabId;
  try {
    tabId = (await chrome.tabs.create({ url: ZIP, active: false })).id;
  } catch {
    // Chrome is running without a window.
    tabId = (await chrome.windows.create({ url: ZIP, focused: false })).tabs[0].id;
  }
  await chrome.storage.session.set({ dailyTab: tabId });
  await chrome.storage.local.set({ lastGame: { at: Date.now(), result: "Did not finish." } });
}

// page.js asks whether it is in the daily tab, and reports how the game went.
// The tab is closed only if the game finished, so a problem stays visible.
chrome.runtime.onMessage.addListener((message, { tab }, reply) => {
  (async () => {
    await checking; // the page can ask before the new tab has been noted down
    const { dailyTab } = await chrome.storage.session.get("dailyTab");
    const isDaily = tab?.id !== undefined && tab.id === dailyTab;
    reply(isDaily);
    if (!isDaily || !message.result) return;
    await chrome.storage.session.remove("dailyTab");
    await chrome.storage.local.set({ lastGame: { at: Date.now(), result: message.result } });
    if (message.finished) await chrome.tabs.remove(tab.id);
  })();
  return true; // the reply comes later
});

chrome.alarms.onAlarm.addListener(playIfDue);
chrome.runtime.onStartup.addListener(playIfDue);
chrome.runtime.onInstalled.addListener(playIfDue);
chrome.runtime.onStartup.addListener(showState);
chrome.runtime.onInstalled.addListener(showState);
chrome.storage.onChanged.addListener((changes) => {
  if (changes.on) showState();
  if (changes.daily) planNextGame();
});
