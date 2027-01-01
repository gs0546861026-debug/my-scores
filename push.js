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

  function sheet(title, text, code) {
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
      '</div></div>';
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
  }

  function enable() {
    if (!('Notification' in window)) {
      sheet('התראות גולים', 'הדפדפן הזה לא תומך בהתראות.', null);
      return;
    }
    var finish = function (perm) {
      if (perm !== 'granted') {
        sheet('התראות גולים', 'ההתראות חסומות. צריך לאשר אותן בהגדרות האתר (סמל המנעול ליד הכתובת) ואז ללחוץ שוב.', null);
        return;
      }
      navigator.serviceWorker.ready.then(function (reg) {
        return reg.pushManager.getSubscription().then(function (sub) {
          if (sub) return sub;
          return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(VAPID_PUBLIC) });
        });
      }).then(function (sub) {
        sheet('התראות גולים',
          'שלח את הקוד הזה לאינסטינקט. הוא ישמור אותו ומכאן כל גול יקפיץ התראה לטלפון, גם כשהאפליקציה סגורה.',
          JSON.stringify(sub.toJSON ? sub.toJSON() : sub, null, 2));
      }).catch(function (e) {
        sheet('התראות גולים', 'שגיאה בהרשמה: ' + (e && e.message ? e.message : e), null);
      });
    };
    if (Notification.permission === 'granted') { finish('granted'); return; }
    Notification.requestPermission().then(finish, function () { finish('denied'); });
  }

  if (!('serviceWorker' in navigator) || !('PushManager' in window)) return;

  navigator.serviceWorker.register('sw.js').catch(function (e) { console.warn('sw register failed', e); });

  function addButton() {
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
})();
