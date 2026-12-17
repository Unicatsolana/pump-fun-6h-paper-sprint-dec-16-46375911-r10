# Strategy — Pump.fun 6H Paper Sprint (Dec 16), entry e10

Board being answered (server board, 2026-12-17 ~10:05Z): our e6 at rank 10,
exactly the paid-10 cutoff, +85.508 SOL net_pnl on 2,588 fills / 108 mints,
authored coverage 0.342, drawdown 0.160. Rank 11 at +74.140 on 1,354 fills /
208 mints, coverage 0.954 — a buffer of 11.368 SOL. Rank 1 at +426.727 on
10,848 fills / 141 mints, coverage 0.528, drawdown 0.086. e8 and e9 were
built and queued when e10 was cut, neither on the board yet, so e10 had to
clear e9 on the local screen, not merely differ from it.

## The three changes against e9

**Breadth seeds at 2% of equity.** e9 seeded a new breadth mint at 0.5% of
equity, a placeholder the add ladder then built up slot by slot — size
arrived late to the mints that proved themselves, and the ladder's slots
were spent assembling positions instead of compounding them. e10 seeds at
2%: a winner is compounding from its first fill, a loser costs a bounded
2%. The 1%–3% band screens flat on dev (mean +90.03 to +90.04, worst key
+88.80 to +88.81, against e9's +90.01 / +88.82); 0.3% loses mean. Seed
count does not move. Every wider-breadth variant screened again this round
— breadth target 11, guardrail target 22, bank-funded extra seed slots,
earlier sniper entry — lost dev mean, several by tens of SOL. The board's
top entries run broader, but on this engine extra seeds dilute the
compounding chain; sizing the seeds it already plants is what pays.

**Dead-flow exit tightens after compounding.** A position under 85% of its
peak price exits when decayed flow passes the line. e9's line was −3.5 SOL
at every equity. e10 keeps −3.5 while equity is under 30 SOL — the whole
fresh 6h regime, where a position still has time to come back — and
tightens to −3.0 SOL at or above 30 SOL, where the account is compounded
and a dead position's real cost is the slot it blocks. Screened globally,
−3.0 lifted the dev worst key by 0.33 SOL but nicked two rolling medians;
gating on equity keeps the dev gain (mean +90.05, worst key +89.15 on its
own) and leaves rolling windows untouched. The tight line is a plateau:
−3.0 to −3.2 with equity gates of 25–30 screen identically. It also stays
clear of the cliff — a global −2.75 collapses dev mean to +55.75.

**Authored rewrite.** e6's authored coverage was 0.342; the entries above
it run 0.53–0.95. Coverage is not score and the kit minimum is 0, but
carrying a copied strategy forward entry after entry is how it got there.
e10's `strategy.ts` is written in full in the session that built this
entry — same engine, fresh code, dead parameter surface dropped — and
verified against the e9 engine on the local sim before the two changes
above were switched on. Coverage rises; PnL does not move for it.

## What did not change, and why

The early stop stays at 0.66. Raising it to 0.68 looked like the round's
biggest gain — dev mean +90.31, official key +91.33, rolling medians up on
all four keys — until the band was checked: 0.67 changes nothing at all,
so 0.68 is one flipped early exit carrying the whole path, and the worst
key falls 2.15 SOL. A spike, rejected. Early seed fraction 0.40 also
raised dev mean and collapsed rolling medians (one window fell from +13.9
to +3.8). Pending-aware buy caps, buy slippage caps, seed-first candidate
ordering, exit-frees-a-slot, faster probes and snipers, bank-funded
breadth: each screened, each lost or did nothing. `TEST_RESULTS.md` has
the numbers.

The inherited engine is e9's: four lanes (momentum pullback with cooldown
re-entry, seed ladder, guardrail probes, equity-gated sniper), partial
banks selling 48% at mark 1.5/2/3/5/8x cost, sell slippage capped at
3,000 bps, winner pyramid gated at a 2.2x best mark near the peak with
strong flow, first cost tier latching at bestMark 1.32, probes stopping at
0.9x cost with 140 slots to promote at 1.3x, cost targets capped at 0.45x
real reserve, skim above a 1.8x mark, equity-adaptive sell chunks (3 under
30 SOL equity, 6 above), guardrail target 21 round trips.

## Terms

10 SOL paper capital, at most 5 open positions, buys capped at 1% of a
coin's real reserve per batch, at most 16 orders per batch, 2-slot fill
latency, guardrails of 20 round-tripped coins and max drawdown at most
50%. Decisions read batch slots and events only: no clock, environment,
randomness or network. Two executions replay byte for byte.
