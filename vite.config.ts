/// <reference types="vitest" />
import path from 'path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      react: path.resolve(__dirname, 'node_modules/react'),
      'react-dom': path.resolve(__dirname, 'node_modules/react-dom')
    }
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./setupTests.ts'],
    include: [
      'frontend/src/**/*.test.{js,jsx,ts,tsx}',
      'backend/src/**/*.test.{ts,tsx}'
    ],
    exclude: ['node_modules', 'dist', 'frontend/dist']
  }
});
