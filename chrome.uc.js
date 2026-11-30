// Ultra Zen Mode — features that need JS instead of CSS.

(() => {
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
  const DISABLE_HOVER_PREF = "mod.ultra-zen-mode.disable-sidebar-hover";
  const ZEN_HOVER_PREF = "zen.view.compact.show-sidebar-and-toolbar-on-hover";

  const isHoverDisabled = () =>
    Services.prefs.getBoolPref(DISABLE_HOVER_PREF, false);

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
  const GROUP_BY_DOMAIN_PREF = "mod.ultra-zen-mode.group-tabs-by-domain";
  const MIN_TABS_PER_FOLDER = 2;

  const isGroupingEnabled = () =>
    Services.prefs.getBoolPref(GROUP_BY_DOMAIN_PREF, false);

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
  const MEDIA_FAB_PREF = "mod.ultra-zen-mode.media-fab";
  const PLAYBACK_CHECK_DELAY_MS = 1000;
  const TAB_LEAVE_DELAY_MS = 500;
  const PAUSE_GRACE_MS = 30000;
  const HTML_NS = "http://www.w3.org/1999/xhtml";

  const isMediaFabEnabled = () =>
    Services.prefs.getBoolPref(MEDIA_FAB_PREF, false);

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
    fab.id = "ultra-zen-media-fab";
    fab.hidden = true;

    const focusButton = document.createElementNS(HTML_NS, "button");
    focusButton.className = "ultra-zen-media-fab-focus";
    const favicon = document.createElementNS(HTML_NS, "img");
    favicon.className = "ultra-zen-media-fab-favicon";
    focusButton.append(favicon);

    const toggleButton = document.createElementNS(HTML_NS, "button");
    toggleButton.className = "ultra-zen-media-fab-toggle";

    const pipButton = document.createElementNS(HTML_NS, "button");
    pipButton.className = "ultra-zen-media-fab-pip";
    pipButton.title = "Picture-in-Picture";

    const closeButton = document.createElementNS(HTML_NS, "button");
    closeButton.className = "ultra-zen-media-fab-close";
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
    media.fab.querySelector(".ultra-zen-media-fab-favicon").src =
      browser.mIconURL || `page-icon:${browser.currentURI.spec}`;
    media.fab.querySelector(".ultra-zen-media-fab-focus").title =
      title || tab?.label || "";
    media.fab.querySelector(".ultra-zen-media-fab-toggle").title =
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
  })().catch(console.error);

  window.addEventListener(
    "unload",
    () => {
      Services.prefs.removeObserver(DISABLE_HOVER_PREF, onDisableHoverChange);
      Services.prefs.removeObserver(GROUP_BY_DOMAIN_PREF, onGroupingChange);
      gBrowser.removeTabsProgressListener(groupingProgressListener);
      Services.prefs.removeObserver(MEDIA_FAB_PREF, onMediaFabPrefChange);
      untrackMedia();
    },
    { once: true }
  );
})();
