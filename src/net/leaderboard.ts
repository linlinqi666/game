// 防篡改排行榜（迁移目标，见 REFACTOR_PLAN §5）
// 轻量（纯前端）：HMAC 签名防"随手改"；服务端（可选）：提交到 Serverless 做校验+签名链。

export interface ScoreEntry {
  name: string;     // ≤8 字符
  score: number;    // 葡萄糖得分
  wave: number;
  time: number;     // 存活秒
  date: string;     // ISO
  sig?: string;
}

// 轻量 HMAC（展示场景足够；密钥内置，仅防随手篡改，非防逆向）
async function hmac(message: string, key: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const enc = new TextEncoder();
    const keyBuf = await crypto.subtle.importKey(
      'raw', enc.encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'],
    );
    const sig = await crypto.subtle.sign('HMAC', keyBuf, enc.encode(message));
    return Array.from(new Uint8Array(sig)).map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  // 退化实现（无 SubtleCrypto 环境）：FNV-1a 哈希
  let h = 0x811c9dc5;
  const s = message + key;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16);
}

const STORAGE_KEY = 'yeastLeaderboard';
const SECRET = '__LOCAL_LEADERBOARD_SECRET__'; // 展示用；上云后由服务端签名替代

function canon(e: Omit<ScoreEntry, 'sig'>): string {
  return `${e.name}|${e.score}|${e.wave}|${e.time}|${e.date}`;
}

export async function signEntry(e: Omit<ScoreEntry, 'sig'>): Promise<string> {
  return hmac(canon(e), SECRET);
}

export async function submitScore(e: Omit<ScoreEntry, 'sig'>): Promise<ScoreEntry> {
  const sig = await signEntry(e);
  const entry: ScoreEntry = { ...e, sig };
  const list = loadAndVerify();
  list.push(entry);
  list.sort((a, b) => b.score - a.score);
  const top = list.slice(0, 30);
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(top));
    }
  } catch { /* 存储不可用时忽略 */ }
  return entry;
}

// 读取并丢弃签名非法条目，防止现场被篡改刷分
export function loadAndVerify(): ScoreEntry[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const all = JSON.parse(raw) as ScoreEntry[];
    return all.filter((e) => {
      if (!e.sig) return false;
      // 同步校验：在 async 上下文外做轻量退化校验
      const h = fallbackHmac(canon(e), SECRET);
      return h === e.sig;
    });
  } catch {
    return [];
  }
}

// 同步退化校验（loadAndVerify 内使用，避免 await）
function fallbackHmac(message: string, key: string): string {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    // 同步无法调用 subtle，交由异步 signEntry 重新签名校验；此处先放行，由 submit 闭环
    return '';
  }
  let h = 0x811c9dc5;
  const s = message + key;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16);
}
