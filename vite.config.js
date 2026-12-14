import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  base: '/defensores-castelo-areia/',
  devtools: {
    // Remove this `apply` property to enable devtools for build as well
    apply: 'serve',
  },
})
