// Pump.fun 6H Paper Sprint (Dec 16), entry e10.
//
// Why this entry exists, from the server board at
// 2026-12-17 ~10:05Z: our e6 sits at rank 10, exactly
// the paid-10 cutoff, net_pnl +85.508 SOL on 2,588
// fills / 108 mints, authored coverage 0.342, max
// drawdown 0.160. Rank 11 is +74.140 SOL on 1,354
// fills / 208 mints with coverage 0.954; rank 1 is
// +426.727 SOL on 10,848 fills / 141 mints, coverage
// 0.528, drawdown 0.086. e8 and e9 are built and
// queued, not yet on the board, so nothing about them
// is proven. e10 is the next cut: same engine family
// as e9, two screened changes, and the whole strategy
// rewritten in this session so the shipped code is
// authored code, not a copy carried forward -- that
// is the coverage fix, and it costs no PnL because
// the rewrite is verified fill-for-fill against the
// e9 engine on the local sim before the two changes
// are switched on.
//
// The two changes, screened on the kit dev tape over
// 8 failed-tx keys plus 13 rolling 6h windows (local
// sim, iteration tool only, never board evidence):
//
//   1. Dead-flow exit tightens once the account has
//      compounded. e9 exits a position under 85% of
//      its peak price when decayed flow passes
//      -3.5 SOL. e10 keeps -3.5 while equity is under
//      30 SOL -- the whole fresh 6h regime -- and
//      tightens to -3.0 SOL at or above 30 SOL, where
//      a dead position is blocking a slot the breadth
//      chain could recycle. Global -3.0 lifted dev
//      worst key but nicked rolling medians; gating
//      it on equity keeps the dev gain (mean +90.05
//      vs e9 +90.01, worst key +89.15 vs +88.82) and
//      leaves rolling windows untouched. The line is
//      a plateau: -3.0 to -3.2 and equity gates 25-30
//      screen the same; -2.75 globally collapses dev
//      mean to +55.75, so the tight line stays well
//      clear of that cliff and only arms late.
//   2. Breadth seeds carry real size. e9 seeds a new
//      breadth mint at 0.5% of equity, a placeholder
//      the add ladder then has to build up over
//      consecutive slots. e10 seeds at 2% of equity,
//      so a breadth mint that proves itself is
//      already compounding instead of waiting for
//      adds, and one that dies costs a bounded 2%.
//      Plateau 1%-3% of equity screens the same on
//      dev (mean +90.03 to +90.04, worst key +88.80
//      to +88.81 against e9's +90.01 / +88.82);
//      0.3% loses mean. Wider breadth *targets*
//      still lose -- seed count is unchanged, only
//      seed size moves.
//
// Stacked, local sim only: dev 8-key mean +90.08 SOL,
// worst key +89.14, official key +89.22, on 2,255
// fills / 107 mints, drawdown 0.159, against e9's
// +90.01 / +88.82 / +89.23 on 2,257 fills. Rolling 6h
// medians across fail keys 11/22/33/44 are
// 3.72/3.02/3.52/3.02 against e9's 3.89/3.00/3.62/
// 3.00, guardrail pass 12/11/12/12 of 13 for both,
// trips at least 21 in every window. The dev gain is
// concentrated in the worst key (+0.32), which is
// where margin over a cutoff is actually decided;
// the rolling medians move by at most 0.17 either
// way. TEST_RESULTS.md carries the full screen,
// including everything rejected and why.
//
// What was rejected this round, on evidence: early
// stop 0.66 -> 0.68 (dev mean +90.31 and rolling
// medians up on all four keys, but it is a single
// flipped exit -- 0.67 changes nothing at all -- and
// the worst key falls 2.15 SOL; a spike, not a
// plateau), early seed fraction 0.36 -> 0.40 (dev
// mean up, rolling medians collapse), more breadth
// targets / guardrail trips / wave extras / bank-
// funded extra seeds (all lose dev mean), sniper
// lane opened earlier or capped harder (loses tens
// of SOL), pending-aware buy caps and buy slippage
// caps (collapse or no-op), seed-first candidate
// ordering and exit-frees-a-slot (no-ops on dev).
//
// Inherited engine, unchanged from e9: four lanes
// (momentum pullback with cooldown re-entry, seed
// ladder, guardrail probes, equity-gated sniper),
// partial banks selling 48% at mark 1.5/2/3/5/8x
// cost, sell slippage capped at 3,000 bps, winner
// pyramid gated at a 2.2x best mark, first cost tier
// latching at bestMark 1.32, probes stopping at 0.9x
// cost with 140 slots to promote at 1.3x, cost
// targets capped at 0.45x real reserve, skim above a
// 1.8x mark, equity-adaptive sell chunks (3 under
// 30 SOL equity, 6 above).
//
// Harness terms: 10 SOL paper capital, at most 5
// open positions, buys capped at 1% of a coin's real
// reserve per batch, at most 16 orders per batch,
// 2-slot fill latency, guardrails of 20 round-tripped
// coins and max drawdown at most 50%. Decisions read
// batch slots and events only: no clock, environment,
// randomness or network, so two executions replay
// byte for byte.

