# Ultra Zen Mode for Zen Browser

A collection of toggleable tweaks for a cleaner, distraction-free Zen Browser.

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

### Disable sidebar hover in compact mode

In compact mode, Zen shows the sidebar whenever the cursor touches the edge of the screen. With this option on, hovering does nothing: the sidebar only appears with the **Show sidebar** shortcut you have configured in Zen (for example `Cmd + S`).

**How it works:** Zen uses two separate attributes on `#navigator-toolbox`: `zen-has-hover` (cursor at the edge) and `zen-user-show` (the shortcut). The mod turns off Zen's own pref `zen.view.compact.show-sidebar-and-toolbar-on-hover`, which blocks only the hover path, so the shortcut keeps working. Turning the option off restores Zen's default.

> Note: that Zen pref also stops the top toolbar from appearing on hover. In single-toolbar mode this has no visible effect.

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
| `mod.ultra-zen-mode.disable-sidebar-hover` | Disable sidebar hover in compact mode; show it only with the shortcut | `false` |

---

## Compatibility

- Zen Browser in **single-toolbar** (onlysidebar) mode with **compact** mode

---

## License

MIT
