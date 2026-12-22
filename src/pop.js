// Floating text over a venue is kept to money: "+$40" floats up in green. Other good news is shown in the panel,
// not over the scene, so the game stays readable. Bad news (a guest walking out) still shows, briefly.
export function popText(text, cls) {
  const m = String(text).match(/([+-]?)\$([\d,]+)/);
  if (m) return `${m[1] === '-' ? '-' : '+'}$${m[2]}`;
  return cls === 'bad' ? text : null;
}

// Money landing in the same spot a moment apart joins the popup already there ("+$8" and "+$8" become "+$16"),
// so a busy counter shows one number instead of a pile of overlapping ones. Returns true when merged.
export function mergePop(pops, pos, text) {
  const m = String(text).match(/^([+-])\$([\d,]+)$/);
  if (!m) return false;
  const p = pops.find(q => q.t > 0.5 && Math.hypot(q.o.position.x - pos.x, q.o.position.z - pos.z) < 2.5 && /^[+-]\$[\d,]+$/.test(q.o.element.textContent));
  if (!p) return false;
  const v = n => (n[0] === '-' ? -1 : 1) * Number(n.slice(2).replace(/,/g, ''));
  const sum = v(p.o.element.textContent) + v(text);
  p.o.element.textContent = `${sum < 0 ? '-' : '+'}$${Math.abs(sum).toLocaleString('en-US')}`;
  p.t = Math.max(p.t, 1.0);
  return true;
}
