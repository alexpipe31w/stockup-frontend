import { useCallback, useEffect, useRef, useState } from 'react';
import { MAX_PINS } from '../navigation';
import { useNavPins } from './useNavPins';

export interface PinNoticeState {
  text: string;
  kind: 'info' | 'error';
}

const NOTICE_MS = 4000;

/** Chincheta de la navegación con su aviso: lleno (info) o fallo al guardar (error). */
export function usePinToggle() {
  const { pins, toggle } = useNavPins();
  const [notice, setNotice] = useState<PinNoticeState | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const show = useCallback((n: PinNoticeState) => {
    if (timer.current) clearTimeout(timer.current);
    setNotice(n);
    timer.current = setTimeout(() => setNotice(null), NOTICE_MS);
  }, []);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const onPin = useCallback(
    async (key: string, label: string) => {
      try {
        const r = await toggle(key);
        if (r === 'full') show({ text: `Puedes fijar hasta ${MAX_PINS} secciones`, kind: 'info' });
      } catch (err) {
        // useNavPins ya revirtió el cambio optimista.
        console.error('[usePinToggle]', { key, label }, err);
        show({ text: 'No se pudo guardar. Inténtalo de nuevo.', kind: 'error' });
      }
    },
    [toggle, show],
  );

  return { pins, onPin, notice };
}
