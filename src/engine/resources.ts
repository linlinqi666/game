// 资源加载管线（迁移目标，见 REFACTOR_PLAN §1.4 / §3.5）
// 用 Promise.all + img.decode() 预加载并上报进度，避免首屏缺图与同步解码卡顿。

export interface SpriteEntry {
  key: string;
  src: string;
  fallbackColor?: string;
}

export class ResourcePipeline {
  private cache = new Map<string, HTMLImageElement>();

  constructor(private readonly version: string) {}

  get(key: string): HTMLImageElement | undefined {
    return this.cache.get(key);
  }

  async preload(
    manifest: SpriteEntry[],
    onProgress?: (p: number) => void,
  ): Promise<void> {
    if (typeof Image === 'undefined' || typeof document === 'undefined') {
      onProgress?.(1);
      return;
    }
    const total = manifest.length;
    if (total === 0) {
      onProgress?.(1);
      return;
    }
    let done = 0;
    const bump = () => {
      done++;
      onProgress?.(done / total);
    };
    await Promise.all(
      manifest.map((e) => {
        if (this.cache.has(e.key)) {
          bump();
          return Promise.resolve();
        }
        return new Promise<void>((resolve) => {
          const img = new Image();
          img.src = `${e.src}?v=${this.version}`;
          const finish = () => {
            this.cache.set(e.key, img);
            bump();
            resolve();
          };
          if (typeof img.decode === 'function') {
            img.decode().then(finish, () => {
              img.onload = finish;
              img.onerror = finish;
            });
          } else {
            img.onload = finish;
            img.onerror = finish;
          }
        });
      }),
    );
  }
}
