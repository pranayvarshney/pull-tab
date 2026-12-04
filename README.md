# My Pull Requests

An Arc and Chrome extension for macOS that lists the open GitHub PRs you authored across every repository your active GitHub CLI account can access, including private repositories. It uses GitHub search through `gh`, independent of the GitHub website's layout. The helper runs only when the extension asks for your PRs and returns PR metadata to the browser.

## Install in Arc

1. On macOS, install Python 3.8 or newer at `/usr/bin/python3` through the Xcode Command Line Tools (`xcode-select --install`) if needed. Install GitHub CLI with `brew install gh`. Run `gh auth status` to check your GitHub.com login. If you need to sign in, use `gh auth login --hostname github.com`.
2. Clone the repository into a directory you plan to keep and register the helper.

   ```sh
   git clone https://github.com/pranayvarshney/arc-my-prs.git
   cd arc-my-prs
   /usr/bin/python3 install-host.py
   ```
3. In Arc, open `arc://extensions/`. Turn on **Developer mode**, click **Load unpacked**, and select this project's `extension` folder.
4. Open **My Pull Requests** from Arc's extensions menu. Press **⌘D** on the dashboard to pin it in your Arc sidebar.

The dashboard refreshes when opened and every two minutes while the tab is running, including in the background. It catches up when you return to a suspended tab. Use **Refresh** for an immediate update. It groups active PRs, drafts, and mixed stacks, shows GitHub review decisions and reviewer names, and keeps the last successful list on-screen if a refresh fails.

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
