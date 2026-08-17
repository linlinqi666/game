import { defineConfig } from 'vitest/config';

// 单元测试配置（P0 重构 §4.4）：将现有 scripts/*.cjs 的 eval 仿真逐步迁移为
// 直接 import 真实模块断言的 Vitest 用例。
export default defineConfig({
  test: {
    environment: 'jsdom',
    globals: true,
    include: ['src/**/*.test.ts', 'tests/unit/**/*.test.ts'],
  },
});
