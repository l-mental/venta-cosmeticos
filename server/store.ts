import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  AuditEntry,
  BranchKey,
  Client,
  KardexMovement,
  Product,
  PurchaseOrder,
  Quote,
  Role,
  Sale,
  UserAccount,
} from '../src/types/cosmetics.ts';

export interface StoredUser extends UserAccount {
  passwordHash: string;
  passwordSalt: string;
}

export interface StoreData {
  users: StoredUser[];
  products: Product[];
  sales: Sale[];
  quotes: Quote[];
  purchases: PurchaseOrder[];
  kardex: KardexMovement[];
  clients: Client[];
  audit: AuditEntry[];
  counters: {
    sale: number;
    quote: number;
    purchase: number;
  };
}

const IS_VERCEL = process.env.VERCEL === '1' || Boolean(process.env.VERCEL_ENV);
const DATA_DIR = IS_VERCEL
  ? path.resolve('/tmp', 'maison-velour-data')
  : path.resolve(process.cwd(), 'data');
const STORE_PATH = path.resolve(DATA_DIR, 'store.json');

export function hashPassword(password: string, salt?: string): { hash: string; salt: string } {
  const actualSalt = salt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, actualSalt, 64).toString('hex');
  return { hash: derived, salt: actualSalt };
}

export function verifyPassword(password: string, expectedHash: string, salt: string): boolean {
  const derived = crypto.scryptSync(password, salt, 64);
  const expectedBuf = Buffer.from(expectedHash, 'hex');
  if (derived.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(derived, expectedBuf);
}

export function branchLabel(key: BranchKey): string {
  if (key === 'stockCentral') return 'Boutique Central';
  if (key === 'stockNorte') return 'Sucursal Norte';
  return 'Almacén Principal';
}

function isoDaysAgo(daysAgo: number, hour = 11): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  d.setHours(hour, 25, 0, 0);
  return d.toISOString();
}

