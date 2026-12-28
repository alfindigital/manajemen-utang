import type {Config} from 'tailwindcss'
export default {
  content:['./index.html','./src/**/*.{ts,tsx}'],
  corePlugins:{preflight:false},
  theme:{extend:{colors:{ink:'var(--ink)',muted:'var(--muted)',primary:'var(--primary)'}}},
} satisfies Config
