import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:3000/api',
});

export const READ_ONLY_EVENT = 'stockup:read-only';

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      // Limpiar sesión y redirigir — solo si no estamos ya en login/register
      const isAuthPage = ['/login', '/register', '/superadmin/login'].some(
        p => window.location.pathname.startsWith(p),
      );
      // Un 401 de una petición hecha con un token que ya se reemplazó (p. ej. justo después de
      // cambiar la contraseña) no debe borrar la sesión nueva.
      const sentWith = err.config?.headers?.Authorization;
      // C-12: el superadmin tiene su propia sesión (sa_token). Su 401 cierra solo esa y va a
      // /superadmin/login; antes pasaba por la lógica de tiendas (borraba la sesión de la tienda
      // y mandaba a /login, o lo tomaba por "token viejo" y no hacía nada).
      const isSuperAdminCall = (err.config?.url ?? '').startsWith('/superadmin/');
      if (isSuperAdminCall) {
        const currentSa = localStorage.getItem('sa_token');
        const staleSa = !!sentWith && !!currentSa && sentWith !== `Bearer ${currentSa}`;
        if (!isAuthPage && !staleSa) {
          localStorage.removeItem('sa_token');
          window.location.replace('/superadmin/login');
        }
        return Promise.reject(err);
      }
      const current = localStorage.getItem('token');
      const stale = !!sentWith && !!current && sentWith !== `Bearer ${current}`;
      if (!isAuthPage && !stale) {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        localStorage.removeItem('sa_token');
        // Usar replace para no dejar /login en el historial si el usuario vuelve atrás
        window.location.replace('/login');
      }
    }
    // 402 = tienda en solo lectura por impago: lo recoge useSubscription para mostrar el aviso
    // aunque la página que hizo la petición se trague el error.
    if (err.response?.status === 402) {
      window.dispatchEvent(new CustomEvent(READ_ONLY_EVENT, { detail: err.response.data?.message }));
    }
    return Promise.reject(err);
  }
);

export default api;

/** Mensaje que manda la API (p. ej. el 429 "espera N min"), o el de respaldo. */
export const apiMessage = (err: unknown, fallback: string): string => {
  const m = (err as { response?: { data?: { message?: unknown } } })?.response?.data?.message;
  if (Array.isArray(m)) return m.join('. ');
  return typeof m === 'string' && m ? m : fallback;
};

// ── Auth ──────────────────────────────────────────────────────────────────
export const login = (email: string, password: string) =>
  api.post('/auth/login', { email, password });

// ── Users ─────────────────────────────────────────────────────────────────
export const getUsers = () => api.get('/auth/users');
export const createKitchenAccount = (data: { email: string; password: string }) =>
  api.post('/auth/kitchen-account', data);
export const deleteUser = (id: string) => api.delete(`/auth/users/${id}`);
// Devuelve un token nuevo: el anterior (y todas las demás sesiones) deja de valer.
export const changePassword = (currentPassword: string, newPassword: string) =>
  api.post<{ access_token: string }>('/auth/change-password', { currentPassword, newPassword });
export const logoutAll = () => api.post('/auth/logout-all');

// ── Dashboard ─────────────────────────────────────────────────────────────
export const getDashboard = (storeId: string) => api.get(`/dashboard/${storeId}`);

// ── Conversations ─────────────────────────────────────────────────────────
export const getConversations = (storeId: string) =>
  api.get(`/conversations/store/${storeId}`);

export const takeoverConversation = (id: string) =>
  api.patch(`/conversations/${id}/takeover`);

export const releaseConversation = (id: string) =>
  api.patch(`/conversations/${id}/release`);

export const closeConversation = (id: string) =>
  api.patch(`/conversations/${id}/close`);

// ── Messages ──────────────────────────────────────────────────────────────
export const getMessages = (conversationId: string) =>
  api.get(`/messages/conversation/${conversationId}`);

