// The toolbar button turns the solver on and off.
async function showState() {
  const { on = true } = await chrome.storage.local.get("on");
  await chrome.action.setBadgeText({ text: on ? "ON" : "OFF" });
  await chrome.action.setBadgeBackgroundColor({ color: on ? "#1a7f37" : "#6e7781" });
}

chrome.action.onClicked.addListener(async () => {
  const { on = true } = await chrome.storage.local.get("on");
  await chrome.storage.local.set({ on: !on });
  await showState();
});
chrome.runtime.onInstalled.addListener(showState);

// Right-clicking the button picks the lowest time the game may finish with.
chrome.runtime.onInstalled.addListener(async () => {
  const { finishAt = 1 } = await chrome.storage.local.get("finishAt");
  await chrome.contextMenus.removeAll();
  for (const seconds of [1, 2, 3, 5, 10])
    chrome.contextMenus.create({
      id: String(seconds),
      title: `Finish at ${seconds} second${seconds === 1 ? "" : "s"}`,
      type: "radio",
      checked: seconds === finishAt,
      contexts: ["action"],
    });
});
chrome.contextMenus.onClicked.addListener(({ menuItemId }) => chrome.storage.local.set({ finishAt: Number(menuItemId) }));
chrome.runtime.onStartup.addListener(showState);
