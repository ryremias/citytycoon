# Shopping Mall design (level 17)

To unlock: $600,000, 4.0 reputation, and the Zoo's Polar habitat (unchanged).

Status: design, ready to build.

## The three views

Like the Aquarium's rooms, the mall has three areas, each with its own view. A tab strip (Floor 1 · Floor 2 · Food court) switches between them, and the escalators link them.

| View | What's in it |
|---|---|
| Floor 1 | Main entrance, 5 shop units, the Arcade, the Sushi conveyor bar |
| Floor 2 | 5 shop units, the Kids playground, 2 kiosks |
| Food court | 7 restaurant counters, a pretzel kiosk and a cookie kiosk, queues, off-screen seating |

### How a floor looks
- **Side-on, horizontal view.** The camera faces one long wall of the mall, like looking along a high street.
- **Shop fronts only.** Each business is just its front window: a sign, a lit display window and a door. Shoppers walk along the corridor, turn in through a door and disappear inside, then come out later carrying a bag. We never see inside the shops.
- **Corridor life:** benches, potted plants, a skylight strip above, the mall directory board, and the escalators at one end.
- **People are full models**, not dots, because the view is close up (like the Hotel lobby).
- **Floor 1** has the glass main entrance on the left and the escalators up on the right.
- **Floor 2** has a glass balcony railing in front, the escalators down on the right, and the two kiosks standing in the middle of the corridor.

The Arcade, the Sushi bar and the Playground are bigger units. Their front is open or glass, so you can see the action from the corridor: arcade machines flashing, plates going round the sushi belt, kids on the slide.

## Shop units (5 per floor)

The mall's main income is **rent from tenants**. Every unit has a set tenant.

1. **Empty unit:** shows a "For lease" sign with the shop's name and fit-out price.
2. **Signing a tenant:** you click the unit and pay the fit-out cost. The shop opens the next day.
3. **Earnings:** every day the tenant pays a flat rent plus a share of its sales. Sales grow with the number of shoppers who walk past.

Every shop name is made up for the game, inspired by real kinds of stores.

### Floor 1

| Shop | Inspired by | Fit-out | Rent / day | Sales share | Draw | Link |
|---|---|---|---|---|---|---|
| Everyday Threads | Everyday clothing | $15,000 | $180 | 5% | ★★ | — |
| Maison Lumière | Luxury fashion | $80,000 | $800 | 9% | ★★★ | Needs mall rating 4★ |
| Big Field Sports | Sporting goods | $35,000 | $350 | 6% | ★★ | Stadium: +50% sales with a Major league team |
| Stuff-a-Pal Workshop | Build-your-own teddy bear | $25,000 | $260 | 7% | ★★★ | Families stay longer: the Arcade earns 10% more |
| Pixel Grove | Phones and laptops | $60,000 | $600 | 6% | ★★★★ | Factory appliance line: +20% sales |

### Floor 2
These shops belong to your other venues. A shop can be signed only once you own its venue, and it sells **25% more** while that venue is open.

| Shop | From | Fit-out | Rent / day | Sales share | Draw | Available |
|---|---|---|---|---|---|---|
| Factory Outlet | Industrial Factory | $30,000 | $340 | 6% | ★★★ | From the start (the Factory comes before the mall) |
| Wild Things Pet Shop | Zoo | $35,000 | $380 | 7% | ★★★ | From the start (the Zoo comes before the mall) |
| Campus Books | University | $30,000 | $320 | 6% | ★★ | Once the University is unlocked |
| Sea & Sail Outfitters | Harbor | $45,000 | $480 | 7% | ★★★ | Once the Harbor is unlocked |
| Thrill Zone Merch | Theme Park | $50,000 | $520 | 7% | ★★★★ | Once the Theme Park is unlocked |

Until its venue is unlocked, a Floor 2 unit shows "Coming soon" with the venue it's waiting for.

