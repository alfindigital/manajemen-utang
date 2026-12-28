import js from '@eslint/js'
import ts from 'typescript-eslint'
import globals from 'globals'
import hooks from 'eslint-plugin-react-hooks'

export default ts.config(
  { ignores: ['dist/**','node_modules/**','playwright-report/**','test-results/**','.superpowers/**'] },
  js.configs.recommended, ...ts.configs.recommended,
  { files:['scripts/**/*.mjs'],languageOptions:{globals:globals.node} },
  { files:['src/**/*.{ts,tsx}'],
    languageOptions:{globals:globals.browser},
    plugins:{ 'react-hooks':hooks },
    rules:{...hooks.configs.recommended.rules, 'no-console':'error',
      'no-restricted-globals':['error','localStorage','sessionStorage']
    }
  },
  { files:['src/**/*.{ts,tsx}'], ignores:['src/storage/**/*.ts'],
    rules:{ 'no-restricted-globals':['error','indexedDB','localStorage','sessionStorage'] } }
)
