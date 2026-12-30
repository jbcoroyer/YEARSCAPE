import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  // Chemins relatifs : le build fonctionne à la racine comme dans un sous-dossier.
  base: './',
  plugins: [react()],
  build: {
    // Three.js pèse à lui seul plus de 500 ko ; il est isolé dans le morceau chargé après l'accueil.
    chunkSizeWarningLimit: 1200,
  },
});
