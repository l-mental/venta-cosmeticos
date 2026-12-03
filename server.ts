import crypto from 'node:crypto';
import path from 'node:path';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import { createServer as createViteServer } from 'vite';
import {
  branchLabel,
  hashPassword,
  loadStore,
  sanitizeProductForRole,
  sanitizeSaleForRole,
  sanitizeUser,
  saveStore,
  verifyPassword,
  type StoredUser,
} from './server/store.ts';
import type {
  BranchKey,
  Client,
  PaymentMethod,
  Product,
  ProductCategory,
  PurchaseOrder,
  Quote,
  Role,
  Sale,
  SaleItem,
  SaleType,
} from './src/types/cosmetics.ts';

dotenv.config();

const PORT = Number(process.env.PORT || 3000);
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

interface SessionPayload {
  uid: string;
  role: Role;
  exp: number;
}

interface AuthedRequest extends Request {
  authUser?: StoredUser;
}

function signToken(payload: SessionPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyToken(token: string): SessionPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionPayload;
    if (!parsed.uid || !parsed.role || typeof parsed.exp !== 'number') return null;
    if (Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Sesión no autenticada.' });
    return;
  }
  const token = header.slice('Bearer '.length).trim();
  const payload = verifyToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Sesión expirada o inválida.' });
    return;
  }
  const store = loadStore();
  const user = store.users.find((u) => u.id === payload.uid && u.active);
  if (!user) {
    res.status(401).json({ error: 'Usuario inactivo o no encontrado.' });
    return;
  }
  req.authUser = user;
  next();
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction): void {
  if (!req.authUser || req.authUser.role !== 'admin') {
    res.status(403).json({ error: 'Acceso restringido solo a Administradores.' });
    return;
  }
  next();
}

function addAudit(
  store: ReturnType<typeof loadStore>,
  user: StoredUser,
  action: string,
  moduleName: string,
  detail: string
): void {
  store.audit.unshift({
    id: `aud-${crypto.randomUUID().slice(0, 8)}`,
    timestamp: new Date().toISOString(),
    userId: user.id,
    userName: user.name,
    userRole: user.role,
    action,
    module: moduleName,
    detail: detail.slice(0, 280),
  });
  if (store.audit.length > 300) {
    store.audit = store.audit.slice(0, 300);
  }
}

function isBranchKey(value: unknown): value is BranchKey {
  return value === 'stockCentral' || value === 'stockNorte' || value === 'stockWarehouse';
}

function isSaleType(value: unknown): value is SaleType {
  return value === 'retail' || value === 'wholesale' || value === 'reservation' || value === 'online';
}

function isPaymentMethod(value: unknown): value is PaymentMethod {
  return (
    value === 'Efectivo' ||
    value === 'QR / Transferencia' ||
    value === 'Tarjeta' ||
    value === 'Crédito Cliente'
  );
}