function createInitialSeed(): StoreData {
  const products: Product[] = [
    {
      id: 'prod-1',
      sku: 'MV-SKN-001',
      barcode: '777100100101',
      name: 'Sérum Botánico Iluminador Vitamina C',
      brand: 'LUNA BOTANICALS',
      category: 'Skincare',
      shadeOrVariant: '30 ml · Rosa Mosqueta & Niacinamida',
      retailPrice: 240.0,
      wholesalePrice: 180.0,
      costPrice: 108.0,
      stockCentral: 34,
      stockNorte: 18,
      stockWarehouse: 60,
      minStock: 12,
      batchCode: 'LB-2608A',
      expiryDate: '2028-04-30',
      imageUrl: '/src/assets/images/cosmetic_serum_glow_1796262489285.jpg',
      active: true,
    },
    {
      id: 'prod-2',
      sku: 'MV-LAB-004',
      barcode: '777100100204',
      name: 'Labial Velvet Mate Alta Fijación',
      brand: 'ÉLÉGANCE PARIS',
      category: 'Labiales',
      shadeOrVariant: 'Tono 04 · Velvet Crimson',
      retailPrice: 145.0,
      wholesalePrice: 110.0,
      costPrice: 59.0,
      stockCentral: 42,
      stockNorte: 25,
      stockWarehouse: 85,
      minStock: 15,
      batchCode: 'EP-2610B',
      expiryDate: '2028-09-15',
      imageUrl: '/src/assets/images/cosmetic_lipstick_velvet_1796262488982.jpg',
      active: true,
    },
    {
      id: 'prod-3',
      sku: 'MV-OJO-012',
      barcode: '777100100312',
      name: 'Paleta de Sombras Celestial Rose (12 Tonos)',
      brand: 'LUMIÈRE BEAUTÉ',
      category: 'Ojos y Rostro',
      shadeOrVariant: 'Rosewood, Champagne & Cacao Mate',
      retailPrice: 320.0,
      wholesalePrice: 240.0,
      costPrice: 135.0,
      stockCentral: 14,
      stockNorte: 9,
      stockWarehouse: 30,
      minStock: 10,
      batchCode: 'LM-2607C',
      expiryDate: '2028-06-20',
      imageUrl: '/src/assets/images/cosmetic_palette_eyeshadow_1796262489770.jpg',
      active: true,
    },
    {
      id: 'prod-4',
      sku: 'MV-FRG-009',
      barcode: '777100100409',
      name: 'Eau de Parfum Aeterna 100ml',
      brand: 'AETERNA PARFUM',
      category: 'Fragancias',
      shadeOrVariant: '100 ml · Ámbar Blanco & Bergamota',
      retailPrice: 590.0,
      wholesalePrice: 445.0,
      costPrice: 260.0,
      stockCentral: 11,
      stockNorte: 6,
      stockWarehouse: 22,
      minStock: 8,
      batchCode: 'AE-2609A',
      expiryDate: '2029-12-31',
      imageUrl: '/src/assets/images/cosmetic_perfume_atelier_1796262489286.jpg',
      active: true,
    },
    {
      id: 'prod-5',
      sku: 'MV-SKN-015',
      barcode: '777100100115',
      name: 'Crema Reparadora Barrera Ceramidas + Escualano',
      brand: 'AURA DERMA',
      category: 'Skincare',
      shadeOrVariant: '50 ml · Piel Sensible y Seca',
      retailPrice: 270.0,
      wholesalePrice: 205.0,
      costPrice: 120.0,
      stockCentral: 26,
      stockNorte: 12,
      stockWarehouse: 48,
      minStock: 12,
      batchCode: 'AD-2611A',
      expiryDate: '2028-02-28',
      imageUrl: '/src/assets/images/cosmetic_cream_hydra_1796262489691.jpg',
      active: true,
    },
    {
      id: 'prod-6',
      sku: 'MV-LAB-007',
      barcode: '777100100207',
      name: 'Gloss Hidratante Péptidos Nude Rose',
      brand: 'ÉLÉGANCE PARIS',
      category: 'Labiales',
      shadeOrVariant: 'Tono 02 · Bois de Rose',
      retailPrice: 120.0,
      wholesalePrice: 90.0,
      costPrice: 48.0,
      stockCentral: 6,
      stockNorte: 3,
      stockWarehouse: 20,
      minStock: 10,
      batchCode: 'EP-2611D',
      expiryDate: '2028-08-10',
      active: true,
    },
    {
      id: 'prod-7',
      sku: 'MV-OJO-021',
      barcode: '777100100321',
      name: 'Base Fluida Silk Skin SPF 30',
      brand: 'VELVET STUDIO',
      category: 'Ojos y Rostro',
      shadeOrVariant: '30 ml · Tono 220 Neutral Sand',
      retailPrice: 230.0,
      wholesalePrice: 175.0,
      costPrice: 95.0,
      stockCentral: 22,
      stockNorte: 14,
      stockWarehouse: 40,
      minStock: 10,
      batchCode: 'VS-2609F',
      expiryDate: '2028-05-15',
      active: true,
    },
    {
      id: 'prod-8',
      sku: 'MV-CAP-003',
      barcode: '777100100503',
      name: 'Elixir Capilar Argán & Camelia Japonesa',
      brand: 'LUNA BOTANICALS',
      category: 'Cuidado Capilar',
      shadeOrVariant: '75 ml · Brillo Térmico',
      retailPrice: 190.0,
      wholesalePrice: 142.5,
      costPrice: 78.0,
      stockCentral: 19,
      stockNorte: 11,
      stockWarehouse: 36,
      minStock: 10,
      batchCode: 'LB-2610M',
      expiryDate: '2028-11-30',
      active: true,
    },
    {
      id: 'prod-9',
      sku: 'MV-ACC-002',
      barcode: '777100100602',
      name: 'Set 6 Brochas Profesionales Pelo Sintético Taklon',
      brand: 'VELVET STUDIO',
      category: 'Accesorios',
      shadeOrVariant: 'Estuche Negro Mate + Mango Dorado',
      retailPrice: 210.0,
      wholesalePrice: 155.0,
      costPrice: 80.0,
      stockCentral: 15,
      stockNorte: 8,
      stockWarehouse: 25,
      minStock: 8,
      batchCode: 'VS-2605X',
      expiryDate: '2030-12-31',
      active: true,
    },
    {
      id: 'prod-10',
      sku: 'MV-SKN-022',
      barcode: '777100100122',
      name: 'Bruma Tónica Calmante Agua de Rosas & Centella',
      brand: 'AURA DERMA',
      category: 'Skincare',
      shadeOrVariant: '120 ml · Fijación & Hidratación',
      retailPrice: 160.0,
      wholesalePrice: 120.0,
      costPrice: 64.0,
      stockCentral: 28,
      stockNorte: 19,
      stockWarehouse: 50,
      minStock: 12,
      batchCode: 'AD-2610R',
      expiryDate: '2028-07-20',
      active: true,
    },
  ];

  const clients: Client[] = [
    {
      id: 'cli-1',
      name: 'Valeria Mendoza',
      phone: '+591 710-44821',
      email: 'valeria.mendoza@estudio.bo',
      segment: 'Maquilladora Pro',
      skinToneNote: 'Compra línea nupcial · Subtonos neutros y labiales mate',
      creditLimit: 2500,
      creditBalance: 0,
      totalPurchased: 2140.0,
      purchasesCount: 3,
      createdAt: isoDaysAgo(45),
    },
    {
      id: 'cli-2',
      name: 'Salón & Spa Atelier Rosé',
      phone: '+591 785-19200',
      email: 'compras@atelierrose.bo',
      segment: 'Salón / Spa',
      skinToneNote: 'Reposición quincenal skincare cabina y fragancias',
      creditLimit: 6000,
      creditBalance: 725.0,
      totalPurchased: 5600.0,
      purchasesCount: 4,
      createdAt: isoDaysAgo(60),
    },
    {
      id: 'cli-3',
      name: 'Camila Rojas',
      phone: '+591 763-88210',
      email: 'camila.r@mail.com',
      segment: 'Clienta Frecuente',
      skinToneNote: 'Piel seca sensible · Prefiere Aura Derma',
      creditLimit: 1000,
      creditBalance: 0,
      totalPurchased: 1010.0,
      purchasesCount: 2,
      createdAt: isoDaysAgo(20),
    },
  ];

  const sales: Sale[] = [
    {
      id: 'sale-1',
      folio: 'MV-2026-0001',
      createdAt: isoDaysAgo(0, 10),
      branch: 'Boutique Central',
      branchKey: 'stockCentral',
      saleType: 'retail',
      paymentMethod: 'QR / Transferencia',
      status: 'completed',
      clientId: 'cli-3',
      clientName: 'Camila Rojas',
      sellerId: 'seed-admin',
      sellerName: 'Administración Central',
      sellerRole: 'admin',
      items: [
        {
          productId: 'prod-1',
          sku: 'MV-SKN-001',
          name: 'Sérum Botánico Iluminador Vitamina C',
          shadeOrVariant: '30 ml · Rosa Mosqueta & Niacinamida',
          quantity: 1,
          unitPrice: 240.0,
          unitCost: 108.0,
          subtotal: 240.0,
        },
        {
          productId: 'prod-5',
          sku: 'MV-SKN-015',
          name: 'Crema Reparadora Barrera Ceramidas + Escualano',
          shadeOrVariant: '50 ml · Piel Sensible y Seca',
          quantity: 1,
          unitPrice: 270.0,
          unitCost: 120.0,
          subtotal: 270.0,
        },
      ],
      subtotal: 510.0,
      discountPct: 0,
      discountAmount: 0,
      total: 510.0,
      amountPaid: 510.0,
      balanceDue: 0,
      notes: 'Empaque regalo boutique',
    },
    {
      id: 'sale-2',
      folio: 'MV-2026-0002',
      createdAt: isoDaysAgo(0, 14),
      branch: 'Boutique Central',
      branchKey: 'stockCentral',
      saleType: 'wholesale',
      paymentMethod: 'Tarjeta',
      status: 'completed',
      clientId: 'cli-1',
      clientName: 'Valeria Mendoza',
      sellerId: 'seed-emp',
      sellerName: 'Sofía Vargas (Asesora)',
      sellerRole: 'employee',
      items: [
        {
          productId: 'prod-2',
          sku: 'MV-LAB-004',
          name: 'Labial Velvet Mate Alta Fijación',
          shadeOrVariant: 'Tono 04 · Velvet Crimson',
          quantity: 4,
          unitPrice: 110.0,
          unitCost: 59.0,
          subtotal: 440.0,
        },
        {
          productId: 'prod-3',
          sku: 'MV-OJO-012',
          name: 'Paleta de Sombras Celestial Rose (12 Tonos)',
          shadeOrVariant: 'Rosewood, Champagne & Cacao Mate',
          quantity: 2,
          unitPrice: 240.0,
          unitCost: 135.0,
          subtotal: 480.0,
        },
      ],
      subtotal: 920.0,
      discountPct: 5,
      discountAmount: 46.0,
      total: 874.0,
      amountPaid: 874.0,
      balanceDue: 0,
      notes: 'Tarifa Maquilladora Pro 5% dto.',
    },
    {
      id: 'sale-3',
      folio: 'MV-2026-0003',
      createdAt: isoDaysAgo(3, 16),
      branch: 'Sucursal Norte',
      branchKey: 'stockNorte',
      saleType: 'reservation',
      paymentMethod: 'Efectivo',
      status: 'pending_balance',
      clientId: 'cli-2',
      clientName: 'Salón & Spa Atelier Rosé',
      sellerId: 'seed-admin',
      sellerName: 'Administración Central',
      sellerRole: 'admin',
      items: [
        {
          productId: 'prod-4',
          sku: 'MV-FRG-009',
          name: 'Eau de Parfum Aeterna 100ml',
          shadeOrVariant: '100 ml · Ámbar Blanco & Bergamota',
          quantity: 3,
          unitPrice: 445.0,
          unitCost: 260.0,
          subtotal: 1335.0,
        },
      ],
      subtotal: 1335.0,
      discountPct: 0,
      discountAmount: 0,
      total: 1335.0,
      amountPaid: 610.0,
      balanceDue: 725.0,
      notes: 'Reserva de salón con seña abonada',
    },
    {
      id: 'sale-4',
      folio: 'MV-2026-0004',
      createdAt: isoDaysAgo(12, 12),
      branch: 'Boutique Central',
      branchKey: 'stockCentral',
      saleType: 'online',
      paymentMethod: 'QR / Transferencia',
      status: 'completed',
      clientName: 'Luciana Pereyra',
      sellerId: 'seed-emp',
      sellerName: 'Sofía Vargas (Asesora)',
      sellerRole: 'employee',
      items: [
        {
          productId: 'prod-4',
          sku: 'MV-FRG-009',
          name: 'Eau de Parfum Aeterna 100ml',
          shadeOrVariant: '100 ml · Ámbar Blanco & Bergamota',
          quantity: 1,
          unitPrice: 590.0,
          unitCost: 260.0,
          subtotal: 590.0,
        },
        {
          productId: 'prod-8',
          sku: 'MV-CAP-003',
          name: 'Elixir Capilar Argán & Camelia Japonesa',
          shadeOrVariant: '75 ml · Brillo Térmico',
          quantity: 1,
          unitPrice: 190.0,
          unitCost: 78.0,
          subtotal: 190.0,
        },
      ],
      subtotal: 780.0,
      discountPct: 0,
      discountAmount: 0,
      total: 780.0,
      amountPaid: 780.0,
      balanceDue: 0,
      notes: 'Pedido Instagram / Envío courier',
    },
  ];

  const quotes: Quote[] = [
    {
      id: 'quote-1',
      folio: 'COT-2026-0001',
      createdAt: isoDaysAgo(1, 15),
      validUntil: isoDaysAgo(-14, 15),
      clientId: 'cli-2',
      clientName: 'Salón & Spa Atelier Rosé',
      clientPhone: '+591 785-19200',
      sellerId: 'seed-admin',
      sellerName: 'Administración Central',
      saleType: 'wholesale',
      branch: 'Boutique Central',
      branchKey: 'stockCentral',
      items: [
        {
          productId: 'prod-1',
          sku: 'MV-SKN-001',
          name: 'Sérum Botánico Iluminador Vitamina C',
          shadeOrVariant: '30 ml · Rosa Mosqueta & Niacinamida',
          quantity: 6,
          unitPrice: 180.0,
          unitCost: 108.0,
          subtotal: 1080.0,
        },
        {
          productId: 'prod-5',
          sku: 'MV-SKN-015',
          name: 'Crema Reparadora Barrera Ceramidas + Escualano',
          shadeOrVariant: '50 ml · Piel Sensible y Seca',
          quantity: 6,
          unitPrice: 205.0,
          unitCost: 120.0,
          subtotal: 1230.0,
        },
      ],
      subtotal: 2310.0,
      discountPct: 5,
      discountAmount: 115.5,
      total: 2194.5,
      status: 'open',
      notes: 'Proforma kit facial cabina · Validez 15 días',
    },
  ];

  const purchases: PurchaseOrder[] = [
    {
      id: 'pur-1',
      folio: 'CMP-2026-0001',
      createdAt: isoDaysAgo(5, 9),
      supplierName: 'Laboratorios Botánicos del Sur S.A.',
      branchTarget: 'stockWarehouse',
      items: [
        {
          productId: 'prod-1',
          productName: 'Sérum Botánico Iluminador Vitamina C',
          sku: 'MV-SKN-001',
          quantity: 40,
          unitCost: 108.0,
          batchCode: 'LB-2608A',
          expiryDate: '2028-04-30',
          subtotal: 4320.0,
        },
        {
          productId: 'prod-5',
          productName: 'Crema Reparadora Barrera Ceramidas + Escualano',
          sku: 'MV-SKN-015',
          quantity: 30,
          unitCost: 120.0,
          batchCode: 'AD-2611A',
          expiryDate: '2028-02-28',
          subtotal: 3600.0,
        },
      ],
      totalCost: 7920.0,
      createdBy: 'Administración Central',
      notes: 'Reposición trimestral línea dermatológica',
    },
  ];

  const kardex: KardexMovement[] = [
    {
      id: 'kar-1',
      createdAt: isoDaysAgo(5, 9),
      productId: 'prod-1',
      productName: 'Sérum Botánico Iluminador Vitamina C',
      sku: 'MV-SKN-001',
      type: 'purchase',
      toLocation: 'Almacén Principal',
      quantityDelta: 40,
      referenceFolio: 'CMP-2026-0001',
      userName: 'Administración Central',
      note: 'Ingreso lote LB-2608A',
    },
    {
      id: 'kar-2',
      createdAt: isoDaysAgo(0, 10),
      productId: 'prod-1',
      productName: 'Sérum Botánico Iluminador Vitamina C',
      sku: 'MV-SKN-001',
      type: 'sale',
      fromLocation: 'Boutique Central',
      quantityDelta: -1,
      referenceFolio: 'MV-2026-0001',
      userName: 'Administración Central',
      note: 'Venta mostrador a Camila Rojas',
    },
    {
      id: 'kar-3',
      createdAt: isoDaysAgo(0, 14),
      productId: 'prod-2',
      productName: 'Labial Velvet Mate Alta Fijación',
      sku: 'MV-LAB-004',
      type: 'sale',
      fromLocation: 'Boutique Central',
      quantityDelta: -4,
      referenceFolio: 'MV-2026-0002',
      userName: 'Sofía Vargas (Asesora)',
      note: 'Venta mayorista a Valeria Mendoza',
    },
  ];

  const audit: AuditEntry[] = [
    {
      id: 'aud-1',
      timestamp: isoDaysAgo(5, 9),
      userId: 'seed-admin',
      userName: 'Administración Central',
      userRole: 'admin',
      action: 'Compra registrada',
      module: 'Compras Proveedores',
      detail: 'Ingreso CMP-2026-0001 por Bs 7,920.00 (70 uds)',
    },
    {
      id: 'aud-2',
      timestamp: isoDaysAgo(0, 14),
      userId: 'seed-emp',
      userName: 'Sofía Vargas (Asesora)',
      userRole: 'employee',
      action: 'Venta POS registrada',
      module: 'POS Mostrador',
      detail: 'Folio MV-2026-0002 · Mayorista · Bs 874.00',
    },
  ];

  return {
    users: [],
    products,
    sales,
    quotes,
    purchases,
    kardex,
    clients,
    audit,
    counters: {
      sale: 5,
      quote: 2,
      purchase: 2,
    },
  };
}

export function loadStore(): StoreData {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(STORE_PATH)) {
    const initial = createInitialSeed();
    saveStore(initial);
    return initial;
  }
  try {
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    return JSON.parse(raw) as StoreData;
  } catch {
    const fallback = createInitialSeed();
    saveStore(fallback);
    return fallback;
  }
}

export function saveStore(data: StoreData): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpPath = path.resolve(DATA_DIR, `store.${process.pid}.tmp.json`);
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpPath, STORE_PATH);
}

export function sanitizeUser(user: StoredUser): UserAccount {
  return {
    id: user.id,
    name: user.name,
    username: user.username,
    role: user.role,
    branch: user.branch,
    commissionRate: user.commissionRate,
    maxDiscountPct: user.maxDiscountPct,
    active: user.active,
    createdAt: user.createdAt,
  };
}

export function sanitizeProductForRole(product: Product, role: Role): Product {
  if (role === 'admin') return product;
  const { costPrice: _cost, ...rest } = product;
  return rest;
}

export function sanitizeSaleForRole(sale: Sale, role: Role): Sale {
  if (role === 'admin') return sale;
  return {
    ...sale,
    items: sale.items.map(({ unitCost: _uc, ...item }) => item),
  };
}
