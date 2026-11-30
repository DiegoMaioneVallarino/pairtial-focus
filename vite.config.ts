import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Managed repositories are independent projects, not Glass source files.
export default defineConfig({
  plugins: [react()],
  server: {
    watch: {
      ignored: ['**/repositories', '**/repositories/**', '**/managed-backups', '**/managed-backups/**', '**/desktop/node_modules/**', '**/glass-desktop.local.json'],
    },
    fs: {
      deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/repositories/**', '**/managed-backups/**', '**/desktop/node_modules/**', '**/glass-desktop.local.json'],
    },
  },
})