### Halloway's department store (both floors)
- **A tall, multi-storey anchor** at the far end of the mall. It shows on both floor views: its ground floor on Floor 1 and its upper floor on Floor 2, with one big sign spanning both.
- **You unlock each floor of Halloway's separately:**

  | Part | Fit-out | Rent / day | Sales share | Effect |
  |---|---|---|---|---|
  | Halloway's ground floor | $150,000 | $1,400 | 8% | Every Floor 1 shop gets 15% more passers-by |
  | Halloway's upper floor | $120,000 | $1,100 | 8% | Needs the ground floor. Every Floor 2 shop gets 15% more passers-by |

- **It doesn't use any of the five units** on either floor.

## Businesses you run yourself

### Arcade (Floor 1)
- Players buy tokens at the counter and play machines. Each machine earns per play.
- **Machines you can buy:**

  | Machine | Price | Per play |
  |---|---|---|
  | Claw machine | $3,000 | $2 |
  | Racing cabinets | $8,000 | $3 |
  | Air hockey | $6,000 | $3 |
  | Dance game | $10,000 | $4 |
  | VR booth | $25,000 | $8 |

- **Prize counter:** an upgrade that makes players stay longer and play more.
- **Staff:** an Arcade attendant (opening crew for the Arcade) and a Technician, who fixes broken machines so they don't sit idle.

### Sushi conveyor bar (Floor 1)
- A loop of seats around a **rotating conveyor belt**. Plates go round, and diners take what they like.
- **Plate colours set the price:** green $3, blue $5, red $8, gold $12.
- **Sushi chefs** keep the belt full. An empty belt means diners leave.
- **Fish comes from the Food Warehouse** (15% off, as with every other food venue), or you buy it at full price.
- **Upgrades:** more seats, a second chef station, gold plates (premium fish, which needs the Warehouse cold room) and a booth row.
- **Staff:** a Sushi chef (opening crew for the bar), a second chef, and a Server who clears plates and runs the till.

## Floor 2 extras

### Kids playground
- Families drop the kids off ($6 a child), and the parents shop longer. Floor 2 tenants sell 20% more while the playground is open.
- **Upgrades:** a slide tower, a ball pit, a climbing wall, a soft-play toddler area and a birthday party room (party bookings at $250 each).
- **Staff:** a Playground attendant (needed to open it), plus more attendants for more kids at once.

### Two kiosks
They stand in the middle of the corridor.

1. **Gift Shop kiosk:** uses the existing Gift Shop kiosk system, like the Zoo and the Stadium (city souvenirs, plush toys, keychains).
2. **Bubble tea kiosk:** sells bubble tea ($6) to shoppers walking past.

Each kiosk needs a clerk.

## Food court (its own view)

### The view
- **Side-on, like the floors.** A long row of counters along the back wall, each with its own sign and menu board.
- **The kiosks:** the two kiosks stand in front of the counters.
- **Queues:** shoppers walk in, pick a counter and **line up in a visible queue** in front of it, then wait to order and to be served. A long wait makes people give up and leave.
- **Seating:** once served, diners carry their tray off-screen to the seating area. The seating isn't drawn. Like the Hotel's room board, a **Seating** card lists the tables: free, taken (with time left) or dirty.

### Restaurant counters (7)
You own and run these, unlike the leased shops. Each counter needs a cook to open, and a second cook serves the line twice as fast.

| Counter | Menu idea | Meal price | Fit-out |
|---|---|---|---|
| Golden Dragon | Chinese: orange chicken, lo mein, fried rice | $11 | $30,000 |
| Southern Fried | Southern chicken: fried chicken, biscuits, mac & cheese | $12 | $30,000 |
| Spice Route | Indian: butter chicken, tikka masala, naan | $13 | $35,000 |
| Olive & Za'atar | Mediterranean: gyros, falafel, hummus plates | $12 | $30,000 |
| Big Stack Burgers | Fast food: burgers, fries, shakes | $10 | $25,000 |
| Polar Scoops | Ice cream: cones, sundaes | $6 | $15,000 |
| The Chippy | British fish and chips: cod, chips, mushy peas | $13 | $35,000 |

