/* Scores - web push opt-in */
(function () {
  var VAPID_PUBLIC = 'BI90HSlQUAOfTQVL-VsQGx_nGWSTXH5IqCNE3b2aksW675F6PzlRKdFDzlS-Wlk3usfNNgYm17Fpoaxsmupb-qo';

  function b64ToBytes(s) {
    var pad = new Array((4 - (s.length % 4)) % 4 + 1).join('=');
    var raw = atob((s + pad).replace(/-/g, '+').replace(/_/g, '/'));
    var out = new Uint8Array(raw.length);
    for (var i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
    return out;
  }

  var STORE_KEY = 'scores_push_endpoint';

  function storedEndpoint() {
    try { return localStorage.getItem(STORE_KEY); } catch (e) { return null; }
  }
  function storeEndpoint(ep) {
    try { localStorage.setItem(STORE_KEY, ep); } catch (e) {}
  }
  function subJson(sub) {
    var o = sub.toJSON ? sub.toJSON() : JSON.parse(JSON.stringify(sub));
    try {
      if (typeof TEAMS !== 'undefined' && typeof teamOn === 'function') {
        var on = TEAMS.filter(function (t) { return teamOn(t.id); }).map(function (t) { return t.label; });
        if (on.length) o.teams = on;
      }
    } catch (e) {}
    return JSON.stringify(o, null, 2);
  }
  function getSub(reg) {
    return reg.pushManager.getSubscription().then(function (sub) {
      if (sub) return sub;
      return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(VAPID_PUBLIC) });
    });
  }

  function sheet(title, text, code, renew) {
    var old = document.getElementById('pushsheet');
    if (old) old.remove();
    var wrap = document.createElement('div');
    wrap.id = 'pushsheet';
    wrap.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.6);z-index:60;display:flex;align-items:flex-end';
    wrap.innerHTML =
      '<div style="background:#1b1b1b;color:#eee;width:100%;border-radius:14px 14px 0 0;padding:14px 14px calc(14px + env(safe-area-inset-bottom,0px));direction:rtl;text-align:right;font-family:system-ui,sans-serif;box-sizing:border-box">' +
      '<div style="font-size:15px;font-weight:bold;margin-bottom:6px">' + title + '</div>' +
      '<div style="font-size:13px;color:#bbb;line-height:1.45;margin-bottom:10px">' + text + '</div>' +
      (code ? '<textarea id="pushcode" readonly style="width:100%;height:110px;background:#111;color:#8f8;border:1px solid #333;border-radius:8px;font:11px/1.35 monospace;direction:ltr;text-align:left;padding:8px;box-sizing:border-box"></textarea>' : '') +
      '<div style="display:flex;gap:8px;margin-top:10px">' +
      (code ? '<button id="pushcopy" style="flex:1;background:#b00;color:#fff;border:0;border-radius:8px;padding:10px;font-size:14px">העתק</button>' : '') +
      '<button id="pushclose" style="flex:1;background:#333;color:#eee;border:1px solid #555;border-radius:8px;padding:10px;font-size:14px">סגור</button>' +
      '</div>' +
      (renew ? '<div style="text-align:center;margin-top:6px"><button id="pushrenew" style="background:none;border:0;color:#8ab4f8;font-size:13px;text-decoration:underline;padding:6px">צור קוד חדש</button></div>' : '') +
      '</div>';
    document.body.appendChild(wrap);
    document.getElementById('pushclose').onclick = function () { wrap.remove(); };
    wrap.onclick = function (e) { if (e.target === wrap) wrap.remove(); };
    if (code) {
      var ta = document.getElementById('pushcode');
      ta.value = code;
      document.getElementById('pushcopy').onclick = function () {
        var done = function () { document.getElementById('pushcopy').textContent = 'הועתק'; };
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(code).then(done, function () { ta.select(); document.execCommand('copy'); done(); });
        } else {
          ta.select(); document.execCommand('copy'); done();
        }
      };
    }
    if (renew) {
      document.getElementById('pushrenew').onclick = function () { renewSubscription(); };
    }
  }

  function renewSubscription() {
    navigator.serviceWorker.ready.then(function (reg) {
      return reg.pushManager.getSubscription().then(function (sub) {
        return sub ? sub.unsubscribe() : true;
      }).then(function () { return getSub(reg); });
    }).then(function (sub) {
      storeEndpoint(sub.endpoint);
      sheet('התראות גולים', 'נוצר קוד חדש. שלח אותו לאינסטינקט וההתראות יחזרו לעבוד.', subJson(sub), true);
    }).catch(function (e) {
      sheet('התראות גולים', 'שגיאה ביצירת קוד חדש: ' + (e && e.message ? e.message : e), null, false);
    });
  }

  /* permission is still granted but the code the agent holds may be gone: mint one and hand it over */
  function autoHeal() {
    if (!PUSH_OK || !('Notification' in window) || Notification.permission !== 'granted') return;
    navigator.serviceWorker.ready.then(getSub).then(function (sub) {
      if (storedEndpoint() === sub.endpoint) return;
      storeEndpoint(sub.endpoint);
      sheet('התראות גולים',
        'ההרשמה להתראות התחדשה. שלח את הקוד הזה לאינסטינקט שוב כדי שההתראות ימשיכו להגיע.',
        subJson(sub), true);
    }).catch(function () {});
  }

  function enable() {
    if (!('Notification' in window)) {
      sheet('התראות גולים', 'הדפדפן הזה לא תומך בהתראות.', null, false);
      return;
    }
    var finish = function (perm) {
      if (perm !== 'granted') {
        sheet('התראות גולים', 'ההתראות חסומות. צריך לאשר אותן בהגדרות האתר (סמל המנעול ליד הכתובת) ואז ללחוץ שוב.', null, false);
        return;
      }
      navigator.serviceWorker.ready.then(getSub).then(function (sub) {
        storeEndpoint(sub.endpoint);
        sheet('התראות גולים',
          'שלח את הקוד הזה לאינסטינקט. הוא ישמור אותו ומכאן כל גול יקפיץ התראה לטלפון, גם כשהאפליקציה סגורה.',
          subJson(sub), true);
      }).catch(function (e) {
        sheet('התראות גולים', 'שגיאה בהרשמה: ' + (e && e.message ? e.message : e), null, false);
      });
    };
    if (Notification.permission === 'granted') { finish('granted'); return; }
    Notification.requestPermission().then(finish, function () { finish('denied'); });
  }

  var PUSH_OK = ('serviceWorker' in navigator) && ('PushManager' in window);

  if (PUSH_OK) navigator.serviceWorker.register('sw.js').catch(function (e) { console.warn('sw register failed', e); });

  function addButton() {
    if (!PUSH_OK) return;
    var span = document.querySelector('#topbar > span:last-of-type') || document.querySelector('#topbar span:not(#status)');
    if (!span || document.getElementById('pushbtn')) return;
    var btn = document.createElement('button');
    btn.id = 'pushbtn';
    btn.textContent = '🔔';
    btn.title = 'התראות גולים';
    btn.setAttribute('aria-label', 'התראות גולים');
    btn.style.fontSize = '14px';
    btn.style.padding = '5px 9px';
    btn.onclick = enable;
    span.insertBefore(btn, span.firstChild);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', addButton);
  else addButton();

  setTimeout(autoHeal, 1500);

  /* deep link: <app>#match=<gameId> scrolls to that game and highlights it */
  var DL_CSS = '.game.dl{outline:2px solid #ffd400;outline-offset:-2px;animation:dlpulse 1.1s ease-in-out 3}' +
    '@keyframes dlpulse{0%,100%{background:#2b2b2b}50%{background:#4a3a00}}';
  var dlId = null, dlEl = null, dlTimer = null;

  function injectCss() {
    if (document.getElementById('dlcss')) return;
    var st = document.createElement('style');
    st.id = 'dlcss';
    st.textContent = DL_CSS;
    document.head.appendChild(st);
  }

  var lastRefresh = 0;

  /* pull fresh scores as soon as a match link opens or brings the app back to the front */
  function refreshNow() {
    if (typeof loadGames !== 'function') return;
    if (Date.now() - lastRefresh < 10000) return;
    lastRefresh = Date.now();
    try { loadGames().catch(function () {}); } catch (e) {}
  }

  function gameElement(id) {
    var byAttr = document.querySelector('.game[data-gid="' + id + '"]');
    if (byAttr) return byAttr;
    try {
      if (typeof ALL !== 'undefined' && ALL && ALL.length) {
        for (var i = 0; i < ALL.length; i++) {
          if (String(ALL[i].id) === String(id)) {
            return document.querySelector('.game[onclick="openGame(' + ALL[i]._i + ')"]');
          }
        }
      }
    } catch (e) {}
    return null;
  }

  function clearMarks() {
    var els = document.querySelectorAll('.game.dl');
    for (var i = 0; i < els.length; i++) els[i].classList.remove('dl');
    dlEl = null;
    clearTimeout(dlTimer);
  }

  function mark(el) {
    if (!el) return;
    clearMarks();
    dlEl = el;
    el.classList.add('dl');
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    clearTimeout(dlTimer);
    dlTimer = setTimeout(function () { el.classList.remove('dl'); dlEl = null; }, 60000);
  }

  function matchFromHash() {
    var m = /(?:^|[#&])match=([^&]+)/.exec(location.hash || '');
    return m ? decodeURIComponent(m[1]) : null;
  }

  function followLink() {
    var id = matchFromHash();
    if (!id) return;
    clearMarks();
    dlId = id;
    injectCss();
    refreshNow();
    var tries = 0;
    (function attempt() {
      var el = gameElement(dlId);
      if (el) { mark(el); return; }
      if (++tries < 40) setTimeout(attempt, 500);
    })();
  }

  window.addEventListener('hashchange', function () { dlId = null; followLink(); });
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible' && matchFromHash()) refreshNow();
  });
  document.addEventListener('DOMContentLoaded', function () {
    var games = document.getElementById('games');
    if (!games) return;
    new MutationObserver(function () {
      if (!dlId) return;
      var el = gameElement(dlId);
      if (!el) return;
      if (!el.classList.contains('dl')) el.classList.add('dl');
      var r = el.getBoundingClientRect();
      if (r.bottom < 0 || r.top > window.innerHeight) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }).observe(games, { childList: true });
  });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', followLink);
  else followLink();
})();
