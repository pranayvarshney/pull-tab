import { openPullRequests, pullRequestKey } from "./tabs.mjs";

import { followUpView, reviewView, views, matchesView, groupPullRequests, reviewLabel } from "./inbox.mjs";

const host = "com.local.my_pull_requests";
const refreshMinutes = 2;
const refreshInterval = refreshMinutes * 60_000;
document.getElementById("cadence").textContent = `Auto-refresh every ${refreshMinutes} min`;
const ui = Object.fromEntries(
  ["summary", "refresh", "filter", "open", "status", "notice", "results", "views", "heading", "dismissal", "undo"]
    .map((id) => [id, document.getElementById(id)]),
);

function emptyFeed() {
  return { pullRequests: [], lastRefresh: null, notice: "" };
}

const authored = emptyFeed();
const requested = emptyFeed();
const followed = emptyFeed();
const feeds = new Map([[reviewView, requested], [followUpView, followed]]);
const feedFor = (view) => feeds.get(view) ?? authored;
const dismissalPrefix = "follow-up-dismissed/";
let lastDismissal;

function dismissalKey(pr) {
  return `${dismissalPrefix}${followed.viewerId}/${pr.id}`;
}

function setDismissed(key, dismissed) {
  try {
    if (dismissed) localStorage.setItem(key, "1");
    else localStorage.removeItem(key);
    lastDismissal = dismissed ? key : null;
    render();
    if (dismissed) ui.undo.focus();
  } catch {
    ui.notice.textContent = "Could not save this change in browser storage.";
    ui.notice.hidden = false;
  }
}

ui.undo.addEventListener("click", () => {
  if (lastDismissal) setDismissed(lastDismissal, false);
});
window.addEventListener("storage", ({ key }) => {
  if (key === null || key.startsWith(dismissalPrefix)) render();
});
let visible = [];
let loading = false;
let opening = false;
let refreshTimer;
let lastAttempt = 0;

let selectedView = "All PRs";
const collapsed = new Set();

function element(tag, className, text) {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
}

function prRow(pr, stacked) {
  const link = element("a", "pr-row", "");
  link.dataset.state = pr.isDraft ? "draft" : "open";
  link.href = pr.url;
  link.target = "_blank";
  link.rel = "noopener";
  const position = pr.stackEntry?.position;
  const marker = element("span", stacked ? "position" : "single-dot", stacked ? String(position ?? "·") : "");
  if (stacked && position != null) marker.setAttribute("aria-label", `Stack position ${position}`);
  const body = element("span", "row-body", "");
  const title = stacked ? pr.title.replace(/^\s*\[\d+\/(?:n|\d+)\]\s*/i, "") : pr.title;
  body.append(element("strong", "pr-title", title));
  const meta = [stacked ? `#${pr.number}` : `${pr.repository.nameWithOwner} · #${pr.number}`];
  if (pr.authorLogin) meta.push(`by @${pr.authorLogin}`);
  if (stacked || pr.reviews.totalCount) meta.push(pr.isDraft ? "Draft" : "Active");
  const review = pr.reviews.nodes[0];
  if (review?.author) meta.push(`Reviewed by ${review.author.login}`);
  body.append(element("span", "meta", meta.join("   ·   ")));
  const [kind, label] = reviewLabel(pr);
  const badge = element("span", `badge ${kind}`, label);
  if (pr.reviews.totalCount) badge.title = `${pr.reviews.totalCount} reviewers`;
  link.append(marker, body, badge);
  if (selectedView !== followUpView) return link;
  const row = element("div", "follow-up-row", "");
  const remove = element("button", "remove", "Remove");
  remove.type = "button";
  remove.setAttribute("aria-label", `Remove ${pr.title} from Follow up`);
  remove.addEventListener("click", () => setDismissed(dismissalKey(pr), true));
  row.append(link, remove);
  return row;
}

function groupCard(group) {
  const { prs, key } = group;
  const { stack, repository } = prs[0];
  const card = document.createElement(stack ? "details" : "div");
  card.className = stack ? "card stack" : "card single";
  if (stack) {
    card.open = !collapsed.has(key);
    const header = document.createElement("summary");
    header.append(element("span", "layers", ""), element("b", "", stack.label ?? `Stack #${stack.number}`),
      element("span", "stack-repo", repository.nameWithOwner),
      element("span", "depth", `${prs.length} of ${stack.size}`));
    card.append(header);
    header.addEventListener("click", () => {
      if (card.open) collapsed.add(key);
      else collapsed.delete(key);
    });
  }
  for (const pr of prs) card.append(prRow(pr, Boolean(stack)));
  return card;
}

for (const view of views) {
  const button = element("button", "view", "");
  button.append(element("span", "view-name", view), element("span", "count", "0"));
  button.addEventListener("click", () => { selectedView = view; render(); });
  ui.views.append(button);
}

