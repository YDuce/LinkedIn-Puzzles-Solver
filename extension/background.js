// Shows on the toolbar button whether any game is on, and plays games once a day, one tab after another.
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

// Games that change what is playing take turns, so two events at once can't open two games.
let lastTurn = Promise.resolve();
const inTurn = (work) => (lastTurn = lastTurn.then(work).catch(console.error));

// Opens one game whose planned time has come, unless another daily game is still going. Games play one
// after another, because a busy computer can add a second to their times. A game keeps its planned time
// until it is opened, so one that was missed while Chrome was closed or the computer was asleep, or that
// was still waiting its turn, is played when they are back.
const playNextGame = () =>
  inTurn(async () => {
    const { playing } = await chrome.storage.session.get("playing");
    const stored = await chrome.storage.local.get();
    const isDue = ({ id }) => stored[`${id}.nextPlay`] <= Date.now();
    for (const game of Games.ready()) if (!isDue(game)) await planNextGame(game.id);
    const next = Games.ready().find(isDue);
    if (playing || !next) return;
    await planNextGame(next.id);
    await openGame(next.id);
  });

const GIVE_UP = "give up"; // the alarm for a page that never reports back, for example without internet
const GIVE_UP_MINUTES = 3; // longer than daily.js waits

// A daily game keeps its tab in front until it is solved. LinkedIn pauses its clock when the tab loses the
// focus, and Chrome slows down a tab that can't be seen.
async function bringToFront({ id, windowId }) {
  const [tab, { focused, state }] = await Promise.all([chrome.tabs.get(id), chrome.windows.get(windowId)]);
  if (tab.active && focused) return;
  if ((await chrome.runtime.getContexts({ contextTypes: ["POPUP"] })).length) return; // you are in the settings
  await chrome.tabs.update(id, { active: true });
  await chrome.windows.update(windowId, { focused: true, ...(state === "minimized" && { state: "normal" }) });
}

// Each game gets a new tab.
async function openGame(id) {
  const url = `https://www.linkedin.com/games/${id}/`;
  let tab;
  try {
    tab = await chrome.tabs.create({ url });
  } catch {
    // Chrome is running without a window.
    [tab] = (await chrome.windows.create({ url })).tabs;
  }
  await chrome.storage.session.set({ [tab.id]: id, playing: tab.id });
  await chrome.alarms.create(GIVE_UP, { delayInMinutes: GIVE_UP_MINUTES });
  await chrome.storage.local.set({ [`${id}.lastGame`]: { at: Date.now(), result: "Did not finish." } });
  await bringToFront(tab);
}

// Lets the next game start once the one in this tab is over. Without a tab, whichever is playing is over.
async function gameIsOver(tabId) {
  await inTurn(async () => {
    const { playing } = await chrome.storage.session.get("playing");
    if (tabId !== undefined && tabId !== playing) return;
    await chrome.storage.session.remove("playing");
    await chrome.alarms.clear(GIVE_UP);
  });
  await playNextGame();
}

// The page asks which daily game its tab was opened for, and reports how the game went.
// The tab is closed only if the game finished, so a problem stays visible.
chrome.runtime.onMessage.addListener((message, { tab }, reply) => {
  (async () => {
    await lastTurn; // the page can ask before its new tab has been noted down
    const key = String(tab?.id);
    const { [key]: id = null } = await chrome.storage.session.get(key);
    reply(id);
    if (id && message.toFront) await bringToFront(tab);
    if (!id || !message.result) return;
    await chrome.storage.session.remove(key);
    await chrome.storage.local.set({ [`${id}.lastGame`]: { at: Date.now(), result: message.result } });
    await gameIsOver(tab.id); // opens the next game first, so Chrome never closes its last tab
    if (message.finished) await chrome.tabs.remove(tab.id);
  })();
  return true; // the reply comes later
});
chrome.tabs.onRemoved.addListener(async (tabId) => {
  await chrome.storage.session.remove(String(tabId));
  await gameIsOver(tabId);
});

// Chrome only adds the solver to pages that load after it. Tabs that are already open when the extension is
// installed, updated or reloaded keep an old copy that is cut off, or none, and nothing is solved in them.
// This gives those tabs the new copy, without loading the page again.
async function reachOpenTabs() {
  const { content_scripts, host_permissions } = chrome.runtime.getManifest();
  // Two parts only help from the start of a page. Clearing leftover games later could disturb a game in
  // progress, and background-tab.js is for the tabs that daily games open.
  const fromStart = ["clear-stuck-game.js", "background-tab.js"];
  const parts = content_scripts.filter(({ js }) => !js.some((file) => fromStart.includes(file)));
  const needsCopy = () => location.origin === "https://www.linkedin.com" && !globalThis.Games;
  const reach = async (tab) => {
    const frames = await chrome.scripting.executeScript({ target: { tabId: tab.id, allFrames: true }, func: needsCopy });
    const frameIds = frames.filter(({ result }) => result).map(({ frameId }) => frameId);
    if (!frameIds.length) return;
    for (const { js, world = "ISOLATED", all_frames } of parts) {
      const ids = all_frames ? frameIds : frameIds.filter((id) => id === 0);
      if (ids.length) await chrome.scripting.executeScript({ target: { tabId: tab.id, frameIds: ids }, files: js, world });
    }
  };
  // A tab that can't be reached, for example because it is asleep, must not stop the others.
  await Promise.allSettled((await chrome.tabs.query({ url: host_permissions })).map(reach));
}

chrome.runtime.onInstalled.addListener(() => {
  reachOpenTabs();
  moveOldSettings().then(showState).then(playNextGame);
});
chrome.runtime.onStartup.addListener(() => showState().then(playNextGame));
chrome.alarms.onAlarm.addListener(({ name }) => (name === GIVE_UP ? gameIsOver() : playNextGame()));
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== "local") return;
  showState();
  for (const key of Object.keys(changes)) if (key.endsWith(".daily")) planNextGame(key.slice(0, -".daily".length));
});
