import js from '@eslint/js'
import ts from 'typescript-eslint'
export default [
  { ignores: ['dist/**', 'test-results/**', 'node_modules/**'] },
  js.configs.recommended,
  ...ts.configs.recommended,
  {
    files: ['tests/**/*.mjs'],
    languageOptions: {
      globals: {
        performance: 'readonly',
        requestAnimationFrame: 'readonly',
        window: 'readonly',
        sessionStorage: 'readonly',
        WebSocket: 'readonly',
        document: 'readonly',
        process: 'readonly',
        console: 'readonly',
      },
    },
  },
]