export const sendMessage = (data: {
  conversationId: string;
  content: string;
  type?: 'text' | 'image' | 'audio';
  sender?: 'store' | 'customer';
  isAiResponse?: boolean;
}) => api.post('/messages', data);

// ── Categories ────────────────────────────────────────────────────────────
export const getCategories = () =>
  api.get('/products/categories');

export const createCategory = (name: string) =>
  api.post('/products/categories', { name });

export const updateCategory = (categoryId: string, data: Partial<{ name: string; description: string; sortOrder: number }>) =>
  api.patch(`/products/categories/${categoryId}`, data);

// ── Products ──────────────────────────────────────────────────────────────
export const getProducts = () =>
  api.get('/products');

export const createProduct = (data: {
  name: string;
  sku?: string;
  categoryId?: string;
  salePrice: number;
  costPrice?: number;
  stock?: number;
  hasVariants?: boolean;
  description?: string;
  imageUrl?: string;
  hasShipping?: boolean;
  weight?: number;
  shippingStandard?: number;
  shippingExpress?: number;
  variants?: VariantPayload[];
  kind?: ProductKind;
  available?: boolean;
  prepMinutes?: number | null;
}) => api.post('/products', data);

export const updateProduct = (id: string, data: {
  name?: string;
  sku?: string | null;
  categoryId?: string | null;
  salePrice?: number;
  costPrice?: number;
  stock?: number;
  // Stock que vio el formulario: la API solo aplica `stock` si sigue siendo este (409 si no).
  stockBefore?: number;
  hasVariants?: boolean;
  description?: string | null;
  imageUrl?: string | null;
  hasShipping?: boolean;
  weight?: number;
  shippingStandard?: number;
  shippingExpress?: number;
  isActive?: boolean;
  variants?: VariantUpdatePayload[];
  kind?: ProductKind;
  available?: boolean;
  prepMinutes?: number | null;
}) => api.patch(`/products/${id}`, data);

export const deleteProduct = (id: string) => api.delete(`/products/${id}`);

// ── Cocina (módulo restaurante) ───────────────────────────────────────────────
export type KitchenStatus = 'pending' | 'confirmed' | 'preparing' | 'ready' | 'delivered' | 'cancelled';
export interface KitchenTicket {
  orderId: string; number: string; status: KitchenStatus; createdAt: string; updatedAt: string;
  confirmedAt: string | null; preparingAt: string | null; readyAt: string | null; estimatedTime: number | null;
  suggestedMinutes: number; customerName: string; delivery: 'domicilio' | 'recoge';
  deliveryAddress: string | null; notes: string | null;
  items: { quantity: number; description: string; note: string | null; options: string[] }[];
}
export interface KitchenMenu {
  products: { productId: string; name: string; available: boolean }[];
  options: { optionId: string; name: string; groupName: string; available: boolean }[];
}
export const getKitchenContext = () =>
  api.get<{ storeName: string; kitchenRequiresAcceptance: boolean; role: string; serverTime: string }>('/kitchen/context');
export const getKitchenOrders = (since?: string) =>
  api.get<{ orders: KitchenTicket[]; next: string }>('/kitchen/orders', { params: since ? { since } : {} });
export const transitionKitchenOrder = (orderId: string, data: { status: KitchenStatus; estimatedTime?: number; reason?: string }) =>
  api.post(`/kitchen/orders/${orderId}/transition`, data);
export const getKitchenMenu = () => api.get<KitchenMenu>('/kitchen/menu');
export const setKitchenProductAvailability = (productId: string, available: boolean) =>
  api.patch(`/kitchen/products/${productId}/availability`, { available });
export const setKitchenOptionAvailability = (optionId: string, available: boolean) =>
  api.patch(`/kitchen/options/${optionId}/availability`, { available });

// ── Menú (módulo restaurante) ─────────────────────────────────────────────────
export type ProductKind = 'stock' | 'prepared';
export interface MenuOptionDto { optionId: string; groupId: string; name: string; priceDelta: string | number; available: boolean; sortOrder: number; linkedProductId: string | null; linkedProduct: { productId: string; name: string } | null }
export interface OptionGroupDto { groupId: string; name: string; minSelect: number; maxSelect: number; aiAsks: boolean; sortOrder: number; options: MenuOptionDto[]; productIds: string[] }

