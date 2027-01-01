// The popup: a list of games with a switch each. Clicking a game shows its settings.
// It only reads and writes settings; background.js and the page scripts act on them.
function make(tag, props = {}, ...children) {
  const element = Object.assign(document.createElement(tag), props);
  element.append(...children);
  return element;
}

const save = (game, key, value) => chrome.storage.local.set({ [`${game.id}.${key}`]: value });
const makeSwitch = (props) => make("input", { type: "checkbox", role: "switch", className: "switch", ...props });
const makeRow = (label, ...controls) => make("div", { className: "row" }, make("span", { textContent: label }), ...controls);

function onSwitch(game, stored) {
  const toggle = makeSwitch({ checked: Games.isOn(game, stored), ariaLabel: `Solve ${game.name} when I open it` });
  toggle.onchange = () => save(game, "on", toggle.checked);
  return toggle;
}

// A number with up and down arrows. Holding an arrow keeps counting.
function numberRow(game, { key, label, unit = "", min, max, default: normal }, value) {
  const input = make("input", { type: "number", min, max, value, ariaLabel: `${label}, ${unit}` });
  input.oninput = () => input.value && input.checkValidity() && save(game, key, Number(input.value));
  input.onchange = () => {
    input.value = Math.min(max, Math.max(min, Math.round(input.value || normal)));
    save(game, key, Number(input.value));
  };
  const arrow = (name, text, step) => {
    let timer;
    const count = () => {
      step();
      save(game, key, Number(input.value));
    };
    const button = make("button", { className: name, tabIndex: -1, ariaLabel: text });
    button.onclick = (event) => event.detail === 0 && count(); // screen readers
    button.onpointerdown = () => {
      count();
      timer = setTimeout(() => (timer = setInterval(count, 60)), 400);
    };
    button.onpointerup = button.onpointerleave = button.onpointercancel = () => clearInterval(timer);
    return button;
  };
  const arrows = make("div", {}, arrow("up", "One more", () => input.stepUp()), arrow("down", "One less", () => input.stepDown()));
  return makeRow(label, make("span", { className: "stepper" }, input, arrows), unit);
}

function choiceRow(game, { key, label, choices }, value) {
  const select = make("select", { ariaLabel: label }, ...choices.map(([each, text]) => make("option", { textContent: text, selected: each === value })));
  select.onchange = () => save(game, key, choices[select.selectedIndex][0]);
  return makeRow(label, select);
}

const dailyOf = (game, stored) => stored[`${game.id}.daily`] ?? { on: false, time: "09:00" };
function makeDailyRow(label, { on, time }, onChange) {
  const clock = make("input", { type: "time", required: true, value: time, ariaLabel: `${label}, time` });
  const toggle = makeSwitch({ checked: on, ariaLabel: label });
  let lastTime = time; // used if the time is emptied, so the switch always works
  const change = (switched) => {
    lastTime = clock.value ||= lastTime;
    onChange({ on: toggle.checked, time: clock.value }, switched);
  };
  clock.onchange = () => change(false);
  toggle.onchange = () => change(true);
  return makeRow(label, clock, toggle);
}
const dailyRow = (game, stored) => makeDailyRow("Play daily at", dailyOf(game, stored), (daily) => save(game, "daily", daily));

// One time for all games. Turning it on adds every game that is on; a game is left out by turning off
// its own daily switch. A new time keeps the left out games out.
function allDailyRow(stored) {
  const daily = Games.ready().map((game) => dailyOf(game, stored));
  const shown = daily.find(({ on }) => on) ?? daily[0];
  return makeDailyRow("Play all daily at", shown, async ({ on, time }, switched) => {
    const now = await chrome.storage.local.get();
    const isIn = (game) => on && (switched ? Games.isOn(game, now) : dailyOf(game, now).on);
    await chrome.storage.local.set(Object.fromEntries(Games.ready().map((game) => [`${game.id}.daily`, { on: isIn(game), time }])));
  });
}

