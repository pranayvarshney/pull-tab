# Pull Tab

An Arc and Chrome extension for macOS that lists your open GitHub PRs and outstanding review requests across every repository your active GitHub CLI account can access, including private repositories. It uses GitHub search through `gh`, independent of the GitHub website's layout. The helper runs only when the extension asks for your PRs and returns PR metadata to the browser.

![Pull Tab in light mode with active pull requests, a mixed stack, and drafts](docs/screenshots/dashboard.png)

<details>
<summary>See a PR stack in dark mode</summary>

![Three pull requests in stack order with approved, changes requested, and draft badges](docs/screenshots/stack.png)

</details>

Both screenshots use fictional repositories, pull requests, and reviewers.

## Install with an AI agent

Copy this prompt into a local coding agent on your Mac. An agent with browser control can finish the Arc sidebar setup for you.

```text
Install Pull Tab from https://github.com/pranayvarshney/pull-tab in my current Arc profile.

1. Reuse my existing checkout, or clone the repo into ~/Developer/pull-tab.
   Keep that directory in place. Arc loads the extension directly from it.
2. Check that /usr/bin/python3 is version 3.8+ and gh is installed. Follow the
   prerequisites below if needed. Check my active GitHub.com login with
   gh auth status --hostname github.com. If sign-in is needed, let me complete it.
3. From the checkout, run /usr/bin/python3 install-host.py.
4. Open arc://extensions/ in my chosen profile. Enable Developer mode and
   Load unpacked using the extension directory printed by the installer.
   If Pull Tab is already loaded from this checkout, use Reload instead.
5. Open Pull Tab from the extensions menu if its dashboard isn't already open.
   Check the actual Arc sidebar. If the dashboard is in Today, press ⌘D on it
   and verify that it appears above New Tab in the current Space.
6. Click Refresh and verify an “Updated at” timestamp. Zero open PRs is fine.
   If you lack browser control, give me the exact folder path and remaining clicks.
```

## Install in Arc manually

1. On macOS, install Python 3.8 or newer at `/usr/bin/python3` through the Xcode Command Line Tools (`xcode-select --install`) if needed. Install GitHub CLI with `brew install gh`. Run `gh auth status` to check your GitHub.com login. If you need to sign in, use `gh auth login --hostname github.com`.
2. Clone the repository into a directory you plan to keep and register the helper.

   ```sh
   git clone https://github.com/pranayvarshney/pull-tab.git
   cd pull-tab
   /usr/bin/python3 install-host.py
   ```
3. In Arc, open `arc://extensions/`. Turn on **Developer mode**, click **Load unpacked**, and select this project's `extension` folder.
4. Pull Tab opens the dashboard and requests a pinned tab on first install. If it appears under **Today** in Arc, press **⌘D** on the dashboard to move it into the pinned section of your Space. You can reopen the dashboard from Arc’s extensions menu.
5. Click **Refresh**. An **Updated at** timestamp confirms that the helper and GitHub login are working, even if you have zero open PRs.

## Using Pull Tab

The dashboard refreshes when opened and every two minutes while the tab is running, including in the background. It catches up when you return to a suspended tab. Use **Refresh** for an immediate update. It groups active PRs, drafts, and mixed stacks, shows GitHub review decisions and reviewer names, and keeps the last successful list on-screen if a refresh fails.

Open **Needs my review** for open PRs where GitHub is requesting a review from you or one of your teams. Each row shows the PR author. The queue refreshes every two minutes alongside your authored PRs. If you already have Pull Tab installed, rerun `/usr/bin/python3 install-host.py` from the updated checkout and refresh the dashboard.

**Follow up** lists other people’s open PRs you’ve already reviewed. A fresh request for your review moves a PR back to **Needs my review**. Choose **Remove** to hide a PR from Follow up in this browser profile, or **Undo** to bring it back. Pull Tab stores dismissed PR IDs locally for each GitHub account.

The Reviewed filter includes submitted reviews from teammates and bots. Native GitHub stacks use GitHub’s order. PRs outside a native stack can form a branch stack when a base branch targets another open PR’s head in the same repository.

Click a PR to open it in a new foreground tab in the same window. Command-click or middle-click opens it in the background.

**Open in tabs** opens the filtered PRs in background tabs and skips PRs already open in the same browser window, including GitHub tabs already on a PR's Files changed view. The extension attempts to group new tabs on browsers that support the Chromium tab-group API. In Arc, the dashboard is the sidebar entry and PRs can open as individual tabs.

## Chrome

Arc and Chrome use the same helper registration on macOS. Run `/usr/bin/python3 install-host.py` once and load the same `extension` folder using `chrome://extensions/`.

## Remove

Remove the unpacked extension from your browser's extensions page. Run `/usr/bin/python3 install-host.py --uninstall` to remove the shared helper after removing the extension from both browsers.

## Development

The extension uses plain JavaScript and the helper uses the Python standard library. Edit the files in the clone, reload the unpacked extension on the browser’s extensions page, and reopen the dashboard. After changing the Python helper, rerun `/usr/bin/python3 install-host.py` to install the updated copy. To run the tab tests with Node.js 22.1 or newer:

```sh
node --test tabs.test.mjs
```

## Permissions and data

The extension uses `tabs` to open links and identify existing PR tabs in the current window, `tabGroups` to group newly opened tabs where supported, and `nativeMessaging` to call its local helper. GitHub CLI queries GitHub.com with your active account. The dashboard holds the returned titles, branch names, and review metadata in memory. With multiple GitHub accounts, the dashboard follows the account active in its CLI configuration.

## License

MIT. The dashboard uses colors from GitHub’s Primer Primitives. See [third-party notices](THIRD_PARTY_NOTICES.md).
