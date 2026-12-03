import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileText,
  MessageCircle,
  Minus,
  Plus,
  Printer,
  Search,
  ShoppingBag,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { api } from '../lib/api';
import { formatBs } from '../lib/currency';
import { generateSalePdf } from '../lib/pdfGenerator';
import type { WhatsappModalPayload } from './WhatsappModal';
import type {
  BranchKey,
  Client,
  PaymentMethod,
  Product,
  ProductCategory,
  Quote,
  Role,
  Sale,
  SaleType,
  UserAccount,
} from '../types/cosmetics';

interface PosViewProps {
  user: UserAccount;
  effectiveRole: Role;
  products: Product[];
  clients: Client[];
  onRefreshWorkspace: () => Promise<void>;
  onQuoteCreated: (quote: Quote) => void;
  onOpenWhatsapp: (payload: WhatsappModalPayload) => void;
}

const CATEGORIES: ('Todas' | ProductCategory)[] = [
  'Todas',
  'Skincare',
  'Labiales',
  'Ojos y Rostro',
  'Fragancias',
  'Cuidado Capilar',
  'Accesorios',
];

const SALE_TYPES: { id: SaleType; label: string; desc: string }[] = [
  { id: 'retail', label: 'Mostrador Retail', desc: 'Precio público unitario' },
  { id: 'wholesale', label: 'Mayorista / Salón', desc: 'Tarifa profesional salón' },
  { id: 'reservation', label: 'Reserva / Seña', desc: 'Apartado con pago parcial' },
  { id: 'online', label: 'Pedido Online / WA', desc: 'Despacho y envíos' },
];

const PAYMENT_METHODS: PaymentMethod[] = [
  'Efectivo',
  'QR / Transferencia',
  'Tarjeta',
  'Crédito Cliente',
];

