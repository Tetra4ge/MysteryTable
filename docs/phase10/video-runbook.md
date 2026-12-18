# Two-minute video runbook

## Before recording

1. Do not run the browser tests or repeat matches for a while beforehand. Swiggy rate-limits (HTTP 429), and the app then replays saved snapshots and labels each call `REPLAY`.
2. Reset the demo students so the re-roll is available: `cd backend && uv run python scripts/seed_test_students.py`
3. Start the backend and dashboard (see the root `README.md`). Demo controls must be on in both env files.
4. Open two separate browser profiles: Student A (host) and Student B.
5. Record at 1920×1080: host window on the left with the MCP drawer open, friend window on the right.
6. Do one rehearsal, then check the drawer says `LIVE`. If it says `REPLAY`, wait, or say on camera that the calls are replayed.

## Script

| Time | Action | Say |
| :--- | :--- | :--- |
| 0:00–0:20 | Host creates a 2-person, 4:00 PM, ₹199 room | Students order in; cafes sit empty all afternoon |
| 0:20–0:40 | Friend joins by link; both set diet and vibe | One link, live sync, no splitting later |
| 0:40–1:05 | Host taps Find Mystery Table; open one call in the drawer, then the redaction diff | Dineout search, restaurant details, slots, AI combo; the name never reaches the browser |
| 1:05–1:25 | Both pay; show blurred map and re-roll | Prepaid lock; one free re-roll |
| 1:25–2:00 | Fast-forward to T-45; both screens flip | Venue, pin, QR pass, ₹0 at the table, a Scenes event for afterwards |

The match can take more than 10 seconds against live Swiggy. Keep talking, or cut the wait in editing and say that you did.

## Before submitting

- [ ] Video is 2:00 or under, or within the portal's limit
- [ ] No email addresses, tokens or env files visible on screen
- [ ] Deck has no `[[…]]` left and is at most five slides
- [ ] Uploaded before 22 December 2026

## If you deploy a public URL

Run `supabase/schema.sql` first. With `ENABLE_DEMO_CONTROLS=true`, anyone in a room can fast-forward the clock and read the MCP trace, which names the venue before the reveal. Set it to `false` in the backend (and the `NEXT_PUBLIC_` one in the dashboard) for anything real users touch.
