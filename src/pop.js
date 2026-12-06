// Floating text over a venue is kept to money: "+$40" floats up in green. Other good news is shown in the panel,
// not over the scene, so the game stays readable. Bad news (a guest walking out) still shows, briefly.
export function popText(text, cls) {
  const m = String(text).match(/([+-]?)\$([\d,]+)/);
  if (m) return `${m[1] === '-' ? '-' : '+'}$${m[2]}`;
  return cls === 'bad' ? text : null;
}