export function PosView({
  user,
  effectiveRole,
  products,
  clients,
  onRefreshWorkspace,
  onQuoteCreated,
  onOpenWhatsapp,
}: PosViewProps) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<'Todas' | ProductCategory>('Todas');
  const [branchKey, setBranchKey] = useState<BranchKey>(
    user.branch.includes('Norte') ? 'stockNorte' : 'stockCentral'
  );
  const [saleType, setSaleType] = useState<SaleType>('retail');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Efectivo');
  const [selectedClientId, setSelectedClientId] = useState<string>('');
  const [walkInName, setWalkInName] = useState('');
  const [discountPct, setDiscountPct] = useState<number>(0);
  const [amountPaidInput, setAmountPaidInput] = useState<string>('');
  const [notes, setNotes] = useState('');

  const [cart, setCart] = useState<{ productId: string; quantity: number }[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receiptSale, setReceiptSale] = useState<Sale | null>(null);
  const [mobileCartOpen, setMobileCartOpen] = useState(false);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const maxDiscountAllowed = effectiveRole === 'admin' ? 100 : user.maxDiscountPct;
  const activeProducts = useMemo(() => products.filter((p) => p.active), [products]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return activeProducts.filter((p) => {
      if (category !== 'Todas' && p.category !== category) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.barcode.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        p.shadeOrVariant.toLowerCase().includes(q)
      );
    });
  }, [activeProducts, category, search]);

  const cartDetails = useMemo(() => {
    return cart
      .map((item) => {
        const product = activeProducts.find((p) => p.id === item.productId);
        if (!product) return null;
        const unitPrice = saleType === 'wholesale' ? product.wholesalePrice : product.retailPrice;
        return {
          ...item,
          product,
          unitPrice,
          available: product[branchKey],
          lineTotal: unitPrice * item.quantity,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }, [cart, activeProducts, saleType, branchKey]);

  const subtotal = useMemo(
    () => cartDetails.reduce((acc, item) => acc + item.lineTotal, 0),
    [cartDetails]
  );
  const clampedDiscount = Math.min(maxDiscountAllowed, Math.max(0, discountPct));
  const discountAmount = (subtotal * clampedDiscount) / 100;
  const total = Math.max(0, subtotal - discountAmount);
  const totalItemsCount = cart.reduce((acc, c) => acc + c.quantity, 0);

  const addToCart = (product: Product) => {
    setError(null);
    const avail = product[branchKey];
    if (avail <= 0) {
      setError(`Sin stock de ${product.name} en la sucursal seleccionada.`);
      return;
    }
    setCart((prev) => {
      const existing = prev.find((c) => c.productId === product.id);
      if (existing) {
        if (existing.quantity >= avail) {
          setError(`Stock máximo disponible alcanzado (${avail} uds).`);
          return prev;
        }
        return prev.map((c) =>
          c.productId === product.id ? { ...c, quantity: c.quantity + 1 } : c
        );
      }
      return [...prev, { productId: product.id, quantity: 1 }];
    });
  };

  const updateQty = (productId: string, delta: number) => {
    setError(null);
    const product = activeProducts.find((p) => p.id === productId);
    const maxAvail = product ? product[branchKey] : 999;
    setCart((prev) =>
      prev
        .map((c) => {
          if (c.productId !== productId) return c;
          const next = Math.min(maxAvail, c.quantity + delta);
          return { ...c, quantity: next };
        })
        .filter((c) => c.quantity > 0)
    );
  };

  async function handleCompleteSale() {
    if (cartDetails.length === 0) return;
    setError(null);
    setSubmitting(true);
    try {
      const needsPartial = saleType === 'reservation' || paymentMethod === 'Crédito Cliente';
      const paidVal = needsPartial
        ? Math.max(0, Math.min(total, Number(amountPaidInput || 0)))
        : total;

      const res = await api.createSale({
        branchKey,
        saleType,
        paymentMethod,
        clientId: selectedClientId || undefined,
        clientName: walkInName.trim() || undefined,
        items: cart.map((c) => ({ productId: c.productId, quantity: c.quantity })),
        discountPct: clampedDiscount,
        amountPaid: paidVal,
        notes: notes.trim() || undefined,
      });

      setReceiptSale(res.sale);
      setCart([]);
      setDiscountPct(0);
      setAmountPaidInput('');
      setNotes('');
      setMobileCartOpen(false);
      await onRefreshWorkspace();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo completar la venta.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSaveQuote() {
    if (cartDetails.length === 0) return;
    setError(null);
    setSubmitting(true);
    try {
      const selectedClient = clients.find((c) => c.id === selectedClientId);
      const res = await api.createQuote({
        branchKey,
        saleType,
        clientId: selectedClientId || undefined,
        clientName: selectedClient?.name || walkInName.trim() || 'Cliente Prospecto',
        items: cart.map((c) => ({ productId: c.productId, quantity: c.quantity })),
        discountPct: clampedDiscount,
        notes: notes.trim() || undefined,
      });
      setCart([]);
      setMobileCartOpen(false);
      await onRefreshWorkspace();
      onQuoteCreated(res.quote);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo generar la cotización.');
    } finally {
      setSubmitting(false);
    }
  }

  const renderCartPanel = () => (
    <div className="bg-white dark:bg-[#1A151F] border border-[#EAE6EE] dark:border-[#2C2434] rounded-2xl p-4 sm:p-5 flex flex-col gap-4">
      <div className="flex items-center justify-between border-b border-[#EAE6EE] dark:border-[#2C2434] pb-3">
        <div>
          <h2 className="text-base font-bold text-[#1B141E] dark:text-white">
            Resumen de Venta
          </h2>
          <p className="text-xs text-[#5E5466] dark:text-[#A99EB4]">
            {totalItemsCount} unidades · {SALE_TYPES.find((t) => t.id === saleType)?.label}
          </p>
        </div>
        {cart.length > 0 && (
          <button
            type="button"
            onClick={() => setCart([])}
            className="text-xs font-semibold text-red-600 dark:text-rose-400 hover:underline cursor-pointer"
          >
            Vaciar
          </button>
        )}
      </div>

      {/* Sale Type & Branch Controls */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3">
        <div>
          <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#5E5466] dark:text-[#A99EB4] mb-1">
            Sucursal de despacho
          </label>
          <select
            value={branchKey}
            onChange={(e) => {
              setBranchKey(e.target.value as BranchKey);
              setCart([]);
            }}
            className="w-full min-h-[42px] px-3 rounded-xl border border-[#EAE6EE] dark:border-[#2C2434] bg-[#FAF9FB] dark:bg-[#110E14] text-xs font-semibold"
          >
            <option value="stockCentral">Boutique Central</option>
            <option value="stockNorte">Sucursal Norte</option>
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#5E5466] dark:text-[#A99EB4] mb-1">
            Tipo de venta
          </label>
          <select
            value={saleType}
            onChange={(e) => setSaleType(e.target.value as SaleType)}
            className="w-full min-h-[42px] px-3 rounded-xl border border-[#EAE6EE] dark:border-[#2C2434] bg-[#FAF9FB] dark:bg-[#110E14] text-xs font-semibold"
          >
            {SALE_TYPES.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label} — {t.desc}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Client Selection */}
      <div className="space-y-2">
        <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#5E5466] dark:text-[#A99EB4]">
          Clienta / Salón
        </label>
        <select
          value={selectedClientId}
          onChange={(e) => setSelectedClientId(e.target.value)}
          className="w-full min-h-[42px] px-3 rounded-xl border border-[#EAE6EE] dark:border-[#2C2434] bg-[#FAF9FB] dark:bg-[#110E14] text-xs"
        >
          <option value="">Cliente Mostrador (Sin registro)</option>
          {clients.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name} · {c.segment}
            </option>
          ))}
        </select>

        {!selectedClientId && (
          <input
            type="text"
            value={walkInName}
            onChange={(e) => setWalkInName(e.target.value)}
            placeholder="Nombre opcional para recibo / proforma"
            className="w-full min-h-[40px] px-3 rounded-xl border border-[#EAE6EE] dark:border-[#2C2434] bg-[#FAF9FB] dark:bg-[#110E14] text-xs"
          />
        )}
      </div>

      {/* Cart Items */}
      <div className="max-h-60 overflow-y-auto divide-y divide-[#EAE6EE] dark:divide-[#2C2434] border-y border-[#EAE6EE] dark:border-[#2C2434]">
        {cartDetails.length === 0 ? (
          <p className="py-6 text-center text-xs text-[#5E5466] dark:text-[#A99EB4]">
            Toca cualquier cosmético del catálogo para añadirlo a la venta.
          </p>
        ) : (
          cartDetails.map((item) => (
            <div key={item.productId} className="py-2.5 flex items-center justify-between gap-2">
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold truncate">{item.product.name}</p>
                <p className="text-[11px] text-[#5E5466] dark:text-[#A99EB4] truncate">
                  {item.product.shadeOrVariant} · {formatBs(item.unitPrice)} c/u
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => updateQty(item.productId, -1)}
                  className="w-8 h-8 rounded-lg border border-[#EAE6EE] dark:border-[#2C2434] flex items-center justify-center hover:bg-[#F4F0F6] dark:hover:bg-[#231C2A] cursor-pointer"
                  aria-label="Restar unidad"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="w-6 text-center text-xs font-bold font-mono-nums">
                  {item.quantity}
                </span>
                <button
                  type="button"
                  onClick={() => updateQty(item.productId, 1)}
                  className="w-8 h-8 rounded-lg border border-[#EAE6EE] dark:border-[#2C2434] flex items-center justify-center hover:bg-[#F4F0F6] dark:hover:bg-[#231C2A] cursor-pointer"
                  aria-label="Sumar unidad"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => updateQty(item.productId, -item.quantity)}
                  className="w-8 h-8 rounded-lg text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 flex items-center justify-center cursor-pointer"
                  aria-label="Quitar producto"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Discount & Payment */}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#5E5466] dark:text-[#A99EB4] mb-1">
            Descuento % (Máx {maxDiscountAllowed}%)
          </label>
          <input
            type="number"
            min={0}
            max={maxDiscountAllowed}
            value={discountPct}
            onChange={(e) => setDiscountPct(Number(e.target.value))}
            className="w-full min-h-[42px] px-3 rounded-xl border border-[#EAE6EE] dark:border-[#2C2434] bg-[#FAF9FB] dark:bg-[#110E14] text-xs font-mono-nums"
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#5E5466] dark:text-[#A99EB4] mb-1">
            Método de Pago
          </label>
          <select
            value={paymentMethod}
            onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
            className="w-full min-h-[42px] px-3 rounded-xl border border-[#EAE6EE] dark:border-[#2C2434] bg-[#FAF9FB] dark:bg-[#110E14] text-xs font-semibold"
          >
            {PAYMENT_METHODS.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </div>
      </div>

      {(saleType === 'reservation' || paymentMethod === 'Crédito Cliente') && (
        <div>
          <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#9D174D] dark:text-rose-400 mb-1">
            Seña / Abono Inicial (Bs)
          </label>
          <input
            type="number"
            min={0}
            max={total}
            step="0.50"
            value={amountPaidInput}
            onChange={(e) => setAmountPaidInput(e.target.value)}
            placeholder={`0.00 (Total ${formatBs(total)})`}
            className="w-full min-h-[42px] px-3 rounded-xl border border-[#9D174D]/40 bg-[#FDF2F7]/50 dark:bg-[#9D174D]/10 text-xs font-mono-nums"
          />
        </div>
      )}

      <input
        type="text"
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        placeholder="Nota interna (ej. empaque regalo, entrega courier)"
        className="w-full min-h-[40px] px-3 rounded-xl border border-[#EAE6EE] dark:border-[#2C2434] bg-[#FAF9FB] dark:bg-[#110E14] text-xs"
      />

      {/* Totals */}
      <div className="space-y-1.5 pt-2 border-t border-[#EAE6EE] dark:border-[#2C2434] text-xs">
        <div className="flex justify-between text-[#5E5466] dark:text-[#A99EB4]">
          <span>Subtotal</span>
          <span className="font-mono-nums">{formatBs(subtotal)}</span>
        </div>
        {discountAmount > 0 && (
          <div className="flex justify-between text-[#9D174D] dark:text-rose-400">
            <span>Descuento ({clampedDiscount}%)</span>
            <span className="font-mono-nums">-{formatBs(discountAmount)}</span>
          </div>
        )}
        <div className="flex justify-between text-base font-bold text-[#1B141E] dark:text-white pt-1">
          <span>Total a Cobrar</span>
          <span className="font-mono-nums">{formatBs(total)}</span>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2.5">
        <button
          type="button"
          disabled={submitting || cartDetails.length === 0}
          onClick={handleCompleteSale}
          className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-[#9D174D] hover:bg-[#831843] disabled:opacity-50 text-white text-xs font-bold tracking-wide flex items-center justify-center gap-2 transition-colors cursor-pointer"
        >
          <ShoppingBag className="w-4 h-4" />
          {submitting ? 'Procesando...' : 'COBRAR Y EMITIR VENTA'}
        </button>

        <button
          type="button"
          disabled={submitting || cartDetails.length === 0}
          onClick={handleSaveQuote}
          className="w-full min-h-[44px] px-4 py-2.5 rounded-xl border border-[#EAE6EE] dark:border-[#2C2434] hover:border-[#9D174D]/50 disabled:opacity-50 text-xs font-bold tracking-wide flex items-center justify-center gap-2 transition-colors cursor-pointer"
        >
          <FileText className="w-4 h-4" />
          GUARDAR COTIZACIÓN PDF
        </button>
      </div>
    </div>
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-bold tracking-[0.14em] uppercase text-[#9D174D] dark:text-rose-400">
            Punto de Venta Cosmético
          </p>
          <h1 className="font-display text-3xl font-bold text-[#1B141E] dark:text-white">
            POS Mostrador & Pedidos
          </h1>
        </div>

        <div className="text-xs text-[#5E5466] dark:text-[#A99EB4]">
          Tarifa activa:{' '}
          <span className="font-semibold text-[#1B141E] dark:text-white">
            {saleType === 'wholesale' ? 'Mayorista Salón' : 'Público Retail'}
          </span>{' '}
          · Sucursal:{' '}
          <span className="font-semibold text-[#1B141E] dark:text-white">
            {branchKey === 'stockCentral' ? 'Boutique Central' : 'Sucursal Norte'}
          </span>
        </div>
      </div>

      {/* Search & Category Filter */}
      <div className="flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#5E5466] dark:text-[#A99EB4]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar cosmético, tono, marca, SKU o código de barras..."
            className="w-full min-h-[44px] pl-10 pr-4 rounded-xl bg-white dark:bg-[#1A151F] border border-[#EAE6EE] dark:border-[#2C2434] text-sm focus:outline-none focus:ring-2 focus:ring-[#9D174D]"
          />
        </div>
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`min-h-[42px] px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                category === cat
                  ? 'bg-[#9D174D] text-white'
                  : 'bg-white dark:bg-[#1A151F] border border-[#EAE6EE] dark:border-[#2C2434] text-[#5E5466] dark:text-[#A99EB4]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Main Split Grid: Product Cards + Desktop Cart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 xl:col-span-8 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredProducts.map((p) => {
            const avail = p[branchKey];
            const price = saleType === 'wholesale' ? p.wholesalePrice : p.retailPrice;
            const inCartQty = cart.find((c) => c.productId === p.id)?.quantity || 0;
            const showFallback = !p.imageUrl || failedImages[p.id];

            return (
              <button
                key={p.id}
                type="button"
                onClick={() => addToCart(p)}
                disabled={avail <= 0}
                className="text-left bg-white dark:bg-[#1A151F] border border-[#EAE6EE] dark:border-[#2C2434] hover:border-[#9D174D]/60 disabled:opacity-55 rounded-2xl overflow-hidden flex flex-col transition-transform active:scale-[0.99] cursor-pointer"
              >
                <div className="aspect-[4/3] w-full bg-[#F4F0F6] dark:bg-[#231C2A] relative overflow-hidden">
                  {!showFallback ? (
                    <img
                      src={p.imageUrl}
                      alt={p.name}
                      referrerPolicy="no-referrer"
                      onError={() => setFailedImages((prev) => ({ ...prev, [p.id]: true }))}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center p-4 bg-gradient-to-br from-[#FDF2F7] to-[#EDE6F0] dark:from-[#261A2A] dark:to-[#17121C]">
                      <Sparkles className="w-6 h-6 text-[#9D174D] dark:text-rose-400 mb-1" />
                      <span className="text-[10px] font-bold tracking-widest uppercase text-[#5E5466] dark:text-[#A99EB4] text-center">
                        {p.brand}
                      </span>
                    </div>
                  )}
                  {inCartQty > 0 && (
                    <div className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded-lg bg-[#9D174D] text-white text-xs font-bold font-mono-nums">
                      {inCartQty} en carrito
                    </div>
                  )}
                </div>

                <div className="p-4 flex-1 flex flex-col justify-between gap-2 w-full">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#5E5466] dark:text-[#A99EB4] truncate">
                      {p.brand} · {p.sku}
                    </p>
                    <h3 className="text-sm font-bold text-[#1B141E] dark:text-white line-clamp-2 mt-0.5">
                      {p.name}
                    </h3>
                    <p className="text-xs text-[#5E5466] dark:text-[#A99EB4] truncate mt-0.5">
                      {p.shadeOrVariant}
                    </p>
                  </div>

                  <div className="pt-2 border-t border-[#EAE6EE] dark:border-[#2C2434] flex items-center justify-between gap-2">
                    <span className="text-base font-bold font-mono-nums text-[#9D174D] dark:text-rose-400">
                      {formatBs(price)}
                    </span>
                    <span
                      className={`text-xs font-medium font-mono-nums ${
                        avail <= 0
                          ? 'text-red-600 dark:text-red-400'
                          : avail <= p.minStock
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-emerald-700 dark:text-emerald-400'
                      }`}
                    >
                      {avail <= 0 ? 'Agotado' : `${avail} disp.`}
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Desktop Sticky Cart Column */}
        <div className="hidden lg:block lg:col-span-5 xl:col-span-4 sticky top-20">
          {renderCartPanel()}
        </div>
      </div>

      {/* Mobile Floating Cart Trigger */}
      {totalItemsCount > 0 && (
        <div className="lg:hidden fixed bottom-20 left-4 right-4 z-30 no-print">
          <button
            type="button"
            onClick={() => setMobileCartOpen(true)}
            className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-[#9D174D] text-white shadow-lg flex items-center justify-between text-xs font-bold cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <ShoppingBag className="w-4 h-4" />
              Ver Carrito ({totalItemsCount} uds)
            </span>
            <span className="font-mono-nums text-sm">{formatBs(total)}</span>
          </button>
        </div>
      )}

      {/* Mobile Cart Sheet */}
      {mobileCartOpen && (
        <div className="lg:hidden fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end">
          <div className="w-full max-h-[90vh] overflow-y-auto bg-[#FAF9FB] dark:bg-[#110E14] rounded-t-3xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-[#5E5466] dark:text-[#A99EB4]">
                Finalizar Operación
              </span>
              <button
                type="button"
                onClick={() => setMobileCartOpen(false)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-white dark:bg-[#1A151F] border border-[#EAE6EE] dark:border-[#2C2434] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {renderCartPanel()}
          </div>
        </div>
      )}

      {/* Printable Receipt Modal after Sale */}
      {receiptSale && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#1A151F] border border-[#EAE6EE] dark:border-[#2C2434] rounded-2xl max-w-lg w-full p-6 space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between no-print">
              <span className="flex items-center gap-2 text-xs font-bold text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 className="w-4 h-4" />
                Venta registrada exitosamente
              </span>
              <button
                type="button"
                onClick={() => setReceiptSale(null)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg hover:bg-[#F4F0F6] dark:hover:bg-[#231C2A] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div id="printable-document" className="space-y-4 text-sm">
              <div className="border-b border-[#EAE6EE] dark:border-[#2C2434] pb-3 flex justify-between items-start">
                <div>
                  <h3 className="font-display text-2xl font-bold">MAISON VELOUR</h3>
                  <p className="text-xs text-[#5E5466] dark:text-[#A99EB4]">
                    {receiptSale.branch} · Comprobante de Venta
                  </p>
                </div>
                <div className="text-right font-mono-nums text-xs">
                  <p className="font-bold">{receiptSale.folio}</p>
                  <p className="text-[#5E5466] dark:text-[#A99EB4]">
                    {new Date(receiptSale.createdAt).toLocaleString('es-BO')}
                  </p>
                </div>
              </div>

              <div className="text-xs space-y-1">
                <p>
                  <span className="text-[#5E5466] dark:text-[#A99EB4]">Cliente:</span>{' '}
                  <strong>{receiptSale.clientName}</strong>
                </p>
                <p>
                  <span className="text-[#5E5466] dark:text-[#A99EB4]">Atendido por:</span>{' '}
                  {receiptSale.sellerName}
                </p>
                <p>
                  <span className="text-[#5E5466] dark:text-[#A99EB4]">Método:</span>{' '}
                  {receiptSale.paymentMethod} · Estado:{' '}
                  {receiptSale.status === 'completed' ? 'Pagado' : 'Saldo Pendiente'}
                </p>
              </div>

              <table className="w-full text-xs border-y border-[#EAE6EE] dark:border-[#2C2434]">
                <thead>
                  <tr className="text-left text-[#5E5466] dark:text-[#A99EB4]">
                    <th className="py-2">Producto</th>
                    <th className="py-2 text-right">Cant</th>
                    <th className="py-2 text-right">Subtotal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAE6EE] dark:divide-[#2C2434]">
                  {receiptSale.items.map((it) => (
                    <tr key={it.productId}>
                      <td className="py-2 pr-2">
                        <span className="font-medium block">{it.name}</span>
                        <span className="text-[11px] text-[#5E5466] dark:text-[#A99EB4]">
                          {it.shadeOrVariant}
                        </span>
                      </td>
                      <td className="py-2 text-right font-mono-nums">{it.quantity}</td>
                      <td className="py-2 text-right font-mono-nums">{formatBs(it.subtotal)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="space-y-1 text-xs font-mono-nums text-right">
                <p>Subtotal: {formatBs(receiptSale.subtotal)}</p>
                {receiptSale.discountAmount > 0 && (
                  <p>Descuento: -{formatBs(receiptSale.discountAmount)}</p>
                )}
                <p className="text-base font-bold">Total: {formatBs(receiptSale.total)}</p>
                <p>Pagado: {formatBs(receiptSale.amountPaid)}</p>
                {receiptSale.balanceDue > 0 && (
                  <p className="text-[#9D174D] font-bold">
                    Saldo pendiente: {formatBs(receiptSale.balanceDue)}
                  </p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 no-print pt-2">
              <button
                type="button"
                onClick={() => generateSalePdf(receiptSale)}
                className="min-h-[44px] px-3 py-2 rounded-xl bg-[#1B141E] text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                Descargar PDF
              </button>
              <button
                type="button"
                onClick={() => {
                  const matched = clients.find((c) => c.id === receiptSale.clientId);
                  onOpenWhatsapp({
                    type: 'sale',
                    sale: receiptSale,
                    clientPhone: matched?.phone,
                  });
                }}
                className="min-h-[44px] px-3 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <MessageCircle className="w-4 h-4" />
                WhatsApp
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="min-h-[44px] px-3 py-2 rounded-xl border border-[#EAE6EE] dark:border-[#2C2434] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                Imprimir
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
