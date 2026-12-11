import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// During development the website (5173) passes these addresses on to the API
// (5000). The browser sees one website, so the session cookie just works.
const api = 'http://localhost:5000';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { port: 5173, strictPort: true, proxy: { '/api': api, '/uploads': api } },
  preview: { port: 5173, strictPort: true, proxy: { '/api': api, '/uploads': api } },
});
