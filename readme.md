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

### Group tabs by domain into folders

When you open a second tab on the same domain, both tabs move into a folder named after that domain (for example `github.com`). Any later tab on that domain joins the same folder. It works per workspace, and `www.` is ignored, so `www.github.com` and `github.com` end up in the same folder.

Only regular tabs are grouped. Essentials, pinned tabs, tabs already in a folder or split view, and Glance previews are never touched. Folders you created yourself are left alone, unless their name is exactly a domain.

**How it works:** the mod watches tab navigations and, when it finds two or more regular tabs on the same domain in a workspace, calls Zen's own `gZenFolders.createFolder()`. Turning the option on also groups the tabs that are already open.

> Note: in Zen, folders live in the pinned section, so **grouped tabs become pinned tabs** and stay after a restart. To ungroup a tab, drag it out of the folder or unpin it.

### Floating media button

While a tab is playing audio or video, a small floating button appears in the bottom-right corner of the window. It works like Zen's media card in the sidebar, but it stays visible even when the sidebar is hidden in compact mode.

- **Favicon:** jumps to the tab that is playing, switching workspace if needed. Hover it to see the title and artist.
- **Play/pause:** pauses or resumes without leaving your current tab. After a pause, the button stays for 30 seconds so you can resume, then hides until playback starts again.
- **Picture-in-Picture:** pops the video out into a PiP window, the same as Zen's media card. It only shows up when the page has exactly one video that can go into PiP.
- **X:** hides the button. It comes back the next time you visit the playing tab and leave it again.

The button is hidden while you are on the playing tab, and during picture-in-picture or fullscreen. If several tabs play at once, it follows the one that started most recently.

**How it works:** like Zen's media controls, the mod watches the tab `soundplaying` attribute and uses the browser's `MediaController` for playback state, metadata and play/pause. Short sounds such as notification pings are ignored.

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
| `mod.ultra-zen-mode.group-tabs-by-domain` | Group tabs of the same domain into folders (grouped tabs become pinned) | `false` |
| `mod.ultra-zen-mode.media-fab` | Show a floating media button while a tab plays | `false` |

---

## Compatibility

- Zen Browser in **single-toolbar** (onlysidebar) mode with **compact** mode

---

## License

MIT