function isValidCategory(value: unknown): value is ProductCategory {
  return (
    value === 'Skincare' ||
    value === 'Labiales' ||
    value === 'Ojos y Rostro' ||
    value === 'Fragancias' ||
    value === 'Cuidado Capilar' ||
    value === 'Accesorios'
  );
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/auth/status', (_req, res) => {
    const store = loadStore();
    const hasAdmin = store.users.some((u) => u.role === 'admin' && u.active);
    const envPasscodeActive = Boolean(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length > 0);
    res.json({
      needsBootstrap: !hasAdmin && !envPasscodeActive,
      envPasscodeActive,
      hasUsers: store.users.length > 0,
    });
  });

  app.post('/api/auth/bootstrap', (req, res) => {
    const store = loadStore();
    const hasAdmin = store.users.some((u) => u.role === 'admin' && u.active);
    const envPasscodeActive = Boolean(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length > 0);
    if (hasAdmin || envPasscodeActive) {
      res.status(409).json({ error: 'El administrador inicial ya fue configurado.' });
      return;
    }

    const {
      adminName,
      adminUsername,
      adminPassword,
      createEmployee,
      employeeName,
      employeeUsername,
      employeePassword,
    } = req.body ?? {};

    const cleanName = typeof adminName === 'string' ? adminName.trim() : '';
    const cleanUser = typeof adminUsername === 'string' ? adminUsername.trim().toLowerCase() : '';
    const cleanPass = typeof adminPassword === 'string' ? adminPassword : '';

    if (cleanName.length < 2 || cleanUser.length < 3 || cleanPass.length < 6) {
      res.status(400).json({
        error: 'Ingresa nombre (min 2), usuario (min 3) y contraseña de al menos 6 caracteres.',
      });
      return;
    }

    const adminHash = hashPassword(cleanPass);
    const adminUser: StoredUser = {
      id: `usr-${crypto.randomUUID().slice(0, 8)}`,
      name: cleanName,
      username: cleanUser,
      role: 'admin',
      branch: 'Boutique Central',
      commissionRate: 0,
      maxDiscountPct: 100,
      active: true,
      createdAt: new Date().toISOString(),
      passwordHash: adminHash.hash,
      passwordSalt: adminHash.salt,
    };

    store.users.push(adminUser);
    addAudit(store, adminUser, 'Sistema inicializado', 'Seguridad', `Administrador principal ${cleanUser} configurado.`);

    let createdEmployeeSummary: ReturnType<typeof sanitizeUser> | null = null;
    if (createEmployee) {
      const empName = typeof employeeName === 'string' ? employeeName.trim() : '';
      const empUser = typeof employeeUsername === 'string' ? employeeUsername.trim().toLowerCase() : '';
      const empPass = typeof employeePassword === 'string' ? employeePassword : '';
      if (empName.length < 2 || empUser.length < 3 || empPass.length < 4 || empUser === cleanUser) {
        res.status(400).json({
          error: 'Datos de empleado inválidos (usuario distinto al admin y contraseña mínimo 4 caracteres).',
        });
        return;
      }
      const empHash = hashPassword(empPass);
      const empAccount: StoredUser = {
        id: `usr-${crypto.randomUUID().slice(0, 8)}`,
        name: empName,
        username: empUser,
        role: 'employee',
        branch: 'Boutique Central',
        commissionRate: 5,
        maxDiscountPct: 10,
        active: true,
        createdAt: new Date().toISOString(),
        passwordHash: empHash.hash,
        passwordSalt: empHash.salt,
      };
      store.users.push(empAccount);
      createdEmployeeSummary = sanitizeUser(empAccount);
      addAudit(store, adminUser, 'Empleado inicial creado', 'Equipo / Staff', `Asesora ${empName} (${empUser}) habilitada.`);
    }

    saveStore(store);

    const token = signToken({
      uid: adminUser.id,
      role: adminUser.role,
      exp: Date.now() + 1000 * 60 * 60 * 12,
    });

    res.status(201).json({
      token,
      user: sanitizeUser(adminUser),
      createdEmployee: createdEmployeeSummary,
    });
  });

  app.post('/api/auth/login', (req, res) => {
    const { username, password } = req.body ?? {};
    const cleanUser = typeof username === 'string' ? username.trim().toLowerCase() : '';
    const cleanPass = typeof password === 'string' ? password : '';

    if (!cleanUser || !cleanPass) {
      res.status(400).json({ error: 'Ingresa usuario y contraseña.' });
      return;
    }

    const store = loadStore();
    const envPasscode = process.env.ADMIN_PASSCODE?.trim();

    if (envPasscode && cleanUser === 'admin') {
      const a = Buffer.from(cleanPass);
      const b = Buffer.from(envPasscode);
      if (a.length === b.length && crypto.timingSafeEqual(a, b)) {
        let adminUser = store.users.find((u) => u.role === 'admin' && u.active);
        if (!adminUser) {
          const h = hashPassword(envPasscode);
          adminUser = {
            id: 'usr-env-admin',
            name: 'Administrador Principal',
            username: 'admin',
            role: 'admin',
            branch: 'Boutique Central',
            commissionRate: 0,
            maxDiscountPct: 100,
            active: true,
            createdAt: new Date().toISOString(),
            passwordHash: h.hash,
            passwordSalt: h.salt,
          };
          store.users.push(adminUser);
        }
        addAudit(store, adminUser, 'Inicio de sesión', 'Seguridad', 'Acceso administrador por credencial de entorno.');
        saveStore(store);
        const token = signToken({ uid: adminUser.id, role: 'admin', exp: Date.now() + 1000 * 60 * 60 * 12 });
        res.json({ token, user: sanitizeUser(adminUser) });
        return;
      }
    }

    const found = store.users.find((u) => u.username.toLowerCase() === cleanUser);
    if (!found) {
      res.status(401).json({ error: 'Credenciales incorrectas.' });
      return;
    }
    if (!found.active) {
      res.status(403).json({ error: 'Esta cuenta de usuario se encuentra suspendida.' });
      return;
    }

    const valid = verifyPassword(cleanPass, found.passwordHash, found.passwordSalt);
    if (!valid) {
      res.status(401).json({ error: 'Credenciales incorrectas.' });
      return;
    }

    addAudit(
      store,
      found,
      'Inicio de sesión',
      'Seguridad',
      `Ingreso ${found.role === 'admin' ? 'Administrador' : 'Empleado'} (${found.username}).`
    );
    saveStore(store);

    const token = signToken({
      uid: found.id,
      role: found.role,
      exp: Date.now() + 1000 * 60 * 60 * 12,
    });
    res.json({ token, user: sanitizeUser(found) });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
    res.json({ user: sanitizeUser(req.authUser!) });
  });

  app.get('/api/workspace', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const store = loadStore();
    const isAdmin = user.role === 'admin';

    res.json({
      user: sanitizeUser(user),
      products: store.products.map((p) => sanitizeProductForRole(p, user.role)),
      sales: store.sales
        .filter((s) => isAdmin || s.sellerId === user.id || s.branch === user.branch)
        .map((s) => sanitizeSaleForRole(s, user.role)),
      quotes: store.quotes.map((q) => ({
        ...q,
        items: q.items.map(({ unitCost: _uc, ...rest }) => (isAdmin ? { ...rest, unitCost: _uc } : rest)),
      })),
      clients: store.clients,
      kardex: store.kardex.slice(0, 120),
      purchases: isAdmin ? store.purchases : [],
      staff: isAdmin ? store.users.map(sanitizeUser) : [],
      audit: isAdmin ? store.audit.slice(0, 150) : [],
    });
  });

  app.post('/api/sales', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const { branchKey, saleType, paymentMethod, clientId, clientName, items, discountPct, amountPaid, notes } =
      req.body ?? {};

    if (!isBranchKey(branchKey) || branchKey === 'stockWarehouse') {
      res.status(400).json({ error: 'Selecciona una sucursal de venta válida.' });
      return;
    }
    if (!isSaleType(saleType)) {
      res.status(400).json({ error: 'Tipo de venta inválido.' });
      return;
    }
    if (!isPaymentMethod(paymentMethod)) {
      res.status(400).json({ error: 'Método de pago inválido.' });
      return;
    }
    if (!Array.isArray(items) || items.length === 0) {
      res.status(400).json({ error: 'Agrega al menos un producto al carrito.' });
      return;
    }

    const parsedDiscount = Math.max(0, Math.min(100, Number(discountPct || 0)));
    if (user.role === 'employee' && parsedDiscount > user.maxDiscountPct) {
      res.status(403).json({
        error: `Tu rol de empleado permite un descuento máximo de ${user.maxDiscountPct}%.`,
      });
      return;
    }

    const store = loadStore();
    const saleItems: SaleItem[] = [];
    let subtotal = 0;

    for (const rawItem of items) {
      const productId = typeof rawItem?.productId === 'string' ? rawItem.productId : '';
      const qty = Math.floor(Number(rawItem?.quantity || 0));
      if (!productId || qty <= 0) {
        res.status(400).json({ error: 'Cantidad inválida en los productos.' });
        return;
      }
      const product = store.products.find((p) => p.id === productId && p.active);
      if (!product) {
        res.status(404).json({ error: 'Uno de los productos ya no está disponible.' });
        return;
      }
      if (product[branchKey] < qty) {
        res.status(409).json({
          error: `Stock insuficiente de "${product.name}" en ${branchLabel(branchKey)} (disp: ${product[branchKey]}).`,
        });
        return;
      }
      const unitPrice = saleType === 'wholesale' ? product.wholesalePrice : product.retailPrice;
      const lineSub = Number((unitPrice * qty).toFixed(2));
      subtotal += lineSub;
      saleItems.push({
        productId: product.id,
        sku: product.sku,
        name: product.name,
        shadeOrVariant: product.shadeOrVariant,
        quantity: qty,
        unitPrice,
        unitCost: product.costPrice ?? 0,
        subtotal: lineSub,
      });
    }

    subtotal = Number(subtotal.toFixed(2));
    const discountAmount = Number(((subtotal * parsedDiscount) / 100).toFixed(2));
    const total = Number(Math.max(0, subtotal - discountAmount).toFixed(2));

    let paid = typeof amountPaid === 'number' ? Number(amountPaid.toFixed(2)) : total;
    if (paymentMethod === 'Crédito Cliente') {
      paid = Math.min(total, Math.max(0, paid));
    } else if (saleType === 'reservation') {
      paid = Math.min(total, Math.max(0, paid));
    } else {
      paid = total;
    }
    const balanceDue = Number(Math.max(0, total - paid).toFixed(2));
    const status = balanceDue > 0.01 ? 'pending_balance' : 'completed';

    const matchedClient =
      typeof clientId === 'string' && clientId
        ? store.clients.find((c) => c.id === clientId)
        : undefined;
    const finalClientName =
      matchedClient?.name || (typeof clientName === 'string' && clientName.trim() ? clientName.trim() : 'Cliente Mostrador');

    if (balanceDue > 0 && matchedClient) {
      if (matchedClient.creditBalance + balanceDue > matchedClient.creditLimit) {
        res.status(409).json({
          error: `El saldo pendiente excede el límite de crédito de ${matchedClient.name} (Bs ${matchedClient.creditLimit.toFixed(2)}).`,
        });
        return;
      }
    }

    const folio = `MV-2026-${String(store.counters.sale).padStart(4, '0')}`;
    store.counters.sale += 1;

    for (const item of saleItems) {
      const product = store.products.find((p) => p.id === item.productId)!;
      product[branchKey] -= item.quantity;
      store.kardex.unshift({
        id: `kar-${crypto.randomUUID().slice(0, 8)}`,
        createdAt: new Date().toISOString(),
        productId: product.id,
        productName: product.name,
        sku: product.sku,
        type: 'sale',
        fromLocation: branchLabel(branchKey),
        quantityDelta: -item.quantity,
        referenceFolio: folio,
        userName: user.name,
        note: `Venta ${saleType} · ${finalClientName}`,
      });
    }

    if (matchedClient) {
      matchedClient.totalPurchased = Number((matchedClient.totalPurchased + total).toFixed(2));
      matchedClient.purchasesCount += 1;
      matchedClient.creditBalance = Number((matchedClient.creditBalance + balanceDue).toFixed(2));
    }

    const newSale: Sale = {
      id: `sale-${crypto.randomUUID().slice(0, 8)}`,
      folio,
      createdAt: new Date().toISOString(),
      branch: branchLabel(branchKey),
      branchKey,
      saleType,
      paymentMethod,
      status,
      clientId: matchedClient?.id,
      clientName: finalClientName,
      sellerId: user.id,
      sellerName: user.name,
      sellerRole: user.role,
      items: saleItems,
      subtotal,
      discountPct: parsedDiscount,
      discountAmount,
      total,
      amountPaid: paid,
      balanceDue,
      notes: typeof notes === 'string' ? notes.trim().slice(0, 240) : undefined,
    };

    store.sales.unshift(newSale);
    addAudit(
      store,
      user,
      'Venta registrada',
      'POS Mostrador',
      `${folio} · ${saleType} · Bs ${total.toFixed(2)} (${paymentMethod})`
    );
    saveStore(store);

    res.status(201).json({
      sale: sanitizeSaleForRole(newSale, user.role),
    });
  });

  app.post('/api/sales/:id/void', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const store = loadStore();
    const sale = store.sales.find((s) => s.id === req.params.id);
    if (!sale) {
      res.status(404).json({ error: 'Venta no encontrada.' });
      return;
    }
    if (sale.status === 'voided') {
      res.status(409).json({ error: 'Esta venta ya fue anulada.' });
      return;
    }

    sale.status = 'voided';
    for (const item of sale.items) {
      const product = store.products.find((p) => p.id === item.productId);
      if (product) {
        product[sale.branchKey] += item.quantity;
        store.kardex.unshift({
          id: `kar-${crypto.randomUUID().slice(0, 8)}`,
          createdAt: new Date().toISOString(),
          productId: product.id,
          productName: product.name,
          sku: product.sku,
          type: 'void_return',
          toLocation: sale.branch,
          quantityDelta: item.quantity,
          referenceFolio: sale.folio,
          userName: user.name,
          note: `Devolución por anulación de ${sale.folio}`,
        });
      }
    }

    if (sale.clientId) {
      const client = store.clients.find((c) => c.id === sale.clientId);
      if (client) {
        client.totalPurchased = Number(Math.max(0, client.totalPurchased - sale.total).toFixed(2));
        client.creditBalance = Number(Math.max(0, client.creditBalance - sale.balanceDue).toFixed(2));
      }
    }

    addAudit(store, user, 'Venta anulada', 'Historial Ventas', `Anuló folio ${sale.folio} (Bs ${sale.total.toFixed(2)}) y reintegró stock.`);
    saveStore(store);
    res.json({ sale });
  });

  app.post('/api/sales/:id/collect', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const amount = Number(req.body?.amount || 0);
    if (amount <= 0) {
      res.status(400).json({ error: 'El monto a abonar debe ser mayor a 0.' });
      return;
    }
    const store = loadStore();
    const sale = store.sales.find((s) => s.id === req.params.id);
    if (!sale || sale.status !== 'pending_balance') {
      res.status(404).json({ error: 'Venta con saldo pendiente no encontrada.' });
      return;
    }

    const applied = Number(Math.min(sale.balanceDue, amount).toFixed(2));
    sale.amountPaid = Number((sale.amountPaid + applied).toFixed(2));
    sale.balanceDue = Number(Math.max(0, sale.balanceDue - applied).toFixed(2));
    if (sale.balanceDue <= 0.01) {
      sale.balanceDue = 0;
      sale.status = 'completed';
    }

    if (sale.clientId) {
      const client = store.clients.find((c) => c.id === sale.clientId);
      if (client) {
        client.creditBalance = Number(Math.max(0, client.creditBalance - applied).toFixed(2));
      }
    }

    addAudit(store, user, 'Abono registrado', 'Historial Ventas', `Abonó Bs ${applied.toFixed(2)} al folio ${sale.folio}.`);
    saveStore(store);
    res.json({ sale: sanitizeSaleForRole(sale, user.role) });
  });

  app.post('/api/quotes', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const { branchKey, saleType, clientId, clientName, clientPhone, items, discountPct, notes } = req.body ?? {};
    if (!isBranchKey(branchKey) || !isSaleType(saleType) || !Array.isArray(items) || items.length === 0) {
      res.status(400).json({ error: 'Datos de cotización incompletos.' });
      return;
    }
    const parsedDiscount = Math.max(0, Math.min(100, Number(discountPct || 0)));
    if (user.role === 'employee' && parsedDiscount > user.maxDiscountPct) {
      res.status(403).json({ error: `Descuento máximo para tu rol: ${user.maxDiscountPct}%.` });
      return;
    }

    const store = loadStore();
    const quoteItems: SaleItem[] = [];
    let subtotal = 0;
    for (const raw of items) {
      const qty = Math.floor(Number(raw?.quantity || 0));
      const product = store.products.find((p) => p.id === raw?.productId && p.active);
      if (!product || qty <= 0) {
        res.status(400).json({ error: 'Producto o cantidad inválida en cotización.' });
        return;
      }
      const unitPrice = saleType === 'wholesale' ? product.wholesalePrice : product.retailPrice;
      const lineSub = Number((unitPrice * qty).toFixed(2));
      subtotal += lineSub;
      quoteItems.push({
        productId: product.id,
        sku: product.sku,
        name: product.name,
        shadeOrVariant: product.shadeOrVariant,
        quantity: qty,
        unitPrice,
        unitCost: product.costPrice ?? 0,
        subtotal: lineSub,
      });
    }

    subtotal = Number(subtotal.toFixed(2));
    const discountAmount = Number(((subtotal * parsedDiscount) / 100).toFixed(2));
    const total = Number(Math.max(0, subtotal - discountAmount).toFixed(2));
    const matchedClient = typeof clientId === 'string' ? store.clients.find((c) => c.id === clientId) : undefined;
    const folio = `COT-2026-${String(store.counters.quote).padStart(4, '0')}`;
    store.counters.quote += 1;

    const validDate = new Date();
    validDate.setDate(validDate.getDate() + 15);

    const quote: Quote = {
      id: `quote-${crypto.randomUUID().slice(0, 8)}`,
      folio,
      createdAt: new Date().toISOString(),
      validUntil: validDate.toISOString(),
      clientId: matchedClient?.id,
      clientName: matchedClient?.name || (typeof clientName === 'string' && clientName.trim() ? clientName.trim() : 'Cliente Prospecto'),
      clientPhone: matchedClient?.phone || (typeof clientPhone === 'string' ? clientPhone.trim() : undefined),
      sellerId: user.id,
      sellerName: user.name,
      saleType,
      branch: branchLabel(branchKey),
      branchKey,
      items: quoteItems,
      subtotal,
      discountPct: parsedDiscount,
      discountAmount,
      total,
      status: 'open',
      notes: typeof notes === 'string' ? notes.trim().slice(0, 240) : undefined,
    };

    store.quotes.unshift(quote);
    addAudit(store, user, 'Cotización emitida', 'Cotizaciones PDF', `${folio} para ${quote.clientName} (Bs ${total.toFixed(2)}).`);
    saveStore(store);
    res.status(201).json({ quote });
  });

  app.post('/api/quotes/:id/convert', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const { paymentMethod } = req.body ?? {};
    const method: PaymentMethod = isPaymentMethod(paymentMethod) ? paymentMethod : 'Efectivo';
    const store = loadStore();
    const quote = store.quotes.find((q) => q.id === req.params.id);
    if (!quote || quote.status !== 'open') {
      res.status(404).json({ error: 'Cotización no disponible para conversión.' });
      return;
    }

    const targetBranch: BranchKey = quote.branchKey === 'stockWarehouse' ? 'stockCentral' : quote.branchKey;
    for (const item of quote.items) {
      const product = store.products.find((p) => p.id === item.productId && p.active);
      if (!product || product[targetBranch] < item.quantity) {
        res.status(409).json({
          error: `Stock insuficiente de "${item.name}" en ${branchLabel(targetBranch)} para convertir cotización.`,
        });
        return;
      }
    }

    const folio = `MV-2026-${String(store.counters.sale).padStart(4, '0')}`;
    store.counters.sale += 1;
    quote.status = 'converted';

    for (const item of quote.items) {
      const product = store.products.find((p) => p.id === item.productId)!;
      product[targetBranch] -= item.quantity;
      store.kardex.unshift({
        id: `kar-${crypto.randomUUID().slice(0, 8)}`,
        createdAt: new Date().toISOString(),
        productId: product.id,
        productName: product.name,
        sku: product.sku,
        type: 'sale',
        fromLocation: branchLabel(targetBranch),
        quantityDelta: -item.quantity,
        referenceFolio: folio,
        userName: user.name,
        note: `Conversión de ${quote.folio}`,
      });
    }

    if (quote.clientId) {
      const client = store.clients.find((c) => c.id === quote.clientId);
      if (client) {
        client.totalPurchased = Number((client.totalPurchased + quote.total).toFixed(2));
        client.purchasesCount += 1;
      }
    }

    const sale: Sale = {
      id: `sale-${crypto.randomUUID().slice(0, 8)}`,
      folio,
      createdAt: new Date().toISOString(),
      branch: branchLabel(targetBranch),
      branchKey: targetBranch,
      saleType: quote.saleType,
      paymentMethod: method,
      status: 'completed',
      clientId: quote.clientId,
      clientName: quote.clientName,
      sellerId: user.id,
      sellerName: user.name,
      sellerRole: user.role,
      items: quote.items,
      subtotal: quote.subtotal,
      discountPct: quote.discountPct,
      discountAmount: quote.discountAmount,
      total: quote.total,
      amountPaid: quote.total,
      balanceDue: 0,
      notes: `Convertida desde ${quote.folio}`,
    };

    store.sales.unshift(sale);
    addAudit(store, user, 'Cotización convertida', 'Cotizaciones PDF', `${quote.folio} convertida en venta ${folio}.`);
    saveStore(store);
    res.status(201).json({ sale: sanitizeSaleForRole(sale, user.role), quote });
  });

  app.post('/api/products', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const body = req.body ?? {};
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const brand = typeof body.brand === 'string' ? body.brand.trim().toUpperCase() : '';
    const sku = typeof body.sku === 'string' ? body.sku.trim().toUpperCase() : '';
    if (!name || !brand || !sku || !isValidCategory(body.category)) {
      res.status(400).json({ error: 'Nombre, marca, SKU y categoría válidos son obligatorios.' });
      return;
    }
    const store = loadStore();
    if (store.products.some((p) => p.sku.toLowerCase() === sku.toLowerCase() && p.active)) {
      res.status(409).json({ error: 'Ya existe un producto activo con ese SKU.' });
      return;
    }

    const product: Product = {
      id: `prod-${crypto.randomUUID().slice(0, 8)}`,
      sku,
      barcode: typeof body.barcode === 'string' && body.barcode.trim() ? body.barcode.trim() : `777${Date.now().toString().slice(-9)}`,
      name,
      brand,
      category: body.category,
      shadeOrVariant: typeof body.shadeOrVariant === 'string' ? body.shadeOrVariant.trim() : 'Presentación estándar',
      retailPrice: Math.max(0.5, Number(body.retailPrice || 0)),
      wholesalePrice: Math.max(0.5, Number(body.wholesalePrice || 0)),
      costPrice: Math.max(0, Number(body.costPrice || 0)),
      stockCentral: Math.max(0, Math.floor(Number(body.stockCentral || 0))),
      stockNorte: Math.max(0, Math.floor(Number(body.stockNorte || 0))),
      stockWarehouse: Math.max(0, Math.floor(Number(body.stockWarehouse || 0))),
      minStock: Math.max(1, Math.floor(Number(body.minStock || 10))),
      batchCode: typeof body.batchCode === 'string' && body.batchCode.trim() ? body.batchCode.trim() : 'MV-2612',
      expiryDate: typeof body.expiryDate === 'string' && body.expiryDate ? body.expiryDate : '2028-12-31',
      imageUrl: typeof body.imageUrl === 'string' && body.imageUrl.startsWith('/src/assets/images/') ? body.imageUrl : undefined,
      active: true,
    };

    store.products.unshift(product);
    const totalInit = product.stockCentral + product.stockNorte + product.stockWarehouse;
    if (totalInit > 0) {
      store.kardex.unshift({
        id: `kar-${crypto.randomUUID().slice(0, 8)}`,
        createdAt: new Date().toISOString(),
        productId: product.id,
        productName: product.name,
        sku: product.sku,
        type: 'adjustment',
        toLocation: 'Inventario Inicial',
        quantityDelta: totalInit,
        referenceFolio: 'INIT',
        userName: user.name,
        note: 'Alta de nuevo producto cosmético',
      });
    }
    addAudit(store, user, 'Producto creado', 'Catálogo Cosméticos', `${product.sku} · ${product.name}`);
    saveStore(store);
    res.status(201).json({ product });
  });

  app.patch('/api/products/:id', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const store = loadStore();
    const product = store.products.find((p) => p.id === req.params.id && p.active);
    if (!product) {
      res.status(404).json({ error: 'Producto no encontrado.' });
      return;
    }
    const body = req.body ?? {};
    if (typeof body.name === 'string' && body.name.trim()) product.name = body.name.trim();
    if (typeof body.brand === 'string' && body.brand.trim()) product.brand = body.brand.trim().toUpperCase();
    if (isValidCategory(body.category)) product.category = body.category;
    if (typeof body.shadeOrVariant === 'string') product.shadeOrVariant = body.shadeOrVariant.trim();
    if (body.retailPrice !== undefined) product.retailPrice = Math.max(0.5, Number(body.retailPrice));
    if (body.wholesalePrice !== undefined) product.wholesalePrice = Math.max(0.5, Number(body.wholesalePrice));
    if (body.costPrice !== undefined) product.costPrice = Math.max(0, Number(body.costPrice));
    if (body.minStock !== undefined) product.minStock = Math.max(1, Math.floor(Number(body.minStock)));
    if (body.stockCentral !== undefined) product.stockCentral = Math.max(0, Math.floor(Number(body.stockCentral)));
    if (body.stockNorte !== undefined) product.stockNorte = Math.max(0, Math.floor(Number(body.stockNorte)));
    if (body.stockWarehouse !== undefined) product.stockWarehouse = Math.max(0, Math.floor(Number(body.stockWarehouse)));
    if (typeof body.batchCode === 'string' && body.batchCode.trim()) product.batchCode = body.batchCode.trim();
    if (typeof body.expiryDate === 'string' && body.expiryDate.trim()) product.expiryDate = body.expiryDate.trim();

    addAudit(store, user, 'Producto actualizado', 'Catálogo Cosméticos', `Editó ${product.sku} (${product.name})`);
    saveStore(store);
    res.json({ product });
  });

  app.delete('/api/products/:id', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const store = loadStore();
    const product = store.products.find((p) => p.id === req.params.id && p.active);
    if (!product) {
      res.status(404).json({ error: 'Producto no encontrado.' });
      return;
    }
    product.active = false;
    addAudit(store, user, 'Producto archivado', 'Catálogo Cosméticos', `Desactivó ${product.sku} (${product.name})`);
    saveStore(store);
    res.json({ ok: true });
  });

  app.post('/api/transfers', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const { productId, fromBranch, toBranch, quantity, note } = req.body ?? {};
    const qty = Math.floor(Number(quantity || 0));
    if (!isBranchKey(fromBranch) || !isBranchKey(toBranch) || fromBranch === toBranch || qty <= 0) {
      res.status(400).json({ error: 'Selecciona sucursales origen/destino distintas y cantidad mayor a 0.' });
      return;
    }
    const store = loadStore();
    const product = store.products.find((p) => p.id === productId && p.active);
    if (!product) {
      res.status(404).json({ error: 'Producto no encontrado.' });
      return;
    }
    if (product[fromBranch] < qty) {
      res.status(409).json({
        error: `Stock insuficiente en ${branchLabel(fromBranch)} (disponible: ${product[fromBranch]}).`,
      });
      return;
    }

    product[fromBranch] -= qty;
    product[toBranch] += qty;

    store.kardex.unshift({
      id: `kar-${crypto.randomUUID().slice(0, 8)}`,
      createdAt: new Date().toISOString(),
      productId: product.id,
      productName: product.name,
      sku: product.sku,
      type: 'transfer',
      fromLocation: branchLabel(fromBranch),
      toLocation: branchLabel(toBranch),
      quantityDelta: qty,
      referenceFolio: `TRP-${Date.now().toString().slice(-4)}`,
      userName: user.name,
      note: typeof note === 'string' && note.trim() ? note.trim() : 'Traspaso interno entre ubicaciones',
    });

    addAudit(
      store,
      user,
      'Traspaso de unidades',
      'Almacén y Stock',
      `${qty} uds de ${product.sku} (${branchLabel(fromBranch)} → ${branchLabel(toBranch)})`
    );
    saveStore(store);
    res.status(201).json({ product });
  });

  app.post('/api/purchases', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const { supplierName, branchTarget, items, notes } = req.body ?? {};
    if (typeof supplierName !== 'string' || !supplierName.trim() || !isBranchKey(branchTarget) || !Array.isArray(items) || items.length === 0) {
      res.status(400).json({ error: 'Proveedor, destino y al menos un producto son obligatorios.' });
      return;
    }

    const store = loadStore();
    const purchaseItems: PurchaseOrder['items'] = [];
    let totalCost = 0;

    for (const raw of items) {
      const product = store.products.find((p) => p.id === raw?.productId && p.active);
      const qty = Math.floor(Number(raw?.quantity || 0));
      const unitCost = Math.max(0.1, Number(raw?.unitCost || 0));
      if (!product || qty <= 0) {
        res.status(400).json({ error: 'Producto o cantidad inválida en la orden de compra.' });
        return;
      }
      const sub = Number((qty * unitCost).toFixed(2));
      totalCost += sub;
      const batchCode = typeof raw?.batchCode === 'string' && raw.batchCode.trim() ? raw.batchCode.trim() : product.batchCode;
      const expiryDate = typeof raw?.expiryDate === 'string' && raw.expiryDate ? raw.expiryDate : product.expiryDate;
      purchaseItems.push({
        productId: product.id,
        productName: product.name,
        sku: product.sku,
        quantity: qty,
        unitCost,
        batchCode,
        expiryDate,
        subtotal: sub,
      });
    }

    const folio = `CMP-2026-${String(store.counters.purchase).padStart(4, '0')}`;
    store.counters.purchase += 1;

    for (const item of purchaseItems) {
      const product = store.products.find((p) => p.id === item.productId)!;
      product[branchTarget] += item.quantity;
      product.costPrice = item.unitCost;
      product.batchCode = item.batchCode;
      product.expiryDate = item.expiryDate;
      store.kardex.unshift({
        id: `kar-${crypto.randomUUID().slice(0, 8)}`,
        createdAt: new Date().toISOString(),
        productId: product.id,
        productName: product.name,
        sku: product.sku,
        type: 'purchase',
        toLocation: branchLabel(branchTarget),
        quantityDelta: item.quantity,
        referenceFolio: folio,
        userName: user.name,
        note: `Compra a ${supplierName.trim()} · Lote ${item.batchCode}`,
      });
    }

    const purchase: PurchaseOrder = {
      id: `pur-${crypto.randomUUID().slice(0, 8)}`,
      folio,
      createdAt: new Date().toISOString(),
      supplierName: supplierName.trim(),
      branchTarget,
      items: purchaseItems,
      totalCost: Number(totalCost.toFixed(2)),
      createdBy: user.name,
      notes: typeof notes === 'string' ? notes.trim().slice(0, 240) : undefined,
    };

    store.purchases.unshift(purchase);
    addAudit(store, user, 'Compra a proveedor', 'Compras Proveedores', `${folio} · ${purchase.supplierName} · Bs ${purchase.totalCost.toFixed(2)}`);
    saveStore(store);
    res.status(201).json({ purchase });
  });

  app.post('/api/clients', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const { name, phone, email, segment, skinToneNote, creditLimit } = req.body ?? {};
    if (typeof name !== 'string' || name.trim().length < 2 || typeof phone !== 'string' || phone.trim().length < 5) {
      res.status(400).json({ error: 'Nombre y teléfono del cliente son obligatorios.' });
      return;
    }
    const allowedSegments = ['Clienta Frecuente', 'Maquilladora Pro', 'Salón / Spa', 'Distribuidor'] as const;
    const validSegment = allowedSegments.includes(segment) ? segment : 'Clienta Frecuente';
    const store = loadStore();

    const client: Client = {
      id: `cli-${crypto.randomUUID().slice(0, 8)}`,
      name: name.trim(),
      phone: phone.trim(),
      email: typeof email === 'string' && email.trim() ? email.trim() : undefined,
      segment: validSegment,
      skinToneNote: typeof skinToneNote === 'string' ? skinToneNote.trim() : undefined,
      creditLimit: user.role === 'admin' ? Math.max(0, Number(creditLimit || 0)) : 0,
      creditBalance: 0,
      totalPurchased: 0,
      purchasesCount: 0,
      createdAt: new Date().toISOString(),
    };

    store.clients.unshift(client);
    addAudit(store, user, 'Cliente registrado', 'Clientes y Salones', `${client.name} (${client.segment})`);
    saveStore(store);
    res.status(201).json({ client });
  });

  app.post('/api/staff', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const { name, username, password, role, branch, commissionRate, maxDiscountPct } = req.body ?? {};
    const cleanName = typeof name === 'string' ? name.trim() : '';
    const cleanUser = typeof username === 'string' ? username.trim().toLowerCase() : '';
    const cleanPass = typeof password === 'string' ? password : '';
    const cleanRole: Role = role === 'admin' ? 'admin' : 'employee';

    if (cleanName.length < 2 || cleanUser.length < 3 || cleanPass.length < 4) {
      res.status(400).json({ error: 'Nombre, usuario (min 3) y contraseña (min 4) son requeridos.' });
      return;
    }

    const store = loadStore();
    if (store.users.some((u) => u.username.toLowerCase() === cleanUser)) {
      res.status(409).json({ error: 'Ese nombre de usuario ya existe.' });
      return;
    }

    const h = hashPassword(cleanPass);
    const created: StoredUser = {
      id: `usr-${crypto.randomUUID().slice(0, 8)}`,
      name: cleanName,
      username: cleanUser,
      role: cleanRole,
      branch: typeof branch === 'string' && branch.trim() ? branch.trim() : 'Boutique Central',
      commissionRate: Math.max(0, Math.min(40, Number(commissionRate ?? (cleanRole === 'employee' ? 5 : 0)))),
      maxDiscountPct: cleanRole === 'admin' ? 100 : Math.max(0, Math.min(50, Number(maxDiscountPct ?? 10))),
      active: true,
      createdAt: new Date().toISOString(),
      passwordHash: h.hash,
      passwordSalt: h.salt,
    };

    store.users.push(created);
    addAudit(store, user, 'Usuario creado', 'Equipo / Staff', `${created.name} (${created.username}) como ${cleanRole}.`);
    saveStore(store);
    res.status(201).json({ member: sanitizeUser(created) });
  });

  app.patch('/api/staff/:id', requireAuth, requireAdmin, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const store = loadStore();
    const target = store.users.find((u) => u.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'Miembro de equipo no encontrado.' });
      return;
    }

    const { active, role, branch, commissionRate, maxDiscountPct, newPassword } = req.body ?? {};
    if (typeof active === 'boolean') {
      if (target.id === user.id && !active) {
        res.status(400).json({ error: 'No puedes desactivar tu propia sesión activa.' });
        return;
      }
      target.active = active;
    }
    if (role === 'admin' || role === 'employee') {
      if (target.id === user.id && role !== 'admin') {
        res.status(400).json({ error: 'No puedes degradar tu propio rol de administrador.' });
        return;
      }
      target.role = role;
    }
    if (typeof branch === 'string' && branch.trim()) target.branch = branch.trim();
    if (commissionRate !== undefined) target.commissionRate = Math.max(0, Math.min(40, Number(commissionRate)));
    if (maxDiscountPct !== undefined) {
      target.maxDiscountPct = target.role === 'admin' ? 100 : Math.max(0, Math.min(50, Number(maxDiscountPct)));
    }
    if (typeof newPassword === 'string' && newPassword.trim().length >= 4) {
      const h = hashPassword(newPassword.trim());
      target.passwordHash = h.hash;
      target.passwordSalt = h.salt;
    }

    addAudit(store, user, 'Permisos actualizados', 'Equipo / Staff', `Actualizó perfil de ${target.name} (${target.role}).`);
    saveStore(store);
    res.json({ member: sanitizeUser(target) });
  });

  app.get('/api/export/csv', requireAuth, requireAdmin, (_req: AuthedRequest, res) => {
    const store = loadStore();
    const header = ['Folio', 'Fecha', 'Sucursal', 'Tipo', 'MetodoPago', 'Estado', 'Cliente', 'Vendedor', 'Total_Bs'];
    const rows = store.sales.map((s) => [
      s.folio,
      s.createdAt,
      s.branch,
      s.saleType,
      s.paymentMethod,
      s.status,
      `"${s.clientName.replace(/"/g, '""')}"`,
      `"${s.sellerName.replace(/"/g, '""')}"`,
      s.total.toFixed(2),
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="maison_velour_ventas.csv"');
    res.send(csv);
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Maison Velour server running on http://localhost:${PORT}`);
  });
}

startServer();
