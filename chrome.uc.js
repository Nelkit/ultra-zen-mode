// Zen Flow — features that need JS instead of CSS.

(() => {
  // ── Feature defaults ──────────────────────────────────────────
  //
  // Sine writes a checkbox's defaultValue only when its settings panel is
  // rendered. Right after install the prefs don't exist yet, so the
  // -moz-pref() gates in chrome.css would stay off while the script treats the
  // feature as on. Seed every toggle that has never been set. Values must
  // match the defaultValue in preferences.json.
  const FEATURE_DEFAULTS = {
    "mod.zen-flow.hide-bookmarks-toolbar": true,
    "mod.zen-flow.disable-sidebar-hover": true,
    "mod.zen-flow.group-tabs-by-domain": true,
    "mod.zen-flow.media-fab": true,
    "mod.zen-flow.tab-picker": true,
    "mod.zen-flow.workspace-toast": true,
  };

  for (const [pref, value] of Object.entries(FEATURE_DEFAULTS)) {
    if (Services.prefs.getPrefType(pref) === Services.prefs.PREF_INVALID) {
      Services.prefs.setBoolPref(pref, value);
    }
  }

  // ── Disable sidebar hover in compact mode ─────────────────────
  //
  // Zen sets [zen-has-hover] on #navigator-toolbox when the cursor reaches the
  // screen edge, and [zen-user-show] when the "Show sidebar" shortcut
  // (cmd_zenCompactModeShowSidebar) is used. Zen's own pref below blocks only
  // the hover path, so the shortcut keeps working. Note it also blocks hover
  // on the top toolbar.
  //
  // On startup we only force the pref when the feature is ON, so a value the
  // user set by hand in about:config is never overwritten. Turning the feature
  // OFF restores Zen's default.
  const DISABLE_HOVER_PREF = "mod.zen-flow.disable-sidebar-hover";
  const ZEN_HOVER_PREF = "zen.view.compact.show-sidebar-and-toolbar-on-hover";

  const isHoverDisabled = () =>
    Services.prefs.getBoolPref(DISABLE_HOVER_PREF, true);

  if (isHoverDisabled()) {
    Services.prefs.setBoolPref(ZEN_HOVER_PREF, false);
  }

  const onDisableHoverChange = () => {
    if (isHoverDisabled()) {
      Services.prefs.setBoolPref(ZEN_HOVER_PREF, false);
    } else {
      Services.prefs.clearUserPref(ZEN_HOVER_PREF);
    }
  };

  Services.prefs.addObserver(DISABLE_HOVER_PREF, onDisableHoverChange);

  // ── Group tabs by domain into folders ─────────────────────────
  //
  // When a normal tab lands on a domain that another normal tab in the same
  // workspace already has, both go into a Zen folder named after the domain.
  // Later tabs of that domain join the existing folder.
  //
  // Zen folders live in the pinned section: gZenFolders.createFolder() pins
  // every tab it receives, and folder.addTabs() expects pinned tabs. So grouped
  // tabs become pinned tabs. That is Zen's model, not something we can avoid.
  //
  // Only plain tabs are touched: never Essentials, pinned tabs, tabs already in
  // a folder or split view, Glance previews, or Zen's empty placeholder tabs.
  // Only folders whose label is exactly the domain are reused, so folders the
  // user made by hand are left alone.
  const GROUP_BY_DOMAIN_PREF = "mod.zen-flow.group-tabs-by-domain";
  const MIN_TABS_PER_FOLDER = 2;

  const isGroupingEnabled = () =>
    Services.prefs.getBoolPref(GROUP_BY_DOMAIN_PREF, true);

  const domainOf = tab => {
    const uri = tab.linkedBrowser?.currentURI;
    if (!uri || (uri.scheme !== "http" && uri.scheme !== "https")) {
      return null;
    }
    try {
      return uri.host.replace(/^www\./, "") || null;
    } catch {
      return null;
    }
  };

  const workspaceOf = tab => tab.getAttribute("zen-workspace-id");

  const isGroupable = tab =>
    tab.isConnected &&
    !tab.closing &&
    !tab.pinned &&
    !tab.group &&
    !tab.hasAttribute("zen-essential") &&
    !tab.hasAttribute("zen-empty-tab") &&
    !tab.hasAttribute("zen-glance-tab");

  const findDomainFolder = (workspaceId, domain) =>
    Array.from(gBrowser.tabContainer.querySelectorAll("zen-folder")).find(
      folder =>
        folder.label === domain &&
        !folder.isLiveFolder &&
        folder.getAttribute("zen-workspace-id") === workspaceId
    );

  const groupTab = tab => {
    if (!isGroupingEnabled() || gZenFolders._sessionRestoring) {
      return;
    }
    if (!isGroupable(tab)) {
      return;
    }
    const domain = domainOf(tab);
    const workspaceId = workspaceOf(tab);
    if (!domain || !workspaceId) {
      return;
    }

    const folder = findDomainFolder(workspaceId, domain);
    if (folder) {
      gBrowser.pinTab(tab);
      folder.addTabs([tab]);
      return;
    }

    const sameDomainTabs = gBrowser.tabs.filter(
      other =>
        isGroupable(other) &&
        workspaceOf(other) === workspaceId &&
        domainOf(other) === domain
    );
    if (sameDomainTabs.length >= MIN_TABS_PER_FOLDER) {
      gZenFolders.createFolder(sameDomainTabs, { label: domain, workspaceId });
    }
  };

  // One pass over every open tab. groupTab() re-checks each tab, so a tab
  // already moved into a folder earlier in the loop is skipped.
  const groupAllTabs = () => {
    for (const tab of [...gBrowser.tabs]) {
      groupTab(tab);
    }
  };

  const groupingProgressListener = {
    onLocationChange(browser, webProgress, _request, _location, flags) {
      if (
        !webProgress.isTopLevel ||
        flags & Ci.nsIWebProgressListener.LOCATION_CHANGE_SAME_DOCUMENT
      ) {
        return;
      }
      const tab = gBrowser.getTabForBrowser(browser);
      // Defer so we never move a tab in the middle of its own navigation.
      if (tab) {
        setTimeout(() => groupTab(tab), 0);
      }
    },
  };

  // ── Floating media button ─────────────────────────────────────
  //
  // A floating button in the bottom-right corner while a tab plays media:
  // click the favicon to jump to that tab, use play/pause in place, or close
  // the button with the X.
  //
  // Detection mirrors Zen's sidebar media card (ZenMediaController.sys.mjs):
  // watch the tab "soundplaying" attribute and, a second later, check the
  // browser's MediaController so short sounds (notification pings) are
  // ignored. Zen's cards are private, so we keep our own state instead of
  // reading its DOM.
  //
  // Visibility rules:
  // - hidden while the playing tab is selected (shown again 500 ms after you
  //   leave it, like Zen's card), and in PiP or fullscreen;
  // - after a pause it stays for PAUSE_GRACE_MS so play/pause can resume it,
  //   then hides until playback starts again;
  // - the X hides it until you visit the playing tab again.
  const MEDIA_FAB_PREF = "mod.zen-flow.media-fab";
  const PLAYBACK_CHECK_DELAY_MS = 1000;
  const TAB_LEAVE_DELAY_MS = 500;
  const PAUSE_GRACE_MS = 30000;
  const HTML_NS = "http://www.w3.org/1999/xhtml";

  const isMediaFabEnabled = () =>
    Services.prefs.getBoolPref(MEDIA_FAB_PREF, true);

  const media = {
    browser: null,
    controller: null,
    dismissed: false,
    pauseExpired: false,
    pauseTimer: null,
    tabLeaveTimer: null,
    fab: null,
  };

  const createMediaFab = () => {
    const fab = document.createElementNS(HTML_NS, "div");
    fab.id = "zen-flow-media-fab";
    fab.hidden = true;

    const focusButton = document.createElementNS(HTML_NS, "button");
    focusButton.className = "zen-flow-media-fab-focus";
    const favicon = document.createElementNS(HTML_NS, "img");
    favicon.className = "zen-flow-media-fab-favicon";
    focusButton.append(favicon);

    const toggleButton = document.createElementNS(HTML_NS, "button");
    toggleButton.className = "zen-flow-media-fab-toggle";

    const pipButton = document.createElementNS(HTML_NS, "button");
    pipButton.className = "zen-flow-media-fab-pip";
    pipButton.title = "Picture-in-Picture";

    const closeButton = document.createElementNS(HTML_NS, "button");
    closeButton.className = "zen-flow-media-fab-close";
    closeButton.title = "Hide";

    focusButton.addEventListener("click", () => {
      const tab = media.browser && gBrowser.getTabForBrowser(media.browser);
      if (tab) {
        gZenWorkspaces.switchTabIfNeeded(tab);
      }
    });
    toggleButton.addEventListener("click", () => {
      if (media.controller?.isPlaying) {
        media.controller.pause("user");
      } else {
        media.controller?.play();
      }
    });
    // Same message Zen's media card sends: it toggles PiP on the page's video,
    // like the keyboard shortcut does.
    pipButton.addEventListener("click", () => {
      media.browser?.browsingContext?.currentWindowGlobal
        ?.getActor("PictureInPictureLauncher")
        .sendAsyncMessage("PictureInPicture:KeyToggle");
    });
    closeButton.addEventListener("click", () => {
      media.dismissed = true;
      refreshMediaFab();
    });

    fab.append(focusButton, toggleButton, pipButton, closeButton);
    document.getElementById("browser").append(fab);
    return fab;
  };

  const shouldShowMediaFab = () => {
    const { browser, controller } = media;
    if (!isMediaFabEnabled() || !browser || !controller?.isActive) {
      return false;
    }
    if (media.dismissed || controller.isBeingUsedInPIPModeOrFullscreen) {
      return false;
    }
    if (!controller.isPlaying && media.pauseExpired) {
      return false;
    }
    return gBrowser.selectedBrowser.browserId !== browser.browserId;
  };

  // Like Zen's card, offer PiP only when the page has exactly one eligible
  // video: with more, the toggle would have to guess which one to pop out.
  const canPip = browser => {
    try {
      const { PictureInPicture } = ChromeUtils.importESModule(
        "moz-src:///toolkit/components/pictureinpicture/PictureInPicture.sys.mjs"
      );
      return PictureInPicture.getEligiblePipVideoCount(browser).totalPipCount === 1;
    } catch {
      return false;
    }
  };

  const refreshMediaFab = () => {
    const visible = shouldShowMediaFab();
    if (visible && !media.fab) {
      media.fab = createMediaFab();
    }
    if (!media.fab) {
      return;
    }
    media.fab.hidden = !visible;
    if (!visible) {
      return;
    }

    const { browser, controller } = media;
    const tab = gBrowser.getTabForBrowser(browser);
    // getMetadata() throws when the page publishes no media session metadata.
    let metadata = {};
    try {
      metadata = controller.getMetadata();
    } catch {}
    const title = [metadata.title, metadata.artist].filter(Boolean).join(" — ");

    media.fab.toggleAttribute("playing", controller.isPlaying);
    media.fab.toggleAttribute("can-pip", canPip(browser));
    media.fab.querySelector(".zen-flow-media-fab-favicon").src =
      browser.mIconURL || `page-icon:${browser.currentURI.spec}`;
    media.fab.querySelector(".zen-flow-media-fab-focus").title =
      title || tab?.label || "";
    media.fab.querySelector(".zen-flow-media-fab-toggle").title =
      controller.isPlaying ? "Pause" : "Play";
  };

  const clearPauseTimer = () => {
    clearTimeout(media.pauseTimer);
    media.pauseTimer = null;
  };

  const onMediaPlaybackChange = () => {
    clearPauseTimer();
    media.pauseExpired = false;
    if (!media.controller?.isPlaying) {
      media.pauseTimer = setTimeout(() => {
        media.pauseTimer = null;
        media.pauseExpired = true;
        refreshMediaFab();
      }, PAUSE_GRACE_MS);
    }
    refreshMediaFab();
  };

  const onMediaDeactivated = () => {
    untrackMedia();
    trackAnyPlayingTab();
  };

  const controllerEvents = {
    playbackstatechange: onMediaPlaybackChange,
    metadatachange: refreshMediaFab,
    pictureinpicturemodechange: refreshMediaFab,
    deactivated: onMediaDeactivated,
  };

  const untrackMedia = () => {
    if (media.controller) {
      for (const [event, listener] of Object.entries(controllerEvents)) {
        media.controller.removeEventListener(event, listener);
      }
    }
    clearPauseTimer();
    clearTimeout(media.tabLeaveTimer);
    Object.assign(media, {
      browser: null,
      controller: null,
      dismissed: false,
      pauseExpired: false,
      tabLeaveTimer: null,
    });
    refreshMediaFab();
  };

  // The newest playing tab wins, like the front card in Zen's stack.
  const trackMedia = browser => {
    const controller = browser?.browsingContext?.mediaController;
    if (!controller?.isActive || !controller.isPlaying) {
      return;
    }
    if (media.controller === controller) {
      return;
    }
    untrackMedia();
    media.browser = browser;
    media.controller = controller;
    for (const [event, listener] of Object.entries(controllerEvents)) {
      controller.addEventListener(event, listener);
    }
    refreshMediaFab();
  };

  const trackAnyPlayingTab = () => {
    const tab = gBrowser.tabs.findLast(t => t.hasAttribute("soundplaying"));
    if (tab) {
      trackMedia(tab.linkedBrowser);
    }
  };

  const onSoundPlayingChange = event => {
    if (!event.detail.changed.includes("soundplaying")) {
      return;
    }
    const tab = event.target;
    if (tab.hasAttribute("soundplaying")) {
      setTimeout(() => trackMedia(tab.linkedBrowser), PLAYBACK_CHECK_DELAY_MS);
    }
  };

  const onMediaTabSelect = () => {
    clearTimeout(media.tabLeaveTimer);
    media.tabLeaveTimer = null;
    if (!media.browser) {
      return;
    }
    if (gBrowser.selectedBrowser.browserId === media.browser.browserId) {
      // Visiting the playing tab undoes the X.
      media.dismissed = false;
      refreshMediaFab();
      return;
    }
    media.tabLeaveTimer = setTimeout(() => {
      media.tabLeaveTimer = null;
      refreshMediaFab();
    }, TAB_LEAVE_DELAY_MS);
  };

  const onMediaTabGone = event => {
    if (event.target.linkedBrowser === media.browser) {
      onMediaDeactivated();
    }
  };

  const onMediaFabPrefChange = () => {
    if (isMediaFabEnabled()) {
      trackAnyPlayingTab();
    }
    refreshMediaFab();
  };

  // ── Tab switcher picker ───────────────────────────────────────
  //
  // When you switch tabs with the keyboard, a translucent picker styled like
  // the iOS wheel picker shows on the left, centered vertically on the content
  // area. The new tab sits in the highlighted middle row, and the tabs before
  // and after it are listed above and below, in sidebar order, fading out
  // toward the edges. Switching again while it is open rolls the wheel.
  //
  // The list is gBrowser.visibleTabs: Essentials, pinned and normal tabs of the
  // active workspace in sidebar order, without hidden tabs or tabs inside
  // collapsed folders. That is the same list keyboard tab cycling walks.
  //
  // "Keyboard only": we remember whether the last input was a key or a mouse
  // press (capture phase, so shortcuts typed inside a page count too) and only
  // react to a TabSelect that follows a recent key press.
  const TAB_PICKER_PREF = "mod.zen-flow.tab-picker";
  const PICKER_VISIBLE_MS = 1500;
  const PICKER_KEY_WINDOW_MS = 500;
  const PICKER_ROWS_EACH_SIDE = 3;
  const PICKER_EDGE_GAP_PX = 16;

  const isTabPickerEnabled = () =>
    Services.prefs.getBoolPref(TAB_PICKER_PREF, true);

  const picker = {
    element: null,
    wheel: null,
    hideTimer: null,
    lastInput: null,
    lastKeyTime: 0,
  };

  const onPickerKeyDown = () => {
    picker.lastInput = "key";
    picker.lastKeyTime = performance.now();
  };
  const onPickerMouseDown = () => {
    picker.lastInput = "mouse";
  };

  const wasKeyboardSwitch = () =>
    picker.lastInput === "key" &&
    performance.now() - picker.lastKeyTime < PICKER_KEY_WINDOW_MS;

  const createTabPicker = () => {
    const element = document.createElementNS(HTML_NS, "div");
    element.id = "zen-flow-tab-picker";
    element.hidden = true;

    const highlight = document.createElementNS(HTML_NS, "div");
    highlight.className = "zen-flow-tab-picker-highlight";

    const wheel = document.createElementNS(HTML_NS, "div");
    wheel.className = "zen-flow-tab-picker-wheel";

    element.append(highlight, wheel);
    document.getElementById("browser").append(element);
    picker.wheel = wheel;
    return element;
  };

  const pickerTabs = () =>
    gBrowser.visibleTabs.filter(
      tab =>
        !tab.hasAttribute("zen-empty-tab") && !tab.hasAttribute("zen-glance-tab")
    );

  // One row per tab, reused across renders so its size and opacity animate
  // while the wheel rolls instead of jumping.
  const pickerRows = new WeakMap();

  const pickerRowFor = tab => {
    let row = pickerRows.get(tab);
    if (!row) {
      row = document.createElementNS(HTML_NS, "div");
      row.className = "zen-flow-tab-picker-row";
      const icon = document.createElementNS(HTML_NS, "img");
      icon.className = "zen-flow-tab-picker-icon";
      const label = document.createElementNS(HTML_NS, "span");
      label.className = "zen-flow-tab-picker-label";
      row.append(icon, label);
      pickerRows.set(tab, row);
    }

    // Titles and favicons change as pages load, so refresh them every time.
    const icon = row.firstChild;
    const iconURL = tab.getAttribute("image");
    if (iconURL) {
      if (icon.getAttribute("src") !== iconURL) {
        icon.src = iconURL;
      }
      icon.removeAttribute("no-icon");
    } else {
      icon.removeAttribute("src");
      icon.setAttribute("no-icon", "");
    }
    row.lastChild.textContent = tab.label;
    return row;
  };

  // The same three sections the sidebar has: Essentials, pinned tabs (above
  // the separator, folders included) and normal tabs.
  const PICKER_SECTIONS = {
    essentials: "Essentials",
    pinned: "Pinned",
    tabs: "Tabs",
  };

  const pickerSectionOf = tab => {
    if (tab.hasAttribute("zen-essential")) {
      return "essentials";
    }
    return tab.pinned ? "pinned" : "tabs";
  };

  const pickerTitles = new Map();

  const pickerTitleFor = section => {
    let title = pickerTitles.get(section);
    if (!title) {
      title = document.createElementNS(HTML_NS, "div");
      title.className = "zen-flow-tab-picker-title";
      title.textContent = PICKER_SECTIONS[section];
      pickerTitles.set(section, title);
    }
    return title;
  };

  // The wheel is moved so the selected row sits in the middle. Each row gets
  // its distance from the middle, which the CSS uses to shrink and fade rows
  // like the iOS wheel. Rows are only re-inserted when the tab order changed,
  // since re-inserting a node would restart its transitions.
  const renderTabPicker = () => {
    const tabs = pickerTabs();
    if (!tabs.includes(gBrowser.selectedTab)) {
      return false;
    }

    // A section title goes before the first tab of each section. Titles are
    // rows of the same height, so they roll and fade with the tabs.
    const rows = [];
    let selectedIndex = -1;
    let section = null;
    for (const tab of tabs) {
      const tabSection = pickerSectionOf(tab);
      if (tabSection !== section) {
        section = tabSection;
        rows.push(pickerTitleFor(section));
      }
      if (tab === gBrowser.selectedTab) {
        selectedIndex = rows.length;
      }
      rows.push(pickerRowFor(tab));
    }

    const current = picker.wheel.children;
    const sameOrder =
      current.length === rows.length &&
      rows.every((row, index) => current[index] === row);
    if (!sameOrder) {
      picker.wheel.replaceChildren(...rows);
    }

    rows.forEach((row, index) => {
      const distance = index - selectedIndex;
      // Rows beyond the visible window plus one stay hidden; the extra row
      // lets an incoming row fade in from the edge instead of popping.
      const offscreen = Math.abs(distance) > PICKER_ROWS_EACH_SIDE + 1;
      row.style.visibility = offscreen ? "hidden" : "";
      row.style.setProperty("--abs-distance", Math.min(Math.abs(distance), 4));
      row.toggleAttribute("selected", distance === 0);
    });
    picker.wheel.style.setProperty("--selected-index", selectedIndex);
    return true;
  };

  const positionTabPicker = () => {
    const content = gBrowser.tabbox.getBoundingClientRect();
    picker.element.style.left = `${content.left + PICKER_EDGE_GAP_PX}px`;
    picker.element.style.top = `${content.top + content.height / 2}px`;
  };

  const showTabPicker = () => {
    picker.element ??= createTabPicker();
    const wasHidden = picker.element.hidden;
    // No roll animation on the first frame: the wheel should open already
    // centered, and only roll on later switches.
    picker.element.toggleAttribute("no-transition", wasHidden);
    if (!renderTabPicker()) {
      return;
    }
    positionTabPicker();
    picker.element.hidden = false;
    picker.element.removeAttribute("fading");

    clearTimeout(picker.hideTimer);
    picker.hideTimer = setTimeout(() => {
      picker.element.setAttribute("fading", "");
      picker.hideTimer = setTimeout(() => {
        picker.element.hidden = true;
        picker.element.removeAttribute("fading");
      }, 200);
    }, PICKER_VISIBLE_MS);
  };

  const onPickerTabSelect = () => {
    if (isTabPickerEnabled() && wasKeyboardSwitch()) {
      showTabPicker();
    }
  };

  const onGroupingChange = () => {
    if (isGroupingEnabled()) {
      groupAllTabs();
    }
  };

  // Wait for the window, Zen workspaces and session restore, so restored tabs
  // have their workspace and URL before the first pass.
  (async () => {
    await window.delayedStartupPromise;
    await gZenWorkspaces.promiseInitialized;
    await SessionStore.promiseAllWindowsRestored;
    gBrowser.addTabsProgressListener(groupingProgressListener);
    Services.prefs.addObserver(GROUP_BY_DOMAIN_PREF, onGroupingChange);
    onGroupingChange();

    window.addEventListener("TabAttrModified", onSoundPlayingChange);
    window.addEventListener("TabSelect", onMediaTabSelect);
    window.addEventListener("TabClose", onMediaTabGone);
    window.addEventListener("TabBrowserDiscarded", onMediaTabGone);
    Services.prefs.addObserver(MEDIA_FAB_PREF, onMediaFabPrefChange);
    onMediaFabPrefChange();

    window.addEventListener("keydown", onPickerKeyDown, true);
    window.addEventListener("mousedown", onPickerMouseDown, true);
    window.addEventListener("TabSelect", onPickerTabSelect);
  })().catch(console.error);

  window.addEventListener(
    "unload",
    () => {
      Services.prefs.removeObserver(DISABLE_HOVER_PREF, onDisableHoverChange);
      Services.prefs.removeObserver(GROUP_BY_DOMAIN_PREF, onGroupingChange);
      gBrowser.removeTabsProgressListener(groupingProgressListener);
      Services.prefs.removeObserver(MEDIA_FAB_PREF, onMediaFabPrefChange);
      untrackMedia();
      clearTimeout(picker.hideTimer);
    },
    { once: true }
  );
})();