function render() {
  const { lastRefresh, notice } = feedFor(selectedView);
  const followUps = followed.pullRequests.filter(pr => !localStorage.getItem(dismissalKey(pr)));
  const listFor = view => view === followUpView ? followUps : feedFor(view).pullRequests;
  const pullRequests = listFor(selectedView);
  ui.dismissal.hidden = selectedView !== followUpView || !lastDismissal || !localStorage.getItem(lastDismissal);
  ui.notice.textContent = notice;
  ui.notice.hidden = !notice;
  const terms = ui.filter.value.toLowerCase().trim().split(/\s+/);
  const groups = groupPullRequests(pullRequests, selectedView, terms);
  visible = groups.flatMap(group => group.prs);
  for (const [index, view] of views.entries()) {
    const button = ui.views.children[index];
    button.setAttribute("aria-pressed", String(view === selectedView));
    const feed = feedFor(view);
    const matches = listFor(view).filter(pr => matchesView(pr, view));
    button.lastChild.textContent = !feed.lastRefresh ? "–" : String(view === "Stacks" ? new Set(matches.map(pr => pr.stack.id)).size : matches.length);
  }
  ui.heading.textContent = selectedView === "All PRs" ? "My pull requests" : selectedView;
  const fragment = document.createDocumentFragment();
  for (const label of ["Active", "Mixed stacks", "Drafts"]) {
    const lane = groups.filter(group => group.lane === label);
    if (!lane.length) continue;
    const section = element("section", label === "Active" ? "lane active-lane" : "lane", "");
    const heading = element("h2", "", label);
    heading.append(element("span", "lane-count", String(lane.reduce((n, group) => n + group.prs.length, 0))));
    section.append(heading, ...lane.map(groupCard));
    fragment.append(section);
  }
  if (!visible.length && lastRefresh) {
    let message = "No matching pull requests.";
    if (!pullRequests.length && selectedView === reviewView) message = "No outstanding review requests.";
    if (!pullRequests.length && selectedView === followUpView) message = "No reviewed pull requests to follow up on.";
    fragment.append(element("p", "empty", message));
  }
  ui.results.replaceChildren(fragment);
  ui.filter.disabled = !pullRequests.length;
  ui.open.disabled = opening || !visible.length;
  ui.open.textContent = visible.length ? `Open ${visible.length} in tabs` : "Open in tabs";

  if (!lastRefresh) {
    ui.summary.textContent = "";
    ui.status.textContent = notice ? "" : "Loading pull requests…";
    return;
  }
  const count = visible.length;
  ui.summary.textContent = `${count} open ${count === 1 ? "pull request" : "pull requests"}`;
  ui.status.textContent = `Updated at ${lastRefresh.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}`;
}

async function loadFeed(feed, action) {
  try {
    const response = await chrome.runtime.sendNativeMessage(host, { action });
    if (response?.error) throw new Error(response.error);
    if (!Array.isArray(response?.pullRequests)) throw new Error("Unexpected response from the GitHub CLI helper.");
    if (feed === followed && !response.viewerId) throw new Error("The helper did not return a GitHub account for Follow up.");
    if (feed === followed && feed.viewerId !== response.viewerId) lastDismissal = null;
    feed.viewerId = response.viewerId;
    feed.pullRequests = response.pullRequests.filter(pr => pullRequestKey(pr.url));
    feed.lastRefresh = new Date();
    feed.notice = response.truncated ? "Showing the first 1,000 results from GitHub search." : "";
  } catch (error) {
    const message = error.message ?? String(error);
    if (/unsupported request/i.test(message)) {
      feed.notice = "Update the review queue helper by running /usr/bin/python3 install-host.py in the Pull Tab checkout, then refresh.";
    } else {
      feed.notice = /native messaging host|native host/i.test(message)
        ? `${message} Check the GitHub CLI helper installation, then refresh.`
        : message;
    }
  }
  render();
}

async function refresh() {
  if (loading) return;
  loading = true;
  clearTimeout(refreshTimer);
  lastAttempt = Date.now();
  ui.refresh.disabled = true;
  ui.refresh.textContent = "Refreshing…";
  render();
  try {
    await Promise.all([
      loadFeed(authored, "listOpenPullRequests"),
      loadFeed(requested, "listReviewRequests"),
      loadFeed(followed, "listFollowUps"),
    ]);
  } finally {
    ui.refresh.textContent = "Refresh";
    ui.refresh.disabled = false;
    loading = false;
    refreshTimer = setTimeout(refresh, refreshInterval);
  }
}

function refreshWhenVisible() {
  if (!document.hidden && Date.now() - lastAttempt >= refreshInterval) refresh();
}

async function openDashboardLink(event) {
  const link = event.target.closest("a[href]");
  if (!link || (event.button !== 0 && event.button !== 1) || event.altKey) return;
  event.preventDefault();

  try {
    const tab = await chrome.tabs.getCurrent();
    const background = event.button === 1 || event.metaKey || event.ctrlKey;
    await chrome.tabs.create({ windowId: tab.windowId, url: link.href, active: !background });
  } catch {
    ui.notice.textContent = "Could not open the link in a new tab. Please try again.";
    ui.notice.hidden = false;
  }
}

document.addEventListener("click", openDashboardLink);
document.addEventListener("auxclick", openDashboardLink);
ui.refresh.addEventListener("click", refresh);
ui.filter.addEventListener("input", render);
ui.open.addEventListener("click", async () => {
  opening = true;
  ui.open.disabled = true;
  try {
    const current = await chrome.tabs.getCurrent();
    const { opened, failed, grouped } = await openPullRequests(chrome, current.windowId, visible.map((pr) => pr.url));
    let message = "The matching pull requests are already open in this window.";
    if (opened) {
      const newTabs = `${opened} new ${opened === 1 ? "tab" : "tabs"}`;
      message = grouped ? `Grouped ${newTabs}.` : `Opened ${newTabs} in this window.`;
    }
    if (failed) message = `${opened ? message + " " : ""}${failed} ${failed === 1 ? "tab" : "tabs"} could not be opened.`;
    ui.status.textContent = message;
  } catch {
    ui.status.textContent = "Could not open pull request tabs. Try again.";
  } finally {
    opening = false;
    ui.open.disabled = !visible.length;
  }
});

document.addEventListener("visibilitychange", refreshWhenVisible);
refresh();
