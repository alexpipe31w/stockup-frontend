import type { PinNoticeState } from '../hooks/usePinToggle';

/** Aviso flotante de la chincheta. En móvil queda por encima de la barra inferior. */
export default function PinNotice({ notice }: { notice: PinNoticeState | null }) {
  if (!notice) return null;
  const isError = notice.kind === 'error';
  return (
    <div
      role={isError ? 'alert' : 'status'}
      className={`fixed bottom-24 md:bottom-4 left-1/2 -translate-x-1/2 z-[60] px-4 py-3 rounded-xl text-sm font-semibold shadow-lg ${
        isError
          ? 'bg-error text-white'
          : 'bg-surface-elevated text-txt-primary border border-border-default'
      }`}
    >
      {notice.text}
    </div>
  );
}
