// The money screen: click your cash in the top bar. Where today's money comes from and where it goes, venue by venue,
// with a Total tab. It keeps a running ledger: every change to your cash is booked to the venue that caused it.
const money = n => (n < 0 ? '-$' : '$') + Math.abs(Math.round(n)).toLocaleString('en-US');
const NAMES = { restaurant: 'Cantina', trattoria: 'Trattoria', luxury: 'Steakhouse', farm: 'Farm', animalfarm: 'Animal Farm', hotel: 'Hotel',
  busstation: 'Bus Station', parking: 'Parking Garage', aquarium: 'Aquarium', theater: 'Movie Theater', giftshop: 'General Store', warehouse: 'Food Warehouse', hospital: 'Hospital', factory: 'Industrial Factory', stadium: 'Stadium', mall: 'Shopping Mall', tram: 'City Transit', zoo: 'Zoo', university: 'University', cfootball: 'Football Stadium', cbasket: 'Basketball Arena', airport: 'Airport', cruise: 'Harbor', themepark: 'Theme Park', city: 'City Hall and the map' };
const IDS = ['restaurant', 'trattoria', 'luxury', 'farm', 'animalfarm', 'hotel', 'busstation', 'parking', 'aquarium', 'theater', 'giftshop', 'warehouse', 'hospital', 'factory', 'stadium', 'mall', 'zoo', 'tram', 'university', 'cfootball', 'cbasket', 'airport', 'cruise', 'themepark'];

