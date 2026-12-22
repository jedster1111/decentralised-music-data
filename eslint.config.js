import babel from '@babel/eslint-parser'
import js from '@eslint/js'
import hooks from 'eslint-plugin-react-hooks'
import globals from 'globals'

export default [
  { ignores: ['shared/generated/**', '**/dist/**', 'archive/**'] },
  js.configs.recommended,
  { rules: { complexity: ['error', 12], 'prefer-const': 'error' } },
  {
    files: ['**/*.js'],
    languageOptions: { globals: globals.nodeBuiltin },
  },
  {
    files: ['{apps,shared,interop,demos/local-manager}/**/*.{ts,tsx}'],
    languageOptions: {
      parser: babel,
      parserOptions: {
        requireConfigFile: false,
        babelOptions: {
          plugins: ['@babel/plugin-syntax-typescript'],
          parserOpts: { plugins: ['jsx'] },
        },
      },
    },
    plugins: { 'react-hooks': hooks },
    rules: {
      ...hooks.configs.flat.recommended.rules,
      // TypeScript checks these, including type-only references.
      'no-undef': 'off',
      'no-unused-vars': 'off',
    },
  },
]
