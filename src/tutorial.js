// Tips and the goals list.
// Tips come one at a time, each the moment it matters, in a small card at the bottom of the screen
// that never pauses the game. Most point an arrow at what they talk about (a button, a pill in the
// top bar, a party at the door, a building on the map) and close on their own once you've done it.
// Seen tips are kept in state.tut; "Turn off tips" stops them for good.
// The goals list (bottom left) shows the next few things worth doing; click one to go there.

const fmt = n => '$' + n.toLocaleString('en-US');

export function createTutorial(game, h) {
  const S = game.state;
  S.tut ??= { seen: [], goalsOpen: true };
  const seen = new Set(S.tut.seen);
  const venue = id => h.venues.find(v => v.id === id);
  const opened = id => !!venue(id)?.unlocked;
  const staff = id => S.staff?.[id] || 0;
  const gate = () => game.restaurant?.()?.gate?.() || { step: 99, list: [] };
  const rs = () => game.restaurant?.()?.tipState?.() || {};
  const running = () => !!game.dayRunning?.();
  let here = null; // the venue you're in, or null on the city map

  // ---------- tips ----------
  // point: { el: css selector } | { spot: restaurant spot name } | { venue: id on the city map }
  const GATE_TIPS = {
    server: ['Hire a Server', `Servers take orders, carry plates and collect cash, so you don't walk every plate yourself.`, '#rstaff .hire[data-id="server"]'],
    host: ['Hire a Host', `A Host seats parties at a table that fits, so guests stop waiting at the door.`, '#rstaff .hire[data-id="host"]'],
    cook: ['Hire a Cook', `A Cook starts orders at free stations. With a server, host and cook the Cantina nearly runs itself.`, '#rstaff .hire[data-id="cook"]'],
    table: ['Add a table', `More tables, more guests at once.`, '#rtables .hire[data-id="table"]'],
    prep: ['Hire a Prep cook', `Cooking gets 30% faster, so plates reach the pass sooner.`, '#rstaff .hire[data-id="prep"]'],
    booth: ['Add a booth', `Booths seat up to 4: families and groups can come in.`, '#rtables .hire[data-id="booth"]'],
  };
  const VENUE_TIPS = {
    cityhall: ['City Hall', `Buy <b>permits</b> for new venues here. Each needs cash, city reputation and a goal. The <b>Venues</b> tab shows how every venue is doing.`, '#hall'],
    farm: ['The Farm', `Pick a field, choose a crop and plant it. Water it when it dries out and harvest before it spoils. Fresh produce makes Cantina dishes worth more.`, '#fseeds'],
    hotel: ['The Hotel', `Check guests in at the front desk; maids clean rooms after they leave. Full rooms turn guests away, so add rooms.`, '#hstaff'],
    trattoria: ['The Trattoria', `Works like the Cantina, with Italian food and bigger tables. Hotel guests eat here too.`, '#rstaff'],
    busstation: ['The Bus Station', `Sell tickets at the window and load bags. <b>Express buses</b> (Upgrades) run riders straight to your attractions.`, '#bups'],
    parking: ['The Parking Garage', `Set the fee: too high and drivers go elsewhere. The <b>Shuttle driver</b> carries drivers on to your attractions.`, '#gfee'],
    aquarium: ['The Aquarium', `Sell tickets at the round desk, feed the tanks and keep them clean. No seat limit: every extra visitor is extra money.`, '#aqnav'],
    theater: ['The Grand Movie Theater', `Sell tickets at the box office and keep screens clean: a show can only start in a clean room.`, '#throoms'],
  };
  const tip = (id, title, body, when, o = {}) => ({ id, title, body, when, ...o });
  const CORE = [
    tip('start', 'Open your doors', `Press <b>Start day</b> to open the Cantina. Every venue in the city runs on the same day.`,
      () => !running() && S.day <= 1, { point: { el: '#daystart' }, done: running }),
    tip('seat', 'Seat your guests', `A party is waiting at the door. Click them, then click a free table.`,
      () => here === 'restaurant' && running() && rs().queue > 0, { point: { spot: 'queue' }, done: () => !rs().queue }),
    tip('cook', 'Cook the order', `The order went to the kitchen. Click a cooking station to start the dish.`,
      () => here === 'restaurant' && rs().tickets > 0, { point: { spot: 'station' }, done: () => rs().plates > 0 || !rs().tickets }),
    tip('serve', 'Serve the plate', `A dish is ready at the pass. Click it to carry it out to the table.`,
      () => here === 'restaurant' && rs().plates > 0, { point: { spot: 'pass' }, done: () => !rs().plates }),
    tip('cash', 'Collect the cash', `The table has paid. Click it to pick up the money, then clear the plates.`,
      () => here === 'restaurant' && rs().cash > 0, { point: { spot: 'cash' }, done: () => !rs().cash }),
    tip('wash', 'Wash the plates', `Dirty plates stack up by the sink. Click the sink to wash them, or you'll run out.`,
      () => here === 'restaurant' && rs().rack > 0, { point: { spot: 'sink' }, done: () => !rs().rack }),
    tip('pantry', 'Restock the pantry', `Every dish uses 1 ingredient. Buy more here before you run out.`,
      () => here === 'restaurant' && (S.stock ?? 99) <= 12, { point: { el: '#rbuy' }, done: () => (S.stock ?? 0) > 12 }),
    ...Object.entries(GATE_TIPS).map(([id, [title, body, el]]) => tip('g_' + id, title, body,
      () => here === 'restaurant' && seen.has('start') && gate().list[gate().step] === id, { point: { el }, done: () => gate().list[gate().step] !== id })),
    tip('cashpill', 'Your cash', `This is your money. The vault limit sits underneath: open new venues to raise it.`,
      () => S.day >= 2, { point: { el: '#cash' } }),
    tip('reppill', 'City reputation', `The average star rating of your venues. Permits need enough of it.`,
      () => S.day >= 2 && seen.has('cashpill'), { point: { el: '#rep' } }),
    tip('goals', 'Goals', `What to do next. Click a goal to go straight to its venue.`,
      () => S.day >= 2 && seen.has('reppill'), { point: { el: '#goals' } }),
    tip('map', 'The city', `Click a building to go inside. <b>City Hall</b> sells permits for new venues.`,
      () => !here && game.mode?.() === 'city', { point: { venue: 'cityhall' } }),
    tip('hallicon', 'Venue stats', `Click City Hall up here any time to see how every venue is doing.`,
      () => S.day >= 3 && seen.has('goals'), { point: { el: '#hallbtn' } }),
  ];
  const EXTRA = [
    ...Object.entries(VENUE_TIPS).map(([id, [title, body, el]]) => tip('v_' + id, title, body, () => here === id, { point: { el } })),
    ...h.venues.filter(v => v.level).map(v => tip('u_' + v.id, `You can open the ${v.name}`,
      `You have everything its permit needs. Click its building on the map, or buy it at City Hall.`,
      () => !v.unlocked && h.canUnlock(v), { point: { el: '#back', venue: v.id } })),
    tip('u_trattoria', 'The Trattoria is ready', `You can afford the Trattoria. Open it from the Hotel lobby.`, () => opened('hotel') && !opened('trattoria') && S.cash >= h.trattCost),
    tip('margarita', 'New: Margaritas', `Add <b>Margaritas</b> in the Cantina's Menu: they ride along on bills.`, () => opened('trattoria') && here === 'restaurant', { point: { el: '#rmenu' } }),
    tip('vault', 'The vault is full', `New money is lost while the vault is full. Spend it, or open the next venue to raise the limit.`, () => S.cash >= h.bankCap(), { point: { el: '#cash' }, done: () => S.cash < h.bankCap() * 0.9 }),
  ];
  const TIPS = [...CORE, ...EXTRA];

  const box = document.getElementById('tipcard');
  const arrow = document.createElement('div'); arrow.id = 'tiparrow'; arrow.hidden = true; document.body.appendChild(arrow);
  let open = null, hiEl = null, scrolled = false;
  function close() {
    box.hidden = true; open = null; arrow.hidden = true;
    if (hiEl) { hiEl.classList.remove('tiphi'); hiEl = null; }
    checkT = 0.6;
  }
  function show(t) {
    open = t; scrolled = false;
    const core = CORE.indexOf(t);
    const count = core >= 0 ? `Tip ${CORE.filter(x => seen.has(x.id)).length} of ${CORE.length}` : 'Tip';
    box.innerHTML = `<div class="tipdock"><div class="tiptop"><span class="dck">${count}</span><button class="tipx" id="tipoff">Turn off tips</button></div>
      <b class="tiptitle">${t.title}</b><div class="tipbody">${t.body}</div>
      <div class="tipfoot">${t.done ? '<span class="tipwait">Closes when you do it</span>' : ''}<button class="cta" id="tipok">Got it</button></div></div>`;
    box.hidden = false;
    box.querySelector('#tipok').onclick = close;
    box.querySelector('#tipoff').onclick = () => { S.tut.off = true; game.save(); close(); };
  }
  function markSeen(id) { seen.add(id); S.tut.seen = [...seen]; game.save(); }
  function check() {
    if (S.tut.off || open || S.busy || document.getElementById('daycard')?.hidden === false) return;
    for (const t of TIPS) {
      if (seen.has(t.id)) continue;
      let ok = false; try { ok = t.when(); } catch { ok = false; }
      if (ok) { markSeen(t.id); show(t); return; }
    }
  }
  // the arrow: above what the tip points at, below it near the top bar, or to its left in the side panel
  function target(p) {
    if (p.venue && !here) {
      const w = game.venueAt?.(p.venue);
      if (w) { const s = game.project(w); if (s.on) return { x: s.x, y: s.y - 10, side: 'above' }; }
    }
    if (p.spot) {
      const w = here === 'restaurant' ? game.restaurant?.()?.spot?.(p.spot) : null;
      if (!w) return null;
      const s = game.project(w);
      return s.on ? { x: s.x, y: s.y - 10, side: 'above' } : null;
    }
    if (!p.el) return null;
    const el = document.querySelector(p.el);
    if (!el || !el.offsetParent) return null;
    if (hiEl !== el) { hiEl?.classList.remove('tiphi'); hiEl = el; el.classList.add('tiphi'); }
    if (!scrolled) { scrolled = true; el.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' }); }
    const r = el.getBoundingClientRect();
    if (r.width === 0) return null;
    if (r.left > innerWidth * 0.62) return { x: r.left - 8, y: r.top + r.height / 2, side: 'left' };
    if (r.top < 140) return { x: r.left + r.width / 2, y: r.bottom + 8, side: 'below' };
    return { x: r.left + r.width / 2, y: r.top - 8, side: 'above' };
  }
  function placeArrow() {
    if (!open?.point) { arrow.hidden = true; return; }
    let t = null; try { t = target(open.point); } catch { t = null; }
    if (!t) { arrow.hidden = true; return; }
    arrow.hidden = false;
    arrow.className = 'ta-' + t.side;
    arrow.style.left = `${t.x}px`; arrow.style.top = `${t.y}px`;
  }

  // ---------- goals ----------
  // [text, done, progress, where to go]
  const hiredAll = ids => ids.filter(id => staff(id) > 0).length;
  const planted = () => !!S.farm?.fields?.some(f => f.crop || f.plan);
  const GOALS = [
    ['Staff the Cantina: a server, a host and a cook', () => hiredAll(['server', 'host', 'cook']) === 3, () => `${hiredAll(['server', 'host', 'cook'])} / 3`, 'restaurant'],
    ['Add a table and a booth', () => (S.tables || 3) > 3 && (S.booths || 0) > 0, () => `${((S.tables || 3) > 3) + ((S.booths || 0) > 0)} / 2`, 'restaurant'],
    ['Serve 100 meals', () => S.meals >= 100, () => `${Math.min(S.meals, 100)} / 100`, 'restaurant'],
    [`Open the Farm (${fmt(750)})`, () => opened('farm'), () => `${fmt(Math.min(S.cash, 750))} / ${fmt(750)}`, 'farm'],
    ['Plant a field and hire the Trucker', () => planted() && staff('trucker') > 0, () => `${+planted() + (staff('trucker') > 0)} / 2`, 'farm'],
    ['Serve 500 meals and buy Cantina Manager training', () => S.meals >= 500 && staff('manager') > 0, () => `${Math.min(S.meals, 500)} / 500`, 'restaurant'],
    [`Open the Hotel (${fmt(4000)})`, () => opened('hotel'), null, 'hotel'],
    [`Open the Trattoria from the Hotel lobby (${fmt(h.trattCost)})`, () => opened('trattoria'), null, 'hotel'],
    ['Check in 50 hotel guests', () => (S.hotel?.total || 0) >= 50, () => `${Math.min(S.hotel?.total || 0, 50)} / 50`, 'hotel'],
    [`Open the Aquarium (${fmt(12000)})`, () => opened('aquarium'), null, 'aquarium'],
    ['Decorate the Aquarium entrance hall', () => Object.keys(S.aquarium?.hall || {}).length > 0, null, 'aquarium'],
    ['Welcome 500 Aquarium visitors', () => (S.aquarium?.total || 0) >= 500, () => `${Math.min(S.aquarium?.total || 0, 500)} / 500`, 'aquarium'],
    [`Open the Bus Station (${fmt(15000)})`, () => opened('busstation'), null, 'busstation'],
    ['Run an Aquarium Express bus', () => !!S.bus?.up?.aqbus, null, 'busstation'],
    [`Open the Parking Garage (${fmt(18000)})`, () => opened('parking'), null, 'parking'],
    ['Reach a 4.0 city reputation', () => S.rep >= 4, () => `${S.rep.toFixed(1)} / 4.0`, 'cityhall'],
  ];
  const listed = ['farm', 'hotel', 'busstation', 'parking', 'aquarium'];
  const later = () => h.venues.filter(v => v.level && !v.unlocked && !listed.includes(v.id))
    .sort((a, b) => a.req.money - b.req.money)
    .map(v => [`Open the ${v.name} (${fmt(v.req.money)})`, () => v.unlocked, () => (h.goalMet(v) ? 'goal met' : h.goalText(v)), v.id]);
  const placeName = id => (id === 'restaurant' ? 'Cantina' : venue(id)?.name || id);
  const goalsEl = document.getElementById('goals');
  let lastHtml = '', doneCount = -1;
  function renderGoals() {
    const all = [...GOALS, ...later()];
    const left = all.filter(([, done]) => { try { return !done(); } catch { return true; } });
    const done = all.length - left.length;
    if (doneCount >= 0 && done > doneCount) { goalsEl.classList.remove('pop'); void goalsEl.offsetWidth; goalsEl.classList.add('pop'); }
    doneCount = done;
    const rows = left.slice(0, 3).map(([text, , prog, at], i) => {
      // where to go: the venue itself once it's open, City Hall while it still needs a permit
      const go = opened(at) || at === 'restaurant' || at === 'cityhall' ? at : 'cityhall';
      return `<li class="${i ? '' : 'now'}" data-go="${go}" title="Go to ${placeName(go)}"><span>${text}</span><em class="gat">&#10148; ${placeName(go)}</em>${prog ? `<b>${prog()}</b>` : ''}</li>`;
    }).join('');
    const html = `<button class="ghead" id="gtoggle"><b>Goals</b><span>${done} of ${all.length} done ${S.tut.goalsOpen ? '&#9662;' : '&#9656;'}</span></button>${S.tut.goalsOpen ? `<ol>${rows || '<li class="now"><span>Every goal is done. The city is yours!</span></li>'}</ol>` : ''}`;
    if (html === lastHtml) return;
    lastHtml = html;
    goalsEl.innerHTML = html;
    goalsEl.querySelector('#gtoggle').onclick = () => { S.tut.goalsOpen = !S.tut.goalsOpen; game.save(); renderGoals(); };
    goalsEl.querySelectorAll('[data-go]').forEach(li => li.onclick = () => { if (!S.busy && here !== li.dataset.go) game.goVenue(li.dataset.go); });
  }

  let checkT = 1;
  function tick(dt) {
    placeArrow();
    if (open?.done) { let d = false; try { d = open.done(); } catch { d = false; } if (d) close(); }
    checkT -= dt;
    if (checkT > 0) return;
    checkT = 0.5;
    renderGoals();
    check();
  }
  return {
    tick,
    paused: () => false,
    entered(id) { here = id; if (open?.point?.spot && id !== 'restaurant') close(); checkT = Math.min(checkT, 0.7); },
    left() { here = null; if (open?.point?.spot) close(); checkT = Math.min(checkT, 0.9); },
    renderGoals,
  };
}
