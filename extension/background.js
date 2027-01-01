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
chrome.runtime.onStartup.addListener(showState);
