import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  MessageCircle,
  Sparkles,
  X,
} from 'lucide-react';
import { buildWhatsappUrl, formatBs } from '../lib/currency';
import {
  generateCatalogPromoPdf,
  generateQuotePdf,
  generateSalePdf,
} from '../lib/pdfGenerator';
import type { Client, Product, Quote, Role, Sale } from '../types/cosmetics';

export type WhatsappModalPayload =
  | { type: 'sale'; sale: Sale; clientPhone?: string }
  | { type: 'quote'; quote: Quote; clientPhone?: string }
  | { type: 'catalog'; client?: Client };

interface WhatsappModalProps {
  payload: WhatsappModalPayload;
  products: Product[];
  effectiveRole: Role;
  maxDiscountAllowed: number;
  onClose: () => void;
}

export function WhatsappModal({
  payload,
  products,
  effectiveRole,
  maxDiscountAllowed,
  onClose,
}: WhatsappModalProps) {
  const initialPhone =
    payload.type === 'sale'
      ? payload.clientPhone || ''
      : payload.type === 'quote'
        ? payload.quote.clientPhone || payload.clientPhone || ''
        : payload.client?.phone || '';

  const [phone, setPhone] = useState(initialPhone);
  const [discountPct, setDiscountPct] = useState<number>(payload.type === 'catalog' ? 10 : 0);
  const [priceMode, setPriceMode] = useState<'retail' | 'wholesale'>(
    payload.type === 'catalog' &&
      (payload.client?.segment === 'Salón / Spa' ||
        payload.client?.segment === 'Maquilladora Pro' ||
        payload.client?.segment === 'Distribuidor')
      ? 'wholesale'
      : 'retail'
  );
  const [promoTitle, setPromoTitle] = useState('Catálogo Exclusivo con Beneficio VIP');
  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    products.filter((p) => p.active).map((p) => p.id)
  );
  const [copied, setCopied] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  const activeProducts = useMemo(() => products.filter((p) => p.active), [products]);
  const selectedProducts = useMemo(
    () => activeProducts.filter((p) => selectedIds.includes(p.id)),
    [activeProducts, selectedIds]
  );

  const clampedDiscount = Math.min(
    effectiveRole === 'admin' ? 100 : maxDiscountAllowed,
    Math.max(0, discountPct)
  );

  const composedMessage = useMemo(() => {
    if (payload.type === 'sale') {
      const s = payload.sale;
      const lines = s.items
        .map(
          (it) =>
            `• ${it.quantity}x ${it.name} (${it.shadeOrVariant}) — ${formatBs(it.subtotal)}`
        )
        .join('\n');
      return [
        `*MAISON VELOUR — Comprobante de Compra*`,
        `Folio: *${s.folio}* | Sucursal: ${s.branch}`,
        `Cliente: ${s.clientName}`,
        ``,
        `*Detalle adquirido:*`,
        lines,
        ``,
        s.discountAmount > 0 ? `Descuento (${s.discountPct}%): -${formatBs(s.discountAmount)}` : null,
        `*Total: ${formatBs(s.total)}*`,
        `Pagado: ${formatBs(s.amountPaid)} (${s.paymentMethod})`,
        s.balanceDue > 0 ? `*Saldo pendiente: ${formatBs(s.balanceDue)}*` : null,
        ``,
        `Adjunto te enviamos tu comprobante oficial en PDF. ¡Gracias por elegir Maison Velour!`,
      ]
        .filter((l) => l !== null)
        .join('\n');
    }

    if (payload.type === 'quote') {
      const q = payload.quote;
      const lines = q.items
        .map(
          (it) =>
            `• ${it.quantity}x ${it.name} (${it.shadeOrVariant}) — ${formatBs(it.subtotal)}`
        )
        .join('\n');
      return [
        `*MAISON VELOUR — Cotización Formal ${q.folio}*`,
        `Preparado para: *${q.clientName}*`,
        `Válida hasta: ${new Date(q.validUntil).toLocaleDateString('es-BO')}`,
        ``,
        `*Productos cotizados:*`,
        lines,
        ``,
        q.discountAmount > 0 ? `Descuento aplicado (${q.discountPct}%): -${formatBs(q.discountAmount)}` : null,
        `*Total Cotizado: ${formatBs(q.total)}*`,
        ``,
        `Te adjuntamos el informe completo en PDF. Quedamos atentos para confirmar tu pedido.`,
      ]
        .filter((l) => l !== null)
        .join('\n');
    }

    // Catalog with images & discount
    const greeting = payload.client ? `Hola *${payload.client.name}*, ` : 'Hola, ';
    const header = `${greeting}te compartimos nuestro *${promoTitle}* de *Maison Velour*${
      clampedDiscount > 0 ? ` con un *${clampedDiscount}% DE DESCUENTO* especial` : ''
    }:`;

    const listLines = selectedProducts
      .slice(0, 10)
      .map((p) => {
        const base = priceMode === 'wholesale' ? p.wholesalePrice : p.retailPrice;
        const promo = base * (1 - clampedDiscount / 100);
        const pricePart =
          clampedDiscount > 0
            ? `~${formatBs(base)}~ → *${formatBs(promo)}*`
            : `*${formatBs(base)}*`;
        return `• *${p.name}* (${p.shadeOrVariant}) — ${pricePart}`;
      })
      .join('\n');

    return [
      header,
      ``,
      listLines,
      selectedProducts.length > 10
        ? `...y ${selectedProducts.length - 10} productos más en el catálogo PDF adjunto.`
        : null,
      ``,
      `Te adjuntamos el catálogo ilustrado en PDF con fotografías y tonos disponibles. ¿Qué producto te gustaría reservar?`,
    ]
      .filter((l) => l !== null)
      .join('\n');
  }, [payload, selectedProducts, clampedDiscount, priceMode, promoTitle]);

  const waHref = buildWhatsappUrl(phone, composedMessage);

  async function handleDownloadPdf() {
    setDownloadingPdf(true);
    try {
      if (payload.type === 'sale') {
        generateSalePdf(payload.sale);
      } else if (payload.type === 'quote') {
        generateQuotePdf(payload.quote);
      } else {
        await generateCatalogPromoPdf({
          products: selectedProducts,
          discountPct: clampedDiscount,
          clientName: payload.client?.name,
          promoTitle,
          priceMode,
        });
      }
    } finally {
      setDownloadingPdf(false);
    }
  }

  async function handleCopyMessage() {
    try {
      await navigator.clipboard.writeText(composedMessage);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard permission fallback
    }
  }

  const toggleProduct = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white dark:bg-[#1A151F] border border-[#EAE6EE] dark:border-[#2C2434] rounded-2xl max-w-2xl w-full max-h-[92vh] overflow-y-auto p-5 sm:p-6 space-y-5">
        <div className="flex items-start justify-between gap-3 border-b border-[#EAE6EE] dark:border-[#2C2434] pb-3.5">
          <div>
            <p className="text-[11px] font-bold tracking-[0.14em] uppercase text-emerald-700 dark:text-emerald-400">
              Envío Directo WhatsApp & PDF
            </p>
            <h2 className="font-display text-2xl font-bold text-[#1B141E] dark:text-white">
              {payload.type === 'catalog'
                ? 'Enviar Catálogo con Imágenes y Descuento'
                : payload.type === 'quote'
                  ? `Enviar Cotización ${payload.quote.folio}`
                  : `Enviar Comprobante ${payload.sale.folio}`}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl hover:bg-[#F4F0F6] dark:hover:bg-[#231C2A] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* WhatsApp Number Input */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div>
            <label className="block font-semibold mb-1">
              Número de WhatsApp del destinatario
            </label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Ej. 71044821 o +591 71044821"
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#EAE6EE] dark:border-[#2C2434] bg-[#FAF9FB] dark:bg-[#110E14] text-sm font-mono-nums focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
            <span className="text-[11px] text-[#5E5466] dark:text-[#A99EB4] mt-1 block">
              Si ingresas 8 dígitos de Bolivia, se añade +591 automáticamente.
            </span>
          </div>

          {payload.type === 'catalog' && (
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block font-semibold mb-1">
                  Descuento % (Máx {effectiveRole === 'admin' ? 100 : maxDiscountAllowed}%)
                </label>
                <input
                  type="number"
                  min={0}
                  max={effectiveRole === 'admin' ? 100 : maxDiscountAllowed}
                  value={discountPct}
                  onChange={(e) => setDiscountPct(Number(e.target.value))}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-[#EAE6EE] dark:border-[#2C2434] bg-[#FAF9FB] dark:bg-[#110E14] text-sm font-mono-nums"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Tarifa Base</label>
                <select
                  value={priceMode}
                  onChange={(e) => setPriceMode(e.target.value as 'retail' | 'wholesale')}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-[#EAE6EE] dark:border-[#2C2434] bg-[#FAF9FB] dark:bg-[#110E14] text-xs font-semibold"
                >
                  <option value="retail">Público Retail</option>
                  <option value="wholesale">Mayorista Salón</option>
                </select>
              </div>
            </div>
          )}
        </div>

        {/* Catalog Customizer with Product Thumbnails */}
        {payload.type === 'catalog' && (
          <div className="space-y-3">
            <div className="text-xs">
              <label className="block font-semibold mb-1">Título de campaña / promoción</label>
              <input
                type="text"
                value={promoTitle}
                onChange={(e) => setPromoTitle(e.target.value)}
                className="w-full min-h-[40px] px-3 rounded-xl border border-[#EAE6EE] dark:border-[#2C2434] bg-[#FAF9FB] dark:bg-[#110E14]"
              />
            </div>

            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold">
                Productos incluidos en el Catálogo PDF ({selectedProducts.length})
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedIds(activeProducts.map((p) => p.id))}
                  className="text-[#9D174D] dark:text-rose-400 font-semibold hover:underline cursor-pointer"
                >
                  Seleccionar todos
                </button>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() =>
                    setSelectedIds(activeProducts.filter((p) => Boolean(p.imageUrl)).map((p) => p.id))
                  }
                  className="text-[#5E5466] dark:text-[#A99EB4] font-semibold hover:underline cursor-pointer"
                >
                  Solo con foto
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-56 overflow-y-auto p-1">
              {activeProducts.map((p) => {
                const checked = selectedIds.includes(p.id);
                const base = priceMode === 'wholesale' ? p.wholesalePrice : p.retailPrice;
                const promo = base * (1 - clampedDiscount / 100);
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => toggleProduct(p.id)}
                    className={`p-2.5 rounded-xl border text-left flex items-center gap-3 transition-colors cursor-pointer ${
                      checked
                        ? 'border-[#9D174D] bg-[#FDF2F7]/70 dark:bg-[#9D174D]/15'
                        : 'border-[#EAE6EE] dark:border-[#2C2434] bg-[#FAF9FB] dark:bg-[#110E14] opacity-65'
                    }`}
                  >
                    <div className="w-12 h-12 rounded-lg bg-[#F4F0F6] dark:bg-[#231C2A] overflow-hidden shrink-0 flex items-center justify-center">
                      {p.imageUrl ? (
                        <img
                          src={p.imageUrl}
                          alt={p.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <Sparkles className="w-4 h-4 text-[#9D174D]" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1 text-xs">
                      <p className="font-bold truncate">{p.name}</p>
                      <p className="text-[11px] text-[#5E5466] dark:text-[#A99EB4] truncate">
                        {p.shadeOrVariant}
                      </p>
                      <div className="flex items-center gap-2 mt-0.5 font-mono-nums">
                        {clampedDiscount > 0 && (
                          <span className="line-through text-[10px] text-[#5E5466] dark:text-[#A99EB4]">
                            {formatBs(base)}
                          </span>
                        )}
                        <span className="font-bold text-[#9D174D] dark:text-rose-400">
                          {formatBs(promo)}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Message Preview */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-[#5E5466] dark:text-[#A99EB4]">
              Vista previa del mensaje para WhatsApp
            </span>
            <button
              type="button"
              onClick={handleCopyMessage}
              className="flex items-center gap-1 font-semibold text-[#9D174D] dark:text-rose-400 hover:underline cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copiado' : 'Copiar texto'}
            </button>
          </div>
          <pre className="p-3.5 rounded-xl bg-[#FAF9FB] dark:bg-[#110E14] border border-[#EAE6EE] dark:border-[#2C2434] text-xs whitespace-pre-wrap font-sans max-h-40 overflow-y-auto text-[#1B141E] dark:text-[#F7F4F9]">
            {composedMessage}
          </pre>
        </div>

        {/* Two-step Action Bar: 1) Download PDF, 2) Open WhatsApp */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[#EAE6EE] dark:border-[#2C2434]">
          <button
            type="button"
            disabled={downloadingPdf || (payload.type === 'catalog' && selectedProducts.length === 0)}
            onClick={handleDownloadPdf}
            className="min-h-[48px] px-4 py-2.5 rounded-xl bg-[#1B141E] dark:bg-[#2C2434] hover:bg-[#2E2333] disabled:opacity-50 text-white text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4" />
            {downloadingPdf
              ? 'Generando PDF...'
              : payload.type === 'catalog'
                ? '1. Descargar Catálogo PDF (con Fotos)'
                : payload.type === 'quote'
                  ? '1. Descargar Informe PDF'
                  : '1. Descargar Comprobante PDF'}
          </button>

          <a
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[48px] px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold flex items-center justify-center gap-2 transition-colors"
          >
            <MessageCircle className="w-4 h-4" />
            2. Enviar por WhatsApp
          </a>
        </div>
      </div>
    </div>
  );
}
