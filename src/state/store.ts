// 游戏单一数据源（迁移目标，见 REFACTOR_PLAN §1.3）
// 替代 60+ 全局可变状态，所有跨模块读写经 GameStore，杜绝裸全局污染。

import type { GamePhase } from './fsm';

export interface PlayerState {
  x: number;
  y: number;
  speed: number;        // 2~12 单位/帧（开局滑块）
  invincibleFrames: number;
  atp: number;          // 0~100
  fermentationCd: number;
}

// 占位接口：实际类型在 systems/entities 迁移时补全
export interface Entity {
  alive: boolean;
  x: number;
  y: number;
}

export interface GameStore {
  phase: GamePhase;
  prevPhase: GamePhase;
  frame: number;        // 整数逻辑帧（替代 gameTime 计数）
  worldTime: number;    // 游戏内世界时间（受 gameSpeed 缩放）
  gameSpeed: number;    // 1.0~3.0
  player: PlayerState;
  viruses: Entity[];
  spores: Entity[];
  boss: Entity | null;
  particles: Entity[];
  score: number;
  viralLoad: number;    // 0~100
  wave: number;
}

export function createStore(): GameStore {
  return {
    phase: 'loading',
    prevPhase: 'loading',
    frame: 0,
    worldTime: 0,
    gameSpeed: 1.5,
    player: { x: 0, y: 0, speed: 6, invincibleFrames: 0, atp: 0, fermentationCd: 0 },
    viruses: [],
    spores: [],
    boss: null,
    particles: [],
    score: 0,
    viralLoad: 0,
    wave: 1,
  };
}
