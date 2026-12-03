// Home page: pick one of three cities. Resolves with { slot, data } once the player chooses.
import { SLOTS, migrateLegacy, connectCloud, cloudOn, listSlots, deleteSlot } from './saves.js';

const LEVELS = 16; // venues with a level, same count as the HUD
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
          <button class="sgo" data-play="${n}" ${ready ? '' : 'disabled'}>${ICON.plus} New city</button></div>`;
      }
      const venues = (d.unlocked || []).length + 1; // the Cantina is open from the start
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
          <span><i class="dot" style="background:var(--jade)"></i>${venues} / ${LEVELS} venues</span>
          <span><i class="dot" style="background:var(--sky)"></i>${(d.meals || 0).toLocaleString('en-US')} meals</span>
        </div>
        <div class="smeta">${ago(rec.updatedAt)}</div>
        <button class="sgo" data-play="${n}" ${ready ? '' : 'disabled'}>${ICON.play} Continue</button></div>`;
    }
    function render() { grid.innerHTML = SLOTS.map(card).join(''); }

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
      else if (b.dataset.yes) {
        const n = +b.dataset.yes;
        b.disabled = true; b.textContent = 'Deleting…';
        await deleteSlot(n);
        slots[n] = null; confirming = null; render();
      }
    };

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
