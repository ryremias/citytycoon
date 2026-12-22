// City Hall: the city's control center. Buy permits, hire from the job board,
// check city reputation and fund city-wide projects.
import { VENUES } from './venues.js';
import { AF_COST } from './animalfarm.js';

const money = n => (n < 0 ? '-$' : '$') + Math.abs(Math.round(n)).toLocaleString('en-US');
const ORDINAL = ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th', '8th'];

// City projects. Timed ones count down at the end of each Cantina day.
export const PROJECTS = [
  { id: 'adDays', name: 'Advertising campaign', cost: 400, days: 3, blurb: '25% more guests at every venue for 3 days' },
  { id: 'festival', name: 'Holiday festival', cost: 900, days: 1, blurb: 'Next day: 50% more guests and 20% bigger tips' },
  { id: 'taxBreak', name: 'Small-business tax break', cost: 2500, blurb: 'Staff wages cost 15% less, for good' },
];

export function createCityHall(game, api) {
  const S = game.state;
  S.city ||= {};
  const $ = id => document.getElementById(id);
  let tab = 'permits';
  let note = '', noteT = 0;
  const say = msg => { note = msg; noteT = 3; render(); };

  function stars(r) {
    const full = Math.round(r * 2) / 2;
    let h = '';
    for (let i = 1; i <= 5; i++) h += `<i class="${full >= i ? 'on' : full >= i - 0.5 ? 'half' : ''}"></i>`;
    return `<span class="stars" aria-label="${r.toFixed(1)} of 5 stars">${h}</span>`;
  }

  function permits() {
    const open = VENUES.filter(v => v.level && v.unlocked);
    const locked = VENUES.filter(v => v.level && !v.unlocked).sort((a, b) => a.level - b.level);
    const next = locked.slice(0, 4);
    const row = v => {
      const r = v.req;
      const checks = [
        [S.cash >= r.money, money(r.money)],
        [S.rep >= r.rep, `City rep ${r.rep.toFixed(1)}★`],
        [api.goalMet(v), r.goal],
        ...(r.after ? [[!!VENUES.find(x => x.id === r.after)?.unlocked, `Needs the ${VENUES.find(x => x.id === r.after).name}`]] : []),
      ];
      const btn = `<button class="hire" data-permit="${v.id}" ${api.canUnlock(v) ? '' : 'disabled'}>Buy</button>`;
      return `<div class="srow"><div class="grow"><b>${v.name}</b> <span class="cnt">Lv ${v.level}</span>
        <div class="checks">${checks.map(([ok, t]) => `<span class="${ok ? 'ok' : ''}">${t}</span>`).join('')}</div>
        ${r.meals || r.manager || r.track || r.own ? `<div class="sub">${api.goalText(v)}</div>` : ''}</div>${btn}</div>`;
    };
    const afRow = VENUES.find(x => x.id === 'farm')?.unlocked && !S.animalfarm?.open ? `<div class="srow"><div class="grow"><b>Animal Farm</b> <span class="cnt">With the Farm</span>
        <div class="sub">Hens, cows, sheep and pigs next to the Farm &middot; ${money(AF_COST)}</div></div><button class="hire" data-af ${S.cash < AF_COST ? 'disabled' : ''}>Buy</button></div>` : '';
    return `<section class="rcard frost"><h4>Next permits</h4>${afRow}${next.map(row).join('') || '<div class="sub">Every permit is bought.</div>'}
      ${locked.length > next.length ? `<div class="rsub">${locked.length - next.length} more venues after these</div>` : ''}</section>
      <section class="rcard frost"><h4>Open venues</h4>
      ${VENUES.filter(v => v.unlocked && (v.level || v.counted)).map(v => `<div class="srow"><div class="grow"><b>${v.id === 'restaurant' ? 'Cantina' : v.name}</b><div class="sub">${OPEN_NOTE[v.id] || 'A landmark on the map: it adds to the city but has no floor of its own yet'}</div></div><span class="hired">Open</span></div>`).join('')}
      </section>`;
  }

  // what each open venue is about, in a line
  const OPEN_NOTE = { restaurant: 'Mexican food: seat, cook, serve, wash', trattoria: 'Italian dining off the hotel lobby, with a cocktail bar', luxury: 'Black-and-gold steakhouse: three courses and an island bar', animalfarm: 'Hens, cows, sheep and pigs, through the Farm gate', farm: 'Grow crops for the restaurants and the market', hotel: 'Check guests in and out, keep rooms clean',
    aquarium: 'Visitors buy one ticket and tour the exhibits; keep the tanks healthy', busstation: 'Sell tickets and bring visitors to the attractions', parking: 'Drivers pay by the hour; keep traffic moving',
    giftshop: 'Souvenirs from every venue you own, plus branch kiosks', airport: 'Flights to 14 cities; arriving tourists pay the tourist price at your venues', cruise: 'Cruise ships and container ships: port fees, box handling and cruise tourists', themepark: 'Day passes, Fast Pass, food and souvenirs across six themed lands', university: 'Tuition, dorm rent and the dining hall; graduates unlock city perks', cfootball: 'College football every 3 days, donor suites and TV rights', cbasket: 'College basketball every 2 days, plus concerts and showcases', tram: 'Runs the trams and metro, and brings riders to your big attractions', mall: 'Leases shops, runs the food court, arcade and sushi bar', theater: 'Screen films and sell snacks', warehouse: 'Stores the farms\' extra and stocks the restaurants for less', hospital: 'Treats walk-ins, emergencies and surgery', factory: 'Makes toys, bicycles and appliances and ships them out', stadium: 'Home of the City Stars: games, concerts and more', zoo: 'Six habitats of animals, and the Entrance Plaza' };
  const jobRow = (s, attr) => {
    const max = s.cost.length;
    const btn = s.n >= max ? `<span class="hired">${max > 1 ? 'Full team' : 'Hired'}</span>`
      : s.lock ? `<span class="lockd">${s.lock}</span>`
      : `<button class="hire" ${attr}="${s.id}" ${S.cash < s.price ? 'disabled' : ''}>${s.n && max > 1 ? `${ORDINAL[s.n]} &middot; ` : ''}${money(s.price)}</button>`;
    return `<div class="srow ${s.kind}"><div class="grow"><b>${s.name}</b>${max > 1 && s.n ? ` <span class="cnt">&times;${s.n}</span>` : ''}<div class="sub">${s.role} &middot; ${money(s.wage)}/day</div></div>${btn}</div>`;
  };
  function jobs() {
    const r = api.restaurant();
    const list = r.jobs();
    const farm = api.farm();
    const farmList = farm ? farm.jobs() : [];
    const hotel = api.hotel?.();
    const hotelList = hotel ? hotel.jobs() : [];
    const tratt = api.trattoria?.();
    const lux = api.luxury?.();
    const trattList = tratt ? tratt.jobs() : [];
    const af = api.animalfarm?.();
    const afList = af ? af.jobs() : [];
    const wages = [...list, ...farmList, ...afList, ...hotelList, ...trattList].reduce((a, s) => a + s.wage * s.n, 0) * (S.city.taxBreak ? 0.85 : 1);
    return `<section class="rcard frost"><h4>Job board &middot; Cantina</h4>
      <div class="rsub" style="margin:0 0 4px">All wages ${money(wages)}/day${S.city.taxBreak ? ' (tax break applied)' : ''}</div>
      ${list.map(s => {
        const max = s.cost.length;
        const btn = s.n >= max ? `<span class="hired">${max > 1 ? 'Full team' : 'Hired'}</span>`
          : s.lock ? `<span class="lockd">${s.lock}</span>`
          : `<button class="hire" data-hire="${s.id}" ${S.cash < s.price ? 'disabled' : ''}>${s.n && max > 1 ? `${ORDINAL[s.n]} &middot; ` : ''}${money(s.price)}</button>`;
        return `<div class="srow ${s.kind}"><div class="grow"><b>${s.name}</b>${max > 1 && s.n ? ` <span class="cnt">&times;${s.n}</span>` : ''}<div class="sub">${s.role} &middot; ${money(s.wage)}/day</div></div>${btn}</div>`;
      }).join('')}</section>
      ${farm ? `<section class="rcard frost"><h4>Job board &middot; Farm</h4>${farmList.map(s => jobRow(s, 'data-fhire')).join('')}</section>` : ''}
      ${af ? `<section class="rcard frost"><h4>Job board &middot; Animal Farm</h4>${afList.map(s => jobRow(s, 'data-ahire')).join('')}</section>` : ''}
      ${hotel ? `<section class="rcard frost"><h4>Job board &middot; Hotel</h4>${hotel.jobs().map(s => jobRow(s, 'data-hhire')).join('')}</section>` : ''}
      ${tratt ? `<section class="rcard frost"><h4>Job board &middot; Trattoria</h4>${trattList.map(s => jobRow(s, 'data-thire')).join('')}</section>` : ''}
      ${lux ? `<section class="rcard frost"><h4>Job board &middot; Steakhouse</h4>${lux.jobs().map(s => jobRow(s, 'data-lhire')).join('')}</section>` : ''}
      ${api.giftshop?.() ? `<section class="rcard frost"><h4>Job board &middot; General Store</h4>${api.giftshop().jobs().map(s => jobRow(s, 'data-ghire')).join('')}</section>` : ''}
      <section class="rcard frost"><h4>Other venues</h4><div class="sub">Workers for the ${farm ? '' : 'Farm, '}${hotel ? '' : 'Hotel, '}${tratt ? '' : 'Trattoria, '}Arcade and the rest show up here once those venues are playable.</div></section>`;
  }

  // The bank vault: the most cash the city can hold until the next venue opens.
  function bank() {
    const cap = api.bankCap();
    if (cap === Infinity) return '<section class="rcard frost"><h4>City bank</h4><div class="sub">Every venue is open: the vault has no limit.</div></section>';
    const pct = Math.min(100, (S.cash / cap) * 100), full = S.cash >= cap;
    const next = api.nextPermit();
    const later = VENUES.filter(v => v.level && !v.unlocked && v !== next).sort((a, b) => a.req.money - b.req.money).slice(0, 3);
    return `<section class="rcard frost"><h4>City bank</h4>
        <div class="rrow"><span class="grow">In the vault</span><b>${money(S.cash)} / ${money(cap)}</b></div>
        <div class="bankbar"><i class="${full ? 'full' : ''}" style="width:${pct}%"></i></div>
        <div class="rsub">${full ? '<b style="color:var(--coral)">The vault is full.</b> New earnings are lost until you spend some.' : `Room for ${money(cap - S.cash)} more.`}</div>
        <div class="rsub">The vault holds twice the price of the next permit, so saving up is for your next venue, not for sitting on.</div>
        ${S.city.vaultLost ? `<div class="rsub" style="color:var(--coral)">Lost today to a full vault: ${money(S.city.vaultLost)}</div>` : ''}
      </section>
      <section class="rcard frost"><h4>Vault limit</h4>
        <div class="srow"><div class="grow"><b>Now</b><div class="sub">Until the ${next.name} opens (${money(next.req.money)} permit)</div></div><b>${money(cap)}</b></div>
        ${later.map((v, i) => `<div class="srow"><div class="grow"><b>After the ${(i ? later[i - 1] : next).name}</b><div class="sub">Next up: ${v.name}</div></div><b>${money(api.capFor(v))}</b></div>`).join('')}
      </section>`;
  }

  // decorations: each venue has two for the hall, a model on a pedestal (once you own the venue) and a gold
  // trophy (once everything in it is bought). Each one costs more than the last, whichever you buy.
  const decorOwned = () => VENUES.filter(v => v.unlocked && v.id !== 'cityhall' && (v.level || v.counted || v.id === 'restaurant'));
  const decorCount = () => Object.values(S.city.decor || {}).reduce((a, b) => a + (b || 0), 0);
  const decorPrice = () => Math.round(5000 * Math.pow(1 + decorCount(), 1.6) / 1000) * 1000;
  const vname = v => (v.id === 'restaurant' ? 'Cantina' : v.name);
  function decor() {
    const D = S.city.decor || {}, price = decorPrice(), list = decorOwned();
    const done = list.filter(v => api.complete?.(v.id)).length;
    return `<section class="rcard frost"><h4>Hall decorations</h4>
      <div class="rsub">Every venue has two: a model of it on a pedestal, then a gold trophy once everything in it is bought (&#9733; on the map). Each decoration costs more than the last. Next: <b>${money(price)}</b>. ${decorCount()} bought &middot; ${done} of ${list.length} venues complete.</div>
      ${list.map(v => {
        const n = D[v.id] || 0, full = api.complete?.(v.id);
        const btn = n >= 2 ? '<span class="hired">Both up</span>'
          : n === 1 && !full ? '<span class="lockd">Buy everything there first</span>'
          : `<button class="hire" data-decor="${v.id}" ${S.cash < price ? 'disabled' : ''}>${n ? 'Trophy' : 'Model'} &middot; ${money(price)}</button>`;
        return `<div class="srow"><div class="grow"><b>${vname(v)}</b>${full ? ' <span class="cnt" style="color:#b45309">&#9733; complete</span>' : ''}<div class="sub">${n >= 2 ? 'Model and gold trophy on show' : n ? 'Model on show' : 'Not on show yet'}</div></div>${btn}</div>`;
      }).join('')}</section>`;
  }

  function projects() {
    return `<section class="rcard frost"><h4>City projects</h4>
      ${PROJECTS.map(p => {
        const v = S.city[p.id] || 0;
        const active = p.days ? v > 0 : !!v;
        const status = p.days ? (active ? `${v} day${v > 1 ? 's' : ''} left` : '') : (active ? 'In effect' : '');
        const btn = !p.days && active ? '<span class="hired">Passed</span>'
          : `<button class="hire" data-proj="${p.id}" ${S.cash < p.cost ? 'disabled' : ''}>${active ? 'Extend' : 'Fund'} &middot; ${money(p.cost)}</button>`;
        return `<div class="srow"><div class="grow"><b>${p.name}</b>${status ? ` <span class="cnt">${status}</span>` : ''}<div class="sub">${p.blurb}</div></div>${btn}</div>`;
      }).join('')}
      <div class="rsub">Timed projects count down at the end of each Cantina day.</div></section>`;
  }

  // every open venue: rating, yesterday's profit, the week's profit, and a button to go there
  const STAR_KEY = { restaurant: () => S.stars, farm: () => S.farm?.stars, hotel: () => S.hotel?.stars, trattoria: () => S.trattoria?.stars, luxury: () => S.luxury?.stars, animalfarm: () => S.animalfarm?.stars,
    busstation: () => S.bus?.stars, parking: () => S.garage?.stars, aquarium: () => S.aquarium?.stars, theater: () => S.theater?.stars, giftshop: () => S.giftshop?.stars };
  function venues() {
    const hist = S.city.hist || [], last = hist[hist.length - 1];
    const ids = ['restaurant', ...VENUES.filter(v => v.id !== 'cityhall' && v.id !== 'restaurant' && v.unlocked).map(v => v.id)];
    const name = id => VENUES.find(v => v.id === id)?.name || id;
    const rows = ids.map(id => {
      const week = hist.map(d => d.v[id]).filter(Boolean);
      const wk = week.reduce((a, d) => a + d.net, 0), y = last?.v[id];
      const st = STAR_KEY[id]?.() ?? y?.stars;
      return { id, name: name(id), y, wk, n: week.length, st, spark: week.map(d => d.net) };
    }).sort((a, b) => (b.wk - a.wk));
    const top = Math.max(1, ...rows.map(r => Math.abs(r.wk)));
    const alerts = game.alerts?.() || [];
    const spark = vals => { if (vals.length < 2) return ''; const mx = Math.max(1, ...vals.map(Math.abs)); return `<span class="spark">${vals.map(v => `<i class="${v < 0 ? 'neg' : ''}" style="height:${Math.max(8, Math.round(Math.abs(v) / mx * 100))}%"></i>`).join('')}</span>`; };
    return `<section class="rcard frost"><h3>Venue stats</h3>
      <div class="rsub">Profit is each venue's takings minus its own costs and wages.${hist.length ? ` Week = the last ${hist.length} day${hist.length > 1 ? 's' : ''}.` : ' Finish a day to see numbers here.'}</div>
      ${rows.map(r => {
        const al = alerts.find(a => a.venue === r.id);
        return `<div class="vstat"><div class="vtop"><b>${r.name}</b>${api.complete?.(r.id) ? ' <span title="Everything bought" style="color:#eab308">&#9733;</span>' : ''}${typeof r.st === 'number' ? `<span class="vst">${r.st.toFixed(1)}&#9733;</span>` : ''}<button class="hire" data-go="${r.id}">Go</button></div>
        <div class="vnums"><span>Yesterday <b class="${r.y && r.y.net < 0 ? 'neg' : ''}">${r.y ? money(r.y.net) : '&ndash;'}</b></span><span>Week <b class="${r.wk < 0 ? 'neg' : ''}">${r.n ? money(r.wk) : '&ndash;'}</b></span>${spark(r.spark)}</div>
        ${r.y ? `<div class="vsub">In ${money(r.y.rev)} &middot; costs and wages ${money(r.y.cost)}</div>` : ''}
        <span class="vbar"><i class="${r.wk < 0 ? 'neg' : ''}" style="width:${Math.round(Math.abs(r.wk) / top * 100)}%"></i></span>
        ${al ? `<div class="vflag">&#9888; ${al.text}</div>` : ''}</div>`;
      }).join('')}</section>`;
  }

  function render() {
    const open = VENUES.filter(v => (v.level || v.counted) && v.unlocked).length;
    const total = VENUES.filter(v => v.level || v.counted).length;
    const head = `<section class="rcard frost hallhead">
        <div class="rtop"><b>City Hall</b><span>Day ${S.day || 1}</span></div>
        <div class="repline">${stars(S.rep)}<b>${S.rep.toFixed(1)}</b><span class="rsub" style="margin:0">city reputation</span></div>
        <div class="rsub">Built from how happy guests are at your venues. Raise it with fast, friendly service; it unlocks permits and brings more visitors.</div>
        <div class="rsub">${open} of ${total} venues open &middot; ${VENUES.filter(v => v.unlocked && api.complete?.(v.id)).length} complete &#9733;${S.city.adDays > 0 ? ' &middot; ads running' : ''}${S.city.festival > 0 ? ' &middot; festival tomorrow' : ''}</div>
        ${note ? `<div class="hallnote">${note}</div>` : ''}
      </section>
      <div class="tabs" role="tablist">
        ${[['permits', 'Permits'], ['venues', 'Venues'], ['decor', 'Decor'], ['bank', 'Bank'], ['jobs', 'Jobs'], ['projects', 'Projects']].map(([id, n]) =>
          `<button role="tab" data-tab="${id}" aria-selected="${tab === id}">${n}</button>`).join('')}
      </div>`;
    const body = tab === 'permits' ? permits() : tab === 'venues' ? venues() : tab === 'decor' ? decor() : tab === 'bank' ? bank() : tab === 'jobs' ? jobs() : projects();
    const el = $('hall');
    el.innerHTML = head + body;
    el.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { tab = b.dataset.tab; render(); });
    el.querySelectorAll('[data-go]').forEach(b => b.onclick = () => game.goVenue(b.dataset.go));
    el.querySelectorAll('[data-permit]').forEach(b => b.onclick = () => {
      const v = VENUES.find(x => x.id === b.dataset.permit);
      if (!api.canUnlock(v)) return;
      api.unlockVenue(v);
      say(`${v.name} permit bought!`);
    });
    el.querySelectorAll('[data-af]').forEach(b => b.onclick = () => { const why = api.buyAnimalFarm(); say(why || 'Animal Farm bought! Go in to hire its keeper and collector.'); render(); });
    el.querySelectorAll('[data-hire]').forEach(b => b.onclick = () => {
      const msg = api.restaurant().hire(b.dataset.hire);
      if (msg) say(msg);
    });
    el.querySelectorAll('[data-fhire]').forEach(b => b.onclick = () => {
      const msg = api.farm()?.hire(b.dataset.fhire);
      if (msg) say(msg);
    });
    el.querySelectorAll('[data-ahire]').forEach(b => b.onclick = () => {
      const msg = api.animalfarm?.()?.hire(b.dataset.ahire);
      if (msg) say(msg);
    });
    el.querySelectorAll('[data-hhire]').forEach(b => b.onclick = () => {
      const msg = api.hotel?.()?.hire(b.dataset.hhire);
      if (msg) say(msg);
    });
    el.querySelectorAll('[data-thire]').forEach(b => b.onclick = () => {
      const msg = api.trattoria?.()?.hire(b.dataset.thire);
      if (msg) say(msg);
    });
    el.querySelectorAll('[data-lhire]').forEach(b => b.onclick = () => {
      const msg = api.luxury?.()?.hire(b.dataset.lhire);
      if (msg) say(msg);
    });
    el.querySelectorAll('[data-ghire]').forEach(b => b.onclick = () => {
      const msg = api.giftshop?.()?.hire(b.dataset.ghire);
      if (msg) say(msg);
    });
    el.querySelectorAll('[data-decor]').forEach(b => b.onclick = () => {
      const id = b.dataset.decor, D = (S.city.decor ||= {}), n = D[id] || 0, price = decorPrice();
      if (n >= 2 || (n === 1 && !api.complete?.(id)) || S.cash < price) return;
      S.cash -= price; D[id] = n + 1; api.redecorate?.(); game.save(); game.refresh();
      say(n ? 'Gold trophy on show in the hall' : 'Model on show in the hall');
    });
    el.querySelectorAll('[data-proj]').forEach(b => b.onclick = () => {
      const p = PROJECTS.find(x => x.id === b.dataset.proj);
      if (S.cash < p.cost) return;
      S.cash -= p.cost;
      S.city[p.id] = p.days ? (S.city[p.id] || 0) + p.days : 1;
      game.save(); game.refresh();
      say(`${p.name} funded`);
    });
    lastCash = S.cash;
  }
  let lastCash = null, t = 0;
  // re-render when money moves (a managed Cantina keeps earning while you're here)
  function update(dt) {
    t -= dt;
    if (noteT > 0) { noteT -= dt; if (noteT <= 0) { note = ''; render(); } }
    if (t <= 0) { t = 0.5; if (S.cash !== lastCash) render(); }
  }
  return { render, update, tab: id => { tab = id; render(); } };
}
