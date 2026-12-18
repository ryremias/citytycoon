// Home page: pick one of three cities. Resolves with { slot, data } once the player chooses.
import { SLOTS, migrateLegacy, connectCloud, cloudOn, listSlots, deleteSlot, saveSlot } from './saves.js';
import { CHANGELOG } from './changelog.js';
import { VENUES } from './venues.js';

// Backups: a city as a short text code (and a file), so progress can be kept safe or moved to another browser.
const PREFIX = 'CITYTYCOON1:';
const encode = rec => PREFIX + btoa(unescape(encodeURIComponent(JSON.stringify(rec))));
function decode(text) {
  const t = (text || '').trim().replace(/\s+/g, '');
  const body = t.startsWith(PREFIX) ? t.slice(PREFIX.length) : t;
  try { const rec = JSON.parse(decodeURIComponent(escape(atob(body)))); return rec && rec.data && typeof rec.data === 'object' ? rec : null; } catch { return null; }
}

// the same count as the HUD: every venue with a level, plus the ones opened from another venue
const COUNTED = VENUES.filter(v => v.level || v.counted);
function venueCount(d) {
  const un = new Set(d.unlocked || []);
  return COUNTED.filter(v => v.id === 'restaurant' || un.has(v.id) || d[v.id]?.open).length;
}
// what the city earned on its last full day, all venues together
function lastDay(d) {
  const h = d.city?.hist, last = h?.[h.length - 1];
  return last ? Object.values(last.v || {}).reduce((t, x) => t + (x.net || 0), 0) : null;
}
const money = n => (n < 0 ? '-$' : '$') + Math.abs(Math.round(n)).toLocaleString('en-US');
function ago(t) {
  if (!t) return '';
  const s = (Date.now() - t) / 1000;
  if (s < 60) return 'Played just now';
  if (s < 3600) return `Played ${Math.round(s / 60)} min ago`;
  if (s < 86400) return `Played ${Math.round(s / 3600)} h ago`;
  const d = Math.round(s / 86400);
  return d === 1 ? 'Played yesterday' : `Played ${d} days ago`;
}

const ICON = {
  trash: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/></svg>',
  play: '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15a1 1 0 0 0 1.5.9l12-7.5a1 1 0 0 0 0-1.8l-12-7.5A1 1 0 0 0 7 4.5z"/></svg>',
  plus: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  cloud: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 18h10a4 4 0 0 0 .6-8A6 6 0 0 0 6 9.5 4.3 4.3 0 0 0 7 18z"/></svg>',
  device: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/></svg>',
};