export const getOptionGroups = () => api.get<OptionGroupDto[]>('/menu/option-groups');
export const createOptionGroup = (data: { name: string; minSelect: number; maxSelect: number; aiAsks?: boolean; sortOrder?: number }) =>
  api.post('/menu/option-groups', data);
export const updateOptionGroup = (groupId: string, data: Partial<{ name: string; minSelect: number; maxSelect: number; aiAsks: boolean; sortOrder: number }>) =>
  api.patch(`/menu/option-groups/${groupId}`, data);
export const deleteOptionGroup = (groupId: string) => api.delete(`/menu/option-groups/${groupId}`);
export const createOption = (groupId: string, data: { name: string; priceDelta: number; available?: boolean; sortOrder?: number; linkedProductId?: string | null }) =>
  api.post(`/menu/option-groups/${groupId}/options`, data);
export const updateOption = (optionId: string, data: Partial<{ name: string; priceDelta: number; available: boolean; sortOrder: number; linkedProductId: string | null }>) =>
  api.patch(`/menu/options/${optionId}`, data);
export const deleteOption = (optionId: string) => api.delete(`/menu/options/${optionId}`);
export const assignProductGroups = (productId: string, groupIds: string[]) =>
  api.put(`/menu/products/${productId}/option-groups`, { groupIds });
export const setProductAvailability = (productId: string, available: boolean) =>
  api.patch(`/menu/products/${productId}/availability`, { available });

// ── Variantes de producto ─────────────────────────────────────────────────
export interface VariantPayload {
  name: string;
  sku?: string | null;
  salePrice?: number;
  costPrice?: number;
  stock?: number;
  attributes?: Record<string, string>;
  imageUrl?: string | null;
  weight?: number;
  sortOrder?: number;
  isActive?: boolean;
}

export interface VariantUpdatePayload extends VariantPayload {
  variantId?: string;
  stockBefore?: number;
}

export const addVariant = (productId: string, data: VariantPayload) =>
  api.post(`/products/${productId}/variants`, data);

export const updateVariant = (variantId: string, data: Partial<VariantUpdatePayload>) =>
  api.patch(`/products/variants/${variantId}`, data);

export const deleteVariant = (variantId: string) =>
  api.delete(`/products/variants/${variantId}`);

// ── Services ──────────────────────────────────────────────────────────────
export type PriceType = 'FIXED' | 'PER_HOUR' | 'PER_DAY' | 'PER_UNIT' | 'VARIABLE';

export interface ServiceVariantPayload {
  variantId?: string;
  name: string;
  description?: string | null;
  priceOverride?: number | null;
  priceModifier?: number | null;
  estimatedMinutes?: number;
  sortOrder?: number;
  isActive?: boolean;
}

export const getServices = () =>
  api.get('/services');

export const createService = (data: {
  name: string;
  description?: string;
  category?: string;
  imageUrl?: string;
  priceType?: PriceType;
  basePrice?: number;
  minPrice?: number;
  maxPrice?: number;
  costPrice?: number;
  unitLabel?: string;
  hasVariants?: boolean;
  estimatedMinutes?: number;
  customFields?: Record<string, any>;
  variants?: ServiceVariantPayload[];
}) => api.post('/services', data);

export const updateService = (id: string, data: {
  name?: string;
  description?: string | null;
  category?: string | null;
  imageUrl?: string | null;
  priceType?: PriceType;
  basePrice?: number;
  minPrice?: number;
  maxPrice?: number;
  costPrice?: number;
  unitLabel?: string | null;
  hasVariants?: boolean;
  estimatedMinutes?: number;
  customFields?: Record<string, any>;
  isActive?: boolean;
  variants?: ServiceVariantPayload[];
}) => api.patch(`/services/${id}`, data);

