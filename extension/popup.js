// The panel that opens from the toolbar button. It only reads and writes settings;
// background.js and page.js act on them.
const { on, finishAt, up, down, time, daily, status: statusLine } = Object.fromEntries(
  [...document.querySelectorAll("[id]")].map((el) => [el.id, el]),
);

function describe(when) {
  const day = new Date(when).setHours(0, 0, 0, 0);
  const daysAway = Math.round((day - new Date().setHours(0, 0, 0, 0)) / 86_400_000);
  const name = { [-1]: "yesterday", 0: "today", 1: "tomorrow" }[daysAway] ?? new Date(when).toLocaleDateString([], { month: "short", day: "numeric" });
  return `${name}, ${new Date(when).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}`;
}

async function showStatus() {
  const { nextPlay, lastGame } = await chrome.storage.local.get(["nextPlay", "lastGame"]);
  const lines = [];
  if (nextPlay) lines.push(`Next game: ${describe(nextPlay)}`);
  if (lastGame) lines.push(`Last game: ${describe(lastGame.at)}. ${lastGame.result}`);
  statusLine.textContent = lines.join("\n");
}

const saveFinishAt = () => chrome.storage.local.set({ finishAt: Number(finishAt.value) });
const saveDaily = () => time.value && chrome.storage.local.set({ daily: { on: daily.checked, time: time.value } });

on.addEventListener("change", () => chrome.storage.local.set({ on: on.checked }));
daily.addEventListener("change", saveDaily);
time.addEventListener("change", saveDaily);
finishAt.addEventListener("input", () => finishAt.checkValidity() && finishAt.value && saveFinishAt());
finishAt.addEventListener("change", () => {
  finishAt.value = Math.min(60, Math.max(1, Math.round(finishAt.value) || 1));
  saveFinishAt();
});

// Holding an arrow keeps counting.
for (const [button, step] of [[up, () => finishAt.stepUp()], [down, () => finishAt.stepDown()]]) {
  let timer;
  const count = () => {
    step();
    saveFinishAt();
  };
  button.addEventListener("click", (event) => event.detail === 0 && count()); // keyboard and screen readers
  button.addEventListener("pointerdown", () => {
    count();
    timer = setTimeout(() => (timer = setInterval(count, 60)), 400);
  });
  for (const stop of ["pointerup", "pointerleave", "pointercancel"]) button.addEventListener(stop, () => clearInterval(timer));
}

chrome.storage.local.get({ on: true, finishAt: 1, daily: { on: false, time: "09:00" } }).then((saved) => {
  on.checked = saved.on;
  finishAt.value = saved.finishAt;
  daily.checked = saved.daily.on;
  time.value = saved.daily.time;
});
chrome.storage.onChanged.addListener(showStatus);
showStatus();
