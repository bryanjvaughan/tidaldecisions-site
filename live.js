// Live data: availability from the booking spreadsheet (availability.json) and NOAA tides (tides.json).
(() => {
  const MON = ["Jan","Feb","Mar","Apr","May","June","July","Aug","Sept","Oct","Nov","Dec"];
  const MONL = ["January","February","March","April","May","June","July","August","September","October","November","December"];
  const DAY = ["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
  const pd = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
  const iso = (d) => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const money = (n) => (n == null ? "Call" : "$" + Math.round(n).toLocaleString("en-US"));
  const range = (w) => { const a = pd(w.start), b = pd(w.end); return a.getMonth() === b.getMonth() ? `${MON[a.getMonth()]} ${a.getDate()} – ${b.getDate()}` : `${MON[a.getMonth()]} ${a.getDate()} – ${MON[b.getMonth()]} ${b.getDate()}`; };
  const NAMES = { main: "Main House", cottage: "Cozy Cottage" };

  const monthsEl = document.querySelector("#months[data-house]");
  const glanceEl = document.getElementById("glance-grid");
  const availEls = ["main", "cottage"].map((k) => [k, document.getElementById("avail-" + k)]).filter((x) => x[1]);
  if (monthsEl || glanceEl || availEls.length) {
    fetch("availability.json", { cache: "no-store" }).then((r) => r.json()).then((av) => {
      const upd = `Updated ${MON[pd(av.updated).getMonth()]} ${pd(av.updated).getDate()}, ${pd(av.updated).getFullYear()} from our booking records.`;
      if (monthsEl) {
        const weeks = av[monthsEl.dataset.house];
        const groups = [];
        weeks.forEach((w) => { const m = pd(w.start).getMonth(); if (!groups.length || groups[groups.length - 1].m !== m) groups.push({ m, y: pd(w.start).getFullYear(), rows: [] }); groups[groups.length - 1].rows.push(w); });
        monthsEl.innerHTML = groups.map((g) => `<div class="month"><h3>${MONL[g.m]} ${g.y}</h3><table><thead><tr><th scope="col">Week</th><th scope="col">Rate</th><th scope="col">Status</th></tr></thead><tbody>${g.rows.map((w) => { const o = w.status === "open"; return `<tr class="${o ? "is-open" : "is-booked"}"><td>${esc(range(w))}</td><td>${esc(money(w.rate))}</td><td><span class="status status--${o ? "open" : "booked"}">${o ? "Open" : "Booked"}</span></td></tr>`; }).join("")}</tbody></table></div>`).join("");
        const u = document.getElementById("rates-updated"); if (u) u.textContent = upd;
      }
      availEls.forEach(([k, el]) => {
        let last = -1, rows = "";
        for (const w of av[k]) { const m = pd(w.start).getMonth(); if (m !== last) { rows += `<tr class="mo"><td colspan="3">${MONL[m]}</td></tr>`; last = m; }
          const o = w.status === "open"; rows += `<tr class="${o ? "is-open" : "is-booked"}"><td>${esc(range(w))}</td><td class="r">${esc(money(w.rate))}</td><td><span class="pill pill--${o ? "open" : "booked"}">${o ? "Open" : "Booked"}</span></td></tr>`; }
        el.innerHTML = `<table><thead><tr><th scope="col">Week</th><th scope="col">Rate</th><th scope="col">Status</th></tr></thead><tbody>${rows}</tbody></table>`;
      });
      const au = document.getElementById("avail-updated"); if (au) au.textContent = upd;
      if (glanceEl) {
        const months = av.main.map((w, i) => { const m = pd(w.start).getMonth(); return !i || pd(av.main[i - 1].start).getMonth() !== m ? `<span>${MON[m]}</span>` : "<span></span>"; }).join("");
        const row = (k) => `<div class="glance__lab">${NAMES[k]}</div><div class="glance__weeks">${av[k].map((w) => { const o = w.status === "open"; const t = `${NAMES[k]}, ${range(w)}: ${o ? "open, " + money(w.rate) : "booked"}`; return o ? `<a class="wk" href="contact.html" title="${esc(t)}" aria-label="${esc(t)}"></a>` : `<span class="wk" title="${esc(t)}" aria-label="${esc(t)}"></span>`; }).join("")}</div>`;
        glanceEl.innerHTML = `<div></div><div class="glance__months">${months}</div>${row("main")}${row("cottage")}`;
        const n = document.getElementById("glance-updated"); if (n) n.textContent = upd;
      }
    }).catch(() => { if (monthsEl) monthsEl.innerHTML = "<p>Availability couldn't load. Call or email us for open weeks.</p>"; if (glanceEl) glanceEl.innerHTML = "<p>Availability couldn't load. Call or email us for open weeks.</p>"; availEls.forEach(([, el]) => (el.innerHTML = "<p>Availability couldn't load. Call or email us for open weeks.</p>")); });
  }

  const box = document.getElementById("tidebox");
  if (!box) return;
  const svg = document.getElementById("td-svg"), dateIn = document.getElementById("td-date");
  let TD = null;
  const t12 = (hm) => { let [h, m] = hm.split(":").map(Number); const ap = h < 12 ? "am" : "pm"; h = h % 12 || 12; return `${h}:${String(m).padStart(2, "0")} ${ap}`; };
  const pts = (ds) => { const d = pd(ds), out = []; for (const off of [-1, 0, 1]) { const e = TD.days[iso(new Date(d.getFullYear(), d.getMonth(), d.getDate() + off))]; if (e) for (const [t, k, v] of e) { const [h, m] = t.split(":").map(Number); out.push({ x: off * 24 + h + m / 60, v, k, t }); } } return out; };
  const draw = (ds) => {
    const W = svg.clientWidth, H = svg.clientHeight; if (!W || !H) return;
    const p = pts(ds); if (p.length < 2) { svg.innerHTML = ""; return; }
    const lo = Math.min(-2, ...p.map((q) => q.v)), hi = Math.max(13, ...p.map((q) => q.v));
    const L = 14, R = 14, T = 40, B = 30, X = (h) => L + (h / 24) * (W - L - R), Y = (v) => T + ((hi - v) / (hi - lo)) * (H - T - B);
    const val = (h) => { for (let i = 0; i < p.length - 1; i++) { const a = p[i], b = p[i + 1]; if (h >= a.x && h <= b.x) { const f = (h - a.x) / (b.x - a.x); return a.v + ((b.v - a.v) * (1 - Math.cos(Math.PI * f))) / 2; } } return null; };
    let d = ""; for (let i = 0; i <= 240; i++) { const h = i / 10, v = val(h); if (v != null) d += (d ? "L" : "M") + X(h).toFixed(1) + "," + Y(v).toFixed(1); }
    let ticks = ""; for (const h of W < 520 ? [6, 12, 18] : [3, 6, 9, 12, 15, 18, 21]) ticks += `<line x1="${X(h)}" x2="${X(h)}" y1="${T - 10}" y2="${H - B}" stroke="#1d3f6b" stroke-opacity=".12"/><text x="${X(h)}" y="${H - 10}" text-anchor="middle">${h === 12 ? "noon" : (h % 12) + (h < 12 ? "am" : "pm")}</text>`;
    let marks = ""; for (const q of p) { if (q.x < 0 || q.x >= 24) continue; const up = q.k === "H"; marks += `<circle cx="${X(q.x)}" cy="${Y(q.v)}" r="5" fill="${up ? "#1d5fae" : "#57677a"}" stroke="#fff" stroke-width="2"/><text x="${Math.min(Math.max(X(q.x), 40), W - 40)}" y="${up ? Y(q.v) - 12 : Y(q.v) + 22}" text-anchor="middle" style="fill:#0b1a2c;font-weight:600">${esc(t12(q.t))}</text>`; }
    let now = ""; const n = new Date(); if (iso(n) === ds) { const h = n.getHours() + n.getMinutes() / 60, v = val(h); if (v != null) now = `<line x1="${X(h)}" x2="${X(h)}" y1="${T - 16}" y2="${H - B}" stroke="#0b213d" stroke-width="2" stroke-dasharray="4 4"/><text x="${Math.min(X(h) + 6, W - 70)}" y="${T - 20}" style="fill:#0b213d;font-weight:600">now ${v.toFixed(1)} ft</text>`; }
    svg.innerHTML = `<path d="${d}L${X(24)},${H}L${X(0)},${H}Z" fill="#a3c5ea" fill-opacity=".55"/><path d="${d}" fill="none" stroke="#1d5fae" stroke-width="3"/>${ticks}${now}${marks}`;
  };
  const show = (ds) => {
    const keys = Object.keys(TD.days); if (ds < keys[0]) ds = keys[0]; if (ds > keys[keys.length - 1]) ds = keys[keys.length - 1];
    dateIn.value = ds; const d = pd(ds);
    document.getElementById("td-title").textContent = `${DAY[d.getDay()]}, ${MONL[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
    const ev = TD.days[ds] || [];
    document.getElementById("td-list").innerHTML = ev.map(([t, k, v]) => `<div class="tev ${k}"><b>${k === "H" ? "High" : "Low"}</b><span class="t">${esc(t12(t))}</span><span class="v">${v.toFixed(1)} ft</span></div>`).join("") || "<p>No tide data for this date.</p>";
    draw(ds);
    let rows = ""; for (let i = 0; i < 7; i++) { const dd = new Date(d.getFullYear(), d.getMonth(), d.getDate() + i), e = TD.days[iso(dd)]; if (!e) continue;
      rows += `<tr><td>${DAY[dd.getDay()].slice(0, 3)} ${MON[dd.getMonth()]} ${dd.getDate()}</td><td>${e.filter((x) => x[1] === "H").map((x) => t12(x[0])).join(", ")}</td><td>${e.filter((x) => x[1] === "L").map((x) => t12(x[0])).join(", ")}</td></tr>`; }
    document.getElementById("td-week").innerHTML = `<thead><tr><th>Day</th><th>High tides</th><th>Low tides</th></tr></thead><tbody>${rows}</tbody>`;
  };
  const step = (n) => { const d = pd(dateIn.value); show(iso(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n))); };
  document.getElementById("td-prev").addEventListener("click", () => step(-1));
  document.getElementById("td-next").addEventListener("click", () => step(1));
  document.getElementById("td-today").addEventListener("click", () => show(iso(new Date())));
  dateIn.addEventListener("change", () => dateIn.value && show(dateIn.value));
  const ro = new ResizeObserver(() => { if (TD && dateIn.value) draw(dateIn.value); }); ro.observe(svg);
  fetch("tides.json").then((r) => r.json()).then((d) => { TD = d; const k = Object.keys(d.days); dateIn.min = k[0]; dateIn.max = k[k.length - 1];
    document.getElementById("td-src").textContent = `Predictions from NOAA Tides & Currents for ${d.station}, the nearest tide station to our beach, in local time. Available through ${MONL[pd(k[k.length - 1]).getMonth()]} ${pd(k[k.length - 1]).getDate()}, ${pd(k[k.length - 1]).getFullYear()}. Times at our beach can differ by a few minutes.`;
    show(iso(new Date())); }).catch(() => { document.getElementById("td-list").innerHTML = "<p>Tide data couldn't load.</p>"; });
})();

/* Fade the right edge of the menu only while items are scrolled off-screen */
(function(){
  var nav=document.querySelector('.site-header .nav'); if(!nav) return;
  function upd(){ nav.classList.toggle('clip-r', nav.scrollLeft + nav.clientWidth < nav.scrollWidth - 4); nav.classList.toggle('clip-l', nav.scrollLeft > 4); }
  nav.addEventListener('scroll', upd, {passive:true}); window.addEventListener('resize', upd); upd();
  var cur=nav.querySelector('[aria-current="page"]'); if(cur && nav.scrollWidth>nav.clientWidth){ nav.scrollLeft = Math.max(0, cur.offsetLeft - 16); upd(); }
})();