// what each venue's own day counter says about its money: [label, amount] rows (counts go in the note)
const restLines = s => ({
  in: [...Object.entries(s.dishes || {}).sort((a, b) => b[1].cash - a[1].cash).map(([n, d]) => [`${n} &times;${d.n}`, d.cash]),
    ['Farm-fresh bonus', s.freshCash], ['Extras and drinks with meals', s.addons], ['Bar', s.bar], ['Lounge drinks', s.lounge], ['Tips', s.tips]],
  out: [['Ingredients', s.spent]],
  note: `${s.meals || 0} meals served${s.lost ? `, ${s.lost} part${s.lost === 1 ? 'y' : 'ies'} left upset` : ''}${s.vips ? ` · ${s.vips} VIPs (tips ${money(s.vipTips || 0)})` : ''}`,
});
const LINES = {
  restaurant: restLines, trattoria: restLines, luxury: restLines,
  farm: s => ({ in: [['Market sales', s.sold], ['Hayride', s.hayride]], out: [['Seeds', s.spent]], note: `${s.harvested || 0} crates harvested, ${s.hauled || 0} trucked to the restaurants (they save on ingredients there)` }),
  animalfarm: s => ({ in: [['Products sold (eggs, milk, wool, cuts, feed)', s.sold], ['Petting zoo', s.petting], ['Riding lessons', s.riding], ['Horse shows at the Stadium', s.showPay]], out: [['Feed', s.spent]], note: `${s.collected || 0} collected` }),
  hotel: s => ({ in: [['Room service', s.rs], ['Skyview deck', s.sky], ['Tours', s.tours], ['Tips', s.tips]], out: [],
    note: `${s.checkins || 0} check-ins, ${s.checkouts || 0} check-outs. Rooms are billed at night, so most of the Hotel's money shows up at the end of the day.` }),
  busstation: s => ({ in: [['Tickets', (s.tickets || 0) - (s.snacks || 0)], ['Snacks', s.snacks], ['Tips', s.tips]], out: [], note: `${s.sold || 0} tickets sold, ${s.riders || 0} riders sent to your venues` }),
  parking: s => ({ in: [['Parking fees', s.fees], ['Fines', s.fines], ['Valet tips', s.tips]], out: [], note: `${s.cars || 0} cars parked` }),
  aquarium: s => ({ in: [['Entry tickets', (s.tickets || 0) - (s.exFees || 0)], ...(s.exFees ? [['Exhibit fees', s.exFees]] : []), ['Gift shop and photos', s.merch], ['Shows', s.showMoney]], out: [['Fish and supplies', s.spent]], note: `${s.sold || 0} entries, ${s.visitors || 0} finished the tour` }),
  theater: s => ({ in: [['Tickets', s.tickets], ['Snacks and drinks', s.snacks], ['Fines', s.fines]], out: [], note: `${s.people || 0} moviegoers` }),
  warehouse: s => ({ in: [['Surplus sold wholesale', s.surplus]], out: [['Stock for the restaurants', s.spent]], note: `${s.intake || 0} taken in from the farms, ${s.deliveries || 0} deliveries` }),
  hospital: s => ({ in: [['Walk-ins', s.walk], ['Standard visits', s.std], ['Emergencies', s.er], ['Surgery', s.surg], ['Air-lifts', s.air], ['Prescriptions', s.rx]], out: [], note: `${s.seen || 0} patients seen${s.left ? `, ${s.left} left before being seen` : ''}` }),
  factory: s => ({ in: [['Shipments', s.sales]], out: [['Materials', s.spent], ['Repairs', s.repairs]], note: `${s.made || 0} crates made, ${s.shipped || 0} shipped` }),
  stadium: s => ({ in: [['Tickets', s.tickets], ['Club seats', s.club], ['Suites', s.suites], ['Food', s.food], ['Jerseys', s.store], ['Jumbotron ads', s.ads]], out: [['Booking fees', s.fees], ['Snacks', s.snacks]], note: `${s.fans || 0} fans${s.name ? ` · ${s.name}` : ''}` }),
  mall: s => ({ in: [['Shop rent', s.rent], ['Share of shop sales', s.share], ['Food court', s.food], ['Sushi bar', s.sushi], ['Arcade', s.arcade], ['Playground and parties', (s.play || 0) + (s.party || 0)], ['Kiosks', s.kiosk]], out: [['Food court ingredients', s.foodCost], ['Fish', s.fish], ['Repairs', s.repairs]], note: `${s.people || 0} shoppers, ${s.meals || 0} meals${s.stolen ? `, $${Math.round(s.stolen)} lost to shoplifting` : ''}` }),
  tram: s => ({ in: [['Tram fares', s.tramF], ['Metro fares', s.metroF], ['Newsstand and coffee', s.shop], ['Night service', s.night]], out: [['Repairs', s.repairs]], note: `${s.riders || 0} riders${s.gaveUp ? `, ${s.gaveUp} gave up waiting` : ''}` }),
  university: s => ({ in: [['Tuition', s.tuition], ['Dorm rent', s.rent], ['Dining hall', s.meals], ['Campus store', s.store], ['Events', s.extras]], out: [['Dining hall food', s.food], ['Building upkeep', s.upkeep]], note: `${s.enrolled || 0} enrolled, ${s.graduated || 0} graduated${s.dropped ? `, ${s.dropped} dropped out` : ''}` }),
  cfootball: s => ({ in: [['City fan tickets', s.tickets], ['Student tickets', s.studentT], ['Donor suites', s.donors], ['Donations', s.gift], ['Food', s.food], ['Team store', s.store], ['Video board ads', s.ads], ['TV rights', s.tv], ['Game-day parking', s.parking]], out: [['Booking fees', s.fees], ['Snacks', s.snacks]], note: `${(s.fans || 0).toLocaleString('en-US')} fans${s.name ? ` · ${s.name}` : ''}${s.result ? ` · ${s.result}` : ''}` }),
  cbasket: s => ({ in: [['City fan tickets', s.tickets], ['Student tickets', s.studentT], ['Donor suites', s.donors], ['Donations', s.gift], ['Food', s.food], ['Team store', s.store], ['Video board ads', s.ads], ['TV rights', s.tv], ['Game-day parking', s.parking]], out: [['Booking fees', s.fees], ['Snacks', s.snacks]], note: `${(s.fans || 0).toLocaleString('en-US')} fans${s.name ? ` · ${s.name}` : ''}${s.result ? ` · ${s.result}` : ''}` }),
  zoo: s => ({ in: [['Tickets', s.tickets], ['Food court', s.food], ['Carts and strollers', (s.carts || 0) + (s.strollers || 0)], ['Carousel', s.carousel], ['Zoo train', s.train]], out: [['Feed', s.spent]], note: `${s.visitors || 0} visitors${s.bus ? `, ${s.bus} by bus` : ''}` }),
  airport: s => ({ in: [['Passenger fees', s.fares], ['Airside shops', s.shops], ['Tourist price at your venues', s.touristExtra]], out: [], note: `${s.flights || 0} flights, ${s.flyers || 0} passengers flew out, ${s.tourists || 0} tourists arrived${s.missed ? `, ${s.missed} missed their flight` : ''}` }),
  cruise: s => ({ in: [['Port fees', s.fees], ['Terminal shops', s.shops], ['Ship supplies', s.supplies], ['Container handling', s.handling], ['On-time bonuses', s.bonus], ['Harbor tours', s.tours], ['Tourist price at your venues', s.touristExtra]], out: [['Late-ship penalties', s.penalty]], note: `${s.ships || 0} cruise ships, ${s.pax || 0} passengers sailed, ${s.lifts || 0} boxes lifted${s.missed ? `, ${s.missed} missed their ship` : ''}` }),
  themepark: s => ({ in: [['Day passes', s.pass], ['Fast Pass', s.fastpass], ['Food', s.food], ['Shops and games', s.shops], ['Ride photos', s.photos], ['Lockers', s.lockers], ['Season passes', s.season]], out: [['Food stock', s.spent]], note: `${s.visitors || 0} visitors, ${(s.rides || 0).toLocaleString('en-US')} rides${s.bus ? `, ${s.bus} by bus` : ''}${s.breakdowns ? `, ${s.breakdowns} breakdowns` : ''}` }),
  giftshop: s => ({ in: [['Shop sales', (s.sales || 0) - (s.wrap || 0)], ['Gift wrapping', s.wrap], ['Kiosk sales', s.kiosk]], out: [['Stock orders', s.spent]], note: `${s.orders || 0} orders at the tills` }),
};

