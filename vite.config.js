import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Base './' keeps asset paths working on both localhost and GitHub Pages subpaths
export default defineConfig({
  plugins: [react()],
  base: './',
});
