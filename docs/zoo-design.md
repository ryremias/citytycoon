# Zoo design (in progress)

The look is settled: see `zoo-map.png` (source `zoo-map.html`).

## Decided

- **The main screen is the illustrated map itself.** Six themed sections interlock around the Entrance Plaza,
  each colour-coded with its own terrain. Paths and rivers join them, and the zoo train circles the plaza.
  All exhibits are seen and run from this one view: sections do not open into their own close-up.
- **The Entrance Plaza is the one place that zooms in**, into its own detailed section: gate and ticket booths,
  food court and snack carts, gift kiosk, balloons and face painting, stroller rental, first aid and the carousel.
- **Sections and animals** (37 exhibits; some exhibits share two species):
  - African Savanna: lions, giraffes and gazelles, zebras, rhinos, elephants, hippos and crocodiles, flamingos, cheetahs and hyenas
  - Rainforest: gorillas, tigers, orangutans, sloths, toucans and parrots, anacondas and king cobras, jaguars
  - Polar: polar bears, arctic foxes, snowy owls, reindeer, walruses, emperor penguins
  - Mountain Forest: grizzly bears, gray wolves, snow leopards, eagles and hawks, red pandas, giant pandas, moose and bison
  - Outback: kangaroos and wallabies, koalas, emus and ostriches, wombats, Tasmanian devils, Komodo dragons
  - Desert: camels, meerkats and warthogs, fennec foxes, tortoises, insect house (scorpions), rattlesnakes
  - Entrance Plaza: fountain, food court, gift kiosk, balloons and face paint, snacks and strollers, gate and tickets, carousel, zoo train

## Gameplay (built in v0.14)

- The main screen is the painted map in 3D, looked at from above. Visitors are dots on the paths, staff are bigger dots. Only the Entrance Plaza zooms in, and there people look like people.
- Opening crew: a ticket clerk, a Savanna keeper and a janitor. Tickets are $20, +$1 per exhibit owned; no per-exhibit fees. Each enriched exhibit adds 2% visitors to the whole zoo.
- The zoo starts with the Savanna open and only the zebras. Exhibits cost $15,000 to $60,000; shared exhibits add their second species for 40% of the price (+30% draw).
- Habitat permits: Desert $100,000, Outback $150,000, Polar $200,000, Mountain Forest $250,000, Rainforest $300,000.
- Star animals: lions, elephants, gorillas, tigers, polar bears, giant pandas, Komodo dragons, camels.
- Two keepers per habitat feed and clean; neglected animals get sick and draw a third of the crowd until a vet treats them (twice as fast with the Hospital).
- Feed: meat, hay and greens, fish. Bought in the Feed tab, or restocked by the Food Warehouse's delivery driver (its stock first, the rest 15% off).
- Exhibit upgrades: viewing deck $6,000, enrichment $10,000 (babies), a habitat upgrade $15,000.
- Plaza: food court $40,000, carts $15,000, strollers $8,000, carousel $30,000, zoo train $60,000, plus the Gift Shop's zoo kiosk ($30,000).
- Target: about $1,500 a day with just the zebras, $10,000-14,000 a day fully built.
