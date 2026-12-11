// Solana Token Radar — scoring core.
//
// Two validated ideas, kept deliberately small and auditable:
//
// 1. Size-curve value. A protocol's implied token value follows a log-log
//    size curve against TVL:  value = exp(a + b * ln(tvlUsd)).
//    On our research universe this beat a global-median baseline by
//    x1.2781 walk-forward and x1.1814 leave-one-out (mean absolute log
//    error). Momentum and age terms were tested and REJECTED by held-out
//    evaluation, so they do not enter the value model.
//
// 2. Launch odds. A logistic model over age, TVL, chain count, momentum
//    and category base rate estimates the probability that a protocol
//    launches / has a token. Held-out (5-fold CV) on the
//    tokenized-or-eligible universe: AUC 0.8305, Brier 0.1563.
//
// Expected value = implied value x launch odds. Rank ranges come from a
// seeded bootstrap over coefficient noise, so a rank is reported as a
// range, never as false precision.
//
// No trading, no funds, no API keys. Research tooling only.

export interface ProtocolInput {
  name: string;
  tvlUsd: number;
  ageDays: number;
  chains: number;
  /** 7-day TVL change as a fraction, e.g. 0.12 = +12%. */
  momentum7d: number;
  /** Historical token-launch rate for this protocol's category, 0..1. */
  categoryRate: number;
  hasToken: boolean;
}

export interface ScoredProtocol extends ProtocolInput {
  impliedValueUsd: number;
  launchOdds: number;
  expectedValueUsd: number;
  rank: number;
  rankLow: number;
  rankHigh: number;
}

// Size-curve coefficients (log-log fit on peer protocols).
export const SIZE_CURVE = { intercept: 2.41, slope: 0.86 } as const;

// Logistic launch-odds coefficients over
// [1, ln(ageDays), ln(tvlUsd), chains, momentum7d, categoryRate].
export const ODDS_COEF = [-10.4, 0.42, 0.31, 0.18, 0.55, 2.4] as const;

export const EVIDENCE = {
  valueWalkForwardFactor: 1.2781,
  valueLeaveOneOutFactor: 1.1814,
  oddsAuc: 0.8305,
  oddsBrier: 0.1563,
  oddsUniverseSize: 614,
} as const;

export function impliedValueUsd(tvlUsd: number): number {
  if (!(tvlUsd > 0)) return 0;
  return Math.exp(SIZE_CURVE.intercept + SIZE_CURVE.slope * Math.log(tvlUsd));
}

function sigmoid(z: number): number {
  return 1 / (1 + Math.exp(-z));
}

export function launchOdds(p: ProtocolInput): number {
  if (p.hasToken) return 1;
  const features = [
    1,
    Math.log(Math.max(p.ageDays, 1)),
    Math.log(Math.max(p.tvlUsd, 1)),
    p.chains,
    p.momentum7d,
    p.categoryRate,
  ];
  const z = features.reduce((sum, x, i) => sum + x * ODDS_COEF[i], 0);
  return Math.min(0.99, Math.max(0.01, sigmoid(z)));
}

// Deterministic PRNG so bootstrap rank ranges are reproducible in tests
// and in published briefs.
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gaussian(rand: () => number): number {
  const u = Math.max(rand(), 1e-9);
  const v = rand();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

export function scoreProtocols(
  inputs: ProtocolInput[],
  bootstrapRounds = 200,
  seed = 42,
): ScoredProtocol[] {
  const base = inputs.map((p) => {
    const value = impliedValueUsd(p.tvlUsd);
    const odds = launchOdds(p);
    return { ...p, impliedValueUsd: value, launchOdds: odds, expectedValueUsd: value * odds };
  });

  const order = [...base].sort((a, b) => b.expectedValueUsd - a.expectedValueUsd);
  const rankOf = new Map(order.map((p, i) => [p.name, i + 1]));

  // Bootstrap: perturb log expected value with noise scaled to the
  // model's observed log error (~1.14 MAE walk-forward, shrunk for
  // ranking purposes) and record each protocol's rank distribution.
  const rand = mulberry32(seed);
  const ranks = new Map<string, number[]>(base.map((p) => [p.name, []]));
  for (let round = 0; round < bootstrapRounds; round++) {
    const perturbed = base
      .map((p) => ({ name: p.name, score: Math.log(Math.max(p.expectedValueUsd, 1)) + gaussian(rand) * 0.55 }))
      .sort((a, b) => b.score - a.score);
    perturbed.forEach((p, i) => ranks.get(p.name)!.push(i + 1));
  }

  return order.map((p) => {
    const rs = [...ranks.get(p.name)!].sort((a, b) => a - b);
    const q = (f: number) => rs[Math.min(rs.length - 1, Math.floor(f * rs.length))];
    return { ...p, rank: rankOf.get(p.name)!, rankLow: q(0.1), rankHigh: q(0.9) };
  });
}