function describe(when) {
  const midnight = (date) => new Date(date).setHours(0, 0, 0, 0);
  const daysAway = Math.round((midnight(when) - midnight(Date.now())) / 86_400_000);
  const day = { [-1]: "yesterday", 0: "today", 1: "tomorrow" }[daysAway] ?? new Date(when).toLocaleDateString([], { month: "short", day: "numeric" });
  return `${day}, ${new Date(when).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}`;
}

// The next daily game and how the last one went. Redrawn when background.js changes them.
let showStatus = () => {};
chrome.storage.onChanged.addListener(() => showStatus());
function statusOf(game) {
  const status = make("div", { className: "status", role: "status" });
  showStatus = async () => {
    const stored = await chrome.storage.local.get();
    const nextPlay = stored[`${game.id}.nextPlay`];
    const lastGame = stored[`${game.id}.lastGame`];
    const lines = [];
    if (nextPlay) lines.push(`Next game: ${describe(nextPlay)}`);
    if (lastGame) lines.push(`Last game: ${describe(lastGame.at)}. ${lastGame.result}`);
    status.textContent = lines.join("\n");
  };
  showStatus();
  return status;
}

// Which games play daily, and any whose last daily game went wrong.
function statusOfAll() {
  const status = make("div", { className: "status", role: "status" });
  showStatus = async () => {
    const stored = await chrome.storage.local.get();
    const names = (games) => games.map((game) => game.name).join(", ");
    const daily = Games.ready().filter((game) => dailyOf(game, stored).on);
    const leftOut = Games.ready().filter((game) => !daily.includes(game));
    const failed = daily.filter((game) => !(stored[`${game.id}.lastGame`]?.result ?? "Solved.").startsWith("Solved"));
    const lines = [];
    const nextPlay = Math.min(...daily.map((game) => stored[`${game.id}.nextPlay`] ?? Infinity));
    if (nextPlay < Infinity) lines.push(`Next game: ${describe(nextPlay)}`);
    if (daily.length && leftOut.length) lines.push(`Left out: ${names(leftOut)}`);
    if (failed.length) lines.push(`Did not finish last time: ${names(failed)}`);
    status.textContent = lines.join("\n");
  };
  showStatus();
  return status;
}

function solveAheadBox(game) {
  const input = make("textarea", { ariaLabel: "Board", spellcheck: false });
  const result = make("pre");
  const solve = make("button", { className: "action", textContent: "Solve and save" });
  solve.onclick = async () => {
    try {
      const answer = await Games.solveAhead(game.id, input.value);
      result.textContent = answer ? `${answer}\n\nSaved for when this board appears.` : "This board has no solution.";
    } catch {
      result.textContent = "This board could not be read.";
    }
  };
  return make("details", {}, make("summary", { textContent: "Solve a board ahead of time" }), input, solve, result);
}

async function showGames() {
  const stored = await chrome.storage.local.get();
  document.body.replaceChildren(
    ...Games.ready().map((game) =>
      make("div", { className: "row" }, make("button", { className: "game", textContent: game.name, onclick: () => showSettings(game) }), onSwitch(game, stored)),
    ),
    allDailyRow(stored),
    statusOfAll(),
  );
}

async function showSettings(game) {
  const stored = await chrome.storage.local.get();
  const values = Games.settingsOf(game, stored);
  document.body.replaceChildren(
    make("button", { className: "back", textContent: game.name, ariaLabel: `${game.name}. Back to all games`, onclick: showGames }),
    makeRow(`Solve when I open ${game.name}`, onSwitch(game, stored)),
    ...game.settings.map((setting) => (setting.choices ? choiceRow : numberRow)(game, setting, values[setting.key])),
    dailyRow(game, stored),
    statusOf(game),
    solveAheadBox(game),
  );
}

// Load the same game files the page uses, in the same order.
const scripts = chrome.runtime.getManifest().content_scripts[0].js.map((src) => make("script", { src, async: false }));
scripts.at(-1).onload = showGames;
document.head.append(...scripts);
