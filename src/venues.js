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
    req: { money: 750, rep: 2, goal: "Buy the Cantina's dishwasher", own: 'cantinaDish' },
    connects: 'The Trucker hauls produce to the Cantina.' },
  { id: 'hotel', name: 'Hotel', level: 3, at: [26, -9], pad: [11, 11], rot: 45, color: '#2f80ed',
    adds: 'Check in guests, clean rooms and run room service. Opens the Trattoria next door.',
    req: { money: 4000, rep: 3, goal: 'Install sprinklers at the Farm', own: 'farmSprinkler' },
    connects: 'Out-of-town visitors arrive by bus and stay here. Guests eat at the Cantina.' },
  // the hotel's own restaurant: not a permit, it opens from the Hotel lobby and shares a wall with it
  { id: 'trattoria', name: 'Trattoria', level: null, counted: true, at: [36, -9], pad: [8, 10], rot: 45, color: '#4d6b2f', icon: 'store', sub: 'hotel',
    adds: 'The Hotel\'s Italian restaurant and cocktail bar.', connects: 'Shares a wall with the Hotel.' },
  { id: 'aquarium', name: 'Aquarium', level: 5, at: [-22, -52], pad: [17, 14], rot: 45, color: '#0ea5e9',
    adds: 'Feed fish, clean tanks, sell tickets and run feeding shows. No seat limit: more visitors always means more money.',
    req: { money: 12000, rep: 3, goal: 'Open the lounge in the Hotel lobby', own: 'hotelLounge' },
    connects: 'Hotel packages. Cafe supplied by the Cantina.' },
  { id: 'busstation', name: 'Bus Station', level: 6, at: [41, 9], pad: [14, 11], rot: 225, color: '#0ea5a4',
    adds: 'Intercity buses bring visitors from out of town. Sell tickets, keep the buses on schedule, and run dedicated buses to your attractions.',
    req: { money: 15000, rep: 3, goal: 'Open the Touch pool at the Aquarium', own: 'aqTouch' },
    connects: 'Brings visitors to the Hotel. Express buses fill the Aquarium, Theater, Zoo and Theme Park.' },
  { id: 'parking', name: 'Parking Garage', level: 7, at: [51, -9], pad: [12, 11], rot: 45, color: '#64748b',
    adds: 'Park cars for a fee. The shuttle carries drivers on to your attractions.',
    req: { money: 18000, rep: 3, goal: 'Build the Waiting hall at the Bus Station', own: 'busHall' },
    connects: 'Shuttle to the Aquarium and the Theater.' },
  { id: 'giftshop', name: 'General Store', level: 8, at: [-24, -8], pad: [9, 8], rot: 45, color: '#ec4899',
    adds: 'Stock shelves and ring up souvenirs. Every venue you own unlocks a souvenir of its own.',
    req: { money: 20000, rep: 3.5, goal: 'Install EV chargers at the Parking Garage', own: 'garageEV' },
    connects: 'Branch kiosks sell in the Aquarium, Theater, Hotel and Bus Station. Animal Farm wool makes plush lambs cheaper.' },
  { id: 'luxury', name: 'Steakhouse', level: 10, at: [-24, 9], pad: [11, 11], rot: 225, color: '#9b51e0',
    adds: 'A black-and-gold steakhouse: three courses, filet mignon and beef Wellington, an island bar and room for 90 diners.',
    req: { money: 80000, rep: 3.5, goal: 'Open the IMAX screen at the Movie Theater', own: 'thImax' },
    connects: 'Hotel guests dine here. Prime cuts come from the Animal Farm butcher, VIPs fill the VIP booths, and the valet stand works with the Parking Garage.' },
  { id: 'warehouse', name: 'Food Warehouse', level: 11, at: [-62, -12], pad: [16, 12], rot: 45, color: '#d97706',
    adds: 'Store the farms\' extra and stock the restaurants for 15% less. Adds 6 fields, 2 farmhands and a hayride at the Farm; wings, turkey and pork chops at the Animal Farm.',
    req: { money: 110000, rep: 3.5, goal: "Buy the Steakhouse's dry-aging cabinet", own: 'luxAging' },
    connects: 'Delivery drivers stock the Cantina, Trattoria, Steakhouse and Aquarium. Theater snacks cost less.' },
  { id: 'stadium', name: 'Stadium', level: 14, at: [32, 52], pad: [30, 24], rot: 225, color: '#f97316',
    adds: 'Home of the City Stars: a home game every other day, and concerts, the circus, monster trucks and festivals you book. Win to climb from the local team to the major league.',
    req: { money: 220000, rep: 4, goal: 'Open the Shark tunnel at the Aquarium', own: 'aqShark' },
    connects: 'Unlocks the Aquarium\'s Show arena and a General Store stadium kiosk. Snacks 15% off with a Food Warehouse deal.' },
  { id: 'tram', name: 'City Transit', level: 15, at: [-38, 10], pad: [13, 11], rot: 225, color: '#16a34a',
    adds: 'Trams on the street and the metro underneath: build stops and lines, run the trains on time and keep the platforms moving.',
    req: { money: 275000, rep: 4, goal: 'Build the Hotel penthouse', own: 'hotelPenthouse' },
    connects: 'Faster trips between every venue, above and below ground. Links to the Bus Station.' },
  { id: 'zoo', name: 'Zoo', level: 16, at: [-50, 52], pad: [28, 24], rot: 225, color: '#65a30d',
    adds: 'Feed animals, clean habitats, give tours and open new habitats.',
    req: { money: 400000, rep: 4, goal: 'Open the VIP Lounge at the Movie Theater', own: 'thVip' },
    connects: 'Shares a vet with the Aquarium. The Farm grows animal feed.' },
  { id: 'mall', name: 'Shopping Mall', level: 17, at: [-22, 24], pad: [22, 16], rot: 45, color: '#eab308',
    adds: 'Two floors of shops to lease, the Halloway\'s department store, an arcade, a sushi conveyor bar, a kids playground and a 7-counter food court.',
    req: { money: 600000, rep: 4, goal: 'Open the Polar habitat at the Zoo', own: 'zooPolar' },
    connects: 'Floor 2 shops come from your other venues. Food 15% off with a Food Warehouse deal. Adds a General Store mall kiosk.' },
  { id: 'airport', name: 'Airport', level: 19, at: [100, -1], pad: [72, 26], rot: 45, color: '#334155',
    adds: 'Check in passengers, clear security, run the gates and the baggage carousels. Flights to 14 cities.',
    req: { money: 950000, rep: 4.5, goal: "Build the Hospital's helipad", own: 'hpHeli' },
    connects: 'Arriving tourists visit your venues and pay the tourist price. Hotel shuttle. General Store kiosk.' },
  { id: 'themepark', name: 'Theme Park', level: 21, at: [17, 88], pad: [32, 26], rot: 315, color: '#e11d48',
    adds: 'Build rides, keep them running and manage the lines.',
    req: { money: 2000000, rep: 5, goal: 'Run the zoo train at the Zoo', own: 'zooTrain' },
    connects: 'Families from the Hotel and the Airport.' },
  // part of the Farm: not a permit, it opens from the gate at the end of the Farm's lane, like the Trattoria from the Hotel
  { id: 'animalfarm', name: 'Animal Farm', level: null, counted: true, at: [-126, 18], pad: [22, 18], rot: 225, color: '#b4232a', sub: 'farm',
    adds: 'Raise hens, cows, sheep and pigs. Eggs, milk, wool and truffles for the city.',
    connects: 'Through the gate at the end of the Farm\'s lane. Eats the Farm\'s corn.' },
  { id: 'theater', name: 'Grand Movie Theater', level: 9, at: [40, -33], pad: [16, 14], rot: 45, color: '#7c2d12',
    adds: 'Program films, sell tickets and popcorn, and pack the house on premiere nights.',
    req: { money: 60000, rep: 3.5, goal: "Dress the General Store's display window", own: 'gsWindow' },
    connects: 'Date nights fill the restaurants. Hotel guests catch a movie.' },
  { id: 'hospital', name: 'Hospital', level: 12, at: [-24, -33], pad: [18, 14], rot: 45, color: '#e5484d',
    adds: 'Triage walk-ins, treat emergencies and run surgery. Keep wait times short.',
    req: { money: 140000, rep: 3.5, goal: "Build the Food Warehouse's cold room", own: 'whCold' },
    connects: 'Buy its Vet training program and sick animals at the Aquarium, Animal Farm and Zoo heal twice as fast.' },
  { id: 'factory', name: 'Industrial Factory', level: 13, at: [-100, -22], pad: [24, 18], rot: 45, color: '#4a5563',
    adds: 'Run production lines, keep the machines repaired and ship the crates out of town.',
    req: { money: 175000, rep: 3.5, goal: "Build the Hospital's operating room", own: 'hpOR' },
    connects: 'The General Store pays 50% more for its goods from out of town until you buy its Factory supply deal.' },
  { id: 'university', name: 'University', level: 18, at: [-36, 104], pad: [24, 16], rot: 225, color: '#1e3a5f',
    adds: 'Build a campus: classrooms, dorms floor by floor, libraries, a pond and the Rotunda. Students pay tuition and rent; graduates unlock city-wide perks.',
    req: { money: 750000, rep: 4.5, goal: 'Open the Mountain Forest habitat at the Zoo', own: 'zooMountain' },
    connects: 'Graduation milestones speed up the Factory, Hospital and Theater, cut wages and permit prices. Opens the college football stadium and basketball arena. A City Transit station and the Mall\'s Campus Books.' },
  { id: 'cfootball', name: 'College Football Stadium', level: null, counted: true, at: [-22, 80], pad: [16, 12], rot: 45, color: '#7f1d1d', icon: 'stadium', sub: 'university',
    adds: 'The City U Owls play at home every 3 days. Student section, city fans, donor suites and TV rights.',
    connects: 'Opened from the University. While open, the Stadium\'s City Stars win 5% more often.' },
  { id: 'cbasket', name: 'College Basketball Arena', level: null, counted: true, at: [-46, 80], pad: [12, 11], rot: 45, color: '#c2410c', icon: 'stadium', sub: 'university',
    adds: 'The City U Hawks play at home every 2 days. Book concerts and showcases on the days between.',
    connects: 'Opened from the University. Its student section fills from University enrollment.' },
  { id: 'cruise', name: 'Harbor', level: 20, at: [26, -54], pad: [34, 12], rot: 45, color: '#7c3aed',
    adds: 'Cruise ships and cargo ships at one quay: board passengers, stock the ships, unload containers and send goods out by truck. Huge waves of tourists.',
    req: { money: 1200000, rep: 4.5, goal: "Build the Factory's appliance line", own: 'fcLine3' },
    connects: 'Tourists fill the Hotel and the Aquarium. Ships goods from the Factory and supplies the Warehouse.' },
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
  { name: 'campus', pts: [[0, 92], [-54, 92]], w: 4 }, // the University's own street, below the Zoo and across from the Theme Park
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
