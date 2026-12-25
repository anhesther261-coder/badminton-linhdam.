/* Anonymous page views for public marketing pages only; no form or custom events. */
(function () {
  "use strict";
  var publicPaths = new Set([
    "/", "/index.html", "/giai-dau-2027.html", "/dieu-le-2027.html",
    "/dang-ky.html", "/co-so.html", "/courses.html", "/cua-hang.html"
  ]);
  if (location.hostname !== "badminton-linhdam.vercel.app" ||
      !publicPaths.has(location.pathname) ||
      navigator.globalPrivacyControl === true ||
      navigator.doNotTrack === "1" ||
      window.doNotTrack === "1") return;

  // Do not send a navigation originating from non-public internal paths.
  if (document.referrer) {
    try {
      var ref = new URL(document.referrer);
      if (ref.search || ref.hash) return;
      if (ref.origin === location.origin && !publicPaths.has(ref.pathname)) return;
      if (ref.origin !== location.origin && ref.pathname !== "/") return;
    } catch (_) { return; }
  }

  window.va = window.va || function () {
    (window.vaq = window.vaq || []).push(arguments);
  };
  window.va("beforeSend", function (event) {
    try {
      if (event.type !== "pageview") return null;
      var url = new URL(event.url, location.origin);
      if (url.origin !== location.origin || !publicPaths.has(url.pathname)) return null;
      url.search = "";
      url.hash = "";
      return Object.assign({}, event, { url: url.toString() });
    } catch (_) { return null; }
  });

  var script = document.createElement("script");
  script.src = "/_vercel/insights/script.js";
  script.defer = true;
  script.referrerPolicy = "origin";
  document.head.appendChild(script);
})();