export const deleteService = (id: string) => api.delete(`/services/${id}`);

export const addServiceVariant = (serviceId: string, data: ServiceVariantPayload) =>
  api.post(`/services/${serviceId}/variants`, data);

export const updateServiceVariant = (variantId: string, data: Partial<ServiceVariantPayload>) =>
  api.patch(`/services/variants/${variantId}`, data);

export const deleteServiceVariant = (variantId: string) =>
  api.delete(`/services/variants/${variantId}`);

// ── Orders ────────────────────────────────────────────────────────────────
// Los pedidos llegan por páginas, de los más recientes hacia atrás. `before` = orderId del
// último que ya se tiene; una página llena (ORDERS_PAGE) significa que puede haber más.
export const ORDERS_PAGE = 200;

// Pantalla de pedidos: todo menos los cobros de servicios (esos van en su propia pantalla).
export const getOrders = (storeId: string, before?: string) =>
  api.get(`/orders/store/${storeId}`, { params: { type: 'product,food', limit: ORDERS_PAGE, ...(before && { before }) } });

export const getServiceOrders = (storeId: string, before?: string) =>
  api.get(`/orders/store/${storeId}`, { params: { type: 'service', limit: ORDERS_PAGE, ...(before && { before }) } });

export const getOrderById = (id: string) =>
  api.get(`/orders/${id}`);

export const updateOrderStatus =(id: string, status: string, reason?: string) =>
  api.patch(`/orders/${id}/status`, { status, ...(reason ? { reason } : {}) });

export const createManualOrder = (data: {
  customerId: string;
  items: { productId?: string; serviceId?: string; variantId?: string; description?: string; quantity: number; unitPrice: number }[];
  notes?: string;
  deliveryAddress?: string;
  discountPercent?: number;
  manualPaymentMethod?: string;
  idempotencyKey?: string;
  type?: string;
}) => api.post('/orders/manual', data);

// ── Customers ─────────────────────────────────────────────────────────────
export const getCustomers = (storeId: string) =>
  api.get(`/customers/store/${storeId}`);

// Selectores (P-9): búsqueda en el servidor entre todos los clientes de la tienda.
export interface CustomerSearchResult {
  customerId: string; name: string | null; phone: string; cedula: string | null; city: string | null;
}
export const searchCustomers = (storeId: string, q: string, limit = 20) =>
  api.get<CustomerSearchResult[]>(`/customers/store/${storeId}`, { params: { q, limit } });

export const updateCustomer = (id: string, data: { name?: string | null; city?: string | null; cedula?: string | null; acceptsMarketing?: boolean }) =>
  api.patch(`/customers/${id}`, data);

export const createCustomer = (data: { phone: string; name?: string }) =>
  api.post('/customers', data);

// ── Analytics ─────────────────────────────────────────────────────────────
export const getAnalyticsSummary = (period: string) =>
  api.get('/analytics/summary', { params: { period } });

export const getAnalyticsInsights = (period: string) =>
  api.get('/analytics/insights', { params: { period } });

// ── Campaigns ─────────────────────────────────────────────────────────────
export const getCampaigns = (storeId: string) =>
  api.get(`/campaigns/store/${storeId}`);

export const createCampaign = (data: {
  name: string; message: string; scheduledAt?: string;
}) => api.post('/campaigns', data);

export const sendCampaign = (id: string) =>
  api.post(`/campaigns/${id}/send`);

// Reanuda las campañas que los frenos pausaron (solo admin de la tienda).
export const resumeCampaigns = () =>
  api.post('/campaigns/resume');

// ── Appointments ──────────────────────────────────────────────────────────
// Páginas de las más recientes hacia atrás: `before` es la cita más antigua que ya se tiene;
// una página llena (APPOINTMENTS_PAGE) significa que puede haber más.
export const APPOINTMENTS_PAGE = 200;

