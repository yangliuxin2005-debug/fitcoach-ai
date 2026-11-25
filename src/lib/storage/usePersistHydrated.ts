import { useEffect, useState } from 'react';

type PersistApi = {
  hasHydrated: () => boolean;
  onFinishHydration: (callback: () => void) => () => void;
};

/** 首次加载状态：persist 从 localStorage 恢复完成后才渲染真实内容 */
export function usePersistHydrated(store: { persist: PersistApi }) {
  const [hydrated, setHydrated] = useState(() => store.persist.hasHydrated());

  useEffect(() => {
    const unsubscribe = store.persist.onFinishHydration(() => setHydrated(true));

    /* 竞态兜底：订阅之前可能已经完成 hydration，放到下一个 tick 再读一次 */
    const timer = window.setTimeout(() => {
      if (store.persist.hasHydrated()) setHydrated(true);
    }, 0);

    return () => {
      unsubscribe();
      window.clearTimeout(timer);
    };
  }, [store]);

  return hydrated;
}
