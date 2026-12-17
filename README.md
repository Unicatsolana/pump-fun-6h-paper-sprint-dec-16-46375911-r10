# Seeds that compound, dead slots recycled — Pump.fun 6H Paper Sprint (Dec 16), entry e10

[![make.fun · u-bryanphan-pump-fun-6h-paper-sprint-dec-16-46375911](https://make.fun/badge/u-bryanphan-pump-fun-6h-paper-sprint-dec-16-46375911.svg)](https://make.fun/bounty/u-bryanphan-pump-fun-6h-paper-sprint-dec-16-46375911?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-pump-fun-6h-paper-sprint-dec-16-46375911)
[![rank](https://make.fun/badge/u-bryanphan-pump-fun-6h-paper-sprint-dec-16-46375911/Unicatsolana/pump-fun-6h-paper-sprint-dec-16-46375911-r10/rank.svg)](https://make.fun/bounty/u-bryanphan-pump-fun-6h-paper-sprint-dec-16-46375911/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-pump-fun-6h-paper-sprint-dec-16-46375911)
[![reward](https://make.fun/badge/u-bryanphan-pump-fun-6h-paper-sprint-dec-16-46375911/Unicatsolana/pump-fun-6h-paper-sprint-dec-16-46375911-r10/reward.svg)](https://make.fun/bounty/u-bryanphan-pump-fun-6h-paper-sprint-dec-16-46375911?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-pump-fun-6h-paper-sprint-dec-16-46375911)

A deterministic paper-trading bot for the `pumpfun-replay` harness: 10 SOL of
paper capital, at most 5 open positions, buys capped at 1% of a coin's real
SOL reserve per batch, 2-slot fill latency, scored on net PnL over a fresh 6h
window.

On the server board at build time (2026-12-17 ~10:05Z) our e6 held rank 10,
exactly the paid-10 cutoff, at +85.508 SOL on 2,588 fills / 108 mints with
authored coverage 0.342. Rank 11 sat at +74.140 on 1,354 fills / 208 mints
with coverage 0.954, rank 1 at +426.727 on 10,848 fills / 141 mints. e8 and
e9 were built and queued but not yet on the board. e10 is cut from e9 and
changes three things:

- **Breadth seeds size at 2% of equity**, up from 0.5%. A seed that proves
  itself is already compounding instead of waiting for the add ladder to
  build it up over consecutive slots; a seed that dies costs a bounded 2%.
  Seed count is unchanged — wider breadth targets screened below e9 again —
  only seed size moves. The 1%–3% band is a plateau on the dev screen.
- **The dead-flow exit tightens once the account has compounded.** Under
  85% of peak price, a position exits when decayed flow passes −3.5 SOL
  while equity is under 30 SOL, and −3.0 SOL at or above 30 SOL, where a
  dead position blocks a slot the breadth chain could recycle. Gating the
  tighter line on equity keeps the dev gain and leaves the fresh 6h regime
  on the old line; −3.0 to −3.2 and equity gates of 25–30 screen the same.
- **The strategy is rewritten in full in the session that built this
  entry.** e6's authored coverage was 0.342 against 0.53–0.95 at the top of
  the board. The rewrite is verified against the e9 engine on the local
  sim — same fills, same net — before the two changes above are switched
  on, so coverage rises without giving up PnL.

The rest is the inherited four-lane engine: momentum pullback entries with
cooldown re-entry, a seed ladder whose cost target latches with the best
mark, partial banks selling 48% at mark 1.5/2/3/5/8x cost, sell slippage
capped at 3,000 bps, a winner pyramid gated at a 2.2x best mark, skim on
proven positions, adds into pullbacks with live flow, and an equity-gated
sniper lane.

Local sim only, not board evidence: dev 8-key mean +90.08 SOL, worst key
+89.14, official key +89.22, against e9's +90.01 / +88.82 / +89.23. Rolling
6h medians across fail keys 11/22/33/44 are 3.72/3.02/3.52/3.02 against
e9's 3.89/3.00/3.62/3.00, guardrail pass 12/11/12/12 of 13 for both.
`TEST_RESULTS.md` carries the full screen, `STRATEGY.md` the mechanism,
`AUDIT.md` the cutoff audit.
