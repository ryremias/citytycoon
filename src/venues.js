// Map layout uses (u, v) screen-aligned coordinates:
//   u = left/right on screen, v = up/down on screen (negative v = toward the sea).
// pad = footprint [width, depth] in the venue's own frame; rot = turn in degrees.
// rot 45 = front faces down the screen (+v), 225 = up (-v), 135 = right (+u), 315 = left (-u).
// Sizes follow real-world proportions: a gift shop is tiny, an airport is huge.

export const VENUES = [
  { id: 'cityhall', name: 'City Hall', level: null, at: [0, 0], pad: [12, 11], rot: 45, unlocked: true, icon: 'hall',
    adds: 'Buy permits, hire from the job board, and track city reputation.',
    connects: 'Every venue.' },
  { id: 'restaurant', name: 'Cantina', level: 1, at: [24, 9], pad: [12, 12], rot: 225, unlocked: true, icon: 'store',
    adds: 'Your Mexican restaurant. Seat guests, cook tacos and chimichangas, and grow it into a town favorite.',
    connects: 'Supplies food to most venues. Gets fresh produce from the Farm.' },

  { id: 'farm', name: 'Farm', level: 2, at: [-95, 16], pad: [30, 24], rot: 225, color: '#7aae58',
    adds: 'Grow corn, beans, tomatoes, avocados and peppers. Cheaper, fresher ingredients.',
    req: { money: 750, rep: 2, goal: 'Serve 100 meals at the Cantina', meals: 100 },
    connects: 'The Trucker hauls produce to the Cantina.' },
  { id: 'hotel', name: 'Hotel', level: 3, at: [26, -9], pad: [11, 11], rot: 45, color: '#2f80ed',
    adds: 'Check in guests, clean rooms and run room service. Opens the Trattoria next door.',
    req: { money: 4000, rep: 3, goal: 'Serve 500 meals and hire a Cantina manager', meals: 500, manager: true },
    connects: 'Out-of-town visitors arrive by bus and stay here. Guests eat at the Cantina.' },
  // the hotel's own restaurant: not a permit, it opens from the Hotel lobby and shares a wall with it
  { id: 'trattoria', name: 'Trattoria', level: null, counted: true, at: [36, -9], pad: [8, 10], rot: 45, color: '#4d6b2f', icon: 'store', sub: 'hotel',
    adds: 'The Hotel\'s Italian restaurant and cocktail bar.', connects: 'Shares a wall with the Hotel.' },
  { id: 'aquarium', name: 'Aquarium', level: 5, at: [-22, -52], pad: [17, 14], rot: 45, color: '#0ea5e9',
    adds: 'Feed fish, clean tanks, sell tickets and run feeding shows. No seat limit: more visitors always means more money.',
    req: { money: 12000, rep: 3, goal: 'Check in 50 hotel guests', track: 'hotelTotal', need: 50 },
    connects: 'Hotel packages. Cafe supplied by the Cantina.' },
  { id: 'busstation', name: 'Bus Station', level: 6, at: [41, 9], pad: [14, 11], rot: 225, color: '#0ea5a4',
    adds: 'Intercity buses bring visitors from out of town. Sell tickets, keep the buses on schedule, and run dedicated buses to your attractions.',
    req: { money: 15000, rep: 3, goal: 'Welcome 500 Aquarium visitors', track: 'aqVisitors', need: 500 },
    connects: 'Brings visitors to the Hotel. Express buses fill the Aquarium, Theater, Zoo and Theme Park.' },
  { id: 'parking', name: 'Parking Garage', level: 7, at: [51, -9], pad: [12, 11], rot: 45, color: '#64748b',
    adds: 'Park cars for a fee. The shuttle carries drivers on to your attractions.',
    req: { money: 18000, rep: 3, goal: 'Move 150 riders through the Bus Station', track: 'busRiders', need: 150 },
    connects: 'Shuttle to the Aquarium and the Theater.' },
  { id: 'giftshop', name: 'Gift Shop', level: 8, at: [-24, -8], pad: [9, 8], rot: 45, color: '#ec4899',
    adds: 'Stock shelves and ring up souvenirs. Every venue you own unlocks a souvenir of its own.',
    req: { money: 20000, rep: 3.5, goal: 'Sell 300 bus tickets at the Bus Station', track: 'busSold', need: 300 },
    connects: 'Branch kiosks sell in the Aquarium, Theater, Hotel, Bus Station and Steakhouse. Animal Farm wool makes plush lambs cheaper.' },
  { id: 'luxury', name: 'Steakhouse', level: 10, at: [-24, 9], pad: [11, 11], rot: 225, color: '#9b51e0',
    adds: 'A black-and-gold steakhouse: three courses, filet mignon and beef Wellington, an island bar and room for 90 diners.',
    req: { money: 80000, rep: 3.5, goal: 'Serve 2,000 meals at the Cantina', meals: 2000 },
    connects: 'Hotel guests dine here. Prime cuts come from the Animal Farm butcher, VIPs fill the VIP booths, and the valet stand works with the Parking Garage.' },
  { id: 'warehouse', name: 'Food Warehouse', level: 11, at: [-62, -12], pad: [16, 12], rot: 45, color: '#d97706',
    adds: 'Store the farms\' extra and stock the restaurants for 15% less. Adds 6 fields, 2 farmhands and a hayride at the Farm; wings, turkey and pork chops at the Animal Farm.',
    req: { money: 110000, rep: 3.5, goal: 'Hire a Foreman at the Farm', track: 'farmBoss', need: 1 },
    connects: 'Delivery drivers stock the Cantina, Trattoria, Steakhouse and Aquarium. Theater snacks cost less.' },
  { id: 'stadium', name: 'Stadium', level: 14, at: [32, 52], pad: [30, 24], rot: 225, color: '#f97316',
    adds: 'Book events, sell tickets, run concessions. Game days flood the city.',
    req: { money: 220000, rep: 4, goal: 'Serve 1,000 meals at the Trattoria', track: 'trattMeals', need: 1000 },
    connects: 'Concessions supplied by the Cantina. Fans fill the Hotel.' },
  { id: 'tram', name: 'Tram Line', level: 15, at: [-38, 10], pad: [13, 11], rot: 225, color: '#16a34a',
    adds: 'Build tram stops and routes to move customers between venues.',
    req: { money: 275000, rep: 4, goal: 'Make $5,000 profit in one city day', track: 'bestDay', need: 5000, cash: true },
    connects: 'Faster travel between every venue. Links to the Bus Station.' },
  { id: 'zoo', name: 'Zoo', level: 17, at: [-50, 52], pad: [28, 24], rot: 225, color: '#65a30d',
    adds: 'Feed animals, clean habitats, give tours and open new habitats.',
    req: { money: 400000, rep: 4, goal: 'Move 1,000 passengers through the Bus Station', track: 'busRiders', need: 1000 },
    connects: 'Shares a vet with the Aquarium. The Farm grows animal feed.' },
  { id: 'mall', name: 'Shopping Mall', level: 19, at: [-22, 24], pad: [22, 16], rot: 45, color: '#eab308',
    adds: 'Rent stores to tenants, run the food court and hold holiday sales.',
    req: { money: 600000, rep: 4, goal: 'Reach a 4.5★ hotel rating', track: 'hotelStars', need: 4.5, stars: true },
    connects: 'Draws shoppers citywide. Food court supplied by the Warehouse.' },
  { id: 'airport', name: 'Airport', level: 21, at: [100, -1], pad: [72, 26], rot: 45, color: '#334155',
    adds: 'Check in passengers, load baggage and run the gates.',
    req: { money: 950000, rep: 4.5, goal: 'Serve 10,000 meals at the Cantina', meals: 10000 },
    connects: 'Tourists spread to every venue. Hotel shuttle.' },
  { id: 'themepark', name: 'Theme Park', level: 23, at: [17, 88], pad: [32, 26], rot: 315, color: '#e11d48',
    adds: 'Build rides, keep them running and manage the lines.',
    req: { money: 1500000, rep: 4.5, goal: 'Check in 2,000 hotel guests', track: 'hotelTotal', need: 2000 },
    connects: 'Families from the Hotel and the Airport.' },
  // part of the Farm: not a permit, it opens from the gate at the end of the Farm's lane, like the Trattoria from the Hotel
  { id: 'animalfarm', name: 'Animal Farm', level: null, counted: true, at: [-126, 18], pad: [22, 18], rot: 225, color: '#b4232a', sub: 'farm',
    adds: 'Raise hens, cows, sheep and pigs. Eggs, milk, wool and truffles for the city.',
    connects: 'Through the gate at the end of the Farm\'s lane. Eats the Farm\'s corn.' },
  { id: 'theater', name: 'Grand Movie Theater', level: 9, at: [40, -33], pad: [16, 14], rot: 45, color: '#7c2d12',
    adds: 'Program films, sell tickets and popcorn, and pack the house on premiere nights.',
    req: { money: 60000, rep: 3.5, goal: 'Check in 300 hotel guests', track: 'hotelTotal', need: 300 },
    connects: 'Date nights fill the restaurants. Hotel guests catch a movie.' },
  { id: 'hospital', name: 'Hospital', level: 12, at: [-24, -33], pad: [18, 14], rot: 45, color: '#e5484d',
    adds: 'Triage walk-ins, treat emergencies and run surgery. Keep wait times short.',
    req: { money: 140000, rep: 3.5, goal: 'Have managers at 2 venues', track: 'managers', need: 2 },
    connects: 'Vets train here: sick animals at the Aquarium and Animal Farm heal twice as fast.' },
  { id: 'factory', name: 'Industrial Factory', level: 13, at: [-100, -22], pad: [24, 18], rot: 45, color: '#4a5563',
    adds: 'Run production lines, keep the machines maintained and ship goods.',
    req: { money: 175000, rep: 3.5, goal: 'Make $3,000 profit in one city day', track: 'bestDay', need: 3000, cash: true },
    connects: 'Builds equipment for every venue. Ships through the Cargo Port.' },
  { id: 'textile', name: 'Textile Mill', level: 16, at: [-128, -20], pad: [18, 14], rot: 45, color: '#7c2d12',
    adds: 'Spin, weave and dye cloth: uniforms, linens and souvenirs.',
    req: { money: 325000, rep: 4, goal: 'Welcome 2,000 Aquarium visitors', track: 'aqVisitors', need: 2000 },
    connects: 'Wool from the Animal Farm. Linens for the Hotel, merch for the Gift Shop.' },
  // part of the Tram Line: the underground, with its own permit once the trams run
  { id: 'subway', name: 'Subway Metro', level: 18, at: [-38, -8], pad: [8, 6], rot: 45, color: '#16a34a', sub: 'tram',
    adds: 'Dig new lines, run the trains on time and keep the platforms moving.',
    req: { money: 475000, rep: 4, goal: 'Move 2,000 riders through the Bus Station', track: 'busRiders', need: 2000, after: 'tram' },
    connects: 'Part of the Tram Line. Fast trips under the city to every venue.' },
  { id: 'university', name: 'University', level: 20, at: [-66, 20], pad: [24, 16], rot: 225, color: '#1e3a5f',
    adds: 'Enroll students, hire professors and fund research.',
    req: { money: 750000, rep: 4.5, goal: 'Serve 5,000 meals at the Cantina', meals: 5000 },
    connects: 'Graduates make better managers everywhere. Students crowd the Cantina and the Theater.' },
  { id: 'cargoport', name: 'Cargo Port', level: 22, at: [-64, -55], pad: [30, 12], rot: 45, color: '#1e3a5f',
    adds: 'Unload container ships, stack the yard and send goods out by truck.',
    req: { money: 1200000, rep: 4.5, goal: 'Make $10,000 profit in one city day', track: 'bestDay', need: 10000, cash: true },
    connects: 'Ships goods from the Factory and the Textile Mill. Supplies the Warehouse.' },
  { id: 'cruise', name: 'Cruise Port', level: 24, at: [26, -54], pad: [34, 12], rot: 45, color: '#7c3aed',
    adds: 'Board passengers and stock the ships. Huge waves of tourists.',
    req: { money: 2500000, rep: 5, goal: 'Managers at the Cantina, Trattoria and Hotel, and a Foreman at the Farm', track: 'managers', need: 4 },
    connects: 'Needs the Hotel, Airport and Aquarium. Stocked from the Warehouse.' },
];