export function createMoney(game, api) {
  const S = game.state;
  let led = {}, last = S.cash, closing = false, open = false, tab = 'total', uiT = 0;
  const book = id => (led[id] ||= { in: 0, out: 0, buy: 0 });
  const venueOf = v => IDS.find(id => api.get(id) === v);

  const el = document.createElement('div');
  el.id = 'moneyui'; el.hidden = true;
  document.body.appendChild(el);
  el.addEventListener('pointerdown', e => { if (e.target === el) hide(); });

  function show() {
    const h = api.here();
    tab = IDS.includes(h) && api.get(h) ? h : 'total';
    open = true; el.hidden = false; render();
  }
  function hide() { open = false; el.hidden = true; }
  addEventListener('keydown', e => { if (e.key === 'Escape' && open) { e.stopImmediatePropagation(); hide(); } }, true);

  const owned = () => IDS.filter(id => api.get(id));
  const wagesOf = id => Math.round((api.get(id)?.wages?.() || 0) * (S.city.taxBreak ? 0.85 : 1) * (game.university?.()?.perk?.('math') ? 0.95 : 1));
  const frac = () => { const d = game.dayInfo?.(); return d && (d.phase === 'open' || d.phase === 'closing') ? d.frac : 0; };
  // where the day is heading: today's takings so far, stretched over the whole day, less tonight's wages
  const expect = id => { const f = frac(), b = book(id); return f > 0.08 ? Math.round((b.in - b.out) / Math.min(1, f) - wagesOf(id)) : null; };
  const row = (label, amt, cls = '') => `<div class="mrow ${cls}"><span>${label}</span><b>${money(amt)}</b></div>`;
  const signed = n => n == null ? '<span class="mmut">after 11 am</span>' : `<b class="${n < 0 ? 'neg' : 'pos'}">${n < 0 ? '' : '+'}${money(n)}</b>`;

  function totalTab() {
    const ids = owned(), y = S.city.lastDay;
    let tin = 0, tout = 0, tw = 0, tex = 0;
    const rows = ids.map(id => {
      const b = book(id), w = wagesOf(id), ex = expect(id), yv = y?.v?.find(v => v.id === id);
      tin += b.in; tout += b.out + b.buy; tw += w; tex += ex || 0;
      return `<tr data-tab="${id}"><td><b>${NAMES[id]}</b>${game.complete?.(id) ? ' <span class="mstar" title="Everything bought">&#9733;</span>' : ''}</td><td>${money(b.in)}</td><td>${money(b.out + b.buy)}</td><td>${money(w)}</td><td>${signed(ex)}</td><td>${yv ? signed(yv.net) : '<span class="mmut">-</span>'}</td></tr>`;
    }).join('');
    const c = book('city');
    const top = ids.map(id => [id, book(id).in]).sort((a, b) => b[1] - a[1]).filter(x => x[1] > 0);
    const max = Math.max(1, ...top.map(x => x[1]));
    return `<div class="mgrid">
      <div class="mcard"><h4>Today, the whole city</h4>
        ${row('Money in', tin, 'pos')}${row('Spent running venues and on purchases', tout + c.buy, 'neg')}${row('Wages, paid at closing', tw, 'neg')}
        <div class="mrow big"><span>Expected by the end of the day</span>${signed(frac() > 0.08 ? tex : null)}</div>
        ${S.city.taxBreak ? '<div class="mnote">Tax break: wages are 15% lower.</div>' : ''}
        ${c.buy ? `<div class="mnote">${money(c.buy)} of that was spent at City Hall or on the map (permits, projects).</div>` : ''}</div>
      <div class="mcard"><h4>Who brings in the most today</h4>${top.length ? top.map(([id, v]) => `<div class="mbar"><span>${NAMES[id]}</span><i><b style="width:${(v / max) * 100}%"></b></i><em>${money(v)}</em></div>`).join('') : '<div class="mnote">Nothing yet today.</div>'}</div>
    </div>
    <div class="mcard"><h4>Every venue</h4><table class="mtab"><thead><tr><th>Venue</th><th>In today</th><th>Spent</th><th>Wages</th><th>Expected</th><th>Yesterday</th></tr></thead><tbody>${rows}</tbody></table>
      <div class="mnote">Click a venue for its breakdown. "Expected" is where it's heading by closing, after wages.</div></div>`;
  }

  function venueTab(id) {
    const v = api.get(id), b = book(id), s = v.peek?.() || {}, L = (LINES[id] || (() => ({ in: [], out: [] })))(s);
    const ins = L.in.filter(x => x[1] > 0), outs = L.out.filter(x => x[1] > 0);
    const other = Math.round(b.in - ins.reduce((a, x) => a + x[1], 0));
    if (other > 2) ins.push(['Other income', other]);
    const credit = v.credit?.() || 0;
    const staff = (v.staffList?.() || (v.jobs?.() || []).filter(j => j.n > 0).map(j => ({ name: j.name, n: j.n, wage: j.wage })));
    const w = wagesOf(id), ex = expect(id);
    const mults = [...(v.mults?.() || []), S.city.adDays > 0 && ['City ad campaign', `More visitors for ${S.city.adDays} more day${S.city.adDays > 1 ? 's' : ''}`],
      S.city.festival > 0 && ['City festival', 'More visitors and better tips'], S.city.taxBreak && ['Tax break', 'Wages 15% lower']].filter(Boolean);
    const y = S.city.lastDay?.v?.find(x => x.id === id);
    return `<div class="mgrid">
      <div class="mcard"><h4>${NAMES[id]} today${game.complete?.(id) ? ' <span class="mstar">&#9733; Everything bought</span>' : ''}</h4>
        ${row('Money in', b.in, 'pos')}${row('Running costs', b.out, 'neg')}${b.buy ? row('Hiring and upgrades', b.buy, 'neg') : ''}${row('Wages, paid at closing', w, 'neg')}
        ${credit ? row('Owed to the supplier (paid at closing)', credit, 'neg') : ''}
        <div class="mrow big"><span>Expected by the end of the day</span>${signed(ex)}</div>
        ${L.note ? `<div class="mnote">${L.note}</div>` : ''}</div>
      <div class="mcard"><h4>Where the money comes from</h4>${ins.length ? ins.map(([l, a]) => row(l, a)).join('') : '<div class="mnote">Nothing sold yet today.</div>'}
        ${outs.length ? `<h4 class="msub">What it costs to run</h4>${outs.map(([l, a]) => row(l, a, 'neg')).join('')}` : ''}</div>
    </div>
    <div class="mgrid">
      <div class="mcard"><h4>Staff and wages</h4>${staff.length ? staff.map(p => row(`${p.name}${p.n > 1 ? ` &times;${p.n}` : ''} <span class="mmut">${money(p.wage)} each</span>`, p.wage * p.n * (S.city.taxBreak ? 0.85 : 1), 'neg')).join('') + row('Total per day', w, 'neg tot') : '<div class="mnote">Nobody hired yet.</div>'}</div>
      <div class="mcard"><h4>Money multipliers</h4>${mults.length ? mults.map(([a, b]) => `<div class="mrow"><span>${a}</span><em>${b}</em></div>`).join('') : '<div class="mnote">None yet: upgrades and city projects add them.</div>'}
        ${y ? `<h4 class="msub">Yesterday (day ${S.city.lastDay.day})</h4>${row('In', y.rev)}${row('Costs', y.cost, 'neg')}${row('Wages', y.wages, 'neg')}<div class="mrow big"><span>Left you</span>${signed(y.net)}</div>` : ''}</div>
    </div>`;
  }

  function render() {
    if (!open) return;
    const ids = owned();
    if (tab !== 'total' && !ids.includes(tab)) tab = 'total';
    const nav = `<nav class="mtabs"><button data-tab="total" class="${tab === 'total' ? 'on' : ''}">All venues</button>${ids.map(id => `<button data-tab="${id}" class="${tab === id ? 'on' : ''}">${NAMES[id]}${game.complete?.(id) ? ' <span class="mstar">&#9733;</span>' : ''}</button>`).join('')}</nav>`;
    const d = game.dayInfo?.();
    const html = `<div class="mwrap"><div class="mhead"><div><b>Money</b><span>Day ${S.day} &middot; ${d?.text || ''} &middot; cash ${money(S.cash)}</span></div><button class="mx" aria-label="Close">&times;</button></div>${nav}<div class="mbody">${tab === 'total' ? totalTab() : venueTab(tab)}</div></div>`;
    if (el.dataset.h === html) return;
    const sc = el.querySelector('.mbody')?.scrollTop || 0;
    el.innerHTML = html; el.dataset.h = html;
    el.querySelector('.mbody').scrollTop = sc;
    el.querySelector('.mx').onclick = hide;
    el.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { tab = b.dataset.tab; render(); });
  }

  return {
    show, hide, isOpen: () => open,
    // a change to cash outside any venue's update: something you clicked (hiring, upgrades, permits, selling at the farm)
    outside(here) {
      const d = S.cash - last; last = S.cash;
      if (Math.abs(d) < 0.01) return;
      const id = IDS.includes(here) ? here : 'city';
      if (d < 0) book(id).buy -= d; else book(id).in += d;
    },
    // a venue's own update changed the cash: its takings and running costs
    track(v, d) {
      last += d;
      if (closing) { closing = false; return; } // the night's settling-up (wages, room bills) is in the day card, not today's running totals
      if (Math.abs(d) < 0.01) return;
      const id = venueOf(v); if (!id) return;
      if (d > 0) book(id).in += d; else book(id).out -= d;
    },
    sync() { last = S.cash; },
    closing() { closing = true; },
    reset() { led = {}; last = S.cash; },
    tick(dt) { if (!open) return; uiT -= dt; if (uiT <= 0) { uiT = 0.5; render(); } },
  };
}
