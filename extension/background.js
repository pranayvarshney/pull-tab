let openingDashboard;

chrome.action.onClicked.addListener((tab) => showDashboard(tab.windowId));

chrome.runtime.onInstalled.addListener(({ reason }) => {
  if (reason === "install") showDashboard(chrome.windows.WINDOW_ID_CURRENT, true);
});

function showDashboard(windowId, pin = false) {
  if (openingDashboard) return openingDashboard;
  openingDashboard = openDashboard(windowId, pin)
    .catch((error) => console.error("Could not open Pull Tab", error))
    .finally(() => { openingDashboard = undefined; });
  return openingDashboard;
}

async function openDashboard(windowId, pin) {
  const url = chrome.runtime.getURL("dashboard.html");
  const [existing] = await chrome.tabs.query({ windowId, url });
  const tab = existing
    ? await chrome.tabs.update(existing.id, { active: true })
    : await chrome.tabs.create({ windowId, url, active: true });

  if (pin && !tab.pinned) await chrome.tabs.update(tab.id, { pinned: true });
}
