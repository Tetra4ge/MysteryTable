# Unit economics

`RevPASH = revenue in the window / (seats × hours)`

## Assumptions (none of these is measured yet)

- 40-seat cafe, 2:30–6:30 PM, so 160 available seat-hours
- 48 walk-in covers in the window at ₹180 each
- Mystery pass averages ₹249 (half ₹199, half ₹299)
- Mystery covers are additional, not walk-ins who switched

## Scenarios

| | Baseline | A: 3 squads of 4 a day | B: 3 squads of 4 every hour |
| :--- | ---: | ---: | ---: |
| Extra covers a day | 0 | 12 | 48 |
| Revenue in window | ₹8,640 | ₹11,628 | ₹20,592 |
| RevPASH | ₹54.00 | ₹72.68 | ₹128.70 |
| Lift | | +34.6% | +138% |
| Seats filled (1-hour sitting) | 30% | 37.5% | 60% |

**Lead with A.** It asks a partner for 3 tables a day. B needs 12 squads a day at one cafe, which nothing yet supports; show it only as upside.

## Fix before using the older documents

- `phase/phase10.md` section 4 shows 96 seat-hours and 60% utilisation (scenario B) next to the revenue of scenario A.
- `docs/PRD.md` section 12.1 says "+3 squads of 4" (A) next to "+139%" (B).

## Questions a judge may ask

- **These are gross figures.** Swiggy commission, GST inside the all-inclusive price and food cost all come out before the cafe's margin. Do not call the lift "pure margin".
- **Take rate:** `[[commission % assumed, and its source]]`. No figure exists in the project documents.
- **Order value:** a group of 4 pays ₹796–₹1,196 against about ₹180 for a solo delivery order. That is 4.4–6.6× per transaction but only 1.1–1.7× per person.
- **Scenes attach rate:** `[[assumption, or survey Q7]]`.
