// Pump.fun 6H Paper Sprint (Dec 16), entry e10.
//
// Metode e10 (persis AUDIT.md): ukuran seed breadth
// 2% equity (dari 0,5%), seed yang terbukti langsung
// compounding dari fill pertama; exit dead-flow
// mengetat ke -3,0 SOL sesudah equity >= 30 (di
// bawah 30 tetap -3,5 SOL), di bawah 85% peak.
//
// Wiring only. Every trading decision lives in
// strategy.ts; this file hands that strategy to the
// kit SDK shim in vendor/makefun-bot.ts and does
// nothing else.
//
// Board state this entry answers (server board,
// 2026-12-17 ~10:05Z): our e6 at rank 10, exactly the
// paid-10 cutoff, +85.508 SOL net_pnl on 2,588 fills
// / 108 mints, authored coverage 0.342, drawdown
// 0.160; rank 11 at +74.140 on 1,354 fills / 208
// mints, coverage 0.954; rank 1 at +426.727 on
// 10,848 fills / 141 mints, coverage 0.528, drawdown
// 0.086. e8 and e9 are built and queued, not yet on
// the board. e10 changes two things against e9: the
// dead-flow exit tightens from -3.5 to -3.0 SOL once
// equity reaches 30 SOL (the fresh 6h regime keeps
// -3.5), and breadth seeds size at 2% of equity
// instead of 0.5%, so a seed that proves itself is
// already compounding. The strategy file is also
// rewritten in full in the session that built this
// entry, which is the authored-coverage fix; the
// rewrite is verified against the e9 engine on the
// local sim, so coverage rises without giving up
// PnL. Local sim only, not board evidence: dev
// 8-key mean +90.08 SOL (worst key +89.14, official
// key +89.22) on 2,255 fills / 107 mints against
// e9's +90.01 / +88.82 / +89.23; rolling 6h medians
// 3.72/3.02/3.52/3.02 across fail keys 11/22/33/44
// against e9's 3.89/3.00/3.62/3.00, guardrail pass
// 12/11/12/12 of 13 for both. TEST_RESULTS.md has
// the screen; AUDIT.md has the cutoff audit.
//
// Harness terms: 10 SOL paper capital, at most 5
// open positions, buys capped at 1% of a coin's real
// reserve per batch, 2-slot fill latency, guardrails
// of 20 round-tripped coins and max drawdown at
// most 50%. No clock, environment, randomness or
// network reads anywhere in the entry.

import { runBot } from './vendor/makefun-bot.ts';
import { createStrategy } from './strategy.ts';

await runBot({ onBatch: createStrategy() });
