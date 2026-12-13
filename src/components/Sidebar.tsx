import { useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, LogOut, Pin, PinOff } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useStoreFlags } from '../hooks/useStoreFlags';
import { usePinToggle } from '../hooks/usePinToggle';
import { visibleNav, pinnedFirst, type NavItem } from '../navigation';
import Logo from './Logo';
import PinNotice from './PinNotice';

export default function Sidebar() {
  const [collapsed, setCollapsed] = useState(false);
  const { user, logout } = useAuth() as any;
  const location = useLocation();
  const navigate = useNavigate();

  const { kitchenEnabled, sells } = useStoreFlags();
  const { pins, onPin, notice } = usePinToggle();

  const items = visibleNav({ sells, kitchenEnabled, role: user?.role });
  const { pinned, rest } = pinnedFirst(items, pins);

  const renderItem = (item: NavItem, isPinned: boolean) => {
    const isActive = location.pathname === item.to;
    const pinLabel = isPinned ? `Soltar ${item.label}` : `Fijar ${item.label}`;
    const PinIcon = isPinned ? PinOff : Pin;
    return (
      <div key={item.key} className="relative group/row">
        <NavLink
          to={item.to}
          className={`relative flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all duration-150 group ${collapsed ? '' : 'pr-10'}`}
          style={{ background: isActive ? 'rgba(212, 255, 0, 0.08)' : 'transparent' }}
          title={collapsed ? item.label : undefined}
        >
          {isActive && (
            <motion.div
              layoutId="sidebar-active"
              className="absolute left-0 top-1/2 -translate-y-1/2 w-[3px] h-6 rounded-full bg-lime"
              transition={{ type: 'spring', stiffness: 300, damping: 30 }}
            />
          )}
          <item.icon
            size={20}
            strokeWidth={isActive ? 2 : 1.5}
            className={isActive ? 'text-lime' : 'text-txt-tertiary group-hover:text-txt-primary transition-colors'}
          />
          {!collapsed && (
            <span className={`text-sm font-medium transition-colors whitespace-nowrap ${
              isActive ? 'text-lime' : 'text-txt-secondary group-hover:text-txt-primary'
            }`}>
              {item.label}
            </span>
          )}
        </NavLink>
        {!collapsed && (
          <button
            type="button"
            aria-label={pinLabel}
            title={pinLabel}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              void onPin(item.key, item.label);
            }}
            className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center justify-center w-7 h-7 rounded-lg text-txt-tertiary hover:text-txt-primary hover:bg-surface-elevated opacity-0 group-hover/row:opacity-100 group-focus-within/row:opacity-100 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-lime transition"
          >
            <PinIcon size={14} strokeWidth={1.75} />
          </button>
        )}
      </div>
    );
  };

  return (
    <aside
      className="hidden md:flex flex-col h-screen sticky top-0 bg-surface border-r border-border-subtle flex-shrink-0 transition-all duration-300 z-40"
      style={{ width: collapsed ? 72 : 260 }}
    >
      <div className="flex items-center h-16 px-4 border-b border-border-subtle flex-shrink-0">
        <Logo size={collapsed ? 36 : 32} showText={!collapsed} />
      </div>

      <nav className="flex-1 px-3 py-4 space-y-0.5 overflow-y-auto no-scrollbar">
        {pinned.length > 0 && (
          <>
            {!collapsed && (
              <p className="px-3 pb-1 text-xs font-semibold uppercase tracking-wide text-txt-tertiary">Fijados</p>
            )}
            {pinned.map((item) => renderItem(item, true))}
            <div role="separator" className="my-2 mx-3 border-t border-border-subtle" />
          </>
        )}
        {rest.map((item) => renderItem(item, false))}
      </nav>

      <div className="p-3 border-t border-border-subtle space-y-1 flex-shrink-0">
        {user && !collapsed && (
          <div className="flex items-center gap-3 px-3 py-2 rounded-xl bg-surface-elevated">
            <div className="w-8 h-8 rounded-full bg-info flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
              {(user.name || user.email || 'U')[0].toUpperCase()}
            </div>
            <div className="min-w-0 overflow-hidden">
              <p className="text-sm font-medium text-txt-primary truncate">{user.name || user.email}</p>
              <p className="text-xs text-txt-tertiary truncate">{user.storeName || user.role}</p>
            </div>
          </div>
        )}

        <button
          onClick={() => setCollapsed(!collapsed)}
          className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-txt-tertiary hover:text-txt-primary hover:bg-surface-elevated transition w-full"
        >
          {collapsed ? <ChevronRight size={20} /> : <ChevronLeft size={20} />}
          {!collapsed && <span className="text-sm">Colapsar</span>}
        </button>

        <button
          onClick={() => { logout(); navigate('/login'); }}
          className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-txt-tertiary hover:text-error hover:bg-error/10 transition w-full"
        >
          <LogOut size={20} />
          {!collapsed && <span className="text-sm">Cerrar sesión</span>}
        </button>
      </div>

      <PinNotice notice={notice} />
    </aside>
  );
}
