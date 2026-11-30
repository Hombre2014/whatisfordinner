import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  resolve: { tsconfigPaths: true },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./vitest.setup.ts'],
    include: ['**/*.test.{ts,tsx}'],
    exclude: ['node_modules', '.next'],
    // next-intl's navigation helpers import next/navigation; inlining the
    // package lets vi.mock('next/navigation') reach them.
    server: { deps: { inline: ['next-intl'] } },
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html'],
      include: [
        'app/**',
        'components/**',
        'lib/**',
        'hooks/**',
        'i18n/**',
        'proxy.ts',
      ],
      exclude: [
        '**/*.test.{ts,tsx}',
        'components/ui/**',
        '**/*.d.ts',
        'app/[[]locale]/layout.tsx', // needs next/font; covered by E2E later
        'i18n/request.ts', // needs next/root-params; covered by E2E later
      ],
      thresholds: { statements: 80, branches: 80, functions: 80, lines: 80 },
    },
  },
});
