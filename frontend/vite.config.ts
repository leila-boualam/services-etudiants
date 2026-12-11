import path from 'path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react-swc'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
    },
  },
  server: {
    port: 5173,
    proxy: {
      '/api': {
        // Apache XAMPP écoute sur le port 80. Le chemin doit passer par index.php,
        // sinon /back/api/... n'existe pas et la vérification étudiant échoue.
        target: 'http://127.0.0.1',
        changeOrigin: true,
        secure: false,
        rewrite: (path) => `/services-etudiants/back/index.php${path}`,
        // Logs pour le débogage (désactivé par défaut, activer si nécessaire)
        // configure: (proxy, options) => {
        //   proxy.on('error', (err, req, res) => {
        //     console.log('proxy error', err);
        //   });
        // },
      },
    },
  },
})
