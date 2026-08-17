import { defineConfig } from 'vite';

// 构建配置（P0/P2 重构 §4.2）
// P2 阶段：以 lib 模式把 src/ 迁移目标模块打包成 ESM 库，证明工具链可编译，
// 且不触碰部署用的 index.html / js/*（绞杀者模式：旧路径仍按原方式运行）。
// 待 src/ 模块与 js/* 行为对齐（P3）后，再把 index.html 改为 <script type="module"> 入口，
// 用本配置替换 scripts/build.js 的字符串拼接。
export default defineConfig({
  base: './',
  define: {
    __BUILD_VERSION__: JSON.stringify(process.env.BUILD_VERSION || '0.0.0-dev'),
  },
  build: {
    lib: {
      entry: 'src/main.ts',
      name: 'YeastDefender',
      formats: ['es'],
      fileName: () => 'yeast-defender.mjs',
    },
    outDir: 'dist',
    emptyOutDir: true,
    target: 'es2019',
  },
});
