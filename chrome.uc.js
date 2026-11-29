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
  window.addEventListener(
    "unload",
    () => Services.prefs.removeObserver(DISABLE_HOVER_PREF, onDisableHoverChange),
    { once: true }
  );
})();
