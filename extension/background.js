let openingDashboard;

chrome.action.onClicked.addListener((tab) => {
  if (openingDashboard) return;

  openingDashboard = openDashboard(tab.windowId)
    .catch((error) => console.error("Could not open My Pull Requests", error))
    .finally(() => { openingDashboard = undefined; });
});

async function openDashboard(windowId) {
  const url = chrome.runtime.getURL("dashboard.html");
  const [existing] = await chrome.tabs.query({ windowId, url });

  if (existing) {
    await chrome.tabs.update(existing.id, { active: true });
    return;
  }
  await chrome.tabs.create({ windowId, url });
}
