import { readFile, writeFile } from 'node:fs/promises';
import { defineConfig } from 'tsup';

export default defineConfig({
  entry: ['src/index.ts', 'src/detectors/index.ts', 'src/scoring.ts', 'src/react.ts'],
  format: ['esm', 'cjs'],
  target: 'es2022',
  platform: 'browser',
  external: ['react'],
  dts: true,
  sourcemap: true,
  clean: true,
  splitting: true,
  treeshake: true,
  async onSuccess() {
    // Tree shaking drops the directive that Next.js needs. It goes on the first line so that source maps stay aligned.
    for (const file of ['dist/react.js', 'dist/react.cjs']) {
      const code = await readFile(file, 'utf8');
      if (!code.startsWith("'use client';")) await writeFile(file, `'use client'; ${code}`);
    }
  },
});
