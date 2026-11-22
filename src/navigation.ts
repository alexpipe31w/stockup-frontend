import {
  LayoutDashboard, MessageSquare, CalendarDays, Zap, ShoppingBag, Briefcase, Users, BarChart3,
  Settings, Smartphone, ShoppingCart, UserCog, ClipboardList, UtensilsCrossed, ChefHat,
  type LucideIcon,
} from 'lucide-react';

export type Sells = 'products' | 'services' | 'both';

export interface NavItem {
  /** Igual que NAV_KEYS de la API (whatsapp-crm/src/auth/nav-keys.ts). */
  key: string;
  to: string;
  label: string;
  /** Etiqueta corta para la barra inferior del móvil. */
  short: string;
  desc: string;
  icon: LucideIcon;
  /** Solo si la tienda vende esto. */
  needs?: 'products' | 'services';
  kitchenOnly?: boolean;
  superadminOnly?: boolean;
}

export const NAV: NavItem[] = [
  { key: 'dashboard', to: '/dashboard', label: 'Dashboard', short: 'Inicio', desc: 'Resumen del negocio', icon: LayoutDashboard },
  { key: 'whatsapp', to: '/whatsapp', label: 'WhatsApp', short: 'WhatsApp', desc: 'Conectar dispositivo', icon: Smartphone },
  { key: 'conversations', to: '/conversations', label: 'Conversaciones', short: 'Chat', desc: 'Chats con tus clientes', icon: MessageSquare },
  { key: 'appointments', to: '/appointments', label: 'Citas', short: 'Citas', desc: 'Agenda de citas', icon: CalendarDays, needs: 'services' },
  { key: 'campaigns', to: '/campaigns', label: 'Campañas', short: 'Masivo', desc: 'Mensajes masivos', icon: Zap },
  { key: 'products', to: '/products', label: 'Productos', short: 'Productos', desc: 'Catálogo y stock', icon: ShoppingBag, needs: 'products' },
  { key: 'menu', to: '/menu', label: 'Menú', short: 'Menú', desc: 'Secciones y opciones', icon: UtensilsCrossed, needs: 'products', kitchenOnly: true },
  { key: 'kitchen', to: '/cocina', label: 'Cocina', short: 'Cocina', desc: 'Tablero de pedidos', icon: ChefHat, needs: 'products', kitchenOnly: true },
  { key: 'services', to: '/services', label: 'Servicios', short: 'Servicios', desc: 'Servicios del negocio', icon: Briefcase, needs: 'services' },
  { key: 'orders', to: '/orders', label: 'Ventas Productos', short: 'Ventas', desc: 'Ordenes de productos', icon: ShoppingCart, needs: 'products' },
  { key: 'service-orders', to: '/service-orders', label: 'Ventas Servicios', short: 'V. Serv.', desc: 'Citas cobradas / servicios', icon: ClipboardList, needs: 'services' },
  { key: 'customers', to: '/customers', label: 'Clientes', short: 'Clientes', desc: 'Base de clientes', icon: Users },
  { key: 'analytics', to: '/analytics', label: 'Analíticas', short: 'Analíticas', desc: 'Reportes y asesor IA', icon: BarChart3 },
  { key: 'config', to: '/config', label: 'Configuración', short: 'Ajustes', desc: 'Ajustes del negocio', icon: Settings },
  { key: 'users', to: '/users', label: 'Usuarios', short: 'Usuarios', desc: 'Usuarios de la plataforma', icon: UserCog, superadminOnly: true },
];

export const MAX_PINS = 5;

export function visibleNav(p: { sells: Sells; kitchenEnabled: boolean; role?: string }): NavItem[] {
  return NAV.filter((it) => {
    if (it.superadminOnly && p.role !== 'superadmin') return false;
    if (it.kitchenOnly && !p.kitchenEnabled) return false;
    if (it.needs === 'products' && p.sells === 'services') return false;
    if (it.needs === 'services' && p.sells === 'products') return false;
    return true;
  });
}

/** Fijados en el orden en que se fijaron; los ocultos no salen (pero no se borran). */
export function pinnedFirst(items: NavItem[], pins: string[]) {
  const byKey = new Map(items.map((i) => [i.key, i]));
  const pinned = pins.map((k) => byKey.get(k)).filter((i): i is NavItem => !!i);
  const set = new Set(pinned.map((i) => i.key));
  return { pinned, rest: items.filter((i) => !set.has(i.key)) };
}
