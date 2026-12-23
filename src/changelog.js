// What changed in City Tycoon, newest first, written for players. Shown from the home page ("What's new"),
// and the repository's CHANGELOG.md is built from it (node tools/changelog-md.mjs).
export const CHANGELOG = [
  { v: '0.65', date: '2026-12-23', title: 'Fix: squeezed staff rows', items: [
    'Locked buttons with a long message no longer squeeze the description next to them into a one-word column. Long lock messages now wrap onto a second line, everywhere in the game.',
    'Airport: shorter Gate agent and Ground crew descriptions, and the limit reads "One per open gate".',
  ] },
  { v: '0.64', date: '2026-12-23', title: 'Airport: international tickets $30', items: [
    'International passengers now pay $30 a ticket, the same as regional and domestic.',
  ] },
  { v: '0.63', date: '2026-12-23', title: 'Airport: staff for every gate', items: [
    'Gate agents: hire one for every open gate, up to 14 (was 6).',
    'Ground crew: hire one for every open gate, up to 14 (was 4). Each crew turns around one plane at a time; a plane with no crew free takes twice as long.',
  ] },
  { v: '0.62', date: '2026-12-23', title: 'Airport: ticket prices and international routes', items: [
    'Domestic passengers pay $30 a ticket, international passengers $50.',
    'Each additional international route (Rome, Tokyo, Hong Kong, Sydney, Rio de Janeiro, Cape Town) now costs $500,000.',
  ] },
  { v: '0.61', date: '2026-12-23', title: 'Airport: new ticket prices', items: [
    'Domestic passengers now pay $50 a ticket (was $8), international passengers $100 (was $7). Sydney no longer charges extra. Regional stays at $30.',
  ] },
  { v: '0.60', date: '2026-12-23', title: 'Movie Theater: online ticketing removed', items: [
    'The Movie Theater no longer offers Online ticketing. If you had bought it, the $60,000 is refunded. Online reservations stay: every guest books ahead and skips the box office and the usher.',
  ] },
  { v: '0.59', date: '2026-12-23', title: 'Restaurants close sooner', items: [
    'Last seating: the Cantina and Trattoria seat their last party at 7:45 pm, the Steakhouse at 7:30 pm. After that nobody new joins the line, and anyone still waiting is thanked and sent home (no rating lost).',
    'No new course after 8 pm: tables finish the course they are on and get the check.',
    'After closing, guests eat three times as fast instead of twice.',
    'The end of the night is a trickle, not a rush: once the kitchen has closed, each restaurant checks out one table at a time, nearest to done first, and every table pays for what it was served. Nobody is sent home all at once.',
  ] },
  { v: '0.58', date: '2026-12-23', title: 'Whole-meal orders, smarter farms, Night shift staff', items: [
    'Restaurants: guests order the whole meal at once (starter, main and dessert), so the kitchen knows what is coming. Courses still go out in order; the next course is cooked as the table nears the end of the current one, or ahead of time when the kitchen is free and the pass has room.',
    'Restaurants: a seated party that leaves upset now shows up in the notifications, with what they were waiting for.',
    'Farm: farmhands no longer plant a crop that can\'t ripen and be picked before 8 pm. With the Night shift they keep planting until the end of the day.',
    'Animal Farm: new Larger pens upgrade ($30,000) doubles how many products a pen holds before any go to waste. The full-pen alarm now only shows when you can do something about it (hire a collector or buy Larger pens).',
    'Night shift: the Farm can hire a 5th farmhand, and the Animal Farm a 4th keeper, a 4th collector and a 2nd vet.',
    'Aquarium: Online ticketing now costs $750,000.',
  ] },
  { v: '0.57', date: '2026-12-23', title: 'Waiters serve whole tables', items: [
    'Waiters only pick up a table\'s plates once all of them are ready, so a trip means the table can start eating. No more one plate here and one plate there.',
    'A trip is filled with as many whole tables as hands, tray or cart can hold. A table too big for one trip is started once a full load is ready, and the same waiter brings the rest.',
    'One waiter per table per course: nobody else brings half of a table someone is already serving.',
    'Waiters wait a moment at the pass when a table\'s last plates are almost cooked.',
    'Cooks finish tables already under way before starting a new table\'s dishes, so whole tables are ready sooner.',
    'Pastry waiters bring a table\'s desserts only when all of them are ready.',
    'Exceptions: a table about to walk out, or a full pass, still gets plates as they come.',
  ] },
  { v: '0.56', date: '2026-12-23', title: 'Long lines slow arrivals, Steakhouse back kitchen line', items: [
    'Restaurants: once 6 groups are waiting in line, new guests turn up less and less often with every extra group in line.',
    'Steakhouse: new Back kitchen line upgrade ($45,000) adds a third grill and a third cold station at the back of the kitchen, so more dishes cook at once.',
  ] },
  { v: '0.55', date: '2026-12-23', title: 'Smarter waiters and busboys, University unlock fixed', items: [
    'Waiters fill every trip: they grab every ready plate on the pass up to what they can carry (hands, tray or cart), whole tables first, and no longer wait for plates to come in pairs. They wait at the pass only a moment, for a plate of a table they are carrying that is about to finish cooking.',
    'Waiters deliver food before collecting payment, and serve along a route: nearest table first, then the nearest from there.',
    'Busboys clear several tables per trip, up to 8 plates in a tub (16 with a bus cart), nearest table next, then drop everything at the dishwasher. They never pick up more than the dish rack has room for.',
    'Fixed a deadlock: the University needed the Zoo\'s Mountain Forest, but Mountain Forest needs the University. The University now asks for the Rainforest habitat instead.',
  ] },
  { v: '0.54', date: '2026-12-23', title: 'Garage prices, Trattoria carts', items: [
    'Parking Garage: floor 5 now costs $250,000, floor 6 $400,000, and the Automatic exit $500,000.',
    'Trattoria: buy up to 4 serving carts ($4,000, $8,000, $14,000, $22,000).',
  ] },
  { v: '0.53', date: '2026-12-23', title: 'Popcorn maker needs more corn', items: [
    'The Movie Theater\'s Automatic popcorn maker now unlocks after 2,000 corn harvested at the Farm (was 500).',
  ] },
  { v: '0.52', date: '2026-12-23', title: 'Bigger Parking Garage', items: [
    'Two more floors: floor 5 ($40,000) once you own the Stadium, and floor 6 ($60,000) once you own the College Basketball Arena.',
    'Owning the College Football Stadium widens the garage with a second entrance. Each car takes the shorter line, and twice as many can wait outside.',
    'New upgrade after 10 City Hall decorations: Automatic exit ($60,000). A plate reader bills drivers as they reach the exit, so they leave without stopping at the toll booth.',
    'The parking fee is now set for you: $4 an hour, plus $5 for every City Hall decoration past 10. It no longer puts drivers off. The Fee section is gone; the fee shows at the top of the garage panel.',
  ] },
  { v: '0.51', date: '2026-12-23', title: 'Movie Theater freeze fixed', items: [
    'The Movie Theater no longer freezes on premiere day. An older version could delete the film a premiere was booked for, and the Theater then stopped every frame. A booked premiere with a missing film now gets a fresh 5 star film and goes ahead.',
  ] },
  { v: '0.50', date: '2026-12-23', title: 'A simpler Movie Theater', items: [
    'Films are no longer bought. Every screen gets a new film automatically every 2 days, free, each a different genre. The Kids Room always shows a family film. The Films tab lists what is on.',
    'Premieres run on a schedule: once the Grand Hall is open, a brand-new 5 star film premieres there every 3 days, booked for you at no cost. The Premieres tab shows the next date. The red carpet now adds 10% more premiere guests instead of being required.',
    'Nobody misses their show anymore. Guests with a ticket walk in even after the film has started. If they arrive after it ends, the same ticket gets them into the next showing.',
    'New snack upgrade: the Automatic popcorn maker ($45,000). It unlocks after 500 corn has been harvested at the Farm (counting from this update). Popcorn is ready the moment it is ordered, and cooks make everything else twice as fast.',
  ] },
  { v: '0.49', date: '2026-12-22', title: 'Fast-growth contract', items: [
    'Food Warehouse: a new upgrade, the Fast-growth contract ($90,000). Crops at the Farm and eggs, milk, wool, truffles, fish and meat at the Animal Farm take half as long to produce, as long as the warehouse is staffed.',
  ] },
  { v: '0.48', date: '2026-12-22', title: 'Buttons work while the clock runs', items: [
    'Clicking a buy or upgrade button while the game is running no longer gets lost. The side panels refresh a few times a second, and a click that landed during a refresh used to be dropped, so you had to pause to buy. Now the click goes through every time.',
  ] },
  { v: '0.47', date: '2026-12-22', title: 'Managers reorder ingredients', items: [
    'Cantina, Trattoria and Steakhouse: once you have a Manager, they buy ingredients from the supplier the moment the pantry hits zero (10 at a time, with cash, never on credit). The Trattoria no longer sits empty waiting for you.',
    'The Who does what list shows the Manager under Buy ingredients.',
  ] },
  { v: '0.46', date: '2026-12-22', title: 'Bug sweep: cleaner closing, fairer ratings, busier Mall', items: [
    'Theater: no new shows start after closing time and no new moviegoers arrive. Anyone whose show won\'t start gets a refund, and the long line of people along the sidewalk is gone.',
    'Theme Park: at closing, people far back in a ride line give up their place and head for the gate, so the park empties properly.',
    'Zoo and Theme Park: litter no longer carries over from one day to the next (the night crew sweeps up), and janitors clean faster. Zoo visitors drop less litter, and at closing they stop lingering at exhibits.',
    'Food Warehouse: a full restaurant pantry no longer gets more dry ingredients (the Cantina had piled up over 2,000). Meat is sent sooner, so chicken wings and other meat dishes stay on the menu.',
    'Cantina: the first goal card ("Serve 100 meals to unlock the Farm") goes away once the Farm is open. Every restaurant\'s Who does what list names the Food Warehouse driver when they buy your ingredients.',
    'City Hall: the Aquarium\'s description no longer mentions exhibit fees. The last decoration, the skylight, is now a thin gold frame instead of a big disc covering the desk.',
    'College stadiums: on game day the team card says the game is on now.',
    'Farm: crops wait longer before they spoil, and the rating is fairer on a big farm.',
    'Animal Farm: troughs hold twice as much feed, so keepers keep every pen fed. The beef pen says its beef goes straight to the butcher.',
    'Shopping Mall: shoppers walk faster, browse a little quicker, and up to 160 groups can be inside, so the arcade, sushi bar and shops earn from early in the day.',
    'Parking Garage: many more drivers come, and more again as your city grows.',
    'General Store: the stockroom racks show boxes for the stock waiting in the back.',
    'Hospital: hire up to 4 nurses and 2 janitors, and patients come more often.',
    'Hotel: maids clean rooms faster, and guests given a lesser room no longer flash a red message over the desk.',
    'Higher ratings for well-run venues: Airport, Harbor, college stadiums, Theme Park and Zoo.',
    'Theme Park: every coaster now stays inside the park fence.',
    'Money popups at the same spot join into one number at the Hotel, Bus Station and City Transit, so they no longer pile up.',
    'Side panel headers no longer wrap awkwardly (Steakhouse, Theater, Aquarium, college stadiums).',
  ] },
  { v: '0.45', date: '2026-12-21', title: 'Night shifts, organic produce and better tips', items: [
    'Permits cost exactly what the goals say: the Farm is $750 (a rounding step had made it $1,000).',
    'More goals: City Hall decorations, Organic produce, the Night shifts, the two college venues, and a gold star for every venue.',
    'Hotel: guests walk round the reception desk instead of through the office behind it.',
    'Hotel: the linen closet starts smaller (a set for every other room plus a few spares) and grows as you open more rooms.',
    'Trattoria and Steakhouse bars empty naturally at closing: last drinks, then guests walk out instead of vanishing.',
    'Farm and Animal Farm: Night shift upgrade (needs the University) keeps the crew working after 8 pm until the day ends.',
    'Farm: Organic produce upgrade (needs 5 City Hall decorations): the market pays double.',
    'Aquarium: step-by-step tips for opening (crew, a Reef gallery aquarist, species, Start day). Newer venues get a first-visit tip too.',
    'Animal Farm: shade trees only stand in pens you have built (no more floating tree).',
    'Bus Station: Grand waiting hall upgrade with 12 more seats and room for 16 in line.',
  ] },
  { v: '0.44', date: '2026-12-21', title: 'Campus street', items: [
    'The University, College Football Stadium and College Basketball Arena now sit together on their own street, below the Zoo and across the south road from the Theme Park.',
  ] },
  { v: '0.43', date: '2026-12-18', title: 'Coasters always moving', items: [
    'Theme Park roller coasters now do slow empty laps when they are not open to riders: before the day starts, after it ends, or when no ride operator is free. Only a broken coaster stands still.',
    'Open coasters with an operator still run full speed with two trains of riders.',
  ] },
  { v: '0.42', date: '2026-12-18', title: 'Bigger roller coaster trains', items: [
    'Theme Park: the big coaster trains are larger, with a white trim and riders, so you can follow them around the track from the map. Two trains per big coaster, half a lap apart.',
    'A coaster runs only while it has a ride operator (each operator runs two rides in their land) and the park is open. A coaster with no operator waits in its station with a single train, and its tag says "needs an operator".',
  ] },
  { v: '0.41', date: '2026-12-18', title: 'A livelier Theme Park, and skin-tone crowds', items: [
    'Theme Park: the big roller coasters run two trains, the Sky Wheel turns faster, the carousel horses bob, and the safari jeep and rapids rafts move quicker.',
    'Theme Park: attractions that used to stand still now have one small moving touch each. The castle flies waving pennants, kids bounce in the ball pit, little diggers work the dino dig, a bat circles the haunted manor, the Cocoa Lodge chimney smokes, laser beams sweep over Laser Tag, a pretzel turns on the Festhaus roof and a grinning face bounces on the Laugh Factory.',
    'Theme Park, Zoo and University: the visitor dots are now skin tones instead of bright colours, so the crowd reads as people without pulling your eye from the map.',
  ] },
  { v: '0.40', date: '2026-12-18', title: 'Industrial dishwasher', items: [
    'New upgrade at the Cantina ($25k), Trattoria ($35k) and Steakhouse ($60k), once you own the Industrial Factory: the Industrial dishwasher. Its rack holds 30 dirty plates and it washes a full load in 4 seconds (the plain dishwasher does 8 plates in 10). It includes the plain dishwasher.',
  ] },
  { v: '0.39', date: '2026-12-18', title: 'Theater rooftops, a second usher, auto premieres, online reservations', items: [
    'Theater: the grey space behind the lobby is now the cinema seen from above. Each screen has its own colour-trimmed roof with its name on the front, air handlers and skylights. The Grand Hall has a NOW SHOWING billboard, the IMAX a glowing dome, the Kids Room balloons and the VIP Lounge rooftop planters. Screens you have not opened yet show as concrete shells behind scaffolding.',
    'Theater: screens start every day clean, including the first day after loading, so nothing needs cleaning at opening.',
    'Theater: you can hire a second Usher. They check the next ticket in line while the first usher works the podium.',
    'Theater: every 4 or 5 star film you license now gets its own premiere automatically, with one star on the carpet. It is booked for tomorrow as soon as the Grand Hall is free, so with several films they take turns. You still need the Grand Hall and the red carpet.',
    'Theater: new Online reservations upgrade ($600,000, once every screen is open). Every guest books online and walks straight past the box office and the ticket check.',
  ] },
  { v: '0.38', date: '2026-12-18', title: 'Bus carts everywhere, and a close button on the day card', items: [
    'Bus carts are now an upgrade at the Cantina, the Trattoria and the Steakhouse, one per busboy. They unlock once you own the Industrial Factory.',
    'The end-of-day card has an X in the corner. Close it to look around your city at night, then press Start day at the top when you are ready.',
  ] },
  { v: '0.37', date: '2026-12-18', title: 'Alumni gifts, two pastry waiters, bus carts', items: [
    'University: once the Rotunda is built, there is a 15% chance each day that an alumnus gives $60,000 to $100,000. It shows on the day card.',
    'Steakhouse: you can hire a second Pastry waiter ($32,000), with a dessert cart of their own.',
    'Steakhouse: new Bus carts upgrade, one cart per busboy ($20k, $30k, $40k, $50k). A busboy with a cart clears table after table, up to 16 dirty plates, before heading to the dish window.',
  ] },
  { v: '0.36', date: '2026-12-18', title: 'University professors fix', items: [
    'With every school built, the University needs 18 professors to teach every seat. It no longer asks for 20, so it can reach 100% and earn its gold star.',
    'The Professor row now says "Every classroom seat is taught" once you have enough.',
  ] },
  {
    v: '0.35', date: '2026-12-18', title: 'Still closing, and busier parks',
    items: [
      'The closing banner is gone. After closing time the notification bell turns into a "Still closing" button: click it to see every venue still emptying out (tables still eating, visitors heading out), and click a venue to go there.',
      'Zoo: every habitat you open lets visitors in 15% faster (+75% with all six), and up to 1,500 visitors can be inside at once (was 690).',
      'Theme Park: every land you open lets visitors in 15% faster, at the gate too (+75% with all six), and up to 1,500 visitors can be inside at once (was 1,100).',
    ],
  },
  {
    v: '0.34', date: '2026-12-18', title: 'Faster closing and a closing banner',
    items: [
      'Restaurants close faster. At closing time the kitchen closes: parties that haven\'t ordered yet go home (no rating lost), and anyone who has ordered is still served.',
      '"Check, please": after closing, guests still eating finish twice as fast, and no new course is started.',
      'Tables are cleared overnight, so the day no longer waits for the bussers. If anything is still stuck, everyone goes home 40 seconds after closing instead of 75.',
      'New closing banner: after closing time, a strip under the top bar lists every venue still emptying out (tables still eating, visitors heading out). Click a venue to go there. It disappears once everything is closed.',
    ],
  },
  {
    v: '0.33', date: '2026-12-18', title: 'Steakhouse last call',
    items: [
      'Steakhouse: at 8pm only the first 4 parties in line stay. Everyone behind them is sent home (politely: no rating lost).',
    ],
  },
  {
    v: '0.32', date: '2026-12-18', title: 'Pastries made ahead',
    items: [
      'Steakhouse: with the Sous chef hired, pastries are made ahead. A dessert order goes straight onto the pastry shelf, with no cook needed, so the Pastry waiter can load his cart almost at once. If the shelf is full, the extra orders wait for a cook as before.',
    ],
  },
  {
    v: '0.31', date: '2026-12-18', title: 'Steakhouse pastry waiter',
    items: [
      'Steakhouse: the server line now goes up to 16 plates, with two more upgrades after the 12-plate line.',
      'Steakhouse: hire a Pastry waiter. He always pushes a dessert cart, waits at the pastry station until he can load 8 pastries, then serves as many tables as he can in one round. He goes out with fewer when no more desserts are coming, a table is getting restless, or the restaurant is closing. The pastry shelf now holds 8 plates, and your other waiters leave desserts to him unless a table is about to give up.',
      'Trattoria: at 8pm everyone still waiting in line is sent home (politely: no rating lost).',
    ],
  },
  {
    v: '0.30', date: '2026-12-18', title: 'Exhibits and coasters that need other venues',
    items: [
      'Aquarium: the Shark tunnel now needs the Hospital, and the Deep ocean hall needs the Zoo. Exhibits you already own stay open, and the Aquarium\'s capacity and gold star count only the exhibits you can buy.',
      'Zoo: the Mountain Forest permit now needs the University.',
      'Theme Park: each big roller coaster needs a partner venue with everything bought (its gold star): Dragon\'s Den the Hotel, Raptor Run the Zoo, Kraken\'s Revenge the Aquarium, Grave Digger the Hospital, Avalanche the Stadium and Rocket Launch the Airport.',
      'Home page: each city now shows the right number of venues, and what it earned on its last day instead of the meal count.',
    ],
  },
  {
    v: '0.29', date: '2026-12-17', title: 'The Theme Park opens',
    items: [
      'New venue: the Theme Park. A hexagon twice the size of the Zoo, with Main Street Plaza in the middle and six themed lands around it. Fairytale Kingdom comes with the park; buy permits for Dino Valley ($175k), Pirate Cove ($250k), Haunted Hollow ($300k), Frost Peak ($350k) and Galaxy Zone ($450k).',
      '49 attractions to build: big roller coasters that sweep across the lands (Dragon\'s Den, Raptor Run, Kraken\'s Revenge, the wooden Grave Digger, Avalanche and Rocket Launch), the Headless Horseman pendulum, the Frostbite Plunge boat drop, kids\' rides (Little Dipper, Splash Pad, Beanstalk Climb, Giant\'s Toy Box), two outdoor theaters, the indoor Laugh Factory and the Festhaus.',
      'Visitors buy a day pass ($30, plus $1 for every attraction you have built), queue for the rides they like and give up if a line is too long. Rides break down, and mechanics fix them. Hire ride operators for each land, entertainers for the shows and vendors for food and shops.',
      'Click Main Street to walk around the plaza up close. On the park map visitors are dots and staff are little people.',
      'Upgrades: Fast Pass, shade, ride photos, lockers, a park app, a second gate, a daily parade, fireworks and season passes. Partner deals with the Hotel, Airport, Factory and Food Warehouse.',
      'Now available with the Theme Park: its City Transit station, a General Store kiosk and the Mall\'s Thrill Zone Merch.',
    ],
  },
  {
    v: '0.28', date: '2026-12-16', title: 'The Harbor opens',
    items: [
      'New venue: the Harbor (level 20). Cruise ships on one side, container ships on the other. Open it from the city map once you have unlocked it.',
      'Three views: an overview of the whole harbor, the cruise terminal (check-in, security, the waiting lounge and the gangways, with a departures board) and the container yard (cranes, stacks and the truck gate).',
      'Cruise berths: the Island Hopper calls every day; buy berth 2 for the Sunset Coast (every 2 days) and berth 3 for the Grand Voyage (every 3 days, needs the deep-water dredge and a tugboat captain). Passengers pay a port fee, shop in the terminal and miss the ship if the lines are too slow. Arriving passengers go into the city as tourists.',
      'Cargo: a container ship every other day at each cargo berth. Every box lifted pays a handling fee, ships that leave on time pay a bonus and late ones a penalty, and trucks clear the yard. More cranes, dock workers, a dispatcher, cold storage and automated stacking speed it up.',
      'Partner deals at the Harbor: Factory goods earn 30% more shipped by sea, Food Warehouse and General Store stock 10% cheaper, and a Hotel cruise package.',
      'Now available with the Harbor: the Aquarium\'s Shipwreck Lagoon, the Mall\'s Sea & Sail Outfitters, a City Transit station and a General Store kiosk.',
    ],
  },
  {
    v: '0.27.4', date: '2026-12-15', title: 'Zoo stars move to the Exhibits list',
    items: [
      'The Zoo map no longer shows a star on fully bought exhibits: the map only shows prices on exhibits for sale.',
      'In the Exhibits tab on the right, a gold star now sits before the name of every exhibit where everything has been bought.',
    ],
  },
  {
    v: '0.27.3', date: '2026-12-15', title: 'Cleaner Zoo map',
    items: [
      'Exhibit names are gone from the Zoo map so they no longer cover the animals. A fully bought exhibit shows just a small gold &#9733;, and one for sale shows just its price. Click an exhibit to see its name and details.',
    ],
  },
  {
    v: '0.27.2', date: '2026-12-15', title: 'Zoo exhibit stars and black panthers',
    items: [
      'A gold &#9733; now shows next to a Zoo exhibit\'s name on the map once everything in it is bought: the animals, its second species if it has one, the viewing deck, enrichment and the habitat upgrade.',
      '<b>Black panthers</b> can now join the Jaguars, as a second species like the Gazelles with the Giraffes ($18,000, +30% draw). The exhibit is now called Jaguars &amp; black panthers.',
    ],
  },
  {
    v: '0.27.1', date: '2026-12-15', title: 'Fully built Zoo now gets its gold star',
    items: [
      'A fully built Zoo never got its gold star, because the check also counted the Entrance Plaza as a habitat to buy a permit for, a place needing two keepers, and its fountain, gate and stalls as exhibits. None of those can be bought. The Zoo now counts only its six habitats and 40 exhibits.',
    ],
  },
  {
    v: '0.27', date: '2026-12-15', title: 'Aquarium gift shop upgrades and growing capacity',
    items: [
      '<b>Gift shop upgrades</b> (click the Gift shop): a Plush toy wall ($6,000), a Kids\' craft corner ($12,000), Ocean books and posters ($20,000, also +$2 a souvenir) and a Glowing jellyfish lamp display ($35,000). Each one sends visitors home happier, which lifts the Aquarium rating, and appears in the shop.',
      'With all four, a test day raised the rating 0.3★ instead of 0.1★.',
      '<b>Capacity grows with your exhibits:</b> each exhibit you open makes room for more visitors at once, and opening the last one brings the Aquarium to 1,000. The Entrance hall shows how many are inside and how many were turned away because it was full.',
    ],
  },
  {
    v: '0.26.2', date: '2026-12-15', title: 'Bigger Aquarium crowds',
    items: [
      'An Aquarium exhibit now holds 60 visitors before newcomers see a different one first (was 20).',
      'The Aquarium can hold up to 1,000 visitors at once (was 600). Your ticket clerks are still what limits how many get in.',
      'A room only counts as crowded for the rating once more than 42 people are in it (was 14), to match the bigger exhibits.',
    ],
  },
  {
    v: '0.26.1', date: '2026-12-14', title: 'Aquarium rating fixed',
    items: [
      'The Aquarium rating could not climb: a visit took so long that almost nobody finished the tour before closing, and the rating counted every visitor sent home part-way as unhappy.',
      'Visitors now walk through each exhibit more briskly, reach the benches faster and hurry through halls you have not opened yet. A full tour fits in a day for early arrivals.',
      'When an exhibit is packed (20 inside), visitors see a different one first and come back to it later, instead of walking straight through it for nothing.',
      'The rating now judges each visitor on the share of your exhibits they saw. Visitors the doors close on are not marked down for running out of time, and anyone who never reached an exhibit does not count.',
      'On a test save the rating target rose from about 2.9★ to 4.1★, with takings unchanged. Clean water, more species, a guide and fewer crowded rooms push it higher.',
    ],
  },
  {
    v: '0.26', date: '2026-12-14', title: 'Cross-venue perks are now upgrades you buy',
    items: [
      'Perks that used to switch on by themselves when another venue opened now have to be bought. Opening the other venue still unlocks the option; each one shows "Needs …" until then.',
      '<b>Hotel:</b> Online reservations ($40,000, Upgrades, needs the General Store).',
      '<b>Aquarium:</b> Online ticketing ($60,000, Upgrades, needs the Airport).',
      '<b>Movie Theater:</b> under Partner deals in the snacks tab: Online ticketing ($60,000, needs the Airport), a Food Warehouse deal ($15,000, snack stock 15% off) and a Farm supply deal ($6,000, snack stock 10% off).',
      '<b>Food Warehouse deals</b> (15% off food) are also bought at the Stadium ($25,000), the college football stadium ($120,000), the basketball arena ($90,000), the University ($60,000, Commons food) and the Mall ($40,000, food court and sushi fish).',
      '<b>General Store:</b> a Factory supply deal ($40,000, needs the Industrial Factory) removes the 50% out-of-town mark-up.',
      '<b>Hospital:</b> a Vet training program ($45,000) makes sick animals at the Aquarium, Animal Farm and Zoo heal twice as fast.',
      'If you already had any of these for free, buy them again in the venue\'s Upgrades or Partner deals to switch them back on.',
    ],
  },
  {
    v: '0.25', date: '2026-12-14', title: 'Completed venues, horses, suites and new cross-venue unlocks',
    items: [
      '<b>Goals moved to a tab at the top.</b> Click <b>Goals</b> next to the clock to open the list, and click a goal to go straight to its venue.',
      'The green money popups under the cash button are gone. The venue bar now scrolls, so every venue can be reached.',
      '<b>Completed venues:</b> once you\'ve bought every upgrade and hired every worker at a venue, it gets a gold star and a faint gold glow on the city map, and a ★ in the Money screen and City Hall.',
      '<b>City Hall decorations you buy:</b> a new Decor tab has two decorations per venue. The first unlocks when you own the venue, and the second (a gold trophy) when the venue is complete. Each one costs more than the last, and the hall gets grander as you add them.',
      '<b>The Gift Shop is now the General Store.</b>',
      '<b>Online reservations at the Hotel</b> (with the General Store): only the guests who booked a room come, so nobody is turned away when the rooms are full.',
      '<b>Online ticketing at the Aquarium and Movie Theater</b> (with the Airport): 80% of visitors bought tickets online and walk straight past the ticket line.',
      '<b>Horse training at the Animal Farm</b> (with the Stadium): build a riding ring and stable ($60,000) at the west end and hire a Horse trainer. Riders pay $30 a lesson, and you can book a <b>Horse show</b> at the Stadium: no fee, and the farm is paid $4,000 per show. Two more horses cost $30,000.',
      'The Animal Farm yard is roomier: the pens are spread further apart.',
      'A third Animal keeper can be hired once you have the Zoo.',
      '<b>Zoo animals that need other venues:</b> emperor penguins need the Aquarium\'s Cold waters, gorillas the Hospital\'s operating room, snakes the Hospital pharmacy, the insect house the University\'s Science building, and giant pandas and Komodo dragons the Airport.',
      '<b>Suites at the college venues:</b> both the football stadium and the basketball arena can build Luxury suites, sold every home game. Donor suites are now an upgrade you can build after the team\'s first win. Saves where they had already opened keep them.',
      'Both college venues have a <b>Back to the University campus</b> button. Their locked labels on the city map now say "With the University", not "With the Hotel".',
      'Zoo and University staff now show as little people in uniform instead of big dots. Visitors and students are still dots.',
      'The Aquarium\'s day-end card now breaks down its wages: hall staff, and the aquarists, divers, vets and water chemists in each exhibit.',
      '<b>Prices:</b> everything at the Steakhouse costs much more (decorations $20,000 / $45,000 / $90,000, the never-ending line $300,000, staff and tables about 4 times as much). Staff and upgrades at the later venues now cost more to match their higher permit prices, and everything at the college stadiums costs about 5 times as much.',
    ],
  },
  {
    v: '0.24', date: '2026-12-14', title: 'The Airport',
    items: [
      '<b>New venue: the Airport (level 19).</b> Its main screen is the whole airport from above: the runway, the control tower, the three terminals, check-in and security, and baggage claim. Click any of them, or use the buttons on its card, to see that section close up with real people.',
      '<b>Check-in &amp; security:</b> passengers queue at the check-in desks and drop their bags, which ride the belt behind the desks. Then they wind through the rope line to the X-ray lanes and walk through the scanner. Some get pulled aside for a bag check.',
      '<b>Three terminals, each with named routes.</b> Regional (2 gates): Norfolk and Richmond. Domestic (4 gates, $250,000): Los Angeles, New York City, Dallas and Miami. International (8 gates, $600,000, needs the long runway): London, Paris, Rome, Tokyo, Hong Kong, Sydney, Rio de Janeiro and Cape Town. Each terminal comes with its first gates open, and you buy the rest one by one.',
      '<b>A departures board in every terminal</b> lists each gate\'s flight, its status (Scheduled, On approach, Landing, Unloading, Cleaning, Boarding, Final call, Departed or Delayed), and how many passengers are getting off and boarding.',
      '<b>Baggage claim:</b> arriving passengers wait around the carousels while their bags go round, then head into the city.',
      '<b>Tourists pay the tourist price.</b> Every arriving passenger is a tourist who pays more at your other venues (20%, or 25% from international flights). Some stay at the Hotel, more with the Hotel shuttle, and the rest visit the Aquarium, Zoo or Theater.',
      '<b>Staff:</b> check-in agents, security officers and gate agents (the opening crew), baggage handlers, ground crew, an air traffic controller, shop staff and a manager. Passengers who don\'t get through check-in and security in time miss their flight and lower the rating.',
      '<b>Upgrades:</b> up to 4 security lanes, online check-in, self-service bag drop, up to 3 baggage carousels, the long runway, a control tower upgrade (fewer weather delays) and the Hotel shuttle. Airside shops: a snack stand, café, newsstand, duty-free, sports bar and the business lounge.',
      'City Transit can now build a station at the Airport, and the Gift Shop can open an airport kiosk.',
    ],
  },
  {
    v: '0.23', date: '2026-12-12', title: 'The Zoo and the University, rebuilt in 3D',
    items: [
      '<b>The Zoo is now built from the same low-poly 3D pieces as the rest of the city</b>, in place of the flat painted map. Each habitat is a set of raised plots in its colour, with sand paths between them, wooden fences, ponds and rivers, and its own trees and rocks: acacias on the Savanna, jungle in the Rainforest, icebergs in Polar, peaks and pines in Mountain Forest, red rocks in the Outback and cacti in the Desert.',
      '<b>Real animal models</b> walk around every exhibit, all 50 species, facing the way they walk. Babies are smaller, and sick animals lie down.',
      '<b>Name tags</b> float over each exhibit (with its price if you can buy it), and each habitat has a banner, grey with its permit price until you open it.',
      '<b>The University campus is also 3D now:</b> every building is a model on its own footprint, from the domed Rotunda with its columns to the glass Business tower, the Engineering workshop with its wind turbine and the Observatory on its hill. Buildings you haven\'t bought are grey, and dorm floors you haven\'t built are bare scaffolding.',
      'The Zoo\'s gate panel now gives the right ticket price ($20, +$1 per exhibit).',
    ],
  },
  {
    v: '0.22', date: '2026-12-12', title: 'The University, plus college football and basketball',
    items: [
      '<b>New venue: the University (level 18).</b> Its main screen is the painted campus map. Hire an admissions officer, a professor and a groundskeeper, and the first class enrolls straight away. Students pay tuition and dorm rent every day and eat at the Campus Commons.',
      '<b>Grow the campus building by building:</b> the Math, Science and Engineering buildings, the Business, Medical and Arts &amp; Music schools, the Space Observatory, two libraries, the Health Center, Rec Center, Aquatics Center, Campus Store, parking and the Rotunda. Dorms are built floor by floor. Classroom seats, dorm beds and professors decide how many students you can take, and new students enroll at the start of each 10-day term.',
      '<b>Graduation milestones.</b> Once 75 students have graduated in a subject (40 in Astronomy), a perk switches on for good: Engineering speeds up the Factory, Medicine the Hospital, Science keeps zoo and aquarium animals healthier, Math cuts wages 5%, English brings the Theater more moviegoers, Arts &amp; Music grows Stadium concerts, and Business makes new venue permits 10% cheaper.',
      '<b>Two new venues opened from the campus map, $1,000,000 each:</b> the College Football Stadium (the City U Owls, at home every 3 days) and the College Basketball Arena (the City U Hawks, at home every 2 days, with concerts and showcases in between). Each has its own crew, coaches, upgrades, rating and day card. Students fill a cheap student section; city fans pay full price.',
      '<b>Donor suites.</b> After a team\'s first win its donor suites open. After every home game there is a 10% chance a donor gives a big one-day donation, 5% more for each win in a row, at most once a week per team.',
      '<b>The football stadium helps the City Stars:</b> while it is open, the Stadium\'s home team wins 5% more often.',
      '<b>City Transit</b> can now build a station at the University.',
    ],
  },
  {
    v: '0.21.8', date: '2026-12-12', title: 'Zoo tickets grow with the zoo',
    items: [
      '<b>Zoo: the ticket now grows as you build.</b> It starts at $20 and goes up $1 for every exhibit you own, so a zoo with all 40 exhibits charges $60 instead of a flat $30.',
      '<b>Zoo: enrichment brings more visitors.</b> Each exhibit with enrichment now adds 2% more visitors to the whole zoo, instead of only raising its own exhibit\'s draw. It still lets the animals have babies.',
    ],
  },
  {
    v: '0.21.7', date: '2026-12-12', title: 'Cheaper aquarium tickets',
    items: [
      '<b>Aquarium: the entry ticket starts at $8</b> instead of $12. Each exhibit, every 3 species and each seat upgrade still add to it, so a fully built Aquarium charges about $54.',
    ],
  },
  {
    v: '0.21.6', date: '2026-12-12', title: 'No more aquarium exhibit fees',
    items: [
      '<b>Aquarium: exhibits no longer charge a fee.</b> Walking through an exhibit used to cost visitors $4, plus $1 for each species and seat upgrade in it. Now the entry ticket covers everything. A fully built Aquarium earns roughly half as much per visitor as before.',
    ],
  },
  {
    v: '0.21.5', date: '2026-12-12', title: 'The Entrance hall is the aquarium\'s hub',
    items: [
      '<b>The Jellyfish tower, Deep ocean hall and Show arena now open onto the Entrance hall</b> instead of the fountain park. From the Entrance hall you can walk to any of them, or to the Reef café.',
      '<b>Where visitors go after buying a ticket:</b> 30% start at the Reef gallery, 20% each head straight to the Jellyfish tower, the Deep ocean hall or the Show arena, and 10% stop at the Reef café first. Exhibits you have not bought yet drop out of the choice.',
      '<b>Nobody misses an exhibit.</b> Visitors who take a shortcut finish the route from there, then walk back through the Entrance hall to see the exhibits they skipped, and leave through the gift shop.',
    ],
  },
  {
    v: '0.21.4', date: '2026-12-12', title: 'Rare aquarium animals sooner, with progress shown',
    items: [
      '<b>Sawfish:</b> now unlocks after 250 visitors through the Shark tunnel, down from 500.',
      '<b>Giant squid:</b> now unlocks after 500 visitors through the Deep ocean hall, down from 1,000. Visitors already counted still count.',
      '<b>See how close you are.</b> Locked animals with a counted condition now show your progress and a bar in the exhibit\'s collection book, for example "120 / 250 so far" for the Sawfish. This also covers the conditions counted in days, like the Seahorse, Blue lobster, Lion\'s mane, Sea otter and Anglerfish.',
    ],
  },
  {
    v: '0.21.3', date: '2026-12-12', title: 'Hotel linen fixed, farms close at night, aquarium ticket lines',
    items: [
      '<b>Hotel: rooms no longer get stuck.</b> Clicking a dirty room on the room board used to reserve it for you, but nobody ever came to clean it, so the maids skipped it for the rest of the session. Clicking a room now puts it first in line for the maids.',
      '<b>Hotel: always more linen than rooms.</b> You now have a set of linen for every room you own, plus 12 spares, plus the Fine linen upgrades. Opening the deluxe floors, the suites or the penthouse adds linen for the new rooms. Older saves get their closet topped up.',
      '<b>The Farm and the Animal Farm close at 8 pm.</b> Farmhands, the Foreman, keepers, collectors, millers and butchers finish what they are doing and go back to their posts. The market stand and the trucks stop starting new runs. A vet still treats a sick animal.',
      '<b>Shopping Mall: four new decorations.</b> Atrium greenery ($15,000), atrium fountains ($30,000), hanging art and banners ($22,000) and pendant lights ($35,000). Each brings 4% more shoppers and raises the rating, and you can see them in the mall.',
      '<b>The Food Warehouse delivers to the Shopping Mall.</b> Its Deliveries card has a Shopping Mall row for the sushi bar\'s fish, and the Delivery driver sends a truck on their own when the fish runs low.',
      '<b>The Steakhouse no longer has a Gift Shop kiosk.</b> If you bought one, its price and its clerk\'s fee are refunded, and its stock goes back to the Gift Shop.',
      '<b>Aquarium: one line per ticket clerk.</b> Each clerk now has their own line of up to 20 people in front of their window, so 3 clerks means 3 lines. Newcomers join the shortest line, and only turn back when every open line is full.',
      '<b>Aquarium: crowded exhibits get walked past.</b> If an exhibit already has 20 people inside, visitors carry on to the next one.',
      '<b>Aquarium: the fountain park is no longer a break.</b> The only way out of an exhibit into the park is now the Reef café, and 85% of visitors carry straight on to the next exhibit instead. The park benches are now where café diners eat when the café tables are full.',
    ],
  },
  {
    v: '0.21.2', date: '2026-12-12', title: 'Aquarium visitors see the whole aquarium',
    items: [
      '<b>Visitors now walk the whole tour.</b> A break in the fountain park or at the Reef café used to send visitors back in further along the route, so from the Entrance hall and the Jellyfish tower they skipped the Reef gallery, the Touch pool, Cold waters and the Shark tunnel. Now they come back in where they left and carry on to the next exhibit. Nobody takes a break before seeing an exhibit, or late in the day when it would cost them the rest of the tour.',
      'Visitors stroll through each exhibit a little faster and sit on benches a little less, so a whole tour fits in a day. On a test save, visitors through the Shark tunnel went from 0 to 21 a day, and through Cold waters from 1 to 47.',
      '<b>No cap on Aquarium visitors.</b> It used to stop letting people in at about 46. Now the ticket desk is the limit: if the line is very long, newcomers turn back without hurting your rating, and an alert tells you to hire another ticket clerk. Visitors who give up in line still count against the rating, but at most 0.8 stars a day.',
      '<b>Blue lobster: a new condition.</b> It now arrives once the Touch pool water has stayed above 70% for 2 days, instead of turning up at random in a fish delivery (which almost never happened once a Farm trucker brought the fish).',
    ],
  },
  {
    v: '0.21.1', date: '2026-12-11', title: 'Faster desserts at the Steakhouse, a smoother zoo plaza',
    items: [
      '<b>Steakhouse: desserts wait at the pastry station.</b> Finished lava cakes, cheesecakes and crème brûlées sit on a shelf at the pastry station (room for 4) and waiters pick them up there, so they no longer take up space on the server line.',
      '<b>Steakhouse: the server line can hold up to 12 plates.</b> Two new tiers of the Longer server line upgrade: 10 plates ($3,000) and 12 plates ($6,000). It now fills from the kitchen door end, so waiters walk less.',
      '<b>Zoo: the Entrance Plaza no longer glitches.</b> People in the plaza had been swapping places and changing shirts whenever someone came or went. Each visitor now keeps the same look the whole time they are in the plaza, and the plaza shows up to 140 people instead of 90.',
      '<b>Aquarium: the entry ticket starts at $12</b> instead of $6. Opening more exhibits still raises it from there.',
    ],
  },
  {
    v: '0.21', date: '2026-12-11', title: 'City Transit opens',
    items: [
      '<b>City Transit (level 15) is open.</b> Its main screen is Central Station: riders come in from the street, tap through the gates and take a tram from the street platform or, once you build the metro, a train from the platform below. Hire a tram driver and a station attendant to open it.',
      '<b>Stations at your big attractions.</b> Build a tram stop at the Aquarium, Theater, Stadium, Zoo or Mall for 10% more visitors there, or upgrade it to a metro station for 20%. The University, Airport, Harbor and Theme Park get stations when they open. Each stop also brings more riders, and fares, to Central Station.',
      'Fares are $5 by tram and $8 by metro. Buy more trams and trains for more frequent service, and watch the morning and evening rush: if a platform gets too full, riders give up and walk, and your stations bring fewer visitors.',
      'Staff: tram drivers, train operators, station attendants, a maintenance crew who fix worn-out vehicles, a fare inspector (without one, some riders slip through without paying), a dispatcher who runs trains closer together at rush hour, and a manager.',
      'Upgrades: tap-to-ride cards, longer trains, express metro, platform screen doors, night service, a newsstand and a coffee cart. Central Station connects to the Bus Station.',
    ],
  },
  {
    v: '0.20.1', date: '2026-12-11', title: 'A calmer closing time',
    items: [
      'Closing time is back to how it was: seated tables get the same time to finish as before, and guests are no longer extra patient after last call.',
      '<b>At closing, parties no longer all stand up and leave at the same moment.</b> Anyone sent home goes one party at a time, a second or two apart, so the room empties naturally.',
    ],
  },
  {
    v: '0.20', date: '2026-12-11', title: 'Animal Farm dishes fixed, steadier restaurants, a busier Stadium',
    items: [
      '<b>Stadium: the City Stars play at home every other day</b>, and there is no longer a limit of 4 events a week: book concerts, the circus, monster trucks and festivals on any day in between.',
      '<b>Stadium: the boss orders snacks automatically</b> on event days, topping the stands up to what the crowd will eat. Turn it off in the Food tab if you want to buy them yourself.',
      '<b>Restaurants: seated guests are looked after first.</b> A table getting restless while it waits to order is now seen before the next plate run, the longest-waiting table orders first, and waiters no longer stand at the pass holding one plate while other tables wait.',
      'Waiting for the next course drains patience half as fast as waiting for the first.',
      'A new alert tells you when seated tables are getting restless: that means you need another waiter.',
      '<b>Chicken wings, turkey breast and pork chops can now be bought in the Menu tab</b> of the Cantina ($600), the Trattoria ($1,200) and the Steakhouse ($2,500), once the Food Warehouse is open. They are cooked while the warehouse has delivered that meat.',
      'Fixed: these dishes showed as "undefined" in order bubbles and on the cooking stations. They now have their own pictures.',
      '<b>Waiters carry as much as they can.</b> A waiter now picks up every ready plate that fits in their hands, on their tray or on a serving cart, from several tables at once, then serves those tables nearest first. A table\'s plates are claimed together, so two waiters no longer split one table\'s order.',
      '<b>Sharper picture on slower computers.</b> When the game lowers its resolution to keep up, it no longer drops below one pixel per screen pixel, which had made the zoo map and its labels blurry.',
      'Zoo map: hovering an exhibit at the edge of the zoo (like the lions) no longer lights up an area outside the map. The tortoises and the emus &amp; ostriches moved inside the zoo, as they had been drawn just past its edge.',
    ],
  },
  {
    v: '0.19', date: '2026-12-11', title: 'The Shopping Mall opens, and a gentler closing time',
    items: [
      '<b>The Shopping Mall (level 17) is open.</b> Hire a janitor, a security guard and a customer service desk to open it. It has three views, like the Aquarium\'s rooms: Floor 1, Floor 2 and the Food court. Shops are their front windows: shoppers walk in and come back out with a bag.',
      '<b>Lease the shops.</b> Floor 1 has Everyday Threads, Maison Lumière (needs a 4★ mall), Big Field Sports, Stuff-a-Pal Workshop and Pixel Grove. Floor 2\'s shops come from your other venues: the Factory Outlet and Wild Things Pet Shop now, and Campus Books, Sea &amp; Sail Outfitters and Thrill Zone Merch once the University, Harbor and Theme Park open. Each pays daily rent plus a share of its sales.',
      '<b>Halloway\'s department store</b> fills both floors at the end of the mall. Its ground floor ($150,000) and upper floor ($120,000) are unlocked separately, and each brings more shoppers to its floor.',
      '<b>Run your own businesses too:</b> an Arcade (claw machine up to a VR booth), a rotating sushi conveyor bar, a kids playground with a party room, a bubble tea kiosk, and a Gift Shop kiosk.',
      '<b>The Food court</b> has 7 counters: Golden Dragon, Southern Fried, Spice Route, Olive &amp; Za\'atar, Big Stack Burgers, Polar Scoops and The Chippy, plus pretzel and cookie kiosks. Each counter needs a cashier and a cook. People line up to order, then eat at the tables off to the side; the Seating card shows each table, and janitors wipe them between diners.',
      '<b>A gentler closing time, at every venue.</b> Last call is at 8pm: after that nobody new comes in. Diners already at a table are always served and finish their meal; only parties still waiting in line are sent home after 9pm. At the Aquarium, Zoo, Gift Shop, Mall, Theater, hayride and petting zoo, visitors start walking out at 8pm instead of disappearing, and the day ends once everyone has gone.',
      '<b>More staff:</b> the Animal Farm can hire a third collector, and the Hospital has a new <b>Senior physician</b> (needs 3 doctors): every treatment is 25% quicker and standard visits pay $20 more. With one on staff and all 8 ER rooms, you can hire a 4th doctor.',
      '<b>Serving carts</b> at the restaurants: a waiter wheels out up to 6 plates in one trip for a big table. One cart at the Cantina ($2,500) and the Trattoria ($4,000), two at the Steakhouse ($9,000 and $14,000).',
      '<b>Up to 3 ticket clerks at the Aquarium</b>, side by side at the round desk, and a <b>Deluxe maid</b> at the Hotel (needs the deluxe floors) who only makes up the deluxe rooms, suites and penthouse, 25% faster than a maid.',
    ],
  },
  {
    v: '0.18', date: '2026-12-11', title: 'The Stadium opens',
    items: [
      '<b>The Stadium (level 14) is open: home of the City Stars.</b> Hire a ticket taker, a concession worker and a janitor to open it. Fans show as dots: they queue at the gates, stop at the food stands, fill the seats and head home after the event.',
      '<b>A home game every 5 days.</b> The City Stars start as a Local team ($15 tickets). Win 7 of the last 10 to move up to the Minor league ($30, needs the upper deck), then the Major league ($60, needs the club seats). Win 2 or fewer of the last 10 and they drop a league.',
      '<b>Book other events</b> on free days in the next week: concerts from a local band ($2,000) up to a superstar ($13,000), the circus, monster trucks and festivals. At most 4 events in any 7 days, home games included. Each fee is paid on the event\'s day.',
      '<b>Staff who help the team win:</b> a head coach, offensive and defensive coordinators, sports analysts, a scout and a groundskeeper. Ushers seat fans faster, security keeps the crowd calm, and an Event manager books free days on their own.',
      '<b>Upgrades:</b> an upper deck, club seats, luxury suites, a jumbotron (ad money every event), stadium lights (bigger crowds) and a team store. The Gift Shop can also open a stadium kiosk that sells City Stars jerseys.',
      'A full superstar concert in a fully built stadium cleared about $17,500 in a test day; a local home game clears about $1,500.',
    ],
  },
  {
    v: '0.17', date: '2026-12-11', title: 'The Industrial Factory opens',
    items: [
      '<b>The Industrial Factory (level 13) is open.</b> Production lines turn materials into crates of goods: toys ($36 a crate), then bicycles ($60) and appliances ($110) once you build lines 2 and 3. Hire a line worker for each line; the first one opens the factory.',
      '<b>Ship the crates out of town:</b> the truck takes up to 20 crates a trip and you are paid on delivery. When the shipping dock fills up, the lines stop. Order materials at the left door ($250 for 50).',
      '<b>Keep the machines repaired:</b> every crate wears its line down. Below 40% a line runs at half speed, and at 0% it stops. Click a line, or press Repair, for $150.',
      '<b>Staff who work on their own:</b> a Shipper sends the truck once there are 10 crates, a Purchasing agent reorders materials 15% cheaper, a Mechanic repairs machines for free, and a Manager makes every line 10% faster.',
      '<b>Upgrades:</b> line 2 ($20,000), line 3 ($45,000), faster belts (+30%), a quality control lab (crates sell for 15% more) and a bigger shipping dock. Fully built, the factory clears about $3,000 a day.',
      '<b>Gift Shop goods cost 50% more until the factory opens</b>: before then they come from out of town. Unlock the factory and they go back to the normal price.',
      'The Harbor\'s permit now asks for the factory\'s appliance line, since the Harbor ships its goods.',
    ],
  },
  {
    v: '0.16', date: '2026-12-11', title: 'Smoother venue interiors',
    items: [
      '<b>Venue interiors draw much less.</b> The fixed parts of every room (walls, counters, shelves, decorations) and every person are now drawn as a few merged pieces instead of hundreds. The Cantina went from about 1,100 drawn pieces to about 370, the Hotel from about 700 to about 330 and the Aquarium from about 1,200 to about 700, with every other venue lighter too.',
      'Nothing looks or plays differently: anything that moves, opens, fills up or changes with an upgrade is still drawn on its own.',
    ],
  },
  {
    v: '0.15', date: '2026-12-11', title: 'Permit goals: build your way up',
    items: [
      '<b>Every permit goal is now something you build</b> in a venue you already own, instead of a milestone like "serve 10,000 meals". For example, the Steakhouse needs the IMAX screen at the Movie Theater, the Hospital needs the Food Warehouse\'s cold room, and the Shopping Mall needs the Zoo\'s Polar habitat. Each permit still needs its cash and city reputation.',
      'The full list: Farm: the Cantina\'s dishwasher · Hotel: Farm sprinklers · Aquarium: the Hotel lounge · Bus Station: the Aquarium\'s Touch pool · Parking Garage: the Bus Station\'s Waiting hall · Gift Shop: EV chargers at the Parking Garage · Movie Theater: the Gift Shop\'s display window · Steakhouse: the IMAX screen · Food Warehouse: the Steakhouse\'s dry-aging cabinet · Hospital: the warehouse cold room · Factory: the Hospital\'s operating room · Stadium: the Aquarium\'s Shark tunnel · City Transit: the Hotel penthouse · Zoo: the Movie Theater\'s VIP Lounge · Shopping Mall: the Zoo\'s Polar habitat · University: the Mountain Forest habitat · Airport: the Hospital\'s helipad · Harbor: the Rainforest habitat · Theme Park: the zoo train.',
    ],
  },
  {
    v: '0.14', date: '2026-12-11', title: 'The Zoo opens',
    items: [
      '<b>The Zoo (level 16) is open.</b> The illustrated zoo map is the venue: six habitats round the Entrance Plaza, seen from above. Visitors are the dots on the paths and your staff are the big dots. Hire a ticket clerk, a Savanna keeper and a janitor to open the gates; tickets are $30.',
      '<b>Start with the Savanna and its zebras.</b> Buy more exhibits ($15,000 to $60,000) and open the other habitats with a permit: the Desert ($100,000), Outback ($150,000), Polar ($200,000), Mountain Forest ($250,000) and the Rainforest ($300,000). Star animals (lions, elephants, gorillas, tigers, polar bears, giant pandas, Komodo dragons and camels) draw the biggest crowds.',
      '<b>Keep the animals happy:</b> two keepers per habitat feed and clean the exhibits. Hungry or dirty animals fall sick and draw only a third of the crowd until a vet treats them (twice as fast with the Hospital open). Feed is meat, hay and greens, or fish: buy it in the Feed tab, or hire the Food Warehouse\'s delivery driver and it restocks for you, 15% off.',
      '<b>Click an exhibit</b> to see its animals and upgrade it: add the second species to shared exhibits, a viewing deck, enrichment (animals with enrichment may have babies, which draw twice the crowd for 3 days) and a habitat upgrade for each habitat.',
      '<b>Click the Entrance Plaza</b> to walk into it, like the Aquarium\'s rooms: a full-size plaza with the gate and ticket booths, the fountain and the stalls, where visitors and staff are people, not dots. Build the food court, the balloon and snack carts, stroller rental, the carousel and the zoo train, each with its own staff. The Gift Shop can open a zoo kiosk there that sells zoo plushies.',
      'Feeding a star animal draws a crowd for a feeding talk, and the Bus Station\'s Zoo Express brings visitors by coach.',
    ],
  },
  {
    v: '0.13', date: '2026-12-11', title: 'Closing time, Skip to close and pricier kiosks',
    items: [
      '<b>Skip to close:</b> the end of the day no longer speeds up on its own. From last call a <b>Skip to close</b> button appears next to the speeds; click it to run the rest of the day fast to the end-of-day card.',
      '<b>Venues close at the end of the day.</b> At closing time the Aquarium, the Gift Shop and the kiosks, the Hayride and the Petting zoo stop letting people in. Visitors inside head for the exit, and Gift Shop shoppers pay for what they have and leave.',
      '<b>Gift Shop kiosks cost much more:</b> $12,000 at the Aquarium and Bus Station, $15,000 in the Hotel lobby, $18,000 at the Movie Theater and $25,000 at the Steakhouse. A kiosk clerk costs $1,500 to hire.',
      '<b>You can see the kiosks:</b> a bought kiosk now stands inside its venue, with its clerk behind the counter once hired.',
      '<b>Venues after the Gift Shop cost more to unlock:</b> the Movie Theater is $60,000, the Steakhouse $80,000, and the prices climb from there to $2 million for the Theme Park.',
      '<b>A new look for the Movie Theater:</b> it is now all lobby, like the Hotel. Each screen opens off the back wall through its own door, with film posters and benches for the guests waiting to go in. A new <b>Screens board</b> lists every screen with its film, what is happening, and the seats sold. Films, snacks, staff and premieres work as before.',
      '<b>Fewer, bigger venues ahead:</b> the Tram Line and Subway Metro are now one venue, <b>City Transit</b> (level 15), and the Cargo Port and Cruise Port are now the <b>Harbor</b> (level 20). The Textile Mill is gone. The later levels are renumbered: Zoo 16, Shopping Mall 17, University 18, Airport 19 and Theme Park 21.',
    ],
  },
  {
    v: '0.12', date: '2026-12-11', title: 'The Food Warehouse, the Hospital and bigger farms',
    items: [
      '<b>Food Warehouse (level 11) is open for business.</b> When the Farm\'s barn or an Animal Farm pen is full, the extra goes to the warehouse instead of going to waste. Send deliveries to the Cantina, Trattoria and Steakhouse at 15% below the supplier, with farm produce first. Whatever is left at the end of the day sells wholesale. Hire a forklift driver to open it, and a delivery driver to send trucks on their own.',
      '<b>Bigger Farm with the warehouse:</b> 6 more fields (18 in all), 2 more farmhands, and the <b>Hayride</b> ($25,000): a tractor pulls two hay wagons of riders around the south fields, $8 a ride. Needs a Hayride driver.',
      '<b>Meat at the Animal Farm:</b> the butcher now also cuts chicken wings (a new Cantina dish), pork chops (Steakhouse) and turkey breasts (Trattoria) from a new turkey pen. A second butcher can be hired. Meat goes to the warehouse; above 40 of a kind sells wholesale.',
      '<b>Petting zoo</b> ($35,000) at the Animal Farm once the Zoo is unlocked: families pay $7 to pet the lambs, goats and hens. Needs a Petting zoo attendant.',
      '<b>Hospital (level 12):</b> a lobby like the Hotel\'s. Patients check in at reception, nurses triage them, then they wait in the chairs for a room. The Rooms card shows who is in each room. Walk-ins, standard visits, emergencies by ambulance, surgery and air-lifts. Each ER-room upgrade lets you hire another doctor.',
      'With the Hospital open, sick animals at the Aquarium and Animal Farm get better twice as fast. The Aquarium only reorders fish on its own once the warehouse has a delivery driver.',
    ],
  },
  {
    v: '0.11', date: '2026-12-07', title: 'Big cities run smoothly',
    items: [
      '<b>The city map draws about 7 times faster.</b> Each building, and all the houses, trees and roads, used to be hundreds of separate pieces; they are now joined into a few, so large cities no longer lag.',
      'On a slower computer the game lowers its resolution a little by itself when frames start to drag, instead of stuttering.',
      'Fast speeds do less work per frame, with the same results.',
    ],
  },
  {
    v: '0.10', date: '2026-12-06', title: 'The Money screen, a notification bell and a calmer game',
    items: [
      '<b>Money screen:</b> click your cash in the top bar. One tab for the whole city and one per venue: money in, running costs, wages, what it should make by closing, and yesterday. Restaurants list every dish sold and what it made.',
      '<b>Notification bell</b> in the top bar instead of alerts popping up. Nothing is reported before the first day starts, and a restaurant only counts once 8 or more guests have waited over 3 seconds.',
      '<b>Less text over the game:</b> only green +$ floats up. Farm fields show just a progress bar, red when a ripe crop is about to spoil. Restaurants show a notepad when a table is ready to order.',
      '<b>New speeds:</b> &frac12;x, 1x, 2x and 3x, with the new 1x as fast as the old 3x. From 8:30 pm the rest of the day runs fast, and anyone who hasn\'t started eating heads home, so the day ends without waiting.',
      '<b>You buy the ingredients:</b> automatic reordering is gone. The farm truck only drives on its own once you hire the Trucker; otherwise click Send truck.',
      '<b>City Hall grows with your city:</b> each venue you open puts a model of it in the hall, and the hall gets carpet, portraits, marble, a fountain, a chandelier and more.',
      '<b>Venues sit in the city:</b> step inside a building and you see grass, sidewalks, streets, trees and houses around it instead of a plain colour.',
      'The map is more spread out. Buy the Animal Farm from the map or from City Hall. The Aquarium ticket now goes up as your collection grows.',
    ],
  },
  {
    v: '0.9', date: '2026-12-06', title: 'Save backups',
    items: [
      'Every city on the start screen now has <b>Back up</b>: it gives you a code (and a file) holding the whole city.',
      '<b>Load a backup</b> on any slot, in any browser, brings that city back. Use it to keep your progress safe, or to move to another computer.',
      'Handy if the start screen says <i>Saved in this browser only</i>: clearing the browser would otherwise lose your cities.',
      'This <b>What\'s new</b> page, so you can see what changed since you last played.',
    ],
  },
  {
    v: '0.8', date: '2026-12-05', title: 'Steakhouse extras: VIPs, paparazzi and the lounge',
    items: [
      '<b>Waiting lounge:</b> parties waiting for a table sit on red leather sofas by the door and lose patience half as fast. With a bartender on, the bar sends them a round (it goes on their bill).',
      '<b>VIP section</b> upgrade: opens three booths on the raised platform behind the rope. Celebrities sit only there and tip three times as much, but they don\'t wait long.',
      '<b>Paparazzi</b> sometimes follow a VIP in. A <b>Security guard</b> walks them out; without one, VIPs get impatient twice as fast and the photographers wear down nearby diners and the rating.',
      '<b>Dry-aging cabinet:</b> every steak sells for $6 more, and the rating creeps up with each meal.',
      '<b>Valet stand</b> (needs the Parking Garage): 15% more diners.',
      'The day recap shows VIPs served, their tips, and paparazzi shown out.',
    ],
  },
  {
    v: '0.7', date: '2026-12-05', title: 'The Gift Shop',
    items: [
      'A new venue: shoppers browse the shelves, pick souvenirs, queue at a checkout lane and pay. Stockers carry boxes from the stockroom to the shelves; the van brings your orders in.',
      '<b>Every venue you own unlocks a souvenir</b>, from postcards and hot sauce to plush lambs, bathrobes, shark plushies and $85 steak knife sets. Click a shelf to change what it sells.',
      '<b>Branch kiosks</b> in the Aquarium, Bus Station, Hotel lobby, Movie Theater and Steakhouse sell while those venues are open; the van keeps them stocked.',
      'Hire cashiers, stockers, a buyer (reorders by themselves, 20% cheaper), a visual merchandiser and a manager. Upgrades: more shelves and lanes, a display window, gift wrapping, loyalty cards.',
      'Animal Farm wool makes plush lambs cheaper; bus riders and hotel guests drop in.',
    ],
  },
  {
    v: '0.6', date: '2026-12-05', title: 'The Steakhouse and the beef chain',
    items: [
      'The city\'s luxury restaurant opens: black, red and gold, room for about 90 diners, a round island bar, a jazz trio, a sommelier and three courses (starter, main, dessert).',
      'Half booths for celebrations of five, banquet tables for parties of eight, and a closed kitchen behind its own door.',
      '<b>Beef cattle</b> at the Animal Farm and a <b>Butcher</b> who cuts their beef into prime cuts. The Steakhouse\'s <b>Farm trucker</b> drives them over, cheaper than the supplier.',
    ],
  },
  {
    v: '0.5', date: '2026-12-05', title: 'The Animal Farm, and staff run everything',
    items: [
      'The <b>Animal Farm</b> opens through the Farm\'s gate: hens, cows, sheep, pigs and a fish pond. Keepers fill the troughs, collectors sell eggs, milk, wool and truffles, a vet treats sick animals.',
      '<b>Fish feed chain:</b> pond fish and Farm soybeans go through the feed mill and on to the Aquarium.',
      'Every venue is now run by its staff: each one opens once its <b>opening crew</b> is hired.',
      'Restaurants call last orders at 8 pm, so the evening line doesn\'t run past closing.',
      'Lots of smaller fixes and quality-of-life changes.',
    ],
  },
  {
    v: '0.4', date: '2026-12-04', title: 'The Movie Theater, tips and the day recap',
    items: [
      'The <b>Grand Movie Theater</b> is playable: sell tickets and snacks, keep the screens clean, pick the films, host premieres.',
      'Eight more venues appear on the map for later.',
      'Tips with pointers for new players, a list of goals, and red alerts when a venue stalls.',
      'The end-of-day card breaks down every venue: what came in, what went out, and its rating. City Hall shows a week of history.',
      'The Aquarium grows: keepers per wing, divers, a vet and a chemist, a food buyer, and the <b>Reef café</b> in the park.',
      'A gentler start: cheaper early staff and ingredients.',
    ],
  },
  {
    v: '0.3', date: '2026-12-03', title: 'Bus Station, Parking Garage and the Aquarium',
    items: [
      'The <b>Bus Station</b> brings visitors from out of town; express buses run them to your attractions.',
      'The <b>Parking Garage</b>: barriers, floors, a parking fee and a shuttle.',
      'The <b>Aquarium</b>: a campus of exhibit buildings with glass walkways, a fountain park, orcas, a giant squid and more.',
      'Every venue now has its <b>own star rating</b>, and together they move the city\'s reputation.',
    ],
  },
  {
    v: '0.2', date: '2026-12-03', title: 'The Hotel and the Trattoria',
    items: [
      'The <b>Hotel</b>: check-in and check-out, a room board, elevators, housekeeping and laundry, a concierge, room service, Deluxe floors, Luxury suites and the Skyview roof deck.',
      'The <b>Trattoria</b>, the hotel\'s Italian restaurant: courses, table wine, a cocktail bar and a string trio.',
      'The City Hall bank vault: it holds about twice the price of your next permit.',
    ],
  },
  {
    v: '0.1', date: '2026-12-03', title: 'The Cantina, the Farm and City Hall',
    items: [
      'The <b>Cantina</b>: seat guests, cook, serve and wash up, with booths, a waiting area, recipes, decorations and a manager.',
      '<b>City Hall</b>: buy permits for new venues, hire from the job board.',
      'The <b>Farm</b>: plant crops; the trucker brings fresh produce to the Cantina.',
      'One day clock for the whole city, and venues keep earning while you\'re somewhere else.',
    ],
  },
];
