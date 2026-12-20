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

(function initReleaseData() {
  var VERSION = "[data-release-version]";
  var DOWNLOAD = "[data-release-download]";
  var NOTES = "[data-release-notes]";
  if (!document.querySelector(VERSION) && !document.querySelector(DOWNLOAD) && !document.querySelector(NOTES)) return;

  var dateFormatter = null;
  try {
    dateFormatter = new Intl.DateTimeFormat("en", { year: "numeric", month: "short", day: "numeric", timeZone: "UTC" });
  } catch (error) {
    dateFormatter = null;
  }

  function formatBytes(bytes) {
    if (typeof bytes !== "number" || bytes <= 0) return "Unknown";
    var megabytes = bytes / (1024 * 1024);
    return megabytes.toFixed(1) + " MB";
  }

  function formatDate(value) {
    if (!value) return "Unknown";
    var date = new Date(value);
    if (isNaN(date.getTime())) return "Unknown";
    return dateFormatter ? dateFormatter.format(date) : date.toISOString().slice(0, 10);
  }

  function statusLabel(release) {
    return release.prerelease ? "Pre-release" : "Stable release";
  }

  function each(selector, update) {
    var nodes = document.querySelectorAll(selector);
    for (var i = 0; i < nodes.length; i += 1) update(nodes[i]);
  }

  function safeUrl(value) {
    return typeof value === "string" && /^https:\/\//i.test(value) ? value : null;
  }

  function appendInline(parent, text) {
    var pattern = /\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)|\*\*([^*]+)\*\*|(https?:\/\/[^\s<]+)/g;
    var lastIndex = 0;
    var match;
    while ((match = pattern.exec(text)) !== null) {
      if (match.index > lastIndex) parent.appendChild(document.createTextNode(text.slice(lastIndex, match.index)));
      if (match[2]) {
        var link = document.createElement("a");
        link.href = match[2];
        link.rel = "noopener";
        link.textContent = match[1];
        parent.appendChild(link);
      } else if (match[3]) {
        var strong = document.createElement("strong");
        strong.textContent = match[3];
        parent.appendChild(strong);
      } else if (match[4]) {
        var url = match[4].replace(/[.,;:)]+$/, "");
        var anchor = document.createElement("a");
        anchor.href = url;
        anchor.rel = "noopener";
        anchor.textContent = url;
        parent.appendChild(anchor);
        if (url !== match[4]) parent.appendChild(document.createTextNode(match[4].slice(url.length)));
      }
      lastIndex = pattern.lastIndex;
    }
    if (lastIndex < text.length) parent.appendChild(document.createTextNode(text.slice(lastIndex)));
  }

  function renderNotes(container, notes) {
    var body = document.createElement("div");
    var list = null;
    var lines = (notes || "").split(/\r?\n/);

    for (var i = 0; i < lines.length; i += 1) {
      var line = lines[i].trim();
      if (!line) {
        list = null;
        continue;
      }

      var bullet = /^[-*]\s+(.*)$/.exec(line);
      if (bullet) {
        if (!list) {
          list = document.createElement("ul");
          body.appendChild(list);
        }
        var item = document.createElement("li");
        appendInline(item, bullet[1]);
        list.appendChild(item);
        continue;
      }

      list = null;
      var heading = /^#{1,6}\s+(.*)$/.exec(line);
      var paragraph = document.createElement("p");
      paragraph.className = "release-desc";
      if (heading) {
        var strong = document.createElement("strong");
        appendInline(strong, heading[1]);
        paragraph.appendChild(strong);
      } else {
        appendInline(paragraph, line);
      }
      body.appendChild(paragraph);
    }

    if (body.childNodes.length === 0) {
      var empty = document.createElement("p");
      empty.className = "release-desc";
      empty.textContent = "No release notes were published for this build.";
      body.appendChild(empty);
    }

    container.textContent = "";
    container.appendChild(body);
  }

  function renderChangelog(container, releases) {
    var fragment = document.createDocumentFragment();

    for (var i = 0; i < releases.length; i += 1) {
      var release = releases[i];
      var card = document.createElement("article");
      card.className = "card changelog-card";

      var top = document.createElement("div");
      top.className = "changelog-top";

      var heading = document.createElement("h3");
      heading.textContent = release.version;

      var meta = document.createElement("span");
      meta.className = "mono";
      meta.textContent = statusLabel(release) + " · " + formatDate(release.publishedAt);

      top.appendChild(heading);
      top.appendChild(meta);
      card.appendChild(top);

      var body = document.createElement("div");
      renderNotes(body, release.notes);
      card.appendChild(body);
      fragment.appendChild(card);
    }

    container.textContent = "";
    container.appendChild(fragment);
  }

  function applyReleaseData(data) {
    var latest = data.latest;
    if (!latest || !latest.apk) return;

    each(VERSION, function (node) { node.textContent = latest.version; });
    each("[data-release-status]", function (node) { node.textContent = statusLabel(latest); });
    each("[data-release-size]", function (node) { node.textContent = formatBytes(latest.apk.size); });
    each("[data-release-downloads]", function (node) { node.textContent = String(latest.downloads || 0); });
    each("[data-release-filename]", function (node) { node.textContent = latest.apk.name; });

    each("[data-release-date]", function (node) {
      node.textContent = formatDate(latest.publishedAt);
      if (node.tagName === "TIME" && latest.publishedAt) node.setAttribute("datetime", latest.publishedAt);
    });

    each("[data-release-checksum]", function (node) {
      node.textContent = latest.apk.sha256 || "Not published";
    });

    var downloadUrl = safeUrl(latest.apk.url);
    if (downloadUrl) {
      each(DOWNLOAD, function (node) {
        node.setAttribute("href", downloadUrl);
        node.setAttribute("aria-label", "Download Knoveliq " + latest.version + " signed APK");
      });
    }

    var checksumsUrl = latest.checksums && safeUrl(latest.checksums.url);
    if (checksumsUrl) {
      each("[data-release-checksums]", function (node) { node.setAttribute("href", checksumsUrl); });
    }

    if (data.releasesUrl) {
      each("[data-release-all]", function (node) { node.setAttribute("href", data.releasesUrl); });
    }

    each(NOTES, function (node) { renderChangelog(node, data.releases || [latest]); });
  }

  fetch("/api/releases", { headers: { Accept: "application/json" }, credentials: "same-origin" })
    .then(function (response) { return response.ok ? response.json() : null; })
    .then(function (data) { if (data && data.latest) applyReleaseData(data); })
    .catch(function () {
      // Keep the last published release values already present in the HTML.
    });
})();
