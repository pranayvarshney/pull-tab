import assert from "node:assert/strict";
import test from "node:test";

import { openPullRequests, pullRequestKey } from "./extension/tabs.mjs";

const first = "https://github.com/example/project/pull/1";
const second = "https://github.com/example/project/pull/2";

test("Recognizes GitHub PR subpages and rejects other origins", () => {
  assert.equal(pullRequestKey(first + "/files?diff=split"), pullRequestKey(first));
  assert.equal(pullRequestKey(first.replace("example", "Example")), pullRequestKey(first));
  assert.equal(pullRequestKey(first.replace("github.com", "github.com.example.net")), null);
  assert.equal(pullRequestKey("https://github.com/example/project/issues/1"), null);
});

test("Skips existing and pending PRs, then groups only new tabs", async () => {
  const created = [];
  const browser = {
    tabs: {
      async query(options) {
        assert.deepEqual(options, { windowId: 3 });
        return [{ pendingUrl: first + "/files" }];
      },
      async create(options) {
        created.push(options);
        return { id: 48 };
      },
      async group(options) {
        assert.deepEqual(options, { tabIds: [48] });
        return 14;
      },
    },
    tabGroups: {
      async update(id, options) {
        assert.equal(id, 14);
        assert.equal(options.title, "My Pull Requests");
      },
    },
  };
  assert.deepEqual(await openPullRequests(browser, 3, [first, second, second]), {
    opened: 1,
    failed: 0,
    grouped: true,
  });
  assert.deepEqual(created, [{ windowId: 3, url: second, active: false }]);
});

test("Leaves tabs open if the browser's grouping call hangs", async () => {
  const browser = {
    tabs: {
      query: async () => [],
      create: async () => ({ id: 1 }),
      group: () => new Promise(() => {}),
    },
    tabGroups: { update: async () => {} },
  };
  assert.deepEqual(await openPullRequests(browser, 1, [first], 10), {
    opened: 1,
    failed: 0,
    grouped: false,
  });
});

test("Continues opening PRs if opening one tab fails", async () => {
  const browser = {
    tabs: {
      query: async () => [],
      async create({ url }) {
        if (url === first) throw new Error("Tab creation failed");
        return { id: 48 };
      },
    },
  };
  assert.deepEqual(await openPullRequests(browser, 1, [first, second]), {
    opened: 1,
    failed: 1,
    grouped: false,
  });
});
