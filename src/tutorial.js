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
  const price = id => venue(id)?.req?.money || 0; // the permit's live price, so a goal always says what City Hall charges
  const staff = id => S.staff?.[id] || 0;
  const gate = () => game.restaurant?.()?.gate?.() || { step: 99, list: [] };
  const rs = () => game.restaurant?.()?.tipState?.() || {};
  const running = () => !!game.dayRunning?.();
  let here = null; // the venue you're in, or null on the city map

  // ---------- tips ----------
  // point: { el: css selector } | { spot: restaurant spot name } | { venue: id on the city map }
  // the opening crew: hired before anything else, and guests only come in once all four are on
  const GATE_TIPS = {
    server: ['Hire a Server', `Your staff run the Cantina. Start your opening crew with a Server: they take orders, carry plates and collect cash.`, '#rstaff .hire[data-id="server"]'],
    host: ['Hire a Host', `A Host seats parties at a table that fits.`, '#rstaff .hire[data-id="host"]'],
    cook: ['Hire a Cook', `A Cook makes every order at the stations.`, '#rstaff .hire[data-id="cook"]'],
    busboy: ['Hire a Busboy', `The last of your opening crew: a Busboy clears tables and washes dishes. Guests come in once all four are hired.`, '#rstaff .hire[data-id="busboy"]'],
  };
  const VENUE_TIPS = {
    cityhall: ['City Hall', `Buy <b>permits</b> for new venues here. Each needs cash, city reputation and a goal. The <b>Venues</b> tab shows how every venue is doing.`, '#hall'],
    farm: ['The Farm', `Hire a farmhand first, then click a field and choose its crop. Farmhands plant, water and harvest; the truck carries produce to the Cantina, where fresh dishes sell for more.`, '#fseeds'],
    animalfarm: ['The Animal Farm', `Hire your opening crew first: an animal keeper and a collector. Keepers fill the troughs, collectors sell eggs (and later milk, wool and truffles) at the cooler. Buy more animals in the Pens tab.`, '#afstaff'],
    hotel: ['The Hotel', `Hire your opening crew first: a receptionist, a maid and a laundry attendant. Guests check in once they are on. Full rooms turn guests away, so add rooms.`, '#hstaff'],
    luxury: ['The Steakhouse', `Three courses: starter, main and dessert. Open with a waiter, a maître d', a grill chef and a busser. Half booths seat celebrations of 5, the banquet tables parties of 8. Waiting parties sit in the lounge. Later: the <b>VIP section</b> (with a security guard), dry-aging and a valet stand in Upgrades.`, '#rstaff'],
    giftshop: ['The General Store', `Hire a cashier and a stocker to open. Every venue you own unlocks a souvenir: order stock in the <b>Products</b> tab, click a shelf to change what it sells. <b>Kiosks</b> sell in your other venues.`, '#gsstaff'],
    trattoria: ['The Trattoria', `Works like the Cantina: hire a waiter, a maître d', a cook and a busboy first, then guests come in. Hotel guests eat here too.`, '#rstaff'],
    busstation: ['The Bus Station', `Hire a ticket agent to open the station. <b>Express buses</b> (Upgrades) run riders straight to your attractions.`, '#bups'],
    parking: ['The Parking Garage', `Hire a toll booth cashier to open, then set the fee: too high and drivers go elsewhere. The <b>Shuttle driver</b> carries drivers on to your attractions.`, '#gfee'],
    aquarium: ['The Aquarium', `Opening takes three steps: hire a <b>ticket clerk</b> and a <b>food buyer</b> (Staff, below), then hire an <b>Aquarist</b> for the Reef gallery, then press <b>Start day</b>. Tips walk you through each one.`, '#aqstaff'],
    theater: ['The Grand Movie Theater', `Hire a box office clerk, an usher and a janitor to open. A show can only start in a clean room.`, '#throoms'],
  };
  const tip = (id, title, body, when, o = {}) => ({ id, title, body, when, ...o });
  // the Aquarium, step by step: opening crew, a keeper for the first tank, more species, then open the doors
  const AQ = () => S.aquarium || {};
  const aqCrew = () => (AQ().staff?.clerk || 0) > 0 && (AQ().staff?.buyer || 0) > 0;
  const aqKeeper = () => !!AQ().wing?.reef?.aquarist;
  const AQ_TIPS = [
    tip('aq_crew', 'Aquarium: hire the opening crew', `Hire a <b>Ticket clerk</b> (sells tickets at the door) and a <b>Food buyer</b> (orders fish food for the tanks). Visitors only come in once both are on.`,
      () => here === 'aquarium' && !aqCrew(), { point: { el: '#aqstaff' }, done: aqCrew }),
    tip('aq_keeper', 'Aquarium: staff the Reef gallery', `Every exhibit needs its own keepers. Click <b>Reef gallery</b> above, then hire an <b>Aquarist</b> under Wing staff: they feed the tank and keep it clean.`,
      () => here === 'aquarium' && aqCrew() && !aqKeeper(), { point: { el: '#aqnav [data-go="reef"]' }, done: aqKeeper }),
    tip('aq_species', 'Aquarium: fill the tank', `In the Reef gallery's <b>Collection book</b>, buy more species. Each one draws more visitors. Locked species show what they need.`,
      () => here === 'aquarium' && aqKeeper() && Object.keys(AQ().sp || {}).length < 3, { point: { el: '#aqroom' } }),
    tip('aq_open', 'Aquarium: open the doors', `Your Aquarium is ready. Press <b>Start day</b> and visitors start buying tickets. Later, open more exhibits from the <b>Map</b> chip: each one brings more visitors and room for more.`,
      () => here === 'aquarium' && aqCrew() && aqKeeper() && !running(), { point: { el: '#daystart' }, done: running }),
  ];
  // the newer venues: a first-visit tip from the venue's own opening instructions
  const NEW_TIPS = Object.entries(h.hello || {}).map(([id, text]) => tip('v_' + id, venue(id)?.name || id, text.replace(/^[^!]*!\s*/, '') + ' Each venue\'s <b>Who does what</b> or Staff card shows who is missing.', () => here === id));
  const CORE = [
    tip('start', 'Open your doors', `Your crew is ready. Press <b>Start day</b> to open the Cantina. Every venue in the city runs on the same day.`,
      () => !running() && S.day <= 1 && gate().step >= gate().list.length, { point: { el: '#daystart' }, done: running }),
    ...Object.entries(GATE_TIPS).map(([id, [title, body, el]]) => tip('g_' + id, title, body,
      () => here === 'restaurant' && gate().list[gate().step] === id, { point: { el }, done: () => gate().list[gate().step] !== id })),
    tip('cashpill', 'Your cash', `This is your money. The vault limit sits underneath: open new venues to raise it.`,
      () => S.day >= 2, { point: { el: '#cash' } }),
    tip('reppill', 'City reputation', `The average star rating of your venues. Permits need enough of it.`,
      () => S.day >= 2 && seen.has('cashpill'), { point: { el: '#rep' } }),
    tip('goals', 'Goals', `What to do next. Open Goals in the top bar, then click a goal to go straight to where it's done.`,
      () => S.day >= 2 && seen.has('reppill'), { point: { el: '#goalbtn' } }),
    tip('map', 'The city', `Click a building to go inside. <b>City Hall</b> sells permits for new venues.`,
      () => !here && game.mode?.() === 'city', { point: { venue: 'cityhall' } }),
    tip('hallicon', 'Your money', `Click your cash up here any time to see where the money comes from and where it goes, venue by venue.`,
      () => S.day >= 3 && seen.has('goals'), { point: { el: '.cashstat' } }),
  ];
  const EXTRA = [
    ...Object.entries(VENUE_TIPS).map(([id, [title, body, el]]) => tip('v_' + id, title, body, () => here === id, { point: { el } })),
    ...AQ_TIPS, ...NEW_TIPS,
    ...h.venues.filter(v => v.level).map(v => tip('u_' + v.id, `You can open the ${v.name}`,
      `You have everything its permit needs. Click its building on the map, or buy it at City Hall.`,
      () => !v.unlocked && h.canUnlock(v), { point: { el: '#back', venue: v.id } })),
    tip('u_animalfarm', 'The Animal Farm is ready', `You can afford the Animal Farm. Open it from the gate at the end of the Farm's lane.`, () => opened('trattoria') && opened('farm') && !opened('animalfarm') && S.cash >= h.afCost),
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
    [`Open the Farm (${fmt(price('farm'))})`, () => opened('farm'), () => `${fmt(Math.min(S.cash, price('farm')))} / ${fmt(price('farm'))}`, 'farm'],
    ['Plant a field and hire the Trucker', () => planted() && staff('trucker') > 0, () => `${+planted() + (staff('trucker') > 0)} / 2`, 'farm'],
    ['Serve 500 meals and hire a Cantina manager', () => S.meals >= 500 && staff('manager') > 0, () => `${Math.min(S.meals, 500)} / 500`, 'restaurant'],
    [`Open the Hotel (${fmt(price('hotel'))})`, () => opened('hotel'), null, 'hotel'],
    [`Open the Trattoria from the Hotel lobby (${fmt(h.trattCost)})`, () => opened('trattoria'), null, 'hotel'],
    [`Open the Animal Farm from the Farm's gate (${fmt(h.afCost)})`, () => opened('animalfarm'), null, 'farm'],
    ['Check in 50 hotel guests', () => (S.hotel?.total || 0) >= 50, () => `${Math.min(S.hotel?.total || 0, 50)} / 50`, 'hotel'],
    [`Open the Aquarium (${fmt(price('aquarium'))})`, () => opened('aquarium'), null, 'aquarium'],
    ['Decorate the Aquarium entrance hall', () => Object.keys(S.aquarium?.hall || {}).length > 0, null, 'aquarium'],
    ['Welcome 500 Aquarium visitors', () => (S.aquarium?.total || 0) >= 500, () => `${Math.min(S.aquarium?.total || 0, 500)} / 500`, 'aquarium'],
    [`Open the Bus Station (${fmt(price('busstation'))})`, () => opened('busstation'), null, 'busstation'],
    ['Run an Aquarium Express bus', () => !!S.bus?.up?.aqbus, null, 'busstation'],
    [`Open the Parking Garage (${fmt(price('parking'))})`, () => opened('parking'), null, 'parking'],
    ['Reach a 4.0 city reputation', () => S.rep >= 4, () => `${S.rep.toFixed(1)} / 4.0`, 'cityhall'],
  ];
  const listed = ['farm', 'hotel', 'busstation', 'parking', 'aquarium'];
  const later = () => h.venues.filter(v => v.level && !v.unlocked && !listed.includes(v.id))
    .sort((a, b) => a.req.money - b.req.money)
    .map(v => [`Open the ${v.name} (${fmt(v.req.money)})`, () => v.unlocked, () => (h.goalMet(v) ? 'Goal met: buy the permit at City Hall' : `First: ${v.req.goal}`), () => h.goalAt?.(v) || 'cityhall']);
  // more unlock goals: decorations, the college venues, farm upgrades, then a gold star for every venue you own
  const decorN = () => Object.values(S.city?.decor || {}).reduce((x, y) => x + (y || 0), 0);
  const EXTRA_GOALS = [
    ['Buy your first City Hall decoration', () => decorN() >= 1, null, 'cityhall'],
    ['Fully staff and equip the Cantina (gold star)', () => game.isComplete?.('restaurant'), null, 'restaurant'],
    ['Buy 5 City Hall decorations', () => decorN() >= 5, () => `${Math.min(decorN(), 5)} / 5`, 'cityhall'],
    ['Buy Organic produce at the Farm', () => !!S.farm?.organic, null, 'farm'],
    ['Open the College Football Stadium from the University', () => opened('cfootball'), null, () => opened('university') ? 'university' : 'cityhall'],
    ['Open the College Basketball Arena from the University', () => opened('cbasket'), null, () => opened('university') ? 'university' : 'cityhall'],
    ['Buy the Night shift at the Farm', () => !!S.farm?.night, null, 'farm'],
    ['Buy the Night shift at the Animal Farm', () => !!S.animalfarm?.night, null, () => opened('animalfarm') ? 'animalfarm' : 'farm'],
    ['Buy 10 City Hall decorations', () => decorN() >= 10, () => `${Math.min(decorN(), 10)} / 10`, 'cityhall'],
  ];
  const stars = () => h.venues.filter(v => v.id !== 'cityhall' && v.id !== 'restaurant' && (v.level || v.counted)).sort((a, b) => (a.level || 99) - (b.level || 99))
    .map(v => [`Complete the ${v.name} (gold star)`, () => v.unlocked && !!game.isComplete?.(v.id), null, () => v.unlocked ? v.id : 'cityhall']);
  const placeName = id => (id === 'restaurant' ? 'Cantina' : venue(id)?.name || id);
  const goalsEl = document.getElementById('goals');
  let lastHtml = '', doneCount = -1;
  function renderGoals() {
    const all = [...GOALS, ...EXTRA_GOALS.slice(0, 2), ...later(), ...EXTRA_GOALS.slice(2), ...stars()];
    const left = all.filter(([, done]) => { try { return !done(); } catch { return true; } });
    const done = all.length - left.length;
    if (doneCount >= 0 && done > doneCount) { const gb = document.getElementById('goalbtn'); gb?.classList.remove('pop'); void gb?.offsetWidth; gb?.classList.add('pop'); }
    doneCount = done;
    const rows = left.slice(0, 5).map(([text, , prog, at0], i) => {
      // where to go: the place the goal is done, or City Hall while it still needs a permit
      const at = typeof at0 === 'function' ? at0() : at0;
      const go = opened(at) || at === 'restaurant' || at === 'cityhall' ? at : 'cityhall';
      return `<li class="${i ? '' : 'now'}" data-go="${go}" title="Go to ${placeName(go)}"><span>${text}</span><em class="gat">&#10148; ${placeName(go)}</em>${prog ? `<b>${prog()}</b>` : ''}</li>`;
    }).join('');
    const gc = document.getElementById('gcount'); if (gc) gc.textContent = `${done} / ${all.length}`;
    const html = `<div class="ahead">Goals <span>${done} of ${all.length} done</span></div><ol>${rows || '<li class="now"><span>Every goal is done. The city is yours!</span></li>'}</ol>`;
    if (html === lastHtml) return;
    lastHtml = html;
    goalsEl.innerHTML = html;
    goalsEl.querySelectorAll('[data-go]').forEach(li => li.onclick = () => { goalsEl.hidden = true; if (!S.busy && here !== li.dataset.go) game.goVenue(li.dataset.go); });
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
