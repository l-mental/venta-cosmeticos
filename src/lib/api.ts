import type {
  AuditEntry,
  BranchKey,
  Client,
  KardexMovement,
  PaymentMethod,
  Product,
  ProductCategory,
  PurchaseOrder,
  Quote,
  Role,
  Sale,
  SaleType,
  UserAccount,
} from '../types/cosmetics';

export interface WorkspaceResponse {
  user: UserAccount;
  products: Product[];
  sales: Sale[];
  quotes: Quote[];
  clients: Client[];
  kardex: KardexMovement[];
  purchases: PurchaseOrder[];
  staff: UserAccount[];
  audit: AuditEntry[];
}

export interface AuthStatusResponse {
  needsBootstrap: boolean;
  envPasscodeActive: boolean;
  hasUsers: boolean;
}

let inMemoryToken: string | null = null;

export function setAuthToken(token: string | null) {
  inMemoryToken = token;
}

export function getAuthToken(): string | null {
  return inMemoryToken;
}

async function apiRequest<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (inMemoryToken) {
    headers.set('Authorization', `Bearer ${inMemoryToken}`);
  }

  const res = await fetch(url, { ...options, headers });
  if (!res.ok) {
    let message = 'Error en la operación solicitada.';
    try {
      const errData = (await res.json()) as { error?: string };
      if (errData?.error) message = errData.error;
    } catch {
      // ignore non-json error body
    }
    throw new Error(message);
  }
  return (await res.json()) as T;
}

export const api = {
  getAuthStatus: () => apiRequest<AuthStatusResponse>('/api/auth/status'),
  bootstrapAdmin: (payload: {
    adminName: string;
    adminUsername: string;
    adminPassword: string;
    createEmployee?: boolean;
    employeeName?: string;
    employeeUsername?: string;
    employeePassword?: string;
  }) =>
    apiRequest<{ token: string; user: UserAccount; createdEmployee: UserAccount | null }>(
      '/api/auth/bootstrap',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),
  login: (username: string, password: string) =>
    apiRequest<{ token: string; user: UserAccount }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),
  getWorkspace: () => apiRequest<WorkspaceResponse>('/api/workspace'),
  createSale: (payload: {
    branchKey: BranchKey;
    saleType: SaleType;
    paymentMethod: PaymentMethod;
    clientId?: string;
    clientName?: string;
    items: { productId: string; quantity: number }[];
    discountPct: number;
    amountPaid?: number;
    notes?: string;
  }) =>
    apiRequest<{ sale: Sale }>('/api/sales', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  voidSale: (saleId: string) =>
    apiRequest<{ sale: Sale }>(`/api/sales/${saleId}/void`, { method: 'POST' }),
  collectSale: (saleId: string, amount: number) =>
    apiRequest<{ sale: Sale }>(`/api/sales/${saleId}/collect`, {
      method: 'POST',
      body: JSON.stringify({ amount }),
    }),
  createQuote: (payload: {
    branchKey: BranchKey;
    saleType: SaleType;
    clientId?: string;
    clientName?: string;
    clientPhone?: string;
    items: { productId: string; quantity: number }[];
    discountPct: number;
    notes?: string;
  }) =>
    apiRequest<{ quote: Quote }>('/api/quotes', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  convertQuote: (quoteId: string, paymentMethod: PaymentMethod) =>
    apiRequest<{ sale: Sale; quote: Quote }>(`/api/quotes/${quoteId}/convert`, {
      method: 'POST',
      body: JSON.stringify({ paymentMethod }),
    }),
  createProduct: (payload: {
    sku: string;
    barcode?: string;
    name: string;
    brand: string;
    category: ProductCategory;
    shadeOrVariant: string;
    retailPrice: number;
    wholesalePrice: number;
    costPrice: number;
    stockCentral: number;
    stockNorte: number;
    stockWarehouse: number;
    minStock: number;
    batchCode: string;
    expiryDate: string;
  }) =>
    apiRequest<{ product: Product }>('/api/products', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateProduct: (id: string, payload: Partial<Product>) =>
    apiRequest<{ product: Product }>(`/api/products/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteProduct: (id: string) =>
    apiRequest<{ ok: boolean }>(`/api/products/${id}`, { method: 'DELETE' }),
  createTransfer: (payload: {
    productId: string;
    fromBranch: BranchKey;
    toBranch: BranchKey;
    quantity: number;
    note?: string;
  }) =>
    apiRequest<{ product: Product }>('/api/transfers', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  createPurchase: (payload: {
    supplierName: string;
    branchTarget: BranchKey;
    items: {
      productId: string;
      quantity: number;
      unitCost: number;
      batchCode: string;
      expiryDate: string;
    }[];
    notes?: string;
  }) =>
    apiRequest<{ purchase: PurchaseOrder }>('/api/purchases', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  createClient: (payload: {
    name: string;
    phone: string;
    email?: string;
    segment: Client['segment'];
    skinToneNote?: string;
    creditLimit?: number;
  }) =>
    apiRequest<{ client: Client }>('/api/clients', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  createStaff: (payload: {
    name: string;
    username: string;
    password: string;
    role: Role;
    branch: string;
    commissionRate: number;
    maxDiscountPct: number;
  }) =>
    apiRequest<{ member: UserAccount }>('/api/staff', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateStaff: (
    id: string,
    payload: {
      active?: boolean;
      role?: Role;
      branch?: string;
      commissionRate?: number;
      maxDiscountPct?: number;
      newPassword?: string;
    }
  ) =>
    apiRequest<{ member: UserAccount }>(`/api/staff/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  downloadCsvReport: async () => {
    const headers = new Headers();
    if (inMemoryToken) headers.set('Authorization', `Bearer ${inMemoryToken}`);
    const res = await fetch('/api/export/csv', { headers });
    if (!res.ok) throw new Error('No se pudo descargar el reporte CSV.');
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'maison_velour_ventas.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },
};