export const getAppointments = (params?: {
  status?: string;
  type?: string;
  from?: string;
  to?: string;
  serviceId?: string;
  priority?: string;
  staffId?: string;
  hasPendingAction?: string;
  before?: string;
  limit?: number;
}) => api.get('/appointments', { params });

export const getAppointmentStats = () =>
  api.get('/appointments/stats');

export const getAppointmentTimeline = (id: string) =>
  api.get(`/appointments/${id}/timeline`);

export const createAppointment = (data: {
  customerId: string;
  serviceId?: string;
  serviceVariantId?: string;
  staffId?: string;
  type?: string;
  priority?: string;
  source?: string;
  scheduledAt: string;
  endsAt?: string;
  durationMinutes?: number;
  description?: string;
  address?: string;
  notes?: string;
  internalNotes?: string;
  agreedPrice?: number;
  forceSchedule?: boolean;
}) => api.post('/appointments', data);

export const createWalkIn = (data: {
  customerId: string;
  serviceId?: string;
  staffId?: string;
  durationMinutes?: number;
  price: number;
  paymentMethod: string;
}) => api.post('/appointments/walk-in', data);

export const updateAppointment = (id: string, data: Record<string, any>) =>
  api.patch(`/appointments/${id}`, data);

// ── Public (no auth needed) ───────────────────────────────────────────────────
export const getPublicStore = (slug: string) =>
  api.get(`/public/${slug}`);

export const getPublicAvailability = (slug: string, date: string) =>
  api.get(`/public/${slug}/availability`, { params: { date } });

export const bookPublicAppointment = (slug: string, data: {
  customerName: string;
  customerPhone: string;
  serviceId?: string;
  serviceVariantId?: string;
  staffId?: string;
  scheduledAt: string;
  notes?: string;
}) => api.post(`/public/${slug}/book`, data);

// ── Tienda pública (no auth) ───────────────────────────────────────────────────
export const getPublicStoreProducts = (slug: string) =>
  api.get(`/public/${slug}/products`);

export const createPublicOrder = (slug: string, data: {
  customerName: string;
  customerPhone: string;
  items: { productId: string; variantId?: string; quantity: number; optionIds?: string[]; note?: string }[];
  paymentMethod?: string;
  notes?: string;
  expectedTotal?: number;
  idempotencyKey?: string;
}) => api.post(`/public/${slug}/order`, data);

export const quotePublicOrder = (slug: string, data: { items: { productId: string; variantId?: string; quantity: number; optionIds?: string[]; note?: string }[] }) =>
  api.post<{ subtotal: number; discount: number; total: number; lines: { unitPrice: number; discount: number; promotionName: string | null }[] }>(`/public/${slug}/quote`, data);

// ── Staff ─────────────────────────────────────────────────────────────────────
export const getStaff = () =>
  api.get('/staff');

export const createStaff = (data: { name: string; schedule?: Record<string, any> | null; commissionPercentage?: number | null }) =>
  api.post('/staff', data);

export const updateStaff = (id: string, data: { name?: string; isActive?: boolean; schedule?: Record<string, any> | null; commissionPercentage?: number | null }) =>
  api.patch(`/staff/${id}`, data);

export const deleteStaff = (id: string) =>
  api.delete(`/staff/${id}`);

// Borrado permanente (hard delete) — elimina el registro de la BD.
export const deleteStaffPermanent = (id: string) =>
  api.delete(`/staff/${id}/permanent`);

// ── WhatsApp ──────────────────────────────────────────────────────────────
export const connectWhatsApp = (storeId: string) =>
  api.post(`/whatsapp/connect/${storeId}`);

export const getWhatsAppQR = (storeId: string) =>
  api.get(`/whatsapp/qr/${storeId}`);

export const getWhatsAppStatus = (storeId: string) =>
  api.get(`/whatsapp/status/${storeId}`);

export interface WhatsAppHealth {
  status: string;
  pausedReason: string | null;
  reconnects24h: number;
  linkedDays: number;
  sentToday: number;
  campaignSentToday: number;
  campaignDailyCap: number;
  campaignsPaused: { at: string; reason: string | null } | null;
  nextCampaignWindow: string | null;
}

