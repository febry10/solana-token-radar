# Solana Token Radar

An autonomous research agent that scores newly launched and pre-token Solana
protocols — evidence first, hype last.

Built during the Superteam Vietnam **Build Station: Winter Challenge**
(Dec 2026 – Jan 2027) by an Indonesia-based builder joining the online
sessions. Race Update videos document the build in public.

## The problem

New Solana tokens launch every day, and judging them by vibes is how people
lose money. Most "radar" tools show a price and a score with no evidence the
score means anything. We wanted the opposite: a small model where every
number ships with its held-out validation, and every rank ships as a range.

## The model

Two pieces, both validated out-of-sample on our research universe:

1. **Size-curve value.** Implied token value follows a log-log curve against
   TVL: `value = exp(a + b · ln(tvl))`. Against a global-median baseline it
   improved mean absolute log error by **×1.2781 walk-forward** and
   **×1.1814 leave-one-out**. Momentum and age terms were tested and
   *rejected* by held-out evaluation — adding them made both tests worse, so
   they are not in the value model. That rejection is part of the method.
2. **Launch odds.** A logistic model (age, TVL, chain count, 7-day momentum,
   category base rate) estimates the probability a protocol launches a token.
   5-fold cross-validation on the tokenized-or-eligible universe (n=614):
   **AUC 0.8305, Brier 0.1563**.

**Expected value = implied value × launch odds.** Ranks are reported with
bootstrap p10–p90 ranges (seeded, reproducible), never as false precision.

## Run the demo

Requires Node ≥ 22. No dependencies, no API keys, no funds, no trading.

```sh
npm test     # model tests
npm run demo # scores the bundled sample fixture, prints evidence-first brief
```

The fixture in `data/sample-protocols.json` is illustrative sample data,
clearly labelled as such in the output. Live data integration is on the
roadmap below — we would rather show a small honest demo than fake a feed.

## Roadmap (Winter Challenge)

- **Mid-Dec 2026** — scoring core + CLI brief (this repo), Race Update #1.
  Attend Superteam Vietnam online sessions (office hours, Helius privacy,
  Solscan, RPC workshop) and fold what we learn into the data layer.
- **Late Dec 2026** — live Solana data: protocol TVL/momentum from public
  APIs (Helius / Solscan), watchlist of pre-token protocols, scheduled
  agent runs that publish a dated brief.
- **Early Jan 2027** — backtest harness on newly launched tokens: did the
  radar's expected-value ranking beat naive baselines out-of-sample?
  Publish results either way.
- **By 19 Jan 2027** — final Race Updates, submission with all video links,
  session list, and takeaways.

## Honest limitations

- Validation numbers come from our research universe (protocol-level data,
  mostly EVM-era peers). Solana-native validation is exactly what the
  backtest milestone is for — until then, treat scores as a research prior,
  not a prediction.
- A judge-variance lesson from our own entries: a model can improve locally
  and still score lower with human/AI judges. Evidence-first presentation
  (validation on the cover, ranges instead of points) is our mitigation.
- Sample fixture data is synthetic. Nothing here is financial advice.
  The agent never trades, never holds funds, and needs no API keys.

## License

MIT — see [LICENSE](LICENSE).
