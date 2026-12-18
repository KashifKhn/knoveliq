(function initProductionAnalytics() {
  var host = window.location.hostname;
  if (host !== "knoveliq.kashifkhan.dev" && !/(^|\.)vercel\.app$/.test(host)) return;
  window.va = window.va || function () {
    (window.vaq = window.vaq || []).push(arguments);
  };
  if (document.querySelector("script[data-knoveliq-analytics]")) return;
  var script = document.createElement("script");
  script.defer = true;
  script.src = "/_vercel/insights/script.js";
  script.setAttribute("data-knoveliq-analytics", "");
  document.head.appendChild(script);
})();

(function () {
  var STORAGE_KEY = "knoveliq-theme";
  var root = document.documentElement;

  function readStoredTheme() {
    try {
      var value = window.localStorage.getItem(STORAGE_KEY);
      return value === "dark" || value === "light" ? value : null;
    } catch (error) {
      return null;
    }
  }

  function systemTheme() {
    return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }

  function applyTheme(theme, persist) {
    root.dataset.theme = theme;
    if (persist) {
      try {
        window.localStorage.setItem(STORAGE_KEY, theme);
      } catch (error) {
        // Storage can be unavailable in private browsing; the in-page theme still applies.
      }
    }
    syncThemeControls(theme);
  }

  function syncThemeControls(theme) {
    var buttons = document.querySelectorAll("[data-theme-toggle]");
    for (var i = 0; i < buttons.length; i += 1) {
      var button = buttons[i];
      var label = button.querySelector("[data-theme-label]");
      var use = button.querySelector("use");
      var next = theme === "dark" ? "light" : "dark";
      if (label) label.textContent = next === "dark" ? "Aurum Night" : "Ivory Atelier";
      if (use) use.setAttribute("href", next === "dark" ? "/assets/icons.svg#moon" : "/assets/icons.svg#sun");
      button.setAttribute("aria-label", next === "dark" ? "Switch to Aurum Night dark theme" : "Switch to Ivory Atelier light theme");
    }
  }

  var stored = readStoredTheme();
  applyTheme(stored || systemTheme(), false);

  if (window.matchMedia) {
    var query = window.matchMedia("(prefers-color-scheme: dark)");
    var onChange = function (event) {
      if (!readStoredTheme()) applyTheme(event.matches ? "dark" : "light", false);
    };
    if (query.addEventListener) query.addEventListener("change", onChange);
    else if (query.addListener) query.addListener(onChange);
  }

  document.addEventListener("DOMContentLoaded", function () {
    syncThemeControls(root.dataset.theme || "light");

    var themeButtons = document.querySelectorAll("[data-theme-toggle]");
    for (var i = 0; i < themeButtons.length; i += 1) {
      themeButtons[i].addEventListener("click", function () {
        applyTheme(root.dataset.theme === "dark" ? "light" : "dark", true);
      });
    }

    var menuButton = document.querySelector("[data-menu-toggle]");
    var mobileNav = document.getElementById("mobile-nav");
    if (menuButton && mobileNav) {
      var closeMenu = function () {
        mobileNav.hidden = true;
        menuButton.setAttribute("aria-expanded", "false");
        var use = menuButton.querySelector("use");
        if (use) use.setAttribute("href", "/assets/icons.svg#menu");
      };
      menuButton.addEventListener("click", function () {
        var open = mobileNav.hidden;
        mobileNav.hidden = !open;
        menuButton.setAttribute("aria-expanded", open ? "true" : "false");
        var use = menuButton.querySelector("use");
        if (use) use.setAttribute("href", open ? "/assets/icons.svg#close" : "/assets/icons.svg#menu");
      });
      var links = mobileNav.querySelectorAll("a");
      for (var j = 0; j < links.length; j += 1) links[j].addEventListener("click", closeMenu);
      document.addEventListener("keydown", function (event) {
        if (event.key === "Escape") closeMenu();
      });
    }
  });
})();
