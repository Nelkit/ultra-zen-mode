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
  })().catch(console.error);

  window.addEventListener(
    "unload",
    () => {
      Services.prefs.removeObserver(DISABLE_HOVER_PREF, onDisableHoverChange);
      Services.prefs.removeObserver(GROUP_BY_DOMAIN_PREF, onGroupingChange);
      gBrowser.removeTabsProgressListener(groupingProgressListener);
    },
    { once: true }
  );
})();
