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

function dailyRow(game, stored) {
  const { on, time } = stored[`${game.id}.daily`] ?? { on: false, time: "09:00" };
  const clock = make("input", { type: "time", required: true, value: time, ariaLabel: "Daily time" });
  const toggle = makeSwitch({ checked: on, ariaLabel: "Play daily" });
  let lastTime = time; // used if the time is emptied, so the switch always works
  clock.onchange = toggle.onchange = () => {
    lastTime = clock.value ||= lastTime;
    save(game, "daily", { on: toggle.checked, time: clock.value });
  };
  return makeRow("Play daily at", clock, toggle);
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
  showStatus = () => {};
  document.body.replaceChildren(
    ...Games.ready().map((game) =>
      make("div", { className: "row" }, make("button", { className: "game", textContent: game.name, onclick: () => showSettings(game) }), onSwitch(game, stored)),
    ),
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
