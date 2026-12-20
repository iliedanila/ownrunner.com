/* OwnRunner website analytics (PostHog Cloud EU via first-party proxy).
   - Default / Declined: zero analytics cookies or browser storage; cookieless
     visits, engaged time, section views, clicks, and Cloudflare edge country.
   - Accepted: full PostHog EU mode with session replays, heatmaps, and
     returning-visitor attribution. */
(function () {
  "use strict";

  var POSTHOG_KEY = "phc_kufZqizPhXTG9mT6zsmchYQ8EV8nb3ebGmTawxoDMjy2";
  var API_HOST = "https://license.ownrunner.com/m";
  var UI_HOST = "https://eu.posthog.com";
  var CONSENT_STORAGE_KEY = "ownrunner_analytics_consent";

  var pagePath = window.location.pathname || "/";
  var resolvedCountry = null;
  var posthogReady = false;
  var consentBarEl = null;

  function readSavedConsent() {
    try {
      var value = window.localStorage.getItem(CONSENT_STORAGE_KEY);
      return value === "granted" || value === "denied" ? value : null;
    } catch (_err) {
      return null;
    }
  }

  function writeSavedConsent(value) {
    try {
      window.localStorage.setItem(CONSENT_STORAGE_KEY, value);
    } catch (_err) {
      // Private browsing / restricted storage: honor choice for current page.
    }
  }

  /* PostHog lightweight loader stub pointing at our first-party EU proxy. */
  function loadPostHogSDK() {
    !(function (t, e) {
      var o, n, p, r;
      if (e.__SV) {
        return;
      }
      window.posthog = e;
      e._i = [];
      e.init = function (i, s, a) {
        function g(target, method) {
          var parts = method.split(".");
          if (parts.length === 2) {
            target = target[parts[0]];
            method = parts[1];
          }
          target[method] = function () {
            target.push([method].concat(Array.prototype.slice.call(arguments, 0)));
          };
        }
        p = t.createElement("script");
        p.type = "text/javascript";
        p.crossOrigin = "anonymous";
        p.async = true;
        p.src = API_HOST + "/static/array.js";
        r = t.getElementsByTagName("script")[0];
        if (r && r.parentNode) {
          r.parentNode.insertBefore(p, r);
        } else {
          t.head.appendChild(p);
        }
        var u = e;
        if (a !== undefined) {
          u = e[a] = [];
        } else {
          a = "posthog";
        }
        u.people = u.people || [];
        u.toString = function (short) {
          var name = "posthog";
          if (a !== "posthog") {
            name += "." + a;
          }
          if (!short) {
            name += " (stub)";
          }
          return name;
        };
        u.people.toString = function () {
          return u.toString(1) + ".people (stub)";
        };
        o =
          "init capture register register_once unregister opt_in_capturing opt_out_capturing has_opted_in_capturing has_opted_out_capturing reset set_config startSessionRecording stopSessionRecording".split(
            " "
          );
        for (n = 0; n < o.length; n++) {
          g(u, o[n]);
        }
        e._i.push([i, s, a]);
      };
      e.__SV = 1;
    })(document, window.posthog || []);

    var savedConsent = readSavedConsent();
    window.posthog.init(POSTHOG_KEY, {
      api_host: API_HOST,
      ui_host: UI_HOST,
      cookieless_mode: "on_reject",
      opt_out_capturing_by_default: true,
      capture_pageview: true,
      capture_pageleave: true,
      autocapture: true,
      enable_heatmaps: true,
      person_profiles: "identified_only",
      loaded: function (ph) {
        posthogReady = true;
        if (resolvedCountry !== null && savedConsent === "granted") {
          ph.register({ country: resolvedCountry, cf_country: resolvedCountry });
        }
      },
    });

    if (savedConsent === "granted") {
      window.posthog.opt_in_capturing();
    } else if (savedConsent === "denied") {
      window.posthog.opt_out_capturing();
    }
  }

  function withCountry(props) {
    var enriched = Object.assign({ page: pagePath }, props || {});
    if (resolvedCountry !== null) {
      enriched.country = resolvedCountry;
      enriched.cf_country = resolvedCountry;
    }
    return enriched;
  }

  function capture(eventName, props) {
    if (!window.posthog || typeof window.posthog.capture !== "function") {
      return;
    }
    window.posthog.capture(eventName, withCountry(props));
  }

  /* Fetch visitor country from Cloudflare edge (in memory only, zero cookies). */
  function fetchEdgeCountry() {
    if (typeof window.fetch !== "function") {
      return;
    }
    window
      .fetch(API_HOST + "/country", {
        method: "GET",
        mode: "cors",
        credentials: "omit",
        cache: "no-store",
      })
      .then(function (res) {
        return res.ok ? res.json() : null;
      })
      .then(function (data) {
        if (data && typeof data.country === "string" && /^[A-Z]{2}$/.test(data.country)) {
          resolvedCountry = data.country;
          if (
            posthogReady &&
            readSavedConsent() === "granted" &&
            window.posthog &&
            typeof window.posthog.register === "function"
          ) {
            window.posthog.register({
              country: resolvedCountry,
              cf_country: resolvedCountry,
            });
          }
          capture("visit_country_resolved", {
            country: resolvedCountry,
            cf_country: resolvedCountry,
          });
        }
      })
      .catch(function () {
        // Never disrupt the page if country lookup fails.
      });
  }

  /* Cookie consent banner matching OwnRunner's Graphite Studio palette. */
  function ensureConsentBanner() {
    if (consentBarEl) {
      return consentBarEl;
    }
    var bar = document.createElement("aside");
    bar.className = "consent-bar";
    bar.setAttribute("role", "dialog");
    bar.setAttribute("aria-label", "Analytics cookies");
    bar.hidden = true;

    bar.innerHTML =
      '<div class="consent-bar__body">' +
      '<p class="consent-bar__text">We use PostHog EU to understand visits, clicks, and downloads. Accept cookies to include session replays and heatmaps, or decline for cookieless metrics only. <a href="privacy.html">Privacy</a></p>' +
      '<div class="consent-bar__actions">' +
      '<button type="button" class="consent-btn consent-btn--decline" data-consent-choice="denied">Decline</button>' +
      '<button type="button" class="consent-btn consent-btn--accept" data-consent-choice="granted">Accept</button>' +
      "</div>" +
      "</div>";

    bar.addEventListener("click", function (event) {
      var btn = event.target.closest("[data-consent-choice]");
      if (!btn) {
        return;
      }
      var choice = btn.getAttribute("data-consent-choice");
      if (choice === "granted") {
        writeSavedConsent("granted");
        if (window.posthog && typeof window.posthog.opt_in_capturing === "function") {
          window.posthog.opt_in_capturing();
          if (resolvedCountry !== null && typeof window.posthog.register === "function") {
            window.posthog.register({
              country: resolvedCountry,
              cf_country: resolvedCountry,
            });
          }
        }
        capture("consent_updated", { status: "accepted" });
      } else {
        writeSavedConsent("denied");
        if (window.posthog && typeof window.posthog.opt_out_capturing === "function") {
          window.posthog.opt_out_capturing();
        }
        capture("consent_updated", { status: "declined" });
      }
      bar.hidden = true;
    });

    document.body.appendChild(bar);
    consentBarEl = bar;
    return bar;
  }

  function initConsentUI() {
    var bar = ensureConsentBanner();
    if (readSavedConsent() === null) {
      bar.hidden = false;
    }

    document.addEventListener("click", function (event) {
      var trigger = event.target.closest("[data-cookie-settings]");
      if (!trigger) {
        return;
      }
      event.preventDefault();
      var banner = ensureConsentBanner();
      banner.hidden = false;
      var firstBtn = banner.querySelector(".consent-btn--accept");
      if (firstBtn) {
        firstBtn.focus();
      }
    });
  }

  /* Active engagement time, max scroll depth, and per-section dwell tracking. */
  function initEngagementAndSectionTracking() {
    var engagedMs = 0;
    var activeSince = document.visibilityState === "visible" ? Date.now() : null;
    var maxScrollPercent = 0;
    var exitFlushed = false;

    var sectionsOrder = [];
    var sectionSeen = Object.create(null);
    var sectionVisibleSince = Object.create(null);
    var sectionDwellMs = Object.create(null);

    function updateScrollDepth() {
      var doc = document.documentElement;
      var scrollTop = window.scrollY || doc.scrollTop || 0;
      var viewport = window.innerHeight || doc.clientHeight || 0;
      var totalHeight = Math.max(doc.scrollHeight || 0, document.body.scrollHeight || 0);
      if (totalHeight <= 0) {
        return;
      }
      var pct = Math.min(100, Math.round(((scrollTop + viewport) / totalHeight) * 100));
      if (pct > maxScrollPercent) {
        maxScrollPercent = pct;
      }
    }

    function pauseTimers(now) {
      if (activeSince !== null) {
        engagedMs += Math.max(0, now - activeSince);
        activeSince = null;
      }
      Object.keys(sectionVisibleSince).forEach(function (name) {
        var started = sectionVisibleSince[name];
        if (started !== null) {
          sectionDwellMs[name] = (sectionDwellMs[name] || 0) + Math.max(0, now - started);
          sectionVisibleSince[name] = null;
        }
      });
    }

    function resumeTimers(now) {
      if (activeSince === null) {
        activeSince = now;
      }
      Object.keys(currentlyIntersecting).forEach(function (name) {
        if (currentlyIntersecting[name] && sectionVisibleSince[name] === null) {
          sectionVisibleSince[name] = now;
        }
      });
    }

    var currentlyIntersecting = Object.create(null);
    var sectionNodes = document.querySelectorAll("section.hero, section[id]");

    if ("IntersectionObserver" in window && sectionNodes.length > 0) {
      var observer = new IntersectionObserver(
        function (entries) {
          var now = Date.now();
          entries.forEach(function (entry) {
            var name = entry.target.id || (entry.target.classList.contains("hero") ? "hero" : "");
            if (!name) {
              return;
            }
            if (entry.isIntersecting) {
              currentlyIntersecting[name] = true;
              if (document.visibilityState === "visible") {
                sectionVisibleSince[name] = now;
              }
              if (!sectionSeen[name]) {
                sectionSeen[name] = true;
                sectionsOrder.push(name);
                capture("section_viewed", {
                  section: name,
                  order_viewed: sectionsOrder.length,
                });
              }
            } else {
              currentlyIntersecting[name] = false;
              if (sectionVisibleSince[name] !== null && sectionVisibleSince[name] !== undefined) {
                sectionDwellMs[name] =
                  (sectionDwellMs[name] || 0) + Math.max(0, now - sectionVisibleSince[name]);
                sectionVisibleSince[name] = null;
              }
            }
          });
        },
        { threshold: 0.25 }
      );
      sectionNodes.forEach(function (node) {
        observer.observe(node);
      });
    }

    function flushEngagement(reason) {
      var now = Date.now();
      pauseTimers(now);
      updateScrollDepth();

      var engagedSeconds = Math.round(engagedMs / 1000);
      var dwellSecondsBySection = {};
      Object.keys(sectionDwellMs).forEach(function (name) {
        var secs = Math.round(sectionDwellMs[name] / 1000);
        if (secs > 0) {
          dwellSecondsBySection[name] = secs;
          capture("section_dwell", {
            section: name,
            dwell_seconds: secs,
          });
        }
      });

      capture("page_engagement", {
        reason: reason,
        engaged_seconds: engagedSeconds,
        max_scroll_percent: maxScrollPercent,
        sections_viewed: sectionsOrder.slice(),
        sections_viewed_count: sectionsOrder.length,
        section_dwell_seconds: dwellSecondsBySection,
      });
    }

    window.addEventListener("scroll", updateScrollDepth, { passive: true });
    updateScrollDepth();

    document.addEventListener("visibilitychange", function () {
      if (document.visibilityState === "hidden") {
        if (!exitFlushed) {
          exitFlushed = true;
          flushEngagement("hidden");
        } else {
          pauseTimers(Date.now());
        }
      } else {
        exitFlushed = false;
        resumeTimers(Date.now());
      }
    });

    window.addEventListener("pagehide", function () {
      if (!exitFlushed) {
        exitFlushed = true;
        flushEngagement("pagehide");
      }
    });
  }

  /* Explicit named events for key buttons, nav links, theme switch, and FAQs. */
  function initClickTracking() {
    document.addEventListener("click", function (event) {
      var tracked = event.target.closest("[data-track]");
      if (!tracked) {
        return;
      }
      var kind = tracked.getAttribute("data-track");
      var source = tracked.getAttribute("data-source") || "unknown";
      var label = (tracked.textContent || "").trim().slice(0, 100);
      var href = tracked.getAttribute("href") || "";

      if (kind === "download") {
        capture("download_clicked", {
          source: source,
          version: tracked.getAttribute("data-version") || "unknown",
          label: label,
        });
      } else if (kind === "buy") {
        capture("buy_clicked", {
          source: source,
          price_eur: 49,
          label: label,
        });
      } else if (kind === "nav") {
        capture("nav_clicked", {
          target: href,
          label: label,
        });
      } else if (kind === "cta") {
        capture("cta_clicked", {
          source: source,
          target: href,
          label: label,
        });
      } else if (kind === "contact") {
        capture("contact_clicked", {
          source: source,
          target: href,
        });
      }
    });

    document.querySelectorAll('input[name="ownrunner-theme"]').forEach(function (input) {
      input.addEventListener("change", function () {
        if (input.checked) {
          capture("theme_toggled", {
            theme: input.id === "theme-dark" ? "dark" : "light",
          });
        }
      });
    });

    document.querySelectorAll(".faq details").forEach(function (details) {
      details.addEventListener("toggle", function () {
        var summary = details.querySelector("summary");
        capture("faq_toggled", {
          question: summary ? summary.textContent.trim().slice(0, 120) : "unknown",
          opened: details.open,
        });
      });
    });
  }

  function boot() {
    loadPostHogSDK();
    fetchEdgeCountry();
    initConsentUI();
    initEngagementAndSectionTracking();
    initClickTracking();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot, { once: true });
  } else {
    boot();
  }
})();
