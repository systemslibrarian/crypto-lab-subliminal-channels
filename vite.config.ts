import { defineConfig } from 'vitest/config';
import pyodideAssets from 'crypto-lab-hidden-bit/vite-pyodide';
import pythonKit from 'crypto-lab-hidden-bit/vite-python-kit';
export default defineConfig({
  base: '/crypto-lab-subliminal-channels/',
  plugins: [
    pyodideAssets(),
    pythonKit({ fileName: 'subliminal-channels-python-kit.zip', prefix: 'subliminal-channels-python-kit' }),
  ],
  test: { include: ['src/**/*.test.ts'], exclude: ['e2e/**', 'node_modules/**', 'dist/**'] },
});
