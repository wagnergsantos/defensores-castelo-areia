import { defineConfig } from 'vite'
import { serviceWorkerManifestPlugin } from './scripts/swPlugin.mjs'

// https://vite.dev/config/
export default defineConfig({
  base: '/defensores-castelo-areia/',
  plugins: [serviceWorkerManifestPlugin()],
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'phaser', test: /node_modules[\\/]phaser/ },
          ],
        },
      },
    },
  },
  devtools: {
    // Remove this `apply` property to enable devtools for build as well
    apply: 'serve',
  },
})