export function chooseSlot() {
  migrateLegacy();
  const root = document.getElementById('home');
  const grid = root.querySelector('.slots');
  const status = root.querySelector('.cloudst');
  let slots = {}, ready = false, confirming = null;

  return new Promise(resolve => {
    function card(n) {
      const rec = slots[n], d = rec?.data;
      if (!d) {
        return `<div class="slot empty"><div class="sk">City ${n}</div>
          <div class="snew">Empty slot</div><div class="smeta">Start fresh with $200 and a small cantina.</div>
          <button class="sgo" data-play="${n}" ${ready ? '' : 'disabled'}>${ICON.plus} New city</button>
          <button class="sbk" data-load="${n}">Load a backup</button></div>`;
      }
      const venues = venueCount(d), earned = lastDay(d);
      if (confirming === n) {
        return `<div class="slot ask"><div class="sk">City ${n}</div>
          <div class="snew">Delete this city?</div><div class="smeta">Day ${d.day || 1} and everything in it will be gone${cloudOn() ? ' on every device' : ''}. This can't be undone.</div>
          <div class="srow2"><button class="sno" data-no>Keep it</button><button class="sdel" data-yes="${n}">Delete</button></div></div>`;
      }
      return `<div class="slot"><div class="sk">City ${n}<button class="strash" data-del="${n}" aria-label="Delete city ${n}" title="Delete">${ICON.trash}</button></div>
        <div class="sday">Day ${d.day || 1}</div>
        <div class="sstats">
          <span><i class="dot" style="background:var(--marigold)"></i>${money(d.cash ?? 0)}</span>
          <span><i class="dot" style="background:var(--coral)"></i>${(d.rep ?? 1).toFixed(1)} rep</span>
          <span><i class="dot" style="background:var(--jade)"></i>${venues} / ${COUNTED.length} venues</span>
          ${earned == null ? '' : `<span><i class="dot" style="background:var(--sky)"></i>${money(earned)} a day</span>`}
        </div>
        <div class="smeta">${ago(rec.updatedAt)}</div>
        <button class="sgo" data-play="${n}" ${ready ? '' : 'disabled'}>${ICON.play} Continue</button>
        <div class="srow2"><button class="sbk" data-backup="${n}">Back up</button><button class="sbk" data-load="${n}">Load a backup</button></div></div>`;
    }
    function render() { grid.innerHTML = SLOTS.map(card).join(''); }
    function modal(html) {
      const m = document.createElement('div');
      m.className = 'bkmodal';
      m.innerHTML = `<div class="bkcard">${html}<div class="bkmsg"></div></div>`;
      root.appendChild(m);
      m.onclick = e => { if (e.target === m || e.target.closest('[data-close]')) m.remove(); };
      return m;
    }
    function backupBox(n) {
      const rec = slots[n];
      if (!rec) return;
      const code = encode(rec), day = rec.data.day || 1;
      const m = modal(`<h3>Back up City ${n}</h3>
        <p>Keep this code somewhere safe (a note or a message to yourself). <b>Load a backup</b> on any slot, in any browser, brings this city back as it is now, on day ${day}.</p>
        <textarea readonly rows="5">${code}</textarea>
        <div class="srow2"><button class="sgo" data-copy>Copy code</button><button class="sbk" data-file>Download file</button><button class="sbk" data-close>Done</button></div>`);
      const ta = m.querySelector('textarea'), msg = m.querySelector('.bkmsg');
      ta.onclick = () => ta.select();
      m.querySelector('[data-copy]').onclick = async () => {
        ta.select();
        let ok = false;
        try { await navigator.clipboard.writeText(code); ok = true; } catch { try { ok = document.execCommand('copy'); } catch {} }
        msg.textContent = ok ? 'Copied. Paste it somewhere safe.' : 'Select the code above and copy it by hand.';
      };
      m.querySelector('[data-file]').onclick = () => {
        try {
          const a = document.createElement('a');
          a.href = URL.createObjectURL(new Blob([code], { type: 'text/plain' }));
          a.download = `city-tycoon-city${n}-day${day}.txt`;
          document.body.appendChild(a); a.click(); a.remove();
          msg.textContent = 'If no file appears, copy the code instead.';
        } catch { msg.textContent = 'Downloads are blocked here: copy the code instead.'; }
      };
    }
    function loadBox(n) {
      const m = modal(`<h3>Load a backup into City ${n}</h3>
        <p>Paste a backup code, or choose a backup file.${slots[n] ? ` <b>This replaces the city in this slot</b> (day ${slots[n].data.day || 1}).` : ''}</p>
        <textarea rows="5" placeholder="CITYTYCOON1:..."></textarea>
        <input type="file" accept=".txt,text/plain">
        <div class="srow2"><button class="sgo" data-ok>Load</button><button class="sbk" data-close>Cancel</button></div>`);
      const ta = m.querySelector('textarea'), msg = m.querySelector('.bkmsg');
      m.querySelector('input').onchange = async e => { const f = e.target.files[0]; if (f) ta.value = await f.text(); };
      m.querySelector('[data-ok]').onclick = () => {
        const rec = decode(ta.value);
        if (!rec) { msg.textContent = 'That is not a City Tycoon backup code.'; return; }
        saveSlot(n, rec.data);
        slots[n] = { data: rec.data, updatedAt: Date.now() };
        m.remove(); confirming = null; render();
      };
    }

    grid.onclick = async e => {
      const b = e.target.closest('button');
      if (!b || b.disabled) return;
      if (b.dataset.play) {
        const n = +b.dataset.play;
        root.classList.add('leaving');
        setTimeout(() => { root.hidden = true; }, 350);
        resolve({ slot: n, data: slots[n]?.data || null });
      } else if (b.dataset.del) { confirming = +b.dataset.del; render(); }
      else if ('no' in b.dataset) { confirming = null; render(); }
      else if (b.dataset.backup) backupBox(+b.dataset.backup);
      else if (b.dataset.load) loadBox(+b.dataset.load);
      else if (b.dataset.yes) {
        const n = +b.dataset.yes;
        b.disabled = true; b.textContent = 'Deleting…';
        await deleteSlot(n);
        slots[n] = null; confirming = null; render();
      }
    };

    // What's new: the changelog, with a badge until the newest version has been read
    const SEEN = 'city-tycoon-news-seen', latest = CHANGELOG[0].v;
    const newsBtn = root.querySelector('.newsbtn');
    const fmtDate = d => new Date(d + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    function drawNewsBtn() {
      let seen = null; try { seen = localStorage.getItem(SEEN); } catch {}
      newsBtn.innerHTML = `What's new &middot; v${latest}${seen !== latest ? ' <span class="nbadge">New</span>' : ''}`;
    }
    if (newsBtn) {
      drawNewsBtn();
      newsBtn.onclick = () => {
        const m = modal(`<h3>What's new in City Tycoon</h3>${CHANGELOG.map((e, i) => `<div class="nv"><div class="nh"><b>v${e.v} &middot; ${e.title}</b>${i ? '' : '<span class="ntag">Latest</span>'}<span>${fmtDate(e.date)}</span></div>
          <ul>${e.items.map(x => `<li>${x}</li>`).join('')}</ul></div>`).join('')}<div class="srow2"><button class="sgo" data-close>Close</button></div>`);
        m.querySelector('.bkcard').classList.add('news');
        try { localStorage.setItem(SEEN, latest); } catch {}
        drawNewsBtn();
      };
    }

    grid.classList.add('intro');
    setTimeout(() => grid.classList.remove('intro'), 700);
    // Show this browser's copies right away, then merge in the cloud copies.
    listSlots().then(s => { slots = s; render(); });
    status.innerHTML = `${ICON.cloud} Checking for cloud saves&hellip;`;
    connectCloud().then(async on => {
      if (on) slots = await listSlots();
      ready = true;
      status.innerHTML = on
        ? `${ICON.cloud} Cloud saves on &middot; your cities follow your Claude account`
        : `${ICON.device} Saved in this browser only`;
      status.classList.toggle('on', on);
      render();
    });
  });
}