- **Supply:** meat, chicken and fish come from the Food Warehouse at 15% off, as with every other food venue. Southern Fried uses the Animal Farm's chicken, The Chippy uses fish, and Big Stack uses beef.
- **Upgrades per counter:** a second register (two queues), a combo menu (+$3 a meal) and a bigger kitchen (faster cooking).

### Food court kiosks (2)
| Kiosk | Sells | Price |
|---|---|---|
| Pretzel Twist | Soft pretzels | $5 |
| Cookie Jar | Fresh-baked cookies | $4 |

Each needs a clerk. They sell to people waiting in the queues and walking past.

### Seating
- **Tables:** you start with 10 tables. Upgrades add more: +10 tables ($15,000), +10 ($30,000), +10 ($50,000).
- **Eating:** each diner holds a table while they eat.
- **No seats:** if every table is taken or dirty, people still in line give up and leave. A "No seats" alert shows on the counters.
- **Cleaning:** a table stays **dirty** after the diner leaves, until a janitor wipes it. Food court janitors wipe tables (shown as a timer on the Seating card), so more janitors means tables turn over faster.

## Mall-wide

### Staff

| Staff | Does |
|---|---|
| Janitor | Keeps the corridors clean. **Opening crew** |
| Security guard | Stops shoplifting, so tenant sales don't drop. **Opening crew** |
| Customer service desk | Helps shoppers find shops: they visit 1 more shop. **Opening crew** |
| Maintenance tech | Keeps the escalators running. When they break, Floor 2 gets half the shoppers |
| Leasing agent | Fills empty units on their own with the best tenant you can afford |
| Mall manager | Same as every other venue |

### Upgrades

| Upgrade | Cost | Effect |
|---|---|---|
| Second escalator | $40,000 | More shoppers reach Floor 2 |
| Skylights | $30,000 | Higher rating |
| Directory screens | $20,000 | Shoppers visit 1 more shop |
| Mall loyalty app | $50,000 | +10% sales in every unit |
| Holiday decorations | $25,000 | Needed for holiday sales |

### Holiday sales
- You can run a sale every 10 days (it needs the holiday decorations).
- On a sale day, shoppers +50% and tenant sales +30%. The tenants give up part of their margin, so your sales share stays the same.

### Day timeline
Shoppers arrive from opening, peak at lunch and in the late afternoon, and leave by closing. At closing they finish their visit and walk out of the main entrance, like the Aquarium and the Gift Shop.

## Links to the rest of the city
- **Parking Garage and City Transit:** these bring shoppers. The Parking Garage already has a mall shuttle idea.
- **Food Warehouse:** fish for the sushi bar, and stock for the food court.
- **Industrial Factory:** BrickBox and Pixel Grove sell more when the Factory makes toys or appliances, and the Factory Outlet sells its goods.
- **Every venue:** each one has its own shop on Floor 2.
- **Gift Shop:** the mall kiosk.
- **Stadium:** a Major league team lifts Big Field Sports sales.

## Target earnings
- **Starting out:** about $2,500 a day, with 3 tenants and the arcade with 2 machines.
- **Fully built:** about $18,000–20,000 a day, the biggest earner so far, to suit a level-17 venue. That comes from 10 tenants plus both floors of Halloway's (around $9,500), the food court (around $4,000), the arcade (around $2,000), the sushi bar (around $2,000), the playground (around $1,000) and the kiosks.

## Decided
- Floor 1 and Floor 2 tenants are fixed, as listed above.
- Halloway's has two floors, unlocked separately.
- The second Floor 2 kiosk sells bubble tea.
- The food court has 7 counters and 2 kiosks, with queues, an off-screen seating area and janitors who wipe tables.

## Open questions
1. None right now: ready to build on approval.
