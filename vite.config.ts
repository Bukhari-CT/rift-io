import { defineConfig } from 'vite';
export default defineConfig({base:'./',build:{target:'es2022',chunkSizeWarningLimit:5100,rollupOptions:{input:{lab:'index.html',play:'play.html'}}}});
