// ESLint 配置（P0 重构 §4.4）：从根上禁止再次全局污染。
// no-implicit-globals / no-var 强制使用模块作用域与 const/let。
module.exports = {
  root: true,
  env: { browser: true, es2020: true, node: true },
  parser: '@typescript-eslint/parser',
  parserOptions: { ecmaVersion: 2020, sourceType: 'module' },
  plugins: ['@typescript-eslint'],
  extends: ['eslint:recommended', 'plugin:@typescript-eslint/recommended'],
  rules: {
    'no-implicit-globals': 'error',
    'no-var': 'error',
    'prefer-const': 'warn',
    '@typescript-eslint/no-explicit-any': 'off',
  },
  ignorePatterns: ['dist/', 'node_modules/', 'archive/', 'scripts/', 'index.min.html'],
};
