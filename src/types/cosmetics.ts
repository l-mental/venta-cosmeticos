export type Role = 'admin' | 'employee';

export type BranchKey = 'stockCentral' | 'stockNorte' | 'stockWarehouse';

export type SaleType = 'retail' | 'wholesale' | 'reservation' | 'online';

export type PaymentMethod = 'Efectivo' | 'QR / Transferencia' | 'Tarjeta' | 'Crédito Cliente';

export type SaleStatus = 'completed' | 'pending_balance' | 'voided';

export type ProductCategory =
  | 'Skincare'
  | 'Labiales'
  | 'Ojos y Rostro'
  | 'Fragancias'
  | 'Cuidado Capilar'
  | 'Accesorios';

export interface UserAccount {
  id: string;
  name: string;
  username: string;
  role: Role;
  branch: string;
  commissionRate: number;
  maxDiscountPct: number;
  active: boolean;
  createdAt: string;
}

export interface Product {
  id: string;
  sku: string;
  barcode: string;
  name: string;
  brand: string;
  category: ProductCategory;
  shadeOrVariant: string;
  retailPrice: number;
  wholesalePrice: number;
  costPrice?: number;
  stockCentral: number;
  stockNorte: number;
  stockWarehouse: number;
  minStock: number;
  batchCode: string;
  expiryDate: string;
  imageUrl?: string;
  active: boolean;
}

export interface SaleItem {
  productId: string;
  sku: string;
  name: string;
  shadeOrVariant: string;
  quantity: number;
  unitPrice: number;
  unitCost?: number;
  subtotal: number;
}

export interface Sale {
  id: string;
  folio: string;
  createdAt: string;
  branch: string;
  branchKey: BranchKey;
  saleType: SaleType;
  paymentMethod: PaymentMethod;
  status: SaleStatus;
  clientId?: string;
  clientName: string;
  sellerId: string;
  sellerName: string;
  sellerRole: Role;
  items: SaleItem[];
  subtotal: number;
  discountPct: number;
  discountAmount: number;
  total: number;
  amountPaid: number;
  balanceDue: number;
  notes?: string;
}

export interface Quote {
  id: string;
  folio: string;
  createdAt: string;
  validUntil: string;
  clientId?: string;
  clientName: string;
  clientPhone?: string;
  sellerId: string;
  sellerName: string;
  saleType: SaleType;
  branch: string;
  branchKey: BranchKey;
  items: SaleItem[];
  subtotal: number;
  discountPct: number;
  discountAmount: number;
  total: number;
  status: 'open' | 'converted' | 'expired';
  notes?: string;
}

export interface PurchaseItem {
  productId: string;
  productName: string;
  sku: string;
  quantity: number;
  unitCost: number;
  batchCode: string;
  expiryDate: string;
  subtotal: number;
}

export interface PurchaseOrder {
  id: string;
  folio: string;
  createdAt: string;
  supplierName: string;
  branchTarget: BranchKey;
  items: PurchaseItem[];
  totalCost: number;
  createdBy: string;
  notes?: string;
}

export interface KardexMovement {
  id: string;
  createdAt: string;
  productId: string;
  productName: string;
  sku: string;
  type: 'sale' | 'purchase' | 'transfer' | 'adjustment' | 'void_return';
  fromLocation?: string;
  toLocation?: string;
  quantityDelta: number;
  referenceFolio: string;
  userName: string;
  note: string;
}

export interface Client {
  id: string;
  name: string;
  phone: string;
  email?: string;
  segment: 'Clienta Frecuente' | 'Maquilladora Pro' | 'Salón / Spa' | 'Distribuidor';
  skinToneNote?: string;
  creditLimit: number;
  creditBalance: number;
  totalPurchased: number;
  purchasesCount: number;
  createdAt: string;
}

export interface AuditEntry {
  id: string;
  timestamp: string;
  userId: string;
  userName: string;
  userRole: Role;
  action: string;
  module: string;
  detail: string;
}

export type DashboardPeriod = 'today' | 'week' | 'month' | 'bimester' | 'trimester' | 'year';

export type NavSection =
  | 'dashboard'
  | 'pos'
  | 'quotes'
  | 'purchases'
  | 'catalog'
  | 'kardex'
  | 'sales'
  | 'finance'
  | 'clients'
  | 'staff'
  | 'audit';
