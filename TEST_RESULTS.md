# Test results — Pump.fun 6H Paper Sprint (Dec 16), entry e10

Board state being answered (server board, 2026-12-17 ~10:05Z): our e6 at
rank 10, exactly the paid-10 cutoff, net_pnl +85.508 SOL on 2,588 fills /
108 mints, authored coverage 0.342, drawdown 0.160. Rank 11 at +74.140 on
1,354 fills / 208 mints, coverage 0.954. Rank 1 at +426.727 on 10,848 fills
/ 141 mints, coverage 0.528, drawdown 0.086. e8 and e9 were built and
queued, not yet on the board, so e10 had to clear e9 on the local screen.
Every number below is local sim, an iteration tool only. None of it is
board evidence, and no local number here proves margin on the board. The
final is a fresh 6h window, so the screen weights rolling 6h windows and
multi-key stability alongside the dev path.

Method: the kit pilot local engine, reproduced first against e9's published
screen: official key +89.226 SOL, 2,257 fills, 107 mints, 8-key mean
+90.009, worst key +88.820, rolling medians 3.89/3.00/3.62/3.00. Dev scored
as the mean over 8 failed-tx keys (official seed plus keys
11/22/33/44/55/66/77), plus thirteen rolling 6h windows cut from the dev
tape (54,000 slots each, 27,000 step, fresh 10 SOL, only mints created
inside the window): median, guardrail pass (20+ distinct round-tripped
mints, drawdown at most 50%). The shipped `strategy.ts` was then run through
the same engine as shipped: official +89.215817, 2,255 fills, 107 mints, 107
trips, drawdown 0.159, and two reruns reproduced net and fills exactly.
Deterministic, byte for byte.

## Diagnosis

e6 sits on the cutoff line itself, and e9's local margin over e6 is real
but thin in the worst key. This round's screen asked two questions. Where
is size late? Breadth seeds entered at 0.5% of equity and waited for the
add ladder; the mints that proved themselves compounded from a placeholder.
And where do slots sit dead? The dead-flow exit line was −3.5 SOL at every
equity, including after compounding, when a dead position blocks a slot the
breadth chain could recycle. A third item was not PnL at all: e6's authored
coverage of 0.342 against 0.53–0.95 above it, from carrying a copied
strategy forward.

## What shipped

Three changes against e9, nothing else:

- **Breadth seed size 0.5% → 2% of equity.** Plateau 1%–3%: dev mean
  +90.03 to +90.04, worst key +88.80 to +88.81, against e9's +90.01 /
  +88.82. At 0.3% mean falls to +89.79. Seed count unchanged; wider targets
  screened below again (breadth target 11 mean +88.37 stacked, guardrail
  target 22 +89.85, bank-funded extra seeds +89.08).
- **Dead-flow exit −3.5 → −3.0 SOL once equity reaches 30 SOL**, −3.5 kept
  below that. Alone: dev mean +90.05, worst key +89.15, rolling windows
  untouched. Global −3.0 gave the same dev numbers but nicked rolling
  medians (k33 3.62 → 3.48); the equity gate is what separates the gain
  from the cost. Plateau: tight line −3.0 to −3.2 and equity gates 25–30
  screen the same stacked; gate 40 loses the worst-key gain. Global −2.75
  collapses dev mean to +55.75 — the cliff is real and the shipped line
  stays clear of it.
- **Full authored rewrite of `strategy.ts`** in the building session, dead
  parameter surface dropped, verified against the e9 engine on the local
  sim before the two changes above were switched on. This is the coverage
  fix: the shipped code is authored code, not a copy carried forward.

| Entry | Dev mean | Dev worst | Official | Fills/mints | Roll med k11/22/33/44 | Pass |
|---|---|---|---|---|---|---|
| e6 (board rank 10) | +86.75 | +86.03 | +87.39 | 2,469 / 107 | 2.68/2.61/2.68/2.68 | 12/11/12/12 |
| e8 (queued) | +87.43 | +86.51 | +87.92 | 2,248 / 107 | 3.59/2.97/3.21/2.66 | 12/11/12/12 |
| e9 (queued) | +90.01 | +88.82 | +89.23 | 2,257 / 107 | 3.89/3.00/3.62/3.00 | 12/11/12/12 |
| **e10 shipped** | **+90.08** | **+89.14** | **+89.22** | **2,255 / 107** | **3.72/3.02/3.52/3.02** | **12/11/12/12** |

e10 dev nets by key: 89.2/91.1/90.6/89.1/89.3/91.9/89.6/89.7. The gain over
e9 is concentrated where cutoff margin is decided: worst key +0.32 SOL,
mean +0.07, official key −0.01. Rolling medians move at most 0.17 either
way (k11 −0.17, k22 +0.02, k33 −0.10, k44 +0.02), pass unchanged, trips
21+ in every window, keeping the one-trip margin over the 20-trip
guardrail. Harness-rejected orders on the official key: 323, same as e9
(max-order-size class rejections from the ladder hitting the 1% buy cap; no
variant screened reaches zero, including e6).

## Screened and rejected

Dev figures are 8-key means on the e9 base (+90.01, worst +88.82) unless
noted.

- **Early stop 0.66 → 0.68**: dev mean +90.31, official +91.33, rolling
  medians up on all four keys (3.99/3.01/3.65/3.64). Rejected: 0.67 changes
  nothing at all, so 0.68 is a single flipped early exit carrying the whole
  path, and the worst key falls to +86.67 (−2.15). Flow-, age- and
  equity-conditioned versions flip the same exit. A spike, not a plateau.
- **Early seed fraction 0.36 → 0.40**: dev mean +90.35, official +91.65,
  worst key +86.72, and rolling medians collapse (2.99/0.28/2.68/2.71; one
  window falls from +13.9 to +3.8). The dev gain is long-tape only.
- **More breadth** (breadth target 11, guardrail target 22, early breadth
  6, bank-funded extra seed slots, sniper equity gate 40 with committed
  cap 2, breadth flow 2.0, breadth trades 10): mean +66.76 to +89.85,
  several with broken keys or guardrail pass down to 10/13. Breadth count
  is already bought; seed size was the lever, not seed count.
- **Exit and sizing knobs** (flow exit −4, stale 1,500, time stop 600,
  reserve exit 2–3, trail arm 1.5 / drop 0.2, skim fraction/arm/cadence,
  bank fraction 0.5, bank marks moved, tier marks/fractions, reserve cap
  0.4–0.5, seed fraction 0.28, seed floor 3, conviction gain/cap, add flow
  1.5–3, add max multiple 1.3–1.5, add dip floor 0.8, add fraction 0.6,
  sell chunks late 4, sell cap 0.8–0.98, regime equity/slots): each loses
  mean or worst key, several collapse a key outright.
- **Order-path changes** (pending-aware buy cap mean +59.92, buy slippage
  cap 1,000 bps +73.82 and 3,000 bps a no-op, seed-first candidate ordering
  no-op, exit-frees-a-slot no-op, re-entry/winner waits 200 no-op, momentum
  flow gates no-op): the order path is not where the margin is.
- **Faster probes/snipers** (guard time stop 100, sniper bank 1.05 / time
  stop 80, sniper age 300, guard cap 0.02, sniper cap 0.015): mean +88.29
  to +89.96. Recycling small lanes faster starves the ladder they feed.
