export const API_ENDPOINTS = {
  AUTH: {
    LOGIN: '/auth/login',
    LOGOUT: '/auth/logout',
    ME: '/auth/me',
  },
  MASTER: {
    BRANCHES: '/master/branches',
    USERS: '/master/users',
    UNITS: '/master/units',
    RAW_MATERIALS: '/master/raw-materials',
    MENUS: '/master/menus',
    SUPPLIERS: '/master/suppliers',
    CUSTOMERS: '/master/customers',
  },
  PROCUREMENT: {
    PURCHASES: '/procurements',
    SHIPMENTS: '/shipments',
    CONFIRM_SHIPMENT: (id: string) => `/shipments/${id}/confirm`,
  },
  INVENTORY: {
    RAW_STOCKS: '/inventory/raw-stocks',
    MENU_STOCKS: '/inventory/menu-stocks',
    PRODUCTIONS: '/inventory/productions',
    MUTATIONS: '/inventory/mutations',
  },
  ORDERS: {
    LIST: '/bulk-orders',
    DETAIL: (id: string) => `/bulk-orders/${id}`,
    STATUS: (id: string) => `/bulk-orders/${id}/status`,
    PAYMENT: (id: string) => `/bulk-orders/${id}/payment`,
  },
  POS: {
    SALES: '/pos/sales',
    DETAIL: (id: string) => `/pos/sales/${id}`,
  },
  REPORTS: {
    DASHBOARD: '/reports/dashboard',
    SALES: '/reports/sales',
    PROCUREMENT: '/reports/procurement',
    STOCK: '/reports/stock',
    DISCREPANCY: '/reports/discrepancy',
  },
} as const;
