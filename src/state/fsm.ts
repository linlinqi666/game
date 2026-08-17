// 有限状态机（迁移目标，见 REFACTOR_PLAN §1.3）
// 替代跨 6 文件裸写 gameState = 'xxx'，所有切换走 transitionTo（唯一写入点）。

export type GamePhase =
  | 'loading'
  | 'start'
  | 'playing'
  | 'paused'
  | 'gameover'
  | 'victory'
  | 'ending'
  | 'dialogue'
  | 'stage_reward';

export interface PhaseHooks {
  onEnter?: (from: GamePhase) => void;
  onExit?: (to: GamePhase) => void;
}

export class GameFSM {
  private handlers: Partial<Record<GamePhase, PhaseHooks>> = {};
  private _phase: GamePhase;
  private _prev: GamePhase;

  constructor(initial: GamePhase) {
    this._phase = initial;
    this._prev = initial;
  }

  get phase(): GamePhase {
    return this._phase;
  }
  get prev(): GamePhase {
    return this._prev;
  }

  register(phase: GamePhase, hooks: PhaseHooks): void {
    this.handlers[phase] = hooks;
  }

  transitionTo(next: GamePhase): void {
    if (next === this._phase) return;
    const from = this._phase;
    this.handlers[from]?.onExit?.(next);
    this._prev = from;
    this._phase = next;
    this.handlers[next]?.onEnter?.(from);
  }
}