// ── Workspace toast ─────────────────────────────────────────────
//
// Ported from the standalone "Workspace Toast" mod (v1.0.4). When you switch
// workspace, a floating centered toast shows the icon and name of the
// workspace you landed on, then hides after a configurable time. It shows in
// every layout mode.
//
// It lives in its own closure: no state is shared with the features above.
//
// Hook: gZenWorkspaces.changeWorkspace is wrapped. The wrapper awaits the
// current implementation (not Zen's original, so other patches stay chained),
// shows the toast once the switch is done and returns the same result. A flag
// on gZenWorkspaces prevents wrapping it twice.
//
// Prefs are read on every show, so a change applies on the next switch
// without a restart. Each default lives in two places that must match: the
// getPref fallback here and the defaultValue in preferences.json.
//
// Migration: the standalone mod stored its prefs under mod.workspace-toast.*.
// On first run we copy any value the user changed there into the
// mod.zen-flow.workspace-toast.* key, unless the new key already holds
// something other than its default. A flag pref makes it run only once.
(() => {
  const TOAST_ID = "zen-workspace-toast";
  const VERSION = "1.0.4";
  const DEFAULT_DURATION = 1800;
  const ENABLED_PREF = "mod.zen-flow.workspace-toast";
  const PREF_PREFIX = "mod.zen-flow.workspace-toast.";
  const LEGACY_PREF_PREFIX = "mod.workspace-toast.";
  const MIGRATED_PREF = "mod.zen-flow.workspace-toast.migrated";
  const PATCHED_FLAG = "__zenFlowWorkspaceToastPatched";

  const DEFAULTS = {
    duration: { type: "string", value: String(DEFAULT_DURATION) },
    "show-icon": { type: "bool", value: true },
    position: { type: "string", value: "bottom" },
    size: { type: "string", value: "small" },
    background: { type: "string", value: "blur" },
  };

  let hideTimeout = null;

  console.log(`[Workspace Toast v${VERSION}] installed and running.`);

  function getPref(type, key, fallback) {
    try {
      if (type === "string") return Services.prefs.getStringPref(key, fallback);
      if (type === "bool") return Services.prefs.getBoolPref(key, fallback);
    } catch {
      return fallback;
    }
    return fallback;
  }

  function setPref(type, key, value) {
    if (type === "string") Services.prefs.setStringPref(key, value);
    if (type === "bool") Services.prefs.setBoolPref(key, value);
  }

  function migrateLegacyPrefs() {
    if (getPref("bool", MIGRATED_PREF, false)) {
      return;
    }
    for (const [name, { type, value: fallback }] of Object.entries(DEFAULTS)) {
      const legacyKey = LEGACY_PREF_PREFIX + name;
      const key = PREF_PREFIX + name;
      try {
        if (!Services.prefs.prefHasUserValue(legacyKey)) {
          continue;
        }
        const current = getPref(type, key, fallback);
        if (Services.prefs.prefHasUserValue(key) && current !== fallback) {
          continue;
        }
        setPref(type, key, getPref(type, legacyKey, fallback));
      } catch (e) {
        console.error("[Workspace Toast] pref migration failed:", legacyKey, e);
      }
    }
    Services.prefs.setBoolPref(MIGRATED_PREF, true);
  }

  const isEnabled = () => getPref("bool", ENABLED_PREF, true);

  function getOrCreateToast() {
    let toast = document.getElementById(TOAST_ID);
    if (!toast) {
      toast = document.createElement("div");
      toast.id = TOAST_ID;
      document.documentElement.appendChild(toast);
    }
    return toast;
  }

  function showToast(workspace) {
    const rawDuration = parseInt(
      getPref("string", PREF_PREFIX + "duration", String(DEFAULT_DURATION)),
      10
    );
    // A non-numeric value gives NaN, and setTimeout(fn, NaN) fires at once,
    // so the toast would vanish immediately. Fall back to the default.
    const duration =
      Number.isFinite(rawDuration) && rawDuration > 0
        ? rawDuration
        : DEFAULT_DURATION;
    const showIcon = getPref("bool", PREF_PREFIX + "show-icon", true);
    const position = getPref("string", PREF_PREFIX + "position", "bottom");
    const size = getPref("string", PREF_PREFIX + "size", "small");
    const background = getPref("string", PREF_PREFIX + "background", "blur");

    const label = showIcon
      ? `${workspace.icon} ${workspace.name}`
      : workspace.name;

    const toast = getOrCreateToast();
    toast.textContent = label;
    toast.dataset.position = position;
    toast.dataset.size = size;
    toast.dataset.background = background;

    // Restart the timer on rapid switches, so the toast never flickers.
    clearTimeout(hideTimeout);
    toast.classList.add("visible");
    hideTimeout = setTimeout(() => toast.classList.remove("visible"), duration);
  }

  function patchChangeWorkspace() {
    if (gZenWorkspaces[PATCHED_FLAG]) {
      return;
    }
    const current = gZenWorkspaces.changeWorkspace.bind(gZenWorkspaces);
    gZenWorkspaces.changeWorkspace = async function (workspace, ...args) {
      const result = await current(workspace, ...args);
      if (isEnabled()) {
        showToast(workspace);
      }
      return result;
    };
    gZenWorkspaces[PATCHED_FLAG] = true;
  }

  migrateLegacyPrefs();

  (async () => {
    await window.delayedStartupPromise;
    if (typeof gZenWorkspaces === "undefined") {
      console.warn("[Workspace Toast] gZenWorkspaces not found, toast disabled.");
      return;
    }
    await gZenWorkspaces.promiseInitialized;
    patchChangeWorkspace();
  })().catch(console.error);

  window.addEventListener("unload", () => clearTimeout(hideTimeout), {
    once: true,
  });
})();
