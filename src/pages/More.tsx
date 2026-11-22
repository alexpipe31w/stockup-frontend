import { NavLink, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ChevronRight, LogOut, Pin, PinOff } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useStoreFlags } from '../hooks/useStoreFlags';
import { usePinToggle } from '../hooks/usePinToggle';
import { visibleNav, pinnedFirst, bottomTabs } from '../navigation';
import PinNotice from '../components/PinNotice';

export default function More() {
  const { user, logout } = useAuth() as any;
  const navigate = useNavigate();
  const { kitchenEnabled, sells } = useStoreFlags();
  const { pins, onPin, notice } = usePinToggle();

  const all = visibleNav({ sells, kitchenEnabled, role: user?.role });
  // Lo que ya está en la barra inferior no se repite aquí, salvo los fijados: si no
  // aparecieran, en el móvil no habría dónde soltarlos.
  const inTabs = new Set(bottomTabs(all, pins).map((t) => t.key));
  const pinnedKeys = new Set(pinnedFirst(all, pins).pinned.map((i) => i.key));
  const items = all.filter((i) => !inTabs.has(i.key) || pinnedKeys.has(i.key));

  return (
    <div className="min-h-screen pb-24 md:pb-6">
      <div className="px-4 md:px-6 pt-4 md:pt-6 pb-4">
        <h1 className="text-xl md:text-2xl font-bold text-txt-primary">Más opciones</h1>
      </div>

      {user && (
        <div className="px-4 md:px-6 mb-4">
          <div className="bg-surface border border-border-subtle rounded-2xl p-4 flex items-center gap-4">
            <div className="w-12 h-12 rounded-full gradient-brand flex items-center justify-center text-txt-inverse font-bold text-lg flex-shrink-0">
              {(user.name || user.email || 'U')[0].toUpperCase()}
            </div>
            <div>
              <p className="font-semibold text-txt-primary">{user.name || user.email}</p>
              <p className="text-xs text-txt-tertiary">{user.storeName || user.role}</p>
            </div>
          </div>
        </div>
      )}

      <div className="px-4 md:px-6 space-y-2">
        {items.map((item, idx) => (
          <motion.div
            key={item.key}
            initial={{ opacity: 0, x: -12 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: idx * 0.04, duration: 0.2 }}
          >
            <div className="relative">
              <NavLink
                to={item.to}
                className="flex items-center gap-4 px-4 py-3.5 bg-surface border border-border-subtle rounded-2xl hover:border-border-default transition group"
              >
                <div className="w-10 h-10 rounded-xl bg-surface-elevated flex items-center justify-center flex-shrink-0 group-hover:bg-lime/10 transition">
                  <item.icon size={20} className="text-txt-tertiary group-hover:text-lime transition" strokeWidth={1.5} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-txt-primary">{item.label}</p>
                  <p className="text-xs text-txt-tertiary">{item.desc}</p>
                </div>
                {/* Hueco para la chincheta, que va fuera del enlace. */}
                <span className="w-9 flex-shrink-0" aria-hidden="true" />
                <ChevronRight size={16} className="text-txt-tertiary flex-shrink-0" />
              </NavLink>
              {(() => {
                const isPinned = pinnedKeys.has(item.key);
                const pinLabel = isPinned ? `Soltar ${item.label}` : `Fijar ${item.label}`;
                const PinIcon = isPinned ? PinOff : Pin;
                return (
                  <button
                    type="button"
                    aria-label={pinLabel}
                    title={pinLabel}
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      void onPin(item.key, item.label);
                    }}
                    className={`absolute right-12 top-1/2 -translate-y-1/2 flex items-center justify-center w-9 h-9 rounded-xl hover:bg-surface-elevated focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-lime transition ${
                      isPinned ? 'text-lime' : 'text-txt-tertiary'
                    }`}
                  >
                    <PinIcon size={16} strokeWidth={1.75} />
                  </button>
                );
              })()}
            </div>
          </motion.div>
        ))}

        <motion.button
          initial={{ opacity: 0, x: -12 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: items.length * 0.04, duration: 0.2 }}
          onClick={() => { logout(); navigate('/login'); }}
          className="flex items-center gap-4 px-4 py-3.5 bg-surface border border-border-subtle rounded-2xl hover:border-error/40 hover:bg-error/5 transition w-full group"
        >
          <div className="w-10 h-10 rounded-xl bg-surface-elevated flex items-center justify-center flex-shrink-0 group-hover:bg-error/10 transition">
            <LogOut size={20} className="text-txt-tertiary group-hover:text-error transition" strokeWidth={1.5} />
          </div>
          <div className="flex-1 min-w-0 text-left">
            <p className="text-sm font-semibold text-txt-primary group-hover:text-error transition">Cerrar sesión</p>
          </div>
        </motion.button>
      </div>

      <PinNotice notice={notice} />
    </div>
  );
}