// Salud del número: reconexiones, envíos del día y tope de campañas.
export const getWhatsAppHealth = (storeId: string) =>
  api.get<WhatsAppHealth>(`/whatsapp/health/${storeId}`);

// Por defecto cierra SIN desvincular el teléfono; logout: true lo desvincula (hay que
// escanear un QR nuevo para volver).
export const disconnectWhatsApp = (storeId: string, opts: { logout?: boolean } = {}) =>
  api.delete(`/whatsapp/disconnect/${storeId}`, { params: opts.logout ? { logout: 'true' } : undefined });

// ── WhatsApp Cloud API (bloque 8a) ─────────────────────────────────────────
// Los secretos nunca vuelven de la API: solo una pista del token (…abcd).
export interface WaCloudAccount {
  phoneNumberId: string;
  wabaId: string;
  displayPhone: string | null;
  verifiedName: string | null;
  status: 'unverified' | 'ok' | 'error';
  lastError: string | null;
  verifiedAt: string | null;
  accessTokenHint: string;
  hasAppSecret: boolean;
}

export interface SaveWaCloudAccount {
  phoneNumberId: string;
  wabaId: string;
  /** Al editar: omitido = no se cambia. */
  accessToken?: string;
  appSecret?: string;
}

export const getWaCloudAccount = (storeId: string) =>
  api.get<WaCloudAccount>(`/whatsapp/cloud/${storeId}`);

export const saveWaCloudAccount = (storeId: string, data: SaveWaCloudAccount) =>
  api.put<WaCloudAccount>(`/whatsapp/cloud/${storeId}`, data);

export const verifyWaCloudAccount = (storeId: string) =>
  api.post<WaCloudAccount>(`/whatsapp/cloud/${storeId}/verify`);

export const deleteWaCloudAccount = (storeId: string) =>
  api.delete(`/whatsapp/cloud/${storeId}`);

// ── Store Theme ───────────────────────────────────────────────────────────
export const getStoreTheme = (storeId: string) =>
  api.get(`/stores/${storeId}/theme`);

export const updateStoreTheme = (storeId: string, data: {
  primaryColor?: string;
  secondaryColor?: string;
  accentColor?: string;
}) => api.patch(`/stores/${storeId}/theme`, data);

export const getStore    = (storeId: string) =>
  api.get(`/stores/${storeId}`);

export const getNavPins = () => api.get<{ pins: string[] }>('/auth/me/nav-pins');
export const setNavPins = (pins: string[]) => api.put<{ pins: string[] }>('/auth/me/nav-pins', { pins });

export const updateStore = (storeId: string, data: Record<string, any>) =>
  api.patch(`/stores/${storeId}`, data);

// ── AI Config ─────────────────────────────────────────────────────────────
export const getAiConfig = (storeId: string) =>
  api.get(`/ai-config/${storeId}`);

export const saveAiConfig = (data: {
  aiProvider: string; apiKey?: string; systemPrompt: string;
  model?: string; temperature?: number; maxTokens?: number;
  cartridges?: Array<{ provider: string; apiKey?: string; keyRef?: string; model: string }>;
}) => api.post('/ai-config', data);

export const getAiPoolStatus = () =>
  api.get('/ai-config/pool-status');

export const verifyAiKeys = () =>
  api.post('/ai-config/verify-keys');

// ── Uploads ───────────────────────────────────────────────────────────────
export const uploadImage = (file: File) => {
  const fd = new FormData();
  fd.append('file', file);
  return api.post<{ url: string }>('/uploads/image', fd);
};

// ── Blocked Contacts ──────────────────────────────────────────────────────
export const getBlockedContacts = () =>
  api.get('/blocked');

export const blockContact = (data: { phone: string; label?: string }) =>
  api.post('/blocked', data);

export const unblockContact = (id: string) =>
  api.delete(`/blocked/${id}`);

