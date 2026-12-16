# Harbor design (level 20)

To unlock: $1,200,000, 4.5 reputation, and the Factory's appliance line. First-pass numbers throughout.

## The idea
One waterfront with two sides. On the **cruise side**, big passenger ships dock, unload tourists into the
city and board new passengers. On the **cargo side**, container ships are unloaded and loaded by cranes, and
trucks carry the boxes in and out of the city. The Harbor earns from port fees, cruise shopping and freight,
and it feeds your other venues: tourists, cheaper imports and a better price for Factory goods.

## The views
The main screen is the whole harbor from above, like the Zoo and Airport overviews: the quay curving round
the water, the cruise terminal and its berths on the left, the container yard and cranes on the right, the
lighthouse at the harbor mouth, tugboats and ships moving in and out. People are dots here, staff bigger dots.

Click a section to see it close up with real people models (like the Airport's views):

1. **Cruise terminal:** check-in desks, porters taking suitcases, a security lane, a waiting lounge with a
   big departures board, and the covered gangway up to the ship. Arriving passengers walk down the other
   gangway and out to the taxi rank and the transit stop.
2. **Container yard:** gantry cranes lifting boxes between ship and quay, straddle carriers stacking them in
   coloured rows, the customs shed, and the truck gate where trucks queue to collect or drop containers.

**Departures board in the terminal** lists each berth: locked, or its ship, status (Arriving, Disembarking,
Cleaning, Boarding, Departed) and passengers off / on (for example "Berth 2 · Sunset Coast · Boarding ·
1,140 off / 1,310 on").

## Cruise side
- **Berths:** each berth holds one ship at a time. Ships stay about half a day: arrive, disembark, clean and
  restock, board, sail.

  | Berth | Cost | Cruise line | Ship size | Calls |
  |---|---|---|---|---|
  | 1 | included | Island Hopper (3-night coastal) | ~800 passengers, $8 port fee | every day |
  | 2 | $350,000 | Sunset Coast (7-night) | ~1,500, $11 | every 2 days |
  | 3 | $700,000, needs the deep-water dredge | Grand Voyage (world cruise) | ~3,000, $14 | every 3 days |

- **Money:**
  - Port fee per passenger boarding (see the table).
  - Terminal shops and café: passengers spend while they wait.
  - **Ship provisioning:** every ship that sails buys food. With the Warehouse deal (below) it is supplied
    from your Food Warehouse and you keep the margin.
- **Tourists:** arriving passengers go out into the city for the day and pay the tourist price at your venues,
  as airport arrivals do (+20%, +25% from the Grand Voyage). Some stay a night at the Hotel.
- **Problems:** if check-in or security can't keep up, passengers miss the sailing and the rating drops. A
  ship that can't find a free berth waits outside the harbor and the line is unhappy.

## Cargo side
- **Cargo berths:** 1 included, a second for $300,000. A container ship arrives about every 2 days per berth
  with 40–80 boxes to unload and takes on outgoing boxes.
- **Cranes:** 1 included; 2nd $180,000, 3rd $260,000. More cranes, faster turnaround; a ship that leaves on
  time pays a bonus, a late one pays a penalty.
- **Money:** a handling fee for every container lifted, plus storage fees for boxes left in the yard
  overnight (but a full yard slows everything down).
- **Customs:** without a customs officer some boxes are held and paid late.

## Staff

| Staff | Side | What they do |
|---|---|---|
| Port manager | Both | Same as every other venue |
| Check-in agent | Cruise | **Opening crew.** Checks passengers in |
| Porter | Cruise | Takes luggage, so check-in is faster |
| Security officer | Cruise | Runs the security lane |
| Crane operator | Cargo | **Opening crew.** One per crane |
| Dock worker | Cargo | Moves boxes around the yard |
| Customs officer | Cargo | No held boxes |
| Truck dispatcher | Cargo | Trucks leave the gate faster |
| Harbor pilot | Both | Ships berth and leave faster |
| Tugboat captain | Both | Needed for the Grand Voyage and the 2nd cargo berth |

## Upgrades
- **Deep-water dredge** ($250,000): needed for Berth 3.
- **Terminal lounge** ($120,000): happier passengers, fewer missed sailings.
- **Duty-free shop** ($150,000) and **seafood café** ($90,000) in the terminal.
- **Automated stacking** ($220,000): the yard holds more and dock workers move faster.
- **Cold storage** ($140,000): refrigerated boxes pay double handling.
- **Lighthouse restoration** ($80,000): rating boost and a landmark on the city map.
- **Harbor tours** ($110,000): a small tour boat sells harbor cruises to visitors.

## Partner deals (bought here, each needs the other venue)
- **Factory export deal** ($200,000): Factory crates shipped by sea earn 30% more than by truck.
- **Warehouse import deal** ($150,000): the Warehouse buys ingredients 10% cheaper, and supplies the ships.
- **General Store import deal** ($100,000): store stock 10% cheaper.
- **Hotel cruise package** ($120,000): more cruise passengers book a Hotel night before sailing.
- Already waiting for the Harbor: the Aquarium's **Shipwreck Lagoon** and the Mall's **Sea & Sail
  Outfitters**. The City Transit **Harbor station** and a General Store **harbor kiosk** become available too.

## Target
About $8,000 a day with one cruise berth and one crane, rising to $40,000–45,000 a day fully built, plus what
cruise tourists spend at your other venues.

## As built (v0.28)
- Opening crew: a check-in agent and a crane operator.
- Security: one lane per officer (up to 3); with none, one lane runs at half speed.
- Shops: café $6 and duty-free $18 per shopper, each needs shop staff.
- Handling fee $70 a box (refrigerated boxes double), on-time bonus $2,500, late penalty $1,500, overnight storage $15 a box.
- Harbor tours: about $15 a rider through the day.
