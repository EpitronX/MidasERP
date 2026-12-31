# RSI Auto-Applied Rules

Last updated: 2026-12-31T19:36:14.496Z (updated by FINAL RSI pass)

- script: fixed ES module entry point (require.main -> import.meta.url)
- script: purge stale heartbeats >15min (coordinateurs morts) — `purge-stale-heartbeats.mjs`
- script: fix mojibake U+FFFD in UTF-8 markdown files — `fix-mojibake.mjs`, `fix-mojibake2.mjs`
- rule: `registry_mojibake` detection in RSI OBSERVE (scan for U+FFFD in registry files)
- rule: `daemon_node26_incompatibility` pattern is FALSE POSITIVE when `checkDaemonTimers()` passes — real cause = stale heartbeats from dead coordinators
- rule: Task/lock inconsistencies in coordination bus files are ARCHITECTURE items (human-in-the-loop), not auto-fixable
- rule: Git concurrent activity during RSI observation is ARCHITECTURE (snapshot atomicique partiel implémenté, completion requise)