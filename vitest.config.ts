import { defineConfig } from 'vitest/config';

// PGlite starts a whole Postgres per test.
export default defineConfig({ test: { testTimeout: 60_000 } });
