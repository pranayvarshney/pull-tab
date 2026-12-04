export function pullRequestKey(value) {
  const url = URL.parse(value);
  if (url?.origin !== "https://github.com") return null;

  const match = /^\/([\w.-]+)\/([\w.-]+)\/pull\/([1-9]\d*)(?:\/|$)/.exec(url.pathname);
  return match ? match[0].replace(/\/$/, "").toLowerCase() : null;
}

export async function openPullRequests(browser, windowId, urls, groupTimeout = 1500) {
  const tabs = await browser.tabs.query({ windowId });
  const existing = new Set(tabs.flatMap((tab) => [
    pullRequestKey(tab.url),
    pullRequestKey(tab.pendingUrl),
  ]));
  const opened = [];
  let failed = 0;

  for (const url of urls) {
    const key = pullRequestKey(url);
    if (!key || existing.has(key)) continue;

    try {
      const tab = await browser.tabs.create({ windowId, url, active: false });
      existing.add(key);
      opened.push(tab.id);
    } catch {
      failed += 1;
    }
  }

  const grouped = await groupTabs(browser, opened, groupTimeout);
  return { opened: opened.length, failed, grouped };
}

async function groupTabs(browser, tabIds, timeoutMs) {
  if (!tabIds.length || !browser.tabs.group || !browser.tabGroups?.update) return false;

  let timeout;
  try {
    const group = async () => {
      const groupId = await browser.tabs.group({ tabIds });
      await browser.tabGroups.update(groupId, { title: "My Pull Requests", color: "purple" });
      return true;
    };
    return await Promise.race([
      group(),
      new Promise((resolve) => { timeout = setTimeout(() => resolve(false), timeoutMs); }),
    ]);
  } catch {
    return false;
  } finally {
    clearTimeout(timeout);
  }
}
