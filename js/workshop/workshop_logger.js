/*
 * ICIDS 2026 Evaluation Workshop: interaction logger for Coming Out Simulator 2014.
 * Coming Out Simulator 2014 is by Nicky Case and is in the public domain (Unlicense / CC0).
 * This file adds logging only. It does not change the story or its text.
 *
 * What it records, per session:
 *   - session code typed in at the start (e.g. G3-I2), never a name
 *   - every set of choices shown, the choice made, the scene it leads to, and how long the choice took
 *   - every line of dialogue shown (speaker + text), so the path can be reconstructed
 *   - the game's own state variables at the end of the run
 * Logs are kept in this browser's localStorage and exported with the "Export log" button.
 * Nothing is sent over the network.
 */
(function () {
  var STORE_KEY = "icids2026_cos_logs";
  var session = null;
  var t0 = null;
  var lastShown = null;

  function now() { return Date.now(); }
  function strip(html) {
    var d = document.createElement("div");
    d.innerHTML = html;
    return (d.textContent || "").trim();
  }
  function loadAll() {
    try { return JSON.parse(localStorage.getItem(STORE_KEY) || "[]"); } catch (e) { return []; }
  }
  function saveAll(all) {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(all)); } catch (e) { /* storage unavailable */ }
  }
  function persist() {
    if (!session) return;
    var all = loadAll().filter(function (s) { return s.session_id !== session.session_id; });
    all.push(session);
    saveAll(all);
  }
  function log(type, data) {
    if (!session) return;
    var ev = { type: type, t_ms: now() - t0, iso: new Date().toISOString(), chapter: chapter };
    for (var k in data) ev[k] = data[k];
    session.events.push(ev);
    persist();
  }
  function sceneOf(cb) {
    return (cb && cb.name) ? cb.name : "(inline)";
  }

  // ---- hooks into the game's own publish/subscribe bus ----
  var chapter = "Menu";
  var CHAPTERS = {
    Start_Jack_1: "1 Jack (texting)", Start_Dinner_1: "2 Dinner: waiting", Start_Dinner_2: "3 Dinner: Mom",
    Start_Dinner_3: "4 Dinner: tutor", Start_Dinner_4: "5 Dinner: confrontation", Start_Dinner_5: "6 Dinner: Dad",
    Start_Jack_2: "7 Jack (aftermath)", Start_Outro: "8 Outro (present day)"
  };
  Object.keys(CHAPTERS).forEach(function (fn) {
    var orig = window[fn];
    if (typeof orig !== "function") return;
    window[fn] = function () {
      // queue the marker so it fires when the chapter actually starts on screen
      queue(function () { chapter = CHAPTERS[fn]; log("chapter", { chapter: chapter }); if (session) showPanel(false); }, 0, true);
      return orig.apply(this, arguments);
    };
  });

  function speakerOf(c) {
    if (!c) return "?";
    var key = c.align + "|" + c.background + "|" + c.sound;
    switch (key) {
      case "left|#FFF|text_mid": return "Nicky (narrator, present)";
      case "right|#333|text_low": return "Player";
      case "right|#79B8FE|text_mid": return "Nicky (past)";
      case "left|#333|text_low": return "Dad";
      case "left|#FFF|text_high": return /Jack/.test(chapter) ? "Jack" : "Mom";
      default: return "?";
    }
  }

  subscribe("say", function (character, message) {
    log("line", { speaker: speakerOf(character), text: strip(message) });
  });

  // minsubpub calls subscribers in reverse order, so this runs before ChooseView builds the
  // buttons. Use one capturing listener on the #choices container instead of per-button listeners.
  var current = null;
  subscribe("choose", function (choices) {
    var labels = Object.keys(choices);
    current = { choices: choices, labels: labels };
    lastShown = now();
    log("choices_shown", { options: labels.map(strip), option_scenes: labels.map(function (l) { return sceneOf(choices[l]); }) });
  });
  document.getElementById("choices").addEventListener("click", function (e) {
    if (!current) return;
    var el = e.target;
    while (el && el.parentNode !== this) el = el.parentNode;
    if (!el) return;
    var label = el.innerHTML;
    if (!(label in current.choices)) return;
    log("choice", {
      chosen: strip(label),
      chosen_index: current.labels.indexOf(label),
      n_options: current.labels.length,
      leads_to: sceneOf(current.choices[label]),
      latency_ms: now() - lastShown
    });
    current = null;
  }, true);

  subscribe("clear", function () { log("scene_clear", {}); });

  // The game skips to the next line when the player clicks the scene while no options are shown.
  window.addEventListener("click", function (e) {
    if (e.target && e.target.closest && e.target.closest("#wl_panel, #wl_overlay")) return;
    if (session && document.getElementById("choices").innerHTML === "" && game.getAttribute("screen") === "game") {
      log("skip", {});
    }
  }, true);

  // End of run: the game switches the screen attribute to "credits".
  var game = document.getElementById("game");
  new MutationObserver(function () {
    if (game.getAttribute("screen") === "credits" && session && !session.ended) {
      session.ended = true;
      session.final_state = JSON.parse(JSON.stringify(window.$ || {}));
      log("end", {});
      showPanel(true);
    }
  }).observe(game, { attributes: true, attributeFilter: ["screen"] });

  // ---- export ----
  function download(name, text, mime) {
    var a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([text], { type: mime }));
    a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
  }
  function csvCell(v) {
    if (v === undefined || v === null) return "";
    v = typeof v === "object" ? JSON.stringify(v) : String(v);
    return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
  }
  function exportAll() {
    var all = loadAll();
    var stamp = new Date().toISOString().replace(/[:.]/g, "-");
    download("cos_logs_" + stamp + ".json", JSON.stringify(all, null, 2), "application/json");
    var cols = ["session_code", "session_id", "run_in_browser", "type", "t_ms", "iso", "chapter", "speaker", "text",
      "options", "chosen", "chosen_index", "n_options", "leads_to", "latency_ms"];
    var rows = [cols.join(",")];
    all.forEach(function (s) {
      s.events.forEach(function (e) {
        rows.push(cols.map(function (c) {
          if (c === "session_code") return csvCell(s.session_code);
          if (c === "session_id") return csvCell(s.session_id);
          if (c === "run_in_browser") return csvCell(s.run_in_browser);
          return csvCell(e[c]);
        }).join(","));
      });
    });
    download("cos_logs_" + stamp + ".csv", rows.join("\n"), "text/csv");
  }

  // ---- small UI: session code at start, export panel at the end ----
  var css = document.createElement("style");
  css.textContent =
    "#wl_overlay{position:fixed;inset:0;background:rgba(0,0,0,.85);z-index:9999;display:flex;align-items:center;justify-content:center;font-family:Arial,sans-serif}" +
    "#wl_box{background:#fff;color:#111;padding:28px 32px;border-radius:10px;max-width:420px;line-height:1.45}" +
    "#wl_box h2{margin:0 0 10px;font-size:20px}#wl_box input{font-size:18px;padding:6px 8px;width:100%;box-sizing:border-box;margin:8px 0 14px}" +
    "#wl_box button,#wl_panel button{font-size:15px;padding:7px 14px;margin-right:8px;cursor:pointer}" +
    "#wl_panel{position:fixed;right:10px;bottom:10px;z-index:9998;background:#fff;border:1px solid #999;border-radius:8px;padding:8px 10px;font:13px Arial,sans-serif;color:#111}" +
    "#social{display:none!important}";
  document.head.appendChild(css);

  function stop(e) { e.stopPropagation(); }

  function showPanel(ended) {
    var p = document.getElementById("wl_panel");
    if (!p) {
      p = document.createElement("div");
      p.id = "wl_panel";
      p.addEventListener("click", stop);
      document.body.appendChild(p);
    }
    p.innerHTML = "";
    var label = document.createElement("span");
    label.textContent = (session ? session.session_code : "") + (ended ? " - run finished " : " - " + chapter + " ");
    var exp = document.createElement("button"); exp.textContent = "Export log"; exp.onclick = exportAll;
    var again = document.createElement("button"); again.textContent = "New run";
    again.onclick = function () { location.reload(); };
    p.appendChild(label); p.appendChild(exp); p.appendChild(again);
  }

  function askCode() {
    var ov = document.createElement("div"); ov.id = "wl_overlay";
    ov.addEventListener("click", stop);
    ov.innerHTML = '<div id="wl_box"><h2>Workshop session code</h2>' +
      '<div>Type the code from your group sheet (for example <b>G3-I2</b>). Do not type your name.</div>' +
      '<input id="wl_code" autocomplete="off" placeholder="G?-I?">' +
      '<button id="wl_go">Start logging</button></div>';
    document.body.appendChild(ov);
    var input = document.getElementById("wl_code");
    function go() {
      var code = (input.value || "").trim().toUpperCase() || "UNLABELLED";
      var prior = loadAll().filter(function (s) { return s.session_code === code; }).length;
      t0 = now();
      session = {
        session_code: code,
        session_id: code + "_" + t0,
        run_in_browser: prior + 1,
        started_iso: new Date(t0).toISOString(),
        user_agent: navigator.userAgent,
        events: []
      };
      persist();
      ov.remove();
      showPanel(false);
      if (startPending && !started) { started = true; origStart(); }
    }
    document.getElementById("wl_go").onclick = go;
    input.addEventListener("keydown", function (e) { if (e.key === "Enter") go(); });
    setTimeout(function () { input.focus(); }, 50);
  }

  // Hold the game's Start() until a session code has been entered, so no lines are missed.
  var origStart = window.Start, startPending = false, started = false;
  window.Start = function () {
    if (session) { started = true; return origStart.apply(this, arguments); }
    startPending = true;
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", askCode);
  else askCode();

  window.WorkshopLogger = { exportAll: exportAll, all: loadAll };
})();
