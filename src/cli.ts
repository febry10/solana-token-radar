#!/usr/bin/env node
// CLI demo: scores the bundled fixture and prints an evidence-first brief.
// Usage: npm run demo   (or: node src/cli.ts [path-to-json])

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { EVIDENCE, scoreProtocols, type ProtocolInput } from "./model.ts";

const here = dirname(fileURLToPath(import.meta.url));
const fixturePath = process.argv[2] ?? join(here, "..", "data", "sample-protocols.json");
const inputs = JSON.parse(readFileSync(fixturePath, "utf8")) as ProtocolInput[];
const scored = scoreProtocols(inputs);

const usd = (n: number) =>
  n >= 1e9 ? `$${(n / 1e9).toFixed(2)}B` : n >= 1e6 ? `$${(n / 1e6).toFixed(1)}M` : `$${Math.round(n).toLocaleString("en-US")}`;

console.log("SOLANA TOKEN RADAR — evidence-first brief");
console.log(
  `Value model: size-curve, walk-forward x${EVIDENCE.valueWalkForwardFactor}, ` +
    `leave-one-out x${EVIDENCE.valueLeaveOneOutFactor} vs median baseline`,
);
console.log(
  `Launch odds: logistic, held-out AUC ${EVIDENCE.oddsAuc}, Brier ${EVIDENCE.oddsBrier} ` +
    `(universe n=${EVIDENCE.oddsUniverseSize})`,
);
console.log("Rank ranges: bootstrap p10-p90. Sample fixture data — not live, not financial advice.\n");

console.log(
  "rank  range    protocol           TVL        implied     odds   expected",
);
for (const p of scored) {
  console.log(
    `${String(p.rank).padStart(4)}  ${`${p.rankLow}-${p.rankHigh}`.padEnd(7)}  ` +
      `${p.name.padEnd(18)} ${usd(p.tvlUsd).padStart(9)}  ${usd(p.impliedValueUsd).padStart(9)}  ` +
      `${(p.launchOdds * 100).toFixed(0).padStart(4)}%  ${usd(p.expectedValueUsd).padStart(9)}`,
  );
}
console.log("\nNext: live Solana data integration (Helius/Solscan) during Winter Challenge.");
