import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react-swc'
import {headers,offline} from './scripts/offline'

export default defineConfig({
  plugins: [react(),offline()],
  test: { include: ['tests/**/*.test.ts'] },
  server: { host: '127.0.0.1' },
  preview: { host: '127.0.0.1',headers },
})