// ── SuperAdmin ─────────────────────────────────────────────────────────────
// Usa sa_token separado del token de usuario normal
function saHeaders() {
  return { Authorization: `Bearer ${localStorage.getItem('sa_token') ?? ''}` };
}

export const superAdminLogin = (email: string, password: string) =>
  api.post('/superadmin/login', { email, password });

export const getSuperAdminDashboard = () =>
  api.get('/superadmin/dashboard', { headers: saHeaders() });

export const getSuperAdminStores = () =>
  api.get('/superadmin/stores', { headers: saHeaders() });

export const getSuperAdminWaGateways = () =>
  api.get('/superadmin/wa-gateways', { headers: saHeaders() });

export const getSuperAdminJobs = () =>
  api.get('/superadmin/jobs', { headers: saHeaders() });

export const toggleSuperAdminStore = (storeId: string) =>
  api.patch(`/superadmin/stores/${storeId}/toggle`, {}, { headers: saHeaders() });

export const getSuperAdminUsers = () =>
  api.get('/superadmin/users', { headers: saHeaders() });

export const toggleSuperAdminUser = (userId: string) =>
  api.patch(`/superadmin/users/${userId}/toggle`, {}, { headers: saHeaders() });

export const deleteSuperAdminUser = (userId: string) =>
  api.delete(`/superadmin/users/${userId}`, { headers: saHeaders() });

export const getSuperAdminAudit = () =>
  api.get('/superadmin/audit', { headers: saHeaders() });

export const getSuperAdminSubscriptionConfig = () =>
  api.get('/superadmin/subscription-config', { headers: saHeaders() });

export const updateSuperAdminSubscriptionConfig = (priceAmount: number) =>
  api.patch('/superadmin/subscription-config', { priceAmount }, { headers: saHeaders() });

export const getSuperAdminSubscriptions = () =>
  api.get('/superadmin/subscriptions', { headers: saHeaders() });

// ── Subscriptions (usuario) ────────────────────────────────────────────────
export const getMySubscription = () =>
  api.get('/subscriptions/my');

export const createCheckout = () =>
  api.post('/subscriptions/checkout', {});

export const processPaymentManually = (paymentId: string) =>
  api.post(`/subscriptions/process-payment/${paymentId}`, {});

// ── Integración StockUp ──────────────────────────────────────────────────
export interface StockupLinkCode {
  code: string;
  expiresInMinutes: number;
}

export interface StockupConnectionStatus {
  connected: boolean;
  stockupTenantId: string | null;
  lastSyncAt: string | null;
}

export const generateStockupLinkCode = () =>
  api.post<StockupLinkCode>('/integrations/stockup/link-code');

export const getStockupConnection = () =>
  api.get<StockupConnectionStatus>('/integrations/stockup/connection');

export const disconnectStockup = () =>
  api.delete<{ ok: boolean }>('/integrations/stockup/connection');

// ── Promociones (módulo restaurante) ──────────────────────────────────────────
export type PromotionType = 'percent' | 'amount' | 'buy_n_pay_m' | 'fixed_price';
export interface PromotionDto {
  promotionId: string; name: string; active: boolean; type: PromotionType;
  value: number | null; buyN: number | null; payM: number | null;
  daysOfWeek: number[]; startTime: string | null; endTime: string | null;
  startsAt: string | null; endsAt: string | null;
  productIds: string[]; categoryIds: string[]; summary: string;
}
export type PromotionInput = Partial<Omit<PromotionDto, 'promotionId' | 'summary'>>;
export const getPromotions = () => api.get<PromotionDto[]>('/menu/promotions');
export const createPromotion = (data: PromotionInput) => api.post<PromotionDto>('/menu/promotions', data);
export const updatePromotion = (id: string, data: PromotionInput) => api.patch<PromotionDto>(`/menu/promotions/${id}`, data);
export const deletePromotion = (id: string) => api.delete(`/menu/promotions/${id}`);
