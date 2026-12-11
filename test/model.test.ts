import { test } from "node:test";
import assert from "node:assert/strict";
import { impliedValueUsd, launchOdds, scoreProtocols, type ProtocolInput } from "../src/model.ts";

const base: ProtocolInput = {
  name: "Test",
  tvlUsd: 100_000_000,
  ageDays: 500,
  chains: 2,
  momentum7d: 0.05,
  categoryRate: 0.5,
  hasToken: false,
};

test("implied value grows with TVL but sub-linearly (size curve)", () => {
  const small = impliedValueUsd(10_000_000);
  const big = impliedValueUsd(1_000_000_000);
  assert.ok(big > small);
  assert.ok(big / small < 100, "100x TVL must imply less than 100x value");
  assert.equal(impliedValueUsd(0), 0);
});

test("launch odds are probabilities; tokenized protocols score 1", () => {
  const odds = launchOdds(base);
  assert.ok(odds > 0 && odds < 1);
  assert.equal(launchOdds({ ...base, hasToken: true }), 1);
  assert.ok(launchOdds({ ...base, ageDays: 1500 }) > launchOdds({ ...base, ageDays: 60 }));
  assert.ok(launchOdds({ ...base, categoryRate: 0.9 }) > launchOdds({ ...base, categoryRate: 0.1 }));
});

test("scoring ranks by expected value with sane bootstrap ranges", () => {
  const inputs: ProtocolInput[] = [
    { ...base, name: "Big", tvlUsd: 500_000_000 },
    { ...base, name: "Mid", tvlUsd: 80_000_000 },
    { ...base, name: "Small", tvlUsd: 5_000_000 },
  ];
  const scored = scoreProtocols(inputs);
  assert.deepEqual(scored.map((p) => p.name), ["Big", "Mid", "Small"]);
  assert.deepEqual(scored.map((p) => p.rank), [1, 2, 3]);
  for (const p of scored) {
    assert.ok(p.rankLow >= 1 && p.rankLow <= p.rankHigh && p.rankHigh <= 3);
    assert.ok(Math.abs(p.expectedValueUsd - p.impliedValueUsd * p.launchOdds) < 1e-6);
  }
});

test("bootstrap is deterministic for a fixed seed", () => {
  const inputs: ProtocolInput[] = [
    { ...base, name: "A", tvlUsd: 90_000_000 },
    { ...base, name: "B", tvlUsd: 70_000_000 },
  ];
  assert.deepEqual(scoreProtocols(inputs), scoreProtocols(inputs));
});
