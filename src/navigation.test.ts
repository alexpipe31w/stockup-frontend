import { describe, expect, it } from 'vitest';
import { visibleNav, pinnedFirst, bottomTabs } from './navigation';

const keys = (xs: { key: string }[]) => xs.map((x) => x.key);

describe('visibleNav', () => {
  it('ambos sin restaurante = la lista de hoy', () => {
    expect(keys(visibleNav({ sells: 'both', kitchenEnabled: false, role: 'admin' }))).toEqual([
      'dashboard', 'whatsapp', 'conversations', 'appointments', 'campaigns', 'products',
      'services', 'orders', 'service-orders', 'customers', 'analytics', 'config',
    ]);
  });
  it('restaurante mete Menú y Cocina tras Productos', () => {
    const k = keys(visibleNav({ sells: 'both', kitchenEnabled: true, role: 'admin' }));
    expect(k.slice(k.indexOf('products'), k.indexOf('products') + 3)).toEqual(['products', 'menu', 'kitchen']);
  });
  it('solo productos oculta servicios, ventas de servicios y citas', () => {
    const k = keys(visibleNav({ sells: 'products', kitchenEnabled: false, role: 'admin' }));
    expect(k).not.toContain('services');
    expect(k).not.toContain('service-orders');
    expect(k).not.toContain('appointments');
  });
  it('solo servicios oculta productos, ventas de productos, menú y cocina', () => {
    const k = keys(visibleNav({ sells: 'services', kitchenEnabled: true, role: 'admin' }));
    for (const x of ['products', 'orders', 'menu', 'kitchen']) expect(k).not.toContain(x);
  });
  it('superadmin añade Usuarios', () => {
    expect(keys(visibleNav({ sells: 'both', kitchenEnabled: false, role: 'superadmin' }))).toContain('users');
  });
});

describe('pinnedFirst', () => {
  it('separa fijados (en su orden) del resto, sin repetir, e ignora fijados ocultos', () => {
    const items = visibleNav({ sells: 'products', kitchenEnabled: false, role: 'admin' });
    const r = pinnedFirst(items, ['customers', 'services', 'orders']);
    expect(keys(r.pinned)).toEqual(['customers', 'orders']);
    expect(keys(r.rest)).not.toContain('customers');
    expect(keys(r.rest)).not.toContain('orders');
  });
});

describe('bottomTabs', () => {
  it('sin fijados = Inicio, Chat, Citas, Masivo', () => {
    const items = visibleNav({ sells: 'both', kitchenEnabled: false, role: 'admin' });
    const t = bottomTabs(items, []);
    expect(keys(t)).toEqual(['dashboard', 'conversations', 'appointments', 'campaigns']);
    expect(t.map((x) => x.short)).toEqual(['Inicio', 'Chat', 'Citas', 'Masivo']);
  });
  it('solo productos: sin Citas y siguen siendo 4', () => {
    const t = keys(bottomTabs(visibleNav({ sells: 'products', kitchenEnabled: false, role: 'admin' }), []));
    expect(t).not.toContain('appointments');
    expect(t).toEqual(['dashboard', 'conversations', 'campaigns', 'products']);
  });
  it('con fijados: los 4 primeros fijados visibles, en su orden', () => {
    const items = visibleNav({ sells: 'both', kitchenEnabled: false, role: 'admin' });
    expect(keys(bottomTabs(items, ['customers', 'orders', 'config', 'analytics', 'products'])))
      .toEqual(['customers', 'orders', 'config', 'analytics']);
  });
  it('con menos de 4 fijados se completa con los de siempre sin repetir', () => {
    const items = visibleNav({ sells: 'both', kitchenEnabled: false, role: 'admin' });
    expect(keys(bottomTabs(items, ['customers', 'dashboard'])))
      .toEqual(['customers', 'dashboard', 'conversations', 'appointments']);
  });
});
