/**
 * 统一持久化基础设施。
 * - localStorage 不可用（隐私模式/被禁用）时退化为内存存储，功能仍可用但不持久
 * - 写入失败（配额不足）时不抛异常，避免整页崩溃
 * - 读取到损坏数据时不静默丢弃：先备份原始字符串，再回退默认值
 */

export const STORAGE_PREFIX = 'fitpilot';

type ErrorReporter = (message: string, detail?: unknown) => void;

let reportError: ErrorReporter = () => {};

/** 允许 AppShell 注入 toast 提示，领域层不依赖 UI */
export function setStorageErrorReporter(reporter: ErrorReporter) {
  reportError = reporter;
}

function memoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    getItem: (key) => map.get(key) ?? null,
    key: (index) => [...map.keys()][index] ?? null,
    removeItem: (key) => void map.delete(key),
    setItem: (key, value) => void map.set(key, value),
  };
}

const fallback = memoryStorage();

export function getSafeStorage(): Storage {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return fallback;
    return window.localStorage;
  } catch {
    reportError('浏览器存储不可用，本次数据只保存在内存中');
    return fallback;
  }
}

/**
 * 给 zustand persist 用的存储适配器。
 * - 读取失败（隐私模式 / 被禁用）→ 内存兜底
 * - 写入失败（配额不足）→ 保留内存副本 + 提示用户，不抛异常打断渲染
 */
export function createResilientStorage(): Storage {
  const memory = memoryStorage();

  const read = (operation: (storage: Storage) => string | null) => {
    try {
      return operation(getSafeStorage());
    } catch {
      return operation(memory);
    }
  };

  return {
    get length() {
      try {
        return getSafeStorage().length;
      } catch {
        return memory.length;
      }
    },
    clear() {
      try {
        getSafeStorage().clear();
      } catch {
        memory.clear();
      }
    },
    getItem: (key) => read((storage) => storage.getItem(key)),
    key: (index) => read((storage) => storage.key(index)),
    removeItem: (key) => {
      try {
        getSafeStorage().removeItem(key);
      } catch {
        memory.removeItem(key);
      }
    },
    setItem: (key, value) => {
      try {
        getSafeStorage().setItem(key, value);
      } catch (error) {
        reportError('本地存储写入失败，最近的修改可能没有保存', error);
        memory.setItem(key, value);
      }
    },
  };
}

/** 把损坏的原始数据另存一份，避免恢复时丢失用户内容 */
export function quarantineRaw(name: string, raw: unknown) {
  try {
    const key = `${STORAGE_PREFIX}:corrupt:${name}:${Date.now()}`;
    getSafeStorage().setItem(key, JSON.stringify({ name, raw, savedAt: new Date().toISOString() }));
    reportError('检测到损坏的本地数据，已备份原始内容并回退到默认值');
  } catch {
    /* 备份失败时至少不要阻塞启动 */
  }
}

export const safeStorage = {
  getItem(name: string) {
    const storage = getSafeStorage();
    try {
      return storage.getItem(name);
    } catch {
      return null;
    }
  },
  setItem(name: string, value: string) {
    const storage = getSafeStorage();
    try {
      storage.setItem(name, value);
      return true;
    } catch (error) {
      reportError('本地存储空间不足，最近的修改可能没有保存', error);
      return false;
    }
  },
  removeItem(name: string) {
    try {
      getSafeStorage().removeItem(name);
    } catch {
      /* ignore */
    }
  },
};

/** 简单结构校验：确保反序列化后仍是一个对象，避免 persist 崩溃 */
export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
