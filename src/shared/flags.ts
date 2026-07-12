/**
 * Compile-time feature flags — flipping one re-enables everything it gates
 * (fetches, ranking factors, UI) in one place.
 */

/**
 * Abandoned-runs tracking (docs/abandoned-runs.md) — WORK IN PROGRESS, kept
 * disabled: the per-report WCL scan costs ~24 points per profile open and the
 * logged-runs-only sample is too incomplete to judge players by yet.
 * Gates the keyRuns fetch (zero WCL cost while off), the "Abandoned Keys"
 * ranking factor + its weight slider, and every UI surface (M+ Abandon Rate
 * stat, Statistics card, compare-card row).
 */
export const ABANDONED_RUNS_ENABLED: boolean = false