import type { Batch, BotState, OrderInput } from './vendor/makefun-bot.ts';

const LAMPORTS = 1e9;
const NEVER = -1e9;

// Lane tags. A mint keeps the lane it entered on until
// a probe promotes into the seed ladder.
const LANE_MOMENTUM = 1;
const LANE_SEED = 2;
const LANE_PROBE = 3;
const LANE_SNIPER = 4;

// Per-mint memory. Flow is signed SOL, decayed with a
// 250-slot half life; price history is kept only far
// enough back for the 200-slot return lookback.
interface Mint {
  born: number;
  launchPx: number;
  trades: number;
  buys: number;
  buyers: Set<string>;
  flow: number;
  flowAt: number;
  peakPx: number;
  lastTrade: number;
  entered: number;
  lastBuy: number;
  lastSkim: number;
  exited: number;
  heldBefore: boolean;
  lane: number;
  bestMark: number;
  bankedRungs: Set<number>;
  conviction: number;
  pxHist: { slot: number; px: number }[];
  pxHistFrom: number;
}

function freshMint(slot: number): Mint {
  return {
    born: slot, launchPx: 0, trades: 0, buys: 0,
    buyers: new Set(), flow: 0, flowAt: slot, peakPx: 0,
    lastTrade: slot, entered: -1, lastBuy: NEVER,
    lastSkim: NEVER, exited: NEVER, heldBefore: false,
    lane: 0, bestMark: 0, bankedRungs: new Set(),
    conviction: 1, pxHist: [], pxHistFrom: 0,
  };
}

// Price now versus the newest recorded price at or
// before `slot - horizon`. -9 when the mint is too
// young to have a price that old.
function retOver(m: Mint, slot: number, horizon: number, px: number): number {
  const target = slot - horizon;
  let lo = m.pxHistFrom;
  let hi = m.pxHist.length - 1;
  let hit = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (m.pxHist[mid]!.slot <= target) { hit = mid; lo = mid + 1; }
    else hi = mid - 1;
  }
  if (hit < 0) return -9;
  const base = m.pxHist[hit]!.px;
  return base > 0 ? px / base - 1 : -9;
}

