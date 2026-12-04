export const reviewView = "Needs my review";
export const followUpView = "Follow up";
export const views = ["All PRs", "Active", "Drafts", "Reviewed", "Stacks", reviewView, followUpView];

export function matchesView(pr, view) {
  switch (view) {
    case "Active": return !pr.isDraft;
    case "Drafts": return pr.isDraft;
    case "Reviewed": return pr.reviews.totalCount > 0;
    case "Stacks": return Boolean(pr.stack);
    default: return true;
  }
}

export function groupPullRequests(all, view, query) {
  const groups = new Map();
  for (const pr of all) {
    const key = pr.stack?.id ?? pr.url;
    if (!groups.has(key)) groups.set(key, { key, prs: [] });
    const group = groups.get(key);
    const searchable = `${pr.title} ${pr.repository.nameWithOwner} #${pr.number}`.toLowerCase();
    if (matchesView(pr, view) && query.every(term => searchable.includes(term))) group.prs.push(pr);
  }
  const shown = [...groups.values()].filter(group => group.prs.length);
  for (const group of shown) {
    group.prs.sort((a, b) => (a.stackEntry?.position ?? Infinity) - (b.stackEntry?.position ?? Infinity));
    const drafts = group.prs.filter(pr => pr.isDraft).length;
    group.lane = drafts === 0 ? "Active" : drafts === group.prs.length ? "Drafts" : "Mixed stacks";
  }
  return shown;
}

export function reviewLabel(pr) {
  if (pr.reviewDecision === "APPROVED") return ["approved", "Approved"];
  if (pr.reviewDecision === "CHANGES_REQUESTED") return ["changes", "Changes requested"];
  if (pr.reviews.totalCount) {
    const review = pr.reviews.nodes[0];
    if (review?.author?.__typename === "Bot") return ["automated", "Bot review"];
    const state = review?.state;
    return ["reviewed", state === "COMMENTED" ? "Commented" : "Reviewed"];
  }
  return pr.isDraft ? ["draft", "Draft"] : ["pending", "Awaiting review"];
}
