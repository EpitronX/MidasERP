# Phase 1 Vitest Unit Test Strategy

## Goals
- Unit tests only, colocalised in `src/**/*.test.ts`.
- Node environment, no `jsdom`, no real database, no real HTTP.
- Keep tests pure, fast, and isolated.

## Rules
1. **Logic lives in `src/lib/`** as pure functions. Test those functions with stubs.
2. Use `vi.stubEnv` (Vitest) to mock environment variables instead of touching `.env`.
3. No database queries, no `supertest`, no browser APIs.
4. Each test file mirrors the source: `src/lib/foo.ts` → `src/lib/foo.test.ts`.
5. Run the full test suite with `npm test` (CI order: lint → test → build).

## Example Template
```ts
// src/lib/example.test.ts
import { describe, it, expect, vi } from 'vitest';
import { exampleFn } from './example';

describe('example', () => {
  it('does something', () => {
    expect(exampleFn(42)).toBe(84);
  });

  it('handles missing env', () => {
    vi.stubEnv({ DB_URL: undefined });
    // ... test pure logic that reads env
  });
});
```

## Quick Start
```bash
npm ci          # install deps
npm run db:generate   # after schema changes
npm run db:migrate
npm test        # runs Vitest
```