// Tutorial tips and the goals list.
// A tip pops up once, the first time its moment comes: a new game, the first visit to a venue,
// a new thing to buy. The game pauses while a tip is open. Seen tips are kept in state.tut.
// The goals list (bottom left) always shows the next few things worth doing.

const fmt = n => '$' + n.toLocaleString('en-US');

export function createTutorial(game, h) {
  const S = game.state;
  S.tut ??= { seen: [], goalsOpen: true };
  const seen = new Set(S.tut.seen);
  const venue = id => h.venues.find(v => v.id === id);
  const opened = id => !!venue(id)?.unlocked;
  const staff = id => S.staff?.[id] || 0;
  const gate = () => game.restaurant?.()?.gate?.() || { step: 99, list: [] };
  let here = null; // the venue you're in, or null on the city map

  // ---------- tips ----------
  const ul = items => `<ul class="how">${items.map(i => `<li>${i}</li>`).join('')}</ul>`;
  const GATE_TIPS = {
    server: ['Your first hire: a Server', `Open the <b>Staff</b> list on the right and hire a <b>Server</b>. Servers take orders, carry plates out and collect the cash, so you don't have to walk every plate yourself.`],
    host: ['Next up: a Host', `A <b>Host</b> greets parties at the door and seats them at a table that fits. Hire one to stop guests waiting at the door.`],
    cook: ['Hire a Cook', `A <b>Cook</b> starts orders at free stations in the kitchen. With a server, a host and a cook, the Cantina nearly runs itself.`],
    table: ['Add a table', `More tables means more guests at once. Add one in the <b>Dining room</b> section.`],
    prep: ['Hire a Prep cook', `A <b>Prep cook</b> makes cooking 30% faster, so plates reach the pass sooner.`],
    booth: ['Add a booth', `<b>Booths</b> seat up to 4, so families and groups can come in. Bigger parties, bigger bills.`],
    done: ['The whole Cantina is open', `Busboys, the mariachi band, upgrades and new menu items are all for sale now. Keep an eye on the <b>Goals</b> list (bottom left) for what to aim for next.`],
  };
  const VENUE_TIPS = {
    restaurant: ['The Cantina', `This is where your city starts. Guests come in, you seat them, take orders, cook, serve and collect the cash.` + ul([
      'The panel on the right shows the day, your pantry, staff, dining room, upgrades and menu.',
      'Every dish uses 1 ingredient: buy more in the <b>Pantry</b> before you run out.',
      'Each venue has its own star rating. Happy guests raise it; long waits lower it.',
      'Your first purchases go in order: server, host, cook, table, prep cook, booth.'])],
    cityhall: ['City Hall', `City Hall runs the city.` + ul([
      '<b>Permits</b>: buy the right to open new venues. Each one needs cash, city reputation and a goal.',
      '<b>Bank</b>: your vault has a cash limit. It rises every time you open a venue.',
      '<b>Job board</b>: hire staff for any venue from one place.',
      '<b>Projects</b>: fund city-wide boosts.'])],
    farm: ['The Farm', `Grow your own ingredients.` + ul([
      'Pick a field, choose a crop and plant it. Water it when it dries out and harvest when it\'s ripe.',
      'Fresh produce makes Cantina dishes sell for more.',
      'Hire the <b>Trucker</b> at the Cantina to drive produce over and cut supplier costs.',
      'Ripe crops left in the field spoil, and that hurts the Farm\'s rating.'])],
    hotel: ['The Hotel', `Rooms earn money every night.` + ul([
      'Check guests in at the front desk, then maids clean rooms after they leave.',
      'If every room is full, new guests go elsewhere: no harm to your rating, but lost money. Add rooms!',
      'You can open the <b>Trattoria</b> from the lobby for ' + fmt(h.trattCost) + '.'])],
    trattoria: ['The Trattoria', `Your second restaurant, next door to the Hotel. It works like the Cantina but serves Italian food and has bigger tables. Hotel guests eat here too.` + ul([
      'Opening it also adds <b>Margaritas</b> to the Cantina\'s menu.',
      'Vines and busts make guests wait longer before they give up.'])],
    busstation: ['The Bus Station', `Coaches bring riders into town.` + ul([
      'Sell tickets at the window and help riders with their bags.',
      'Every rider who arrives is a possible guest: busy coaches send more diners to your restaurants and more guests to your Hotel.',
      'The snack kiosk and more bays make the station more popular.'])],
    parking: ['The Parking Garage', `Cars park and pay when they leave.` + ul([
      'Set the parking fee: too high and drivers go elsewhere.',
      'Broken-down cars block a spot. Hire a <b>Tow truck driver</b> to fix or tow them for you.'])],
    theater: ['The Grand Movie Theater', `Guests buy tickets at the box office, grab snacks, get their ticket checked and wait by their screen. A show can only start once its room is clean.` + ul([
      'Walk to the <b>box office</b> to sell tickets and to a <b>dirty screen</b> to clean it. Hire a janitor early.',
      'Pick films in <b>Rooms</b> and license new ones in <b>Films</b>: hype fades every day.',
      'Open 3 screens and reach 3.5&#9733; to unlock the <b>Grand Hall</b> for premieres.',
    ])],
    aquarium: ['The Aquarium', `A campus of exhibits. Feed the animals, keep the tanks clean and sell tickets. New animals unlock as visitors grow.`],
  };
  const TIPS = [
    { id: 'welcome', when: () => true, title: 'Welcome to City Tycoon', body: `You start with one small Cantina and ${fmt(200)}. Grow it, save up, and open new venues until the whole city is yours.` },
    { id: 'hud', when: () => true, title: 'The top bar', body: ul([
      '<b>Cash</b>: your money. The vault has a limit, shown underneath.',
      '<b>City reputation</b>: the average rating of your venues. Permits need a high enough reputation.',
      '<b>Venues</b>: how many you have opened.',
      '<b>Day</b>: the city\'s clock. Every venue runs on the same day. Press <b>Start day</b> to open.',
      'The speed buttons pause the game or run it 2x or 3x.']) },
    { id: 'goals', when: () => true, title: 'Goals', body: `The <b>Goals</b> list in the bottom left always shows what to do next. Click its title to fold it away.` },
    { id: 'map', when: () => !here, title: 'The city map', body: `Click a venue to go inside. Grey ones are locked: click them to see what they need. <b>City Hall</b> in the middle is where you buy permits.` },
    ...Object.entries(VENUE_TIPS).map(([id, [title, body]]) => ({ id: 'v_' + id, when: () => here === id, title, body })),
    ...Object.entries(GATE_TIPS).map(([id, [title, body]]) => ({ id: 'g_' + id, title, body,
      when: () => { const g = gate(); return here === 'restaurant' && seen.has('v_restaurant') && (id === 'done' ? g.list.length && g.step >= g.list.length : g.list[g.step] === id); } })),
    ...h.venues.filter(v => v.level).map(v => ({ id: 'u_' + v.id, title: `You can open the ${v.name}`,
      body: `You have everything the ${v.name} permit needs. Buy it at <b>City Hall</b> or click its building on the map.`,
      when: () => !v.unlocked && h.canUnlock(v) })),
    { id: 'u_trattoria', title: 'The Trattoria is ready', body: `You can afford the Trattoria. Open it from the Hotel lobby.`, when: () => opened('hotel') && !opened('trattoria') && S.cash >= h.trattCost },
    { id: 'margarita', title: 'New: Margaritas', body: `With the Trattoria open, the Cantina can sell <b>Margaritas</b>. Add them in the Cantina's Menu section: they ride along on bills.`, when: () => opened('trattoria') },
    { id: 'farmfield', title: 'Plant your first field', body: `Your Farm is open but nothing is growing. Go to the Farm and plant a field: fresh produce makes Cantina dishes worth more.`, when: () => opened('farm') && !here && !S.farm?.fields?.some(f => f.crop) && seen.has('v_farm') === false },
    { id: 'vault', title: 'The vault is full', body: `Your cash has hit the vault's limit, so new money is lost. Spend it on staff and upgrades, or open the next venue to raise the limit.`, when: () => S.cash >= h.bankCap() },
  ];

  const box = document.getElementById('tipcard');
  let open = null;
  function show(t) {
    open = t;
    box.innerHTML = `<div class="dc"><div class="dck">Tip</div><h2>${t.title}</h2><div class="tipbody">${t.body}</div><div class="dcfoot"><button class="cta" id="tipok">Got it</button></div></div>`;
    box.hidden = false;
    box.querySelector('#tipok').onclick = () => { box.hidden = true; open = null; checkT = 0.25; };
  }
  function markSeen(id) { seen.add(id); S.tut.seen = [...seen]; game.save(); }
  // some tips only fire once: if a later state already makes them stale, don't show them
  function check() {
    if (open || S.busy || document.getElementById('daycard')?.hidden === false) return;
    for (const t of TIPS) {
      if (seen.has(t.id)) continue;
      let ok = false; try { ok = t.when(); } catch { ok = false; }
      if (ok) { markSeen(t.id); show(t); return; }
    }
  }

  // ---------- goals ----------
  const GOALS = [
    ['Hire a server at the Cantina', () => staff('server') > 0],
    ['Hire a host', () => staff('host') > 0],
    ['Hire a cook', () => staff('cook') > 0],
    ['Add a table', () => (S.tables || 3) > 3],
    ['Hire a prep cook', () => staff('prep') > 0],
    ['Add a booth', () => (S.booths || 0) > 0],
    ['Serve 100 meals', () => S.meals >= 100, () => `${Math.min(S.meals, 100)} / 100`],
    [`Save ${fmt(1000)} and open the Farm`, () => opened('farm'), () => `${fmt(Math.min(S.cash, 1000))} / ${fmt(1000)}`],
    ['Plant a field at the Farm', () => S.farm?.fields?.some(f => f.crop || f.plan)],
    ['Hire the Trucker at the Cantina', () => staff('trucker') > 0],
    ['Serve 500 meals and hire a manager', () => S.meals >= 500 && staff('manager') > 0, () => `${Math.min(S.meals, 500)} / 500 meals`],
    [`Open the Hotel (${fmt(4000)})`, () => opened('hotel')],
    ['Check in your first hotel guest', () => (S.hotel?.total || 0) > 0],
    [`Open the Trattoria from the Hotel lobby (${fmt(h.trattCost)})`, () => opened('trattoria')],
    ['Add Margaritas to the Cantina menu', () => S.recipes?.includes('margarita')],
    ['Check in 50 hotel guests', () => (S.hotel?.total || 0) >= 50, () => `${Math.min(S.hotel?.total || 0, 50)} / 50`],
    [`Open the Bus Station (${fmt(12000)})`, () => opened('busstation')],
    ['Move 150 riders through the Bus Station', () => (S.bus?.riders || 0) >= 150, () => `${Math.min(S.bus?.riders || 0, 150)} / 150`],
    [`Open the Parking Garage (${fmt(12000)})`, () => opened('parking')],
    ['Hire a tow truck driver at the Garage', () => (S.garage?.staff?.tow || 0) > 0],
    ['Reach a 4.0 city reputation', () => S.rep >= 4, () => `${S.rep.toFixed(1)} / 4.0`],
  ];
  const later = () => h.venues.filter(v => v.level && !v.unlocked && !['farm', 'hotel', 'busstation', 'parking'].includes(v.id))
    .sort((a, b) => a.req.money - b.req.money)
    .map(v => [`Open the ${v.name} (${fmt(v.req.money)})`, () => v.unlocked, () => (h.goalMet(v) ? 'goal met' : h.goalText(v))]);
  const goalsEl = document.getElementById('goals');
  let lastHtml = '', doneCount = -1;
  function renderGoals() {
    const all = [...GOALS, ...later()];
    const left = all.filter(([, done]) => { try { return !done(); } catch { return true; } });
    const done = all.length - left.length;
    if (doneCount >= 0 && done > doneCount) { goalsEl.classList.remove('pop'); void goalsEl.offsetWidth; goalsEl.classList.add('pop'); }
    doneCount = done;
    const rows = left.slice(0, 3).map(([text, , prog], i) => `<li class="${i ? '' : 'now'}"><span>${text}</span>${prog ? `<b>${prog()}</b>` : ''}</li>`).join('');
    const html = `<button class="ghead" id="gtoggle"><b>Goals</b><span>${done} done ${S.tut.goalsOpen ? '&#9662;' : '&#9656;'}</span></button>${S.tut.goalsOpen ? `<ol>${rows || '<li class="now"><span>Every goal is done. The city is yours!</span></li>'}</ol>` : ''}`;
    if (html === lastHtml) return;
    lastHtml = html;
    goalsEl.innerHTML = html;
    goalsEl.querySelector('#gtoggle').onclick = () => { S.tut.goalsOpen = !S.tut.goalsOpen; game.save(); renderGoals(); };
  }

  let checkT = 1;
  function tick(dt) {
    checkT -= dt;
    if (checkT > 0) return;
    checkT = 0.5;
    renderGoals();
    check();
  }
  return {
    tick,
    paused: () => !!open,
    entered(id) { here = id; checkT = Math.min(checkT, 0.7); },
    left() { here = null; checkT = Math.min(checkT, 0.9); },
    renderGoals,
  };
}
