# RSI Auto-Applied Rules

Last updated: 2026-12-31T22:45:00Z

- script: fixed ES module entry point (require.main -> import.meta.url)
- rule: fail-open documenté + console.error/warn = pattern accepté (non bloquant, résilience)
- rule: TODO/FIXME/XXX dans src/ = signalement obligatoire dans RSI (2 occurrences, 1 réel)
- config: @vitest/coverage-v8 absent = couverture non mesurée (pas d'installation auto)
- rule: hooks pre-commit (husky) = lint-staged uniquement (eslint + prettier), QA complète = manuelle (npm run qa)
- script: stash list intact avant/après RSI = garde-fou obligatoire
- rule: JAMAIS add -A, JAMAIS --force push, npm.cmd/npx.cmd uniquement sur Windows
- rule: QA 5/5 sur HEAD committé = preuve principale, working tree sale = dette