// Streets: straight runs with rounded corners (r = corner radius), meeting at real intersections.
export const ROADS = [
  { name: 'square', pts: [[-14, -12], [14, -12], [14, 12], [-14, 12]], closed: true, w: 4, r: 5 },
  { name: 'main_w', pts: [[-14, 0], [-175, 0]], w: 4.4 },
  { name: 'main_e', pts: [[14, 0], [60, 0]], w: 4.4 },
  { name: 'north', pts: [[0, -12], [0, -42]], w: 4 },
  { name: 'south', pts: [[0, 12], [0, 135]], w: 4 },
  { name: 'market', pts: [[-46, -24], [60, -24]], w: 3.6 },
  { name: 'loop', pts: [[-46, 0], [-46, -42], [60, -42], [60, 36], [-90, 36], [-175, 46]], w: 4.4, r: 9 },
  { name: 'airport', pts: [[60, 20], [175, 20]], w: 4.4 },
];

// Coastline: the sea is above this line (smaller v). Flat where the harbor quay sits.
// Spread the town out: distances along the main street (u) beyond the square grow by 40%, and the far edges move out with them.
export const spreadU = u => { const a = Math.abs(u); return a <= 14 ? u : Math.sign(u) * (a <= 60 ? 14 + (a - 14) * 1.4 : 78.4 + (a - 60)); };
for (const v of VENUES) v.at = [spreadU(v.at[0]), v.at[1]];
for (const r of ROADS) if (r.name !== 'square') r.pts = r.pts.map(([u, v]) => [spreadU(u), v]);

export function coastV(u) {
  const wavy = -64 + 5 * Math.sin(u / 23) + 2.5 * Math.sin(u / 9.7);
  const flat = -60;
  const w = harborWeight(u);
  return wavy * (1 - w) + flat * w;
}

// 1 along the harbor quay (no beach there), 0 elsewhere.
export function harborWeight(u) {
  const s = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  return s(-2, 8, u) * (1 - s(44, 54, u));
}
