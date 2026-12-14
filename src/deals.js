// Partner deals: perks another venue makes possible, which you still have to buy at the venue that uses them
// (for example the Food Warehouse's 15% discount, or online ticketing once the Airport is open).
// Each deal: { id, name, price, sub, needs: venue id, needsName }. Bought deals are kept in the venue's own `deals` map.
const money = n => (n < 0 ? '-$' : '$') + Math.abs(Math.round(n)).toLocaleString('en-US');

export const has = (game, store, d) => !!store?.[d.id] && !!game.isUnlocked?.(d.needs);

export function dealRows(game, store, list, cash, attr = 'data-deal') {
  return list.map(d => {
    const right = store[d.id] ? '<span class="hired">Done</span>'
      : !game.isUnlocked?.(d.needs) ? `<span class="lockd">Needs ${d.needsName}</span>`
      : `<button class="hire" ${attr}="${d.id}" ${cash < d.price ? 'disabled' : ''}>${money(d.price)}</button>`;
    return `<div class="srow"><div class="grow"><b>${d.name}</b><div class="sub">${d.sub}</div></div>${right}</div>`;
  }).join('');
}

// returns a message, or '' if it couldn't be bought
export function buyDeal(game, S, store, list, id) {
  const d = list.find(x => x.id === id);
  if (!d || store[d.id] || !game.isUnlocked?.(d.needs) || S.cash < d.price) return '';
  S.cash -= d.price; store[d.id] = 1; game.refresh?.(); game.save?.();
  return `${d.name}: done`;
}

// the Food Warehouse's wholesale deal, offered at every venue that buys food or stock
export const WH_DEAL = (price, what) => ({ id: 'wh', name: 'Food Warehouse deal', price, sub: `${what} cost 15% less, delivered from the Food Warehouse`, needs: 'warehouse', needsName: 'the Food Warehouse' });
