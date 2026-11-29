# Ultra Zen Mode for Zen Browser

A CSS-only collection of tweaks for a cleaner, distraction-free Zen Browser.

---

## Screenshot

<!-- Add screenshot here -->
![Ultra Zen Mode preview](./preview.png)

---

## Features

### Hide the bookmarks toolbar completely

In Zen Browser, an empty bookmarks bar still shows up when you hover the top of the window in compact mode, even with the toolbar set to **Never show**. Ultra Zen Mode removes it.

**How it works:** Zen moves the bookmarks toolbar (`#PersonalToolbar`) into its own top container, `#zen-appcontent-navbar-wrapper`. In compact mode that container expands on hover, which leaves the empty strip. The mod hides `#PersonalToolbar` and, in single-toolbar mode (where the nav bar lives in the sidebar), hides that container as well with `display: none !important`.

Your bookmarks are still available from the bookmarks menu, the sidebar and `Cmd/Ctrl + Shift + O`.

---

## Installation

1. Open Zen Browser settings and navigate to the **Sine** section.
2. Paste the repository URL into the mod input field:
   ```
   https://github.com/Nelkit/ultra-zen-mode
   ```
3. Click **Install** and reload the browser.

---

## Preferences

Every feature has its own toggle in the Sine mod settings panel.

| Preference | Description | Default |
| --- | --- | --- |
| `mod.ultra-zen-mode.hide-bookmarks-toolbar` | Hide the bookmarks toolbar completely | `true` |

---

## Compatibility

- Zen Browser in **single-toolbar** (onlysidebar) mode with **compact** mode

---

## License

MIT
