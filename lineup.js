(() => {
const css = document.createElement("style");
css.textContent = `
.lr{display:grid;grid-template-columns:1fr 1fr;gap:12px;padding:0 10px;border-bottom:1px solid #222}
.lp{display:flex;gap:6px;padding:7px 0;min-width:0;font-size:13px}
.lp.aw{flex-direction:row-reverse;text-align:right}
.lp b{color:#999;font-weight:normal;min-width:18px;text-align:center}
.lp>div{min-width:0;flex:1}
.ic{display:flex;flex-wrap:wrap;gap:5px;font-size:11px;font-weight:bold;align-items:center}
.aw .ic{justify-content:flex-end}
.cd{display:inline-block;width:9px;height:12px;border-radius:2px}
.fl{width:18px;height:12px;object-fit:cover;border-radius:2px;vertical-align:-1px;margin-right:5px}
.ev{display:flex;gap:8px;padding:8px 16px;border-bottom:1px solid #222;font-size:14px}
.ev span:first-child{color:#f5c542;min-width:40px}
.ev small{display:block;color:#888}`;
document.head.appendChild(css);

const yellow = '<i class="cd" style="background:#fc0"></i>';
const red = '<i class="cd" style="background:#e33"></i>';
const type = e => ((e.eventType && (e.eventType.name + " " + (e.eventType.subTypeName || ""))) || e.name || "").toLowerCase();
const min = e => e.gameTimeDisplay || (e.gameTime != null ? Math.floor(e.gameTime) + "'" : "");
const second = e => (e.extraPlayers && e.extraPlayers[0]) || e.assistPlayerId || e.playerOutId || e.secondaryPlayerId || e.relatedPlayerId;

function kind(e) {
  const t = type(e);
  if (/substitut/.test(t)) return "sub";
  if (/second yellow|red/.test(t) && !/scored/.test(t)) return "red";
  if (/yellow/.test(t)) return "yellow";
  if (/penalty/.test(t) && /miss|saved/.test(t)) return "miss";
  if (/goal/.test(t) && !/disallow|cancel|shootout|miss/.test(t)) return "goal";
  return "";
}

function football(gm) {
  const names = {}, marks = {};
  const members = gm.members || [];
  members.forEach(m => { const n = (m.jerseyNumber > 0 ? "#" + m.jerseyNumber + " " : "") + m.name; names[m.id] = n; if (m.athleteId) names[m.athleteId] = n; });
  const key = id => { const m = members.find(x => x.id == id || x.athleteId == id); return m ? m.id : id; };
  const mark = (id, html) => { if (id != null) marks[key(id)] = (marks[key(id)] || "") + "<span>" + html + "</span>"; };
  const teams = [gm.homeCompetitor, gm.awayCompetitor];
  let main = "";

  (gm.events || []).slice().sort((a, b) => (a.gameTime || 0) - (b.gameTime || 0)).forEach(e => {
    const k = kind(e), p = e.playerId, p2 = second(e), m = min(e);
    const tm = teams.find(t => t.id == e.competitorId);
    const own = /own/.test(type(e)), pen = /penalty/.test(type(e));
    if (k === "sub") {
      mark(p, '<span style="color:#2ecc71">▲ ' + m + "</span>");
      mark(p2, '<span style="color:#ff9d3c">▼ ' + m + "</span>");
    }
    if (k === "yellow") mark(p, yellow);
    if (k === "red") mark(p, red);
    if (k === "goal") {
      mark(p, own ? "⚽ OG" : "⚽");
      if (!own && !pen) mark(p2, "👟");
    }
    if (k === "goal" || k === "red" || k === "miss") {
      const icon = k === "red" ? red : k === "miss" ? "❌" : "⚽";
      const note = k === "miss" ? "Penalty missed" : pen ? "Penalty" : own ? "Own goal" :
        (k === "goal" && names[p2] ? "Assist: " + esc(names[p2]) : "");
      main += '<div class="ev"><span>' + m + "</span>" + (tm ? logo(tm) : "") + "<div>" + icon + " " +
        esc(names[p] || "?") + "<small>" + note + "</small></div></div>";
    }
  });

  const lists = teams.map(t => {
    const lu = (t.lineups && t.lineups.members) || [];
    return lu.map(x => Object.assign({}, members.find(m => m.id == x.id), x));
  });
  const flagImg = p => (p && p.nationalId) ? '<img class="fl" src="https://imagecache.365scores.com/image/upload/f_png,w_20,h_20,c_limit/v1/Countries/' + p.nationalId + '" onerror="this.remove()" alt="">' : "";
  const cell = (p, side) => !p ? "<div></div>" :
    '<div class="lp ' + side + '"><b>' + esc(p.jerseyNumber) + "</b><div>" + flagImg(p) + esc(p.shortName || p.name) +
    '<div class="ic">' + (marks[p.id] || "") + "</div></div></div>";
  const block = (title, status) => {
    const [h, a] = lists.map(l => l.filter(p => p.status == status));
    let out = "<h2>" + title + "</h2>";
    for (let i = 0; i < Math.max(h.length, a.length); i++)
      out += '<div class="lr">' + cell(h[i], "") + cell(a[i], "aw") + "</div>";
    return h.length || a.length ? out : "";
  };
  const head = '<div class="lr">' + teams.map((t, i) =>
    '<div class="lp ' + (i ? "aw" : "") + '">' + logo(t) + "<div>" + esc(t.name) + "</div></div>").join("") + "</div>";
  const lineups = block("Starting lineups", 1) + block("Substitutes", 2);

  return {
    main: "<h2>Key events</h2>" + (main || "<p class='note'>Nothing yet.</p>"),
    lineups: lineups ? head + lineups : "<p class='note'>Lineups not published yet.</p>"
  };
}

const original = window.loadLineup;
window.loadLineup = function () {
  const g = CUR;
  if (!g || g._sport !== 1) return original();
  return getJson(API + "game/?" + Q + "&gameId=" + g.id + "&withStats=true").then(j => {
    if (CUR !== g) return;
    const v = football(j.game);
    $("events").innerHTML = v.main;
    $("lineup").innerHTML = v.lineups;
  }).catch(() => { if (CUR === g) $("lineup").innerHTML = "<p class='note'>Could not load the lineups.</p>"; });
};
})();
