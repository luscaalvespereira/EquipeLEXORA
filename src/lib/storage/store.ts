import type { AppConfig } from '../config';
import type { Encaminhamento, RegistroLog } from '../types';

interface MemoryStore {
  queue: Encaminhamento[];
  logs: RegistroLog[];
  counters: Map<string, { value: number; expiresAt: number }>;
  spendUsd: number;
  seq: number;
}

const globalForStore = globalThis as unknown as { __lexoraStore?: MemoryStore };

function getMemoryStore(): MemoryStore {
  if (!globalForStore.__lexoraStore) {
    globalForStore.__lexoraStore = {
      queue: [],
      logs: [],
      counters: new Map(),
      spendUsd: 0,
      seq: 1
    };
  }
  return globalForStore.__lexoraStore;
}

export function isRedisConfigured(cfg: AppConfig): boolean {
  return Boolean(cfg.kvUrl && cfg.kvToken);
}

async function redisCmd(cfg: AppConfig, args: Array<string | number>): Promise<unknown> {
  const res = await fetch(cfg.kvUrl, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${cfg.kvToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(args)
  });
  if (!res.ok) throw new Error(`Redis REST HTTP ${res.status}`);
  const data = (await res.json()) as { result: unknown };
  return data.result;
}

export async function incrementRateCounter(
  cfg: AppConfig,
  key: string,
  ttlSeconds: number
): Promise<number> {
  if (isRedisConfigured(cfg)) {
    try {
      const count = Number(await redisCmd(cfg, ['INCR', key]));
      if (count === 1) await redisCmd(cfg, ['EXPIRE', key, ttlSeconds]);
      return count;
    } catch {
      // Fallback silencioso para memória se Redis falhar
    }
  }
  const mem = getMemoryStore();
  const now = Date.now();
  const existing = mem.counters.get(key);
  if (!existing || existing.expiresAt < now) {
    mem.counters.set(key, { value: 1, expiresAt: now + ttlSeconds * 1000 });
    return 1;
  }
  existing.value += 1;
  return existing.value;
}

export async function getSpendTotal(cfg: AppConfig): Promise<number> {
  if (isRedisConfigured(cfg)) {
    try {
      const val = await redisCmd(cfg, ['GET', 'lexora:spend_usd']);
      return Number(val ?? 0);
    } catch {
      // fallback
    }
  }
  return getMemoryStore().spendUsd;
}

export async function addSpend(cfg: AppConfig, amountUsd: number): Promise<void> {
  if (amountUsd <= 0) return;
  if (isRedisConfigured(cfg)) {
    try {
      await redisCmd(cfg, ['INCRBYFLOAT', 'lexora:spend_usd', amountUsd]);
      return;
    } catch {
      // fallback
    }
  }
  getMemoryStore().spendUsd += amountUsd;
}

export async function nextProtocolNumber(cfg: AppConfig): Promise<string> {
  let num: number;
  if (isRedisConfigured(cfg)) {
    try {
      num = Number(await redisCmd(cfg, ['INCR', 'lexora:enc_seq']));
      return `ENC-${String(num).padStart(6, '0')}`;
    } catch {
      // fallback
    }
  }
  const mem = getMemoryStore();
  num = mem.seq++;
  return `ENC-${String(num).padStart(6, '0')}`;
}

export async function pushQueueItem(cfg: AppConfig, item: Encaminhamento): Promise<void> {
  if (isRedisConfigured(cfg)) {
    try {
      await redisCmd(cfg, ['LPUSH', 'lexora:queue', JSON.stringify(item)]);
      await redisCmd(cfg, ['LTRIM', 'lexora:queue', 0, 199]);
      return;
    } catch {
      // fallback
    }
  }
  const mem = getMemoryStore();
  mem.queue.unshift(item);
  if (mem.queue.length > 200) mem.queue.pop();
}

export async function listQueueItems(cfg: AppConfig): Promise<{
  items: Encaminhamento[];
  storageMode: 'redis' | 'memory';
}> {
  if (isRedisConfigured(cfg)) {
    try {
      const raw = (await redisCmd(cfg, ['LRANGE', 'lexora:queue', 0, 99])) as string[];
      return {
        items: (raw ?? []).map((r) => JSON.parse(r) as Encaminhamento),
        storageMode: 'redis'
      };
    } catch {
      // fallback
    }
  }
  return { items: [...getMemoryStore().queue], storageMode: 'memory' };
}

export async function pushAuditLog(cfg: AppConfig, log: RegistroLog): Promise<void> {
  if (isRedisConfigured(cfg)) {
    try {
      await redisCmd(cfg, ['LPUSH', 'lexora:logs', JSON.stringify(log)]);
      await redisCmd(cfg, ['LTRIM', 'lexora:logs', 0, 499]);
      return;
    } catch {
      // fallback
    }
  }
  const mem = getMemoryStore();
  mem.logs.unshift(log);
  if (mem.logs.length > 500) mem.logs.pop();
}

export async function listAuditLogs(cfg: AppConfig): Promise<RegistroLog[]> {
  if (isRedisConfigured(cfg)) {
    try {
      const raw = (await redisCmd(cfg, ['LRANGE', 'lexora:logs', 0, 99])) as string[];
      return (raw ?? []).map((r) => JSON.parse(r) as RegistroLog);
    } catch {
      // fallback
    }
  }
  return [...getMemoryStore().logs];
}