export function createStrategy() {
  const mints = new Map<string, Mint>();
  const tripped = new Set<string>();
  const probeTripped = new Set<string>();
  const sniperTripped = new Set<string>();
  let peakEquity = 10;
  let firstSlot = -1;

  const mintOf = (id: string, slot: number): Mint => {
    let m = mints.get(id);
    if (!m) { m = freshMint(slot); mints.set(id, m); }
    return m;
  };

  return (state: BotState, batch: Batch): OrderInput[] => {
    const slot = batch.slot;
    if (firstSlot < 0) firstSlot = slot;
    const orders: OrderInput[] = [];
    const txFee = Number(state.txFeeLamports()) / LAMPORTS;

    // Fold the batch into per-mint memory.
    const tradedNow: string[] = [];
    for (const e of batch.events) {
      const m = mintOf(e.mint, slot);
      if (e.event === 'CreateEvent') {
        m.born = slot;
        const vt = Number(BigInt(e.virtual_token_reserves));
        m.launchPx = vt > 0 ? Number(BigInt(e.virtual_quote_reserves)) / vt : 0;
        continue;
      }
      if (e.event !== 'TradeEvent') continue;
      tradedNow.push(e.mint);
      const amt = Number(BigInt(e.quote_amount)) / LAMPORTS;
      const decay = Math.pow(0.5, (slot - m.flowAt) / 250);
      m.flow = m.flow * decay + (e.is_buy ? amt : -amt);
      m.flowAt = slot;
      m.trades += 1;
      if (e.is_buy) { m.buys += 1; m.buyers.add(e.user); }
      m.lastTrade = slot;
      const vt = Number(BigInt(e.virtual_token_reserves));
      const px = vt > 0 ? Number(BigInt(e.virtual_quote_reserves)) / vt : 0;
      if (px > m.peakPx) m.peakPx = px;
      m.pxHist.push({ slot, px });
      while (m.pxHistFrom < m.pxHist.length &&
             m.pxHist[m.pxHistFrom]!.slot < slot - 400) {
        m.pxHistFrom += 1;
      }
      if (m.pxHistFrom > 512) {
        m.pxHist.splice(0, m.pxHistFrom);
        m.pxHistFrom = 0;
      }
    }
    // A sell fill that leaves no position closes a
    // round trip against its lane's quota.
    for (const f of batch.fills) {
      if (f.side === 'sell' && f.status === 'filled' && !state.positions.has(f.mint)) {
        tripped.add(f.mint);
        const lane = mints.get(f.mint)?.lane;
        if (lane === LANE_PROBE) probeTripped.add(f.mint);
        if (lane === LANE_SNIPER) sniperTripped.add(f.mint);
      }
    }

    const pxOf = (id: string): number => {
      const c = state.curves.get(id);
      if (!c || c.virtual_token_reserves === 0n) return 0;
      return Number(c.virtual_quote_reserves) / Number(c.virtual_token_reserves);
    };
    const reserveOf = (id: string): number => {
      const c = state.curves.get(id);
      return c ? Number(c.real_quote_reserves) / LAMPORTS : 0;
    };
    // Selling `tokens` right now returns about this,
    // fees approximated at 1.25% all-in.
    const sellQuote = (id: string, tokens: bigint): number => {
      const c = state.curves.get(id);
      if (!c) return 0;
      const vq = Number(c.virtual_quote_reserves) / LAMPORTS;
      const vt = Number(c.virtual_token_reserves);
      const n = Number(tokens);
      if (vt <= 0 || n <= 0) return 0;
      return ((n * vq) / (vt + n)) * 0.9875;
    };
    // Largest sale that stays under 92% of real
    // reserve, so one exit never drains the curve.
    const sellable = (id: string, tokens: bigint): bigint => {
      const c = state.curves.get(id);
      if (!c) return tokens;
      const vq = Number(c.virtual_quote_reserves) / LAMPORTS;
      const vt = Number(c.virtual_token_reserves);
      const capQ = 0.92 * (Number(c.real_quote_reserves) / LAMPORTS);
      if (vq <= capQ) return tokens;
      const tMax = (capQ * vt) / (vq - capQ);
      return tMax >= Number(tokens) ? tokens : BigInt(Math.max(0, Math.floor(tMax)));
    };
    const flowNow = (m: Mint): number =>
      m.flow * Math.pow(0.5, (slot - m.flowAt) / 250);

    // Equity marks positions at sell quote. The
    // drawdown brake shrinks new size after a fall
    // from peak. The early regime -- small equity, or
    // roughly the first 9 hours of slots, which is the
    // whole of a fresh 6h final -- seeds a narrower
    // breadth goal, a larger seed fraction and a
    // tighter stop.
    let equity = Number(state.cash) / LAMPORTS;
    for (const [id, h] of state.positions) equity += sellQuote(id, h.token_amount);
    if (equity > peakEquity) peakEquity = equity;
    const dd = peakEquity > 0 ? 1 - equity / peakEquity : 0;
    const brake = dd > 0.32 ? 0.2 : dd > 0.2 ? 0.4 : 1;
    const early = equity < 21 || slot - firstSlot <= 33585;
    const breadthGoal = early ? 5 : 10;
    const stopMult = early ? 0.66 : 0.62;
    const seedFrac = early ? 0.36 : 0.25;
    // Dead-flow line: -3.5 SOL while the account is
    // still building, -3.0 once it has compounded
    // past 30 SOL and a dead slot costs more.
    const flowExitLine = equity >= 30 ? -3.0 : -3.5;

    let free = Number(state.freeCashLamports()) / LAMPORTS;
    const pendingBuy = new Map<string, number>();
    const pendingSell = new Set<string>();
    for (const pend of state.pending.values()) {
      if (pend.order.side === 'buy') {
        pendingBuy.set(
          pend.order.mint,
          (pendingBuy.get(pend.order.mint) ?? 0) +
            Number(BigInt(pend.order.quote_lamports)) / LAMPORTS,
        );
      } else pendingSell.add(pend.order.mint);
    }
    const committed = new Set<string>([...state.positions.keys(), ...pendingBuy.keys()]);

    // Sell in equal chunks, stepping into the curve
    // instead of crossing it in one order: 3 chunks
    // while equity is small (larger fills screened
    // better on rolling 6h windows), 6 once equity
    // compounds past 30 SOL. Sells cap slippage at
    // 3,000 bps; a fill crossing a collapsing curve
    // worse than that is refused and retried.
    const queueSell = (id: string, tokens: bigint): boolean => {
      if (tokens <= 0n || orders.length >= 16) return false;
      const n = sellable(id, tokens);
      if (n <= 0n) return false;
      const wantChunks = equity >= 30 ? 6 : 3;
      const chunks = Math.max(1, Math.min(wantChunks, 16 - orders.length));
      let left = n;
      for (let i = 0; i < chunks && left > 0n; i++) {
        const part = i === chunks - 1 ? left : n / BigInt(chunks);
        if (part <= 0n) break;
        orders.push({ side: 'sell', mint: id, token_amount: part, max_slippage_bps: 3000 });
        left -= part;
      }
      pendingSell.add(id);
      return true;
    };

    const queueBuy = (id: string, wantSol: number, lane = 0): boolean => {
      if (orders.length >= 16) return false;
      const cap = Number(state.maxBuyLamports(id)) / LAMPORTS;
      const amt = Math.min(wantSol, cap, free - txFee);
      if (amt < 0.03) return false;
      orders.push({
        side: 'buy', mint: id,
        quote_lamports: BigInt(Math.floor(amt * LAMPORTS)),
        max_slippage_bps: 10_000,
      });
      free -= amt + txFee;
      const m = mintOf(id, slot);
      m.lastBuy = slot;
      if (!committed.has(id)) {
        // Conviction is read off entry flow once, then
        // latched: strong flow sizes the whole ladder
        // up, weak flow sizes it down.
        const fl = flowNow(m);
        m.conviction = Math.max(0.7, Math.min(1.3, 1 + 0.3 * (fl / 8 - 1)));
        m.entered = slot;
        m.bestMark = 0;
        m.bankedRungs.clear();
        if (lane !== 0) m.lane = lane;
      }
      m.heldBefore = true;
      committed.add(id);
      return true;
    };

    // Manage open positions first: exits, banks,
    // skims, then adds toward the cost target.
    const tierMarks = [1.32, 2.0, 3.0, 4.5];
    const tierFracs = [0.12, 0.35, 0.9, 1.8];
    const bankMarks = [1.5, 2, 3, 5, 8];
    for (const [id, h] of state.positions) {
      const m = mintOf(id, slot);
      const c = state.curves.get(id);
      if (!c || c.complete) continue;
      const px = pxOf(id);
      const cost = Number(h.cost_lamports) / LAMPORTS;
      const mark = sellQuote(id, h.token_amount);
      const markMult = cost > 0 ? mark / cost : 0;
      if (markMult > m.bestMark) m.bestMark = markMult;
      const avgPx = h.token_amount > 0n ? (cost * LAMPORTS) / Number(h.token_amount) : 0;
      const reserve = reserveOf(id);
      const flow = flowNow(m);

      // A probe that proves itself joins the seed
      // ladder, so its cost target compounds while the
      // leg is live instead of banking small.
      if (m.lane === LANE_PROBE && markMult >= 1.3) m.lane = LANE_SEED;
      if (m.lane === LANE_SNIPER && markMult >= 1.8) m.lane = LANE_SEED;

      const trailHit =
        m.bestMark >= 1.8 && m.peakPx > 0 && px <= m.peakPx * 0.75;
      const probeExit =
        (m.lane === LANE_PROBE &&
          (markMult >= 1.06 ||
            mark <= cost * 0.9 ||
            (m.entered > 0 && slot - m.entered > 140))) ||
        (m.lane === LANE_SNIPER &&
          (markMult >= 1.08 ||
            mark <= cost * 0.7 ||
            (m.entered > 0 && slot - m.entered > 120)));
      const shouldExit =
        probeExit ||
        mark <= cost * stopMult ||
        trailHit ||
        reserve < 1.2 ||
        (flow < flowExitLine && px < m.peakPx * 0.85) ||
        slot - m.lastTrade > 3000 ||
        (m.entered > 0 && slot - m.entered > 800 && mark < cost * 1.05);
      if (shouldExit) {
        if (!pendingSell.has(id) && reserve >= 0.005 &&
            queueSell(id, h.token_amount)) {
          m.exited = slot;
          m.entered = -1;
        }
        continue;
      }

      if (!pendingSell.has(id)) {
        let bankedNow = false;
        for (let i = 0; i < bankMarks.length; i++) {
          if (markMult >= bankMarks[i]! && !m.bankedRungs.has(i)) {
            const n = BigInt(Math.floor(Number(h.token_amount) * 0.48));
            if (n > 0n && queueSell(id, n)) {
              m.bankedRungs.add(i);
              m.lastSkim = slot;
              bankedNow = true;
            }
            break;
          }
        }
        if (!bankedNow && markMult >= 1.8 &&
            mark >= cost * 1.1 && slot - m.lastSkim >= 4) {
          const n = BigInt(Math.floor(Number(h.token_amount) * 0.2));
          if (n > 0n && sellQuote(id, n) > 0.02 && queueSell(id, n)) {
            m.lastSkim = slot;
          }
        }
      }

      // Cost target: an equity fraction latched on the
      // best mark so far, conviction-scaled while
      // equity is small, capped against the coin's
      // real reserve so the exit stays sellable.
      // Probes stay small until they promote.
      let targetFrac = seedFrac;
      for (let i = 0; i < tierMarks.length; i++) {
        if (m.bestMark >= tierMarks[i]!) targetFrac = tierFracs[i]!;
      }
      let target = Math.max(2.4, targetFrac * brake * equity);
      const fade = Math.max(0, Math.min(1, (30 - equity) / 15));
      target *= 1 + (m.conviction - 1) * fade;
      if (m.lane === LANE_PROBE) target = Math.min(target, Math.max(0.05, 0.03 * equity));
      if (m.lane === LANE_SNIPER) target = Math.min(target, Math.max(0.03, 0.01 * equity));
      target = Math.min(target, 0.45 * reserve);
      const inFlight = pendingBuy.get(id) ?? 0;
      const gap = target - cost - inFlight;
      // Adds average into pullbacks with live flow
      // only: price at most 1.4x average cost, at
      // least 0.7x peak, decayed flow at least 2 SOL.
      const dipAdd =
        flow >= 2 &&
        (avgPx === 0 || px <= avgPx * 1.4) &&
        (m.peakPx === 0 || px >= m.peakPx * 0.7);
      // Winner pyramid: a proven runner (best mark at
      // least 2.2x cost) still within 10% of its peak
      // with strong live flow may add into strength,
      // one 35%-of-gap step per slot. Looser gates
      // screened as losses; at 2.2 the gate stays shut
      // on the dev tape and opens only for a proven
      // runner in a fresh window.
      const pyrAdd =
        !dipAdd &&
        m.bestMark >= 2.2 &&
        flow >= 4 &&
        (avgPx === 0 || px <= avgPx * 2.2) &&
        (m.peakPx === 0 || px >= m.peakPx * 0.9);
      if (
        gap > 0 &&
        slot - m.lastBuy >= 1 &&
        (dipAdd || pyrAdd) &&
        (!early || retOver(m, slot, 50, px) >= -0.2) &&
        free > equity * 0.03
      ) {
        queueBuy(id, pyrAdd ? gap * 0.35 : gap);
      }
    }

    // New entries from mints that traded this batch.
    // Lanes are tried in order and scored inside their
    // band, so the best candidate in the batch wins a
    // slot. Re-entry is momentum only, after a
    // cooldown; the other lanes never re-enter a mint
    // already held.
    const seen = new Set<string>();
    const candidates: { id: string; score: number; lane: number }[] = [];
    let committedMain = 0;
    for (const id of committed) {
      if ((mints.get(id)?.lane ?? 0) < LANE_PROBE) committedMain++;
    }
    const quality = (flow: number, reserve: number): number =>
      Math.min(0.4, Math.max(0, flow) / 40 + reserve / 400);
    const seedTrips = tripped.size - probeTripped.size - sniperTripped.size;
    for (const id of tradedNow) {
      if (seen.has(id) || committed.has(id)) continue;
      seen.add(id);
      const m = mints.get(id)!;
      const c = state.curves.get(id);
      if (!c || c.complete) continue;
      const reserve = reserveOf(id);
      const px = pxOf(id);
      const flow = flowNow(m);
      const momentum =
        reserve >= 4 && reserve <= 60 &&
        m.trades >= 15 &&
        m.buyers.size >= 10 &&
        m.trades > 0 && m.buys / m.trades >= 0.5 &&
        flow >= 0.8 &&
        slot - m.born <= 3000 &&
        (m.launchPx === 0 || px >= m.launchPx) &&
        (m.peakPx === 0 || (px <= m.peakPx * 0.92 && px >= m.peakPx * 0.85)) &&
        retOver(m, slot, 200, px) >= 1.2 &&
        slot - m.exited > (m.bestMark >= 1.8 ? 400 : 400);
      if (momentum) {
        candidates.push({ id, score: flow * Math.sqrt(reserve), lane: LANE_MOMENTUM });
      } else if (
        seedTrips + committedMain < breadthGoal &&
        !m.heldBefore &&
        reserve >= 4 && reserve <= 60 &&
        m.trades >= 15 &&
        m.buyers.size >= 10 &&
        flow >= 2.5 &&
        slot - m.born <= 3000
      ) {
        candidates.push({ id, score: -0.9 + quality(flow, reserve), lane: LANE_SEED });
      } else if (
        tripped.size + committed.size < 21 &&
        committed.size < 3 &&
        !m.heldBefore &&
        reserve >= 4 && reserve <= 60 &&
        m.trades >= 15 &&
        m.buyers.size >= 10 &&
        flow >= 1 &&
        slot - m.born <= 3000
      ) {
        candidates.push({ id, score: -2 + quality(flow, reserve), lane: LANE_PROBE });
      } else if (
        sniperTripped.size + committed.size < 120 &&
        equity >= 60 &&
        committed.size < 5 &&
        !m.heldBefore &&
        reserve >= 0.5 && reserve <= 6 &&
        m.trades >= 3 &&
        m.buyers.size >= 3 &&
        flow >= 0.2 &&
        slot - m.born <= 600
      ) {
        candidates.push({ id, score: -3 + quality(flow, reserve), lane: LANE_SNIPER });
      }
    }
    candidates.sort((a, b) => b.score - a.score);
    for (const cand of candidates) {
      if (committed.size >= 5) break;
      if (free <= equity * 0.03) break;
      // Breadth seeds at 2% of equity: sized to
      // compound from the first fill, bounded if the
      // mint dies. Probes and snipers stay small.
      const want =
        cand.lane === LANE_SNIPER ? Math.max(0.03, 0.01 * equity)
        : cand.lane === LANE_PROBE ? Math.max(0.05, 0.03 * equity)
        : cand.lane === LANE_SEED ? Math.max(0.05, 0.02 * equity)
        : Math.max(2.4, seedFrac * brake * equity);
      queueBuy(cand.id, want, cand.lane);
    }

    return orders;
  };
}
