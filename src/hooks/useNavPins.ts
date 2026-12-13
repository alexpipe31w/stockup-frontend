import { useCallback, useEffect, useState } from 'react';
import { getNavPins, setNavPins } from '../services/api';
import { MAX_PINS } from '../navigation';
import { useAuth } from './useAuth';

/** Lista nueva al pulsar la chincheta de `key`; 'full' si ya hay MAX_PINS y se intenta añadir. */
export function togglePin(pins: string[], key: string): string[] | 'full' {
  if (pins.includes(key)) return pins.filter((k) => k !== key);
  if (pins.length >= MAX_PINS) return 'full';
  return [...pins, key];
}

// Una sola petición por usuario y carga de página: Sidebar, BottomNav y Más comparten
// la lista. Los cambios se aplican a todos los oyentes a la vez.
let cache: { userId: string; promise: Promise<string[]>; current: string[] | null } | null = null;
const listeners = new Set<(p: string[]) => void>();

function load(userId: string): Promise<string[]> {
  if (cache?.userId === userId) return cache.promise;
  const entry: NonNullable<typeof cache> = { userId, current: null, promise: null as unknown as Promise<string[]> };
  entry.promise = getNavPins()
    .then((res) => {
      const pins = Array.isArray(res.data?.pins) ? res.data.pins : [];
      entry.current = pins;
      return pins;
    })
    .catch((err) => {
      console.error('[useNavPins]', err);
      if (cache === entry) cache = null; // el próximo montaje lo reintenta
      return [] as string[];
    });
  cache = entry;
  return entry.promise;
}

function publish(userId: string, pins: string[]) {
  if (cache?.userId === userId) {
    cache.current = pins;
    cache.promise = Promise.resolve(pins);
  }
  listeners.forEach((fn) => fn(pins));
}

export function useNavPins() {
  const { user } = useAuth();
  const userId = user?.userId;
  const [pins, setPins] = useState<string[]>(() => (userId && cache?.userId === userId && cache.current) || []);
  const [loading, setLoading] = useState(!!userId);

  useEffect(() => {
    if (!userId) {
      setPins([]);
      setLoading(false);
      return;
    }
    let alive = true;
    load(userId).then((p) => {
      if (!alive) return;
      setPins(p);
      setLoading(false);
    });
    const onChange = (p: string[]) => alive && setPins(p);
    listeners.add(onChange);
    return () => {
      alive = false;
      listeners.delete(onChange);
    };
  }, [userId]);

  const toggle = useCallback(
    async (key: string): Promise<'ok' | 'full'> => {
      if (!userId) return 'ok';
      const previous = (cache?.userId === userId && cache.current) || pins;
      const next = togglePin(previous, key);
      if (next === 'full') return 'full';
      publish(userId, next); // optimista
      try {
        const res = await setNavPins(next);
        publish(userId, Array.isArray(res.data?.pins) ? res.data.pins : next);
        return 'ok';
      } catch (err) {
        publish(userId, previous);
        throw err;
      }
    },
    [userId, pins],
  );

  return { pins, loading, toggle };
}
