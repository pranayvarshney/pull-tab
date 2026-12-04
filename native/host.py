#!/usr/bin/python3
"""Serve the Pull Tab extension using the local GitHub CLI login."""

import json
import os
import shutil
import struct
import subprocess
import sys
from pathlib import Path


LIMIT = 1000
MESSAGE_LENGTH = struct.Struct("=I")


def group_branch_stacks(prs):
    native_urls = {pr["url"] for pr in prs if pr["stack"]}
    heads = {}
    for pr in prs:
        repo = pr.get("headRepository")
        if repo:
            key = (repo["nameWithOwner"], pr["headRefName"])
            heads.setdefault(key, []).append(pr)

    parents = {}
    children = {}
    for pr in prs:
        candidates = heads.get((pr["repository"]["nameWithOwner"], pr["baseRefName"]), [])
        if not pr["stack"] and len(candidates) == 1 and candidates[0] is not pr:
            parent = candidates[0]
            parents[pr["url"]] = parent
            children.setdefault(parent["url"], []).append(pr)

    # Start a separate linear chain at each fork or native-stack boundary.
    for root in prs:
        if root["stack"]:
            continue
        parent = parents.get(root["url"])
        if parent and parent["url"] not in native_urls and len(children[parent["url"]]) == 1:
            continue
        chain = [root]
        seen = {root["url"]}
        while len(children.get(chain[-1]["url"], [])) == 1:
            child = children[chain[-1]["url"]][0]
            if child["url"] in seen:
                break
            chain.append(child)
            seen.add(child["url"])
        if len(chain) == 1 and not parent:
            continue
        stack = {"id": root["url"], "label": "Branch stack", "size": len(chain)}
        if parent:
            stack["label"] = f"Branch stack from #{parent['number']}"
        for position, pr in enumerate(chain, 1):
            pr["stack"] = stack
            pr["stackEntry"] = {"position": position}


def list_pull_requests(qualifier="author:@me"):
    gh = shutil.which("gh", path="/opt/homebrew/bin:/usr/local/bin:/usr/bin")
    if not gh:
        raise ValueError("GitHub CLI is missing. Install it with Homebrew using brew install gh.")

    env = os.environ.copy()
    for variable in ("GH_TOKEN", "GITHUB_TOKEN", "GH_FORCE_TTY", "GH_DEBUG"):
        env.pop(variable, None)
    env.update(GH_HOST="github.com", GH_PROMPT_DISABLED="1", GH_NO_UPDATE_NOTIFIER="1")

    query = """
      query($search: String!, $endCursor: String) {
        viewer { id }
        search(query: $search, type: ISSUE,
               first: 100, after: $endCursor) {
          issueCount
          pageInfo { hasNextPage endCursor }
          nodes {
            ... on PullRequest {
              id url title number isDraft reviewDecision baseRefName headRefName
              author { login } headRepository { nameWithOwner }
              repository { nameWithOwner }
              stack { id number size }
              stackEntry { position }
              latestReviews(first: 100) {
                nodes { state submittedAt author { login __typename } }
              }
            }
          }
        }
      }
    """
    result = subprocess.run(
        [gh, "api", "graphql", "--paginate", "--slurp", "-f", f"query={query}",
         "-f", f"search=is:pr is:open {qualifier} sort:updated-desc"],
        cwd=Path.home(), env=env, capture_output=True, text=True, encoding="utf-8",
        timeout=60, check=False,
    )
    if result.returncode:
        if result.returncode == 4:
            raise ValueError("Sign in to GitHub CLI with gh auth login --hostname github.com, then refresh.")
        raise ValueError("GitHub CLI could not load your PRs. Check gh auth status or try refreshing.")

    responses = json.loads(result.stdout)
    pages = [page["data"]["search"] for page in responses]
    pull_requests = [pr for page in pages for pr in page["nodes"] if pr and pr.get("url")]
    for pr in pull_requests:
        author = (pr.pop("author") or {}).get("login")
        if author and qualifier != "author:@me":
            pr["authorLogin"] = author
        reviews = [review for review in pr.pop("latestReviews")["nodes"]
                   if review["author"] and review["author"]["login"] != author]
        reviews.sort(key=lambda review: (review["author"]["__typename"] != "Bot", review["submittedAt"]),
                     reverse=True)
        pr["reviews"] = {"totalCount": len(reviews), "nodes": reviews[:1]}
    group_branch_stacks(pull_requests)
    return {"pullRequests": pull_requests, "viewerId": responses[0]["data"]["viewer"]["id"],
            "truncated": pages[0]["issueCount"] > LIMIT}


def respond(message):
    if message == {"action": "listOpenPullRequests"}:
        qualifier = "author:@me"
    elif message == {"action": "listReviewRequests"}:
        qualifier = "review-requested:@me -author:@me"
    elif message == {"action": "listFollowUps"}:
        qualifier = "reviewed-by:@me -author:@me -review-requested:@me"
    else:
        return {"error": "The helper received an unsupported request."}
    try:
        return list_pull_requests(qualifier)
    except subprocess.TimeoutExpired:
        return {"error": "GitHub took too long to respond. Try refreshing."}
    except json.JSONDecodeError:
        return {"error": "GitHub CLI returned an invalid response. Try refreshing."}
    except ValueError as error:
        return {"error": str(error)}
    except OSError:
        return {"error": "The helper could not start GitHub CLI."}


def main():
    stream = sys.stdin.buffer
    header = stream.read(MESSAGE_LENGTH.size)
    if len(header) != MESSAGE_LENGTH.size:
        return
    length, = MESSAGE_LENGTH.unpack(header)
    if length > 4096:
        return
    try:
        request = json.loads(stream.read(length))
    except (ValueError, UnicodeError):
        return
    response = json.dumps(respond(request), ensure_ascii=False).encode("utf-8")
    if len(response) > 1024 * 1024:
        response = b'{"error":"The result exceeds the browser message size limit."}'
    sys.stdout.buffer.write(MESSAGE_LENGTH.pack(len(response)))
    sys.stdout.buffer.write(response)
    sys.stdout.buffer.flush()


if __name__ == "__main__":
    main()
