import React, { useMemo, useState } from 'react';
import {
  Ban,
  CheckCircle2,
  CreditCard,
  Download,
  FileText,
  MessageCircle,
  Printer,
  ShoppingBag,
  X,
} from 'lucide-react';
import { api } from '../lib/api';
import { formatBs } from '../lib/currency';
import { generateQuotePdf, generateSalePdf } from '../lib/pdfGenerator';
import type { WhatsappModalPayload } from './WhatsappModal';
import type { Client, PaymentMethod, Quote, Role, Sale, SaleType } from '../types/cosmetics';

interface QuotesAndSalesViewProps {
  mode: 'quotes' | 'sales';
  effectiveRole: Role;
  quotes: Quote[];
  sales: Sale[];
  clients: Client[];
  selectedQuoteToPreview: Quote | null;
  onClearSelectedQuote: () => void;
  onRefreshWorkspace: () => Promise<void>;
  onOpenWhatsapp: (payload: WhatsappModalPayload) => void;
}

const SALE_TYPE_LABEL: Record<SaleType, string> = {
  retail: 'Mostrador Retail',
  wholesale: 'Mayorista / Salón',
  reservation: 'Reserva / Seña',
  online: 'Pedido Online',
};

export function QuotesAndSalesView({
  mode,
  effectiveRole,
  quotes,
  sales,
  clients,
  selectedQuoteToPreview,
  onClearSelectedQuote,
  onRefreshWorkspace,
  onOpenWhatsapp,
}: QuotesAndSalesViewProps) {
  const isAdmin = effectiveRole === 'admin';

  const [typeFilter, setTypeFilter] = useState<'all' | SaleType>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | Sale['status']>('all');
  const [previewQuote, setPreviewQuote] = useState<Quote | null>(selectedQuoteToPreview);
  const [previewSale, setPreviewSale] = useState<Sale | null>(null);
  const [convertModalQuote, setConvertModalQuote] = useState<Quote | null>(null);
  const [convertMethod, setConvertMethod] = useState<PaymentMethod>('Efectivo');
  const [collectModalSale, setCollectModalSale] = useState<Sale | null>(null);
  const [collectAmount, setCollectAmount] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeQuoteModal = previewQuote || selectedQuoteToPreview;

  const filteredSales = useMemo(() => {
    return sales.filter((s) => {
      if (typeFilter !== 'all' && s.saleType !== typeFilter) return false;
      if (statusFilter !== 'all' && s.status !== statusFilter) return false;
      return true;
    });
  }, [sales, typeFilter, statusFilter]);

  async function handleConvertQuote() {
    if (!convertModalQuote) return;
    setBusy(true);
    setError(null);
    try {
      await api.convertQuote(convertModalQuote.id, convertMethod);
      setConvertModalQuote(null);
      await onRefreshWorkspace();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo convertir la cotización.');
    } finally {
      setBusy(false);
    }
  }

  async function handleVoidSale(sale: Sale) {
    setBusy(true);
    setError(null);
    try {
      await api.voidSale(sale.id);
      await onRefreshWorkspace();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo anular la venta.');
    } finally {
      setBusy(false);
    }
  }

  async function handleCollectBalance(e: React.FormEvent) {
    e.preventDefault();
    if (!collectModalSale) return;
    setBusy(true);
    setError(null);
    try {
      await api.collectSale(collectModalSale.id, Number(collectAmount));
      setCollectModalSale(null);
      setCollectAmount('');
      await onRefreshWorkspace();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo registrar el abono.');
    } finally {
      setBusy(false);
    }
  }

  const getClientPhone = (clientId?: string) =>
    clients.find((c) => c.id === clientId)?.phone;

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] font-bold tracking-[0.14em] uppercase text-[#9D174D] dark:text-rose-400">
          {mode === 'quotes' ? 'Proformas Comerciales' : 'Control de Operaciones'}
        </p>
        <h1 className="font-display text-3xl font-bold text-[#1B141E] dark:text-white">
          {mode === 'quotes' ? 'Cotizaciones & Proformas PDF' : 'Historial de Ventas'}
        </h1>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {mode === 'quotes' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {quotes.map((q) => (
            <div
              key={q.id}
              className="bg-white dark:bg-[#1A151F] border border-[#EAE6EE] dark:border-[#2C2434] rounded-2xl p-5 flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="font-mono-nums text-xs font-bold text-[#9D174D] dark:text-rose-400">
                    {q.folio}
                  </span>
                  <span
                    className={`text-xs font-semibold ${
                      q.status === 'converted'
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-[#5E5466] dark:text-[#A99EB4]'
                    }`}
                  >
                    {q.status === 'converted' ? 'Convertida en venta' : 'Vigente'}
                  </span>
                </div>
                <h3 className="text-base font-bold">{q.clientName}</h3>
                <p className="text-xs text-[#5E5466] dark:text-[#A99EB4] mt-0.5">
                  {SALE_TYPE_LABEL[q.saleType]} · {q.branch} · {q.items.length} líneas
                </p>
                <p className="text-xs text-[#5E5466] dark:text-[#A99EB4] mt-1">
                  Vence: {new Date(q.validUntil).toLocaleDateString('es-BO')} · Asesor: {q.sellerName}
                </p>
              </div>

              <div className="pt-3 border-t border-[#EAE6EE] dark:border-[#2C2434] space-y-3">
                <div className="flex items-baseline justify-between">
                  <span className="text-xs text-[#5E5466] dark:text-[#A99EB4]">Total Proforma</span>
                  <span className="text-xl font-bold font-mono-nums">{formatBs(q.total)}</span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => generateQuotePdf(q)}
                    className="min-h-[42px] px-3 rounded-xl bg-[#1B141E] dark:bg-[#2C2434] text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Informe PDF
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onOpenWhatsapp({
                        type: 'quote',
                        quote: q,
                        clientPhone: q.clientPhone || getClientPhone(q.clientId),
                      })
                    }
                    className="min-h-[42px] px-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    WhatsApp
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewQuote(q)}
                    className={`min-h-[40px] px-3 rounded-xl border border-[#EAE6EE] dark:border-[#2C2434] text-xs font-semibold flex items-center justify-center gap-1.5 hover:border-[#9D174D]/50 cursor-pointer ${
                      q.status !== 'open' ? 'col-span-2' : ''
                    }`}
                  >
                    <FileText className="w-3.5 h-3.5" />
                    Vista Previa
                  </button>
                  {q.status === 'open' && (
                    <button
                      type="button"
                      onClick={() => setConvertModalQuote(q)}
                      className="min-h-[40px] px-3 rounded-xl bg-[#9D174D] hover:bg-[#831843] text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <ShoppingBag className="w-3.5 h-3.5" />
                      Vender
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <>
          {/* Sales Filters */}
          <div className="flex flex-col sm:flex-row gap-3">
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as 'all' | SaleType)}
              className="min-h-[42px] px-3.5 rounded-xl bg-white dark:bg-[#1A151F] border border-[#EAE6EE] dark:border-[#2C2434] text-xs font-semibold"
            >
              <option value="all">Todos los canales de venta</option>
              <option value="retail">Mostrador Retail</option>
              <option value="wholesale">Mayorista / Salón</option>
              <option value="reservation">Reserva / Seña</option>
              <option value="online">Pedido Online</option>
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | Sale['status'])}
              className="min-h-[42px] px-3.5 rounded-xl bg-white dark:bg-[#1A151F] border border-[#EAE6EE] dark:border-[#2C2434] text-xs font-semibold"
            >
              <option value="all">Todos los estados</option>
              <option value="completed">Completadas</option>
              <option value="pending_balance">Con saldo pendiente</option>
              <option value="voided">Anuladas</option>
            </select>
          </div>

          {/* Desktop Sales Table */}
          <div className="hidden md:block bg-white dark:bg-[#1A151F] border border-[#EAE6EE] dark:border-[#2C2434] rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#FAF9FB] dark:bg-[#110E14] border-b border-[#EAE6EE] dark:border-[#2C2434] text-[11px] uppercase tracking-wider text-[#5E5466] dark:text-[#A99EB4]">
                  <tr>
                    <th className="py-3.5 px-4">Folio & Fecha</th>
                    <th className="py-3.5 px-4">Cliente / Canal</th>
                    <th className="py-3.5 px-4">Vendedor / Sucursal</th>
                    <th className="py-3.5 px-4">Pago / Estado</th>
                    <th className="py-3.5 px-4 text-right">Total (Bs)</th>
                    <th className="py-3.5 px-4 text-right">Acciones / PDF / WhatsApp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAE6EE] dark:divide-[#2C2434]">
                  {filteredSales.map((s) => (
                    <tr key={s.id} className="hover:bg-[#FAF9FB] dark:hover:bg-[#110E14]/60">
                      <td className="py-3 px-4 font-mono-nums">
                        <span className="font-bold text-[#9D174D] dark:text-rose-400 block">
                          {s.folio}
                        </span>
                        <span className="text-[11px] text-[#5E5466] dark:text-[#A99EB4]">
                          {new Date(s.createdAt).toLocaleString('es-BO')}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <span className="font-semibold block">{s.clientName}</span>
                        <span className="text-[11px] text-[#5E5466] dark:text-[#A99EB4]">
                          {SALE_TYPE_LABEL[s.saleType]} · {s.items.length} ítems
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <span className="block">{s.sellerName}</span>
                        <span className="text-[11px] text-[#5E5466] dark:text-[#A99EB4]">
                          {s.branch}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <span className="block">{s.paymentMethod}</span>
                        <span
                          className={`text-[11px] font-semibold ${
                            s.status === 'completed'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : s.status === 'pending_balance'
                                ? 'text-amber-700 dark:text-amber-400'
                                : 'text-red-600 dark:text-red-400'
                          }`}
                        >
                          {s.status === 'completed'
                            ? 'Completada'
                            : s.status === 'pending_balance'
                              ? `Pendiente ${formatBs(s.balanceDue)}`
                              : 'Anulada'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right font-mono-nums font-bold">
                        {formatBs(s.total)}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => generateSalePdf(s)}
                            className="px-2.5 py-1.5 rounded-lg bg-[#1B141E] dark:bg-[#2C2434] text-white font-semibold inline-flex items-center gap-1 cursor-pointer"
                            title="Descargar comprobante PDF"
                          >
                            <Download className="w-3.5 h-3.5" />
                            PDF
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onOpenWhatsapp({
                                type: 'sale',
                                sale: s,
                                clientPhone: getClientPhone(s.clientId),
                              })
                            }
                            className="px-2.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-semibold inline-flex items-center gap-1 cursor-pointer"
                            title="Enviar compra y PDF por WhatsApp"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            WhatsApp
                          </button>
                          <button
                            type="button"
                            onClick={() => setPreviewSale(s)}
                            className="p-2 rounded-lg hover:bg-[#F4F0F6] dark:hover:bg-[#231C2A] cursor-pointer"
                            title="Vista previa e impresión"
                          >
                            <Printer className="w-4 h-4" />
                          </button>
                          {s.status === 'pending_balance' && (
                            <button
                              type="button"
                              onClick={() => {
                                setCollectModalSale(s);
                                setCollectAmount(String(s.balanceDue));
                              }}
                              className="px-2.5 py-1.5 rounded-lg bg-[#FDF2F7] dark:bg-[#9D174D]/25 text-[#9D174D] dark:text-rose-300 font-semibold cursor-pointer"
                            >
                              Abonar
                            </button>
                          )}
                          {isAdmin && s.status !== 'voided' && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleVoidSale(s)}
                              className="p-2 rounded-lg text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                              title="Anular venta y devolver stock"
                            >
                              <Ban className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile Sales List */}
          <div className="md:hidden space-y-3">
            {filteredSales.map((s) => (
              <div
                key={s.id}
                className="bg-white dark:bg-[#1A151F] border border-[#EAE6EE] dark:border-[#2C2434] rounded-2xl p-4 space-y-2.5"
              >
                <div className="flex justify-between items-start">
                  <div>
                    <span className="text-xs font-mono-nums font-bold text-[#9D174D] dark:text-rose-400">
                      {s.folio}
                    </span>
                    <h3 className="text-sm font-bold">{s.clientName}</h3>
                    <p className="text-[11px] text-[#5E5466] dark:text-[#A99EB4]">
                      {SALE_TYPE_LABEL[s.saleType]} · {s.paymentMethod}
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="text-base font-bold font-mono-nums block">
                      {formatBs(s.total)}
                    </span>
                    <span className="text-[11px] text-[#5E5466] dark:text-[#A99EB4]">
                      {s.status === 'completed'
                        ? 'Pagada'
                        : s.status === 'pending_balance'
                          ? `Debe ${formatBs(s.balanceDue)}`
                          : 'Anulada'}
                    </span>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[#EAE6EE] dark:border-[#2C2434]">
                  <button
                    type="button"
                    onClick={() => generateSalePdf(s)}
                    className="min-h-[40px] rounded-xl bg-[#1B141E] text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    PDF Compra
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onOpenWhatsapp({
                        type: 'sale',
                        sale: s,
                        clientPhone: getClientPhone(s.clientId),
                      })
                    }
                    className="min-h-[40px] rounded-xl bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    WhatsApp
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewSale(s)}
                    className="min-h-[40px] rounded-xl border border-[#EAE6EE] dark:border-[#2C2434] text-xs font-semibold cursor-pointer"
                  >
                    Ver Recibo
                  </button>
                  {s.status === 'pending_balance' ? (
                    <button
                      type="button"
                      onClick={() => {
                        setCollectModalSale(s);
                        setCollectAmount(String(s.balanceDue));
                      }}
                      className="min-h-[40px] rounded-xl bg-[#9D174D] text-white text-xs font-semibold cursor-pointer"
                    >
                      Abonar Saldo
                    </button>
                  ) : isAdmin && s.status !== 'voided' ? (
                    <button
                      type="button"
                      onClick={() => handleVoidSale(s)}
                      className="min-h-[40px] px-3 rounded-xl border border-red-200 text-red-600 text-xs font-semibold cursor-pointer"
                    >
                      Anular
                    </button>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {/* Printable Quote PDF Modal */}
      {activeQuoteModal && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#1A151F] border border-[#EAE6EE] dark:border-[#2C2434] rounded-2xl max-w-2xl w-full p-6 space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between no-print">
              <span className="text-xs font-bold uppercase tracking-wider text-[#9D174D] dark:text-rose-400">
                Vista Previa Proforma PDF
              </span>
              <button
                type="button"
                onClick={() => {
                  setPreviewQuote(null);
                  onClearSelectedQuote();
                }}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div id="printable-document" className="space-y-4 text-sm">
              <div className="flex justify-between items-start border-b border-[#EAE6EE] dark:border-[#2C2434] pb-4">
                <div>
                  <h2 className="font-display text-3xl font-bold">MAISON VELOUR</h2>
                  <p className="text-xs text-[#5E5466] dark:text-[#A99EB4]">
                    Cosmética Profesional & Dermocuidado · {activeQuoteModal.branch}
                  </p>
                </div>
                <div className="text-right font-mono-nums text-xs">
                  <p className="text-base font-bold text-[#9D174D]">
                    {activeQuoteModal.folio}
                  </p>
                  <p>Emisión: {new Date(activeQuoteModal.createdAt).toLocaleDateString('es-BO')}</p>
                  <p>Válida hasta: {new Date(activeQuoteModal.validUntil).toLocaleDateString('es-BO')}</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 text-xs bg-[#FAF9FB] dark:bg-[#110E14] p-3.5 rounded-xl">
                <div>
                  <span className="text-[#5E5466] dark:text-[#A99EB4] block">Preparado para:</span>
                  <strong className="text-sm">{activeQuoteModal.clientName}</strong>
                  {activeQuoteModal.clientPhone && <span className="block">{activeQuoteModal.clientPhone}</span>}
                </div>
                <div className="text-right">
                  <span className="text-[#5E5466] dark:text-[#A99EB4] block">Asesora responsable:</span>
                  <strong>{activeQuoteModal.sellerName}</strong>
                  <span className="block">{SALE_TYPE_LABEL[activeQuoteModal.saleType]}</span>
                </div>
              </div>

              <table className="w-full text-xs border-y border-[#EAE6EE] dark:border-[#2C2434]">
                <thead>
                  <tr className="text-left text-[#5E5466] dark:text-[#A99EB4]">
                    <th className="py-2.5">SKU / Cosmético</th>
                    <th className="py-2.5 text-right">Cant</th>
                    <th className="py-2.5 text-right">Precio Unit.</th>
                    <th className="py-2.5 text-right">Subtotal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAE6EE] dark:divide-[#2C2434]">
                  {activeQuoteModal.items.map((it) => (
                    <tr key={it.productId}>
                      <td className="py-2.5 pr-2">
                        <span className="font-semibold block">{it.name}</span>
                        <span className="text-[11px] text-[#5E5466] dark:text-[#A99EB4]">
                          {it.sku} · {it.shadeOrVariant}
                        </span>
                      </td>
                      <td className="py-2.5 text-right font-mono-nums">{it.quantity}</td>
                      <td className="py-2.5 text-right font-mono-nums">{formatBs(it.unitPrice)}</td>
                      <td className="py-2.5 text-right font-mono-nums font-semibold">
                        {formatBs(it.subtotal)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="text-right font-mono-nums text-xs space-y-1">
                <p>Subtotal: {formatBs(activeQuoteModal.subtotal)}</p>
                {activeQuoteModal.discountAmount > 0 && (
                  <p>
                    Descuento ({activeQuoteModal.discountPct}%): -
                    {formatBs(activeQuoteModal.discountAmount)}
                  </p>
                )}
                <p className="text-lg font-bold text-[#9D174D]">
                  Total Cotizado: {formatBs(activeQuoteModal.total)}
                </p>
              </div>

              {activeQuoteModal.notes && (
                <p className="text-xs text-[#5E5466] dark:text-[#A99EB4] pt-2 border-t border-[#EAE6EE] dark:border-[#2C2434]">
                  Observaciones: {activeQuoteModal.notes}
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 no-print">
              <button
                type="button"
                onClick={() => generateQuotePdf(activeQuoteModal)}
                className="min-h-[44px] rounded-xl bg-[#1B141E] text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                Descargar PDF
              </button>
              <button
                type="button"
                onClick={() =>
                  onOpenWhatsapp({
                    type: 'quote',
                    quote: activeQuoteModal,
                    clientPhone:
                      activeQuoteModal.clientPhone || getClientPhone(activeQuoteModal.clientId),
                  })
                }
                className="min-h-[44px] rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                <MessageCircle className="w-4 h-4" />
                WhatsApp
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="min-h-[44px] rounded-xl border border-[#EAE6EE] dark:border-[#2C2434] text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                Imprimir
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Printable Sale Receipt Modal */}
      {previewSale && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#1A151F] border border-[#EAE6EE] dark:border-[#2C2434] rounded-2xl max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center justify-between no-print">
              <span className="text-xs font-bold">Detalle de Venta</span>
              <button
                type="button"
                onClick={() => setPreviewSale(null)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div id="printable-document" className="space-y-3 text-xs">
              <div className="flex justify-between border-b border-[#EAE6EE] dark:border-[#2C2434] pb-3">
                <div>
                  <h3 className="font-display text-2xl font-bold">MAISON VELOUR</h3>
                  <p className="text-[#5E5466] dark:text-[#A99EB4]">{previewSale.branch}</p>
                </div>
                <div className="text-right font-mono-nums">
                  <p className="font-bold">{previewSale.folio}</p>
                  <p>{new Date(previewSale.createdAt).toLocaleString('es-BO')}</p>
                </div>
              </div>
              <p>
                Cliente: <strong>{previewSale.clientName}</strong> · Vendedor: {previewSale.sellerName}
              </p>
              <div className="divide-y divide-[#EAE6EE] dark:divide-[#2C2434] border-y border-[#EAE6EE] dark:border-[#2C2434]">
                {previewSale.items.map((it) => (
                  <div key={it.productId} className="py-2 flex justify-between">
                    <span>
                      {it.quantity}x {it.name} ({it.shadeOrVariant})
                    </span>
                    <span className="font-mono-nums">{formatBs(it.subtotal)}</span>
                  </div>
                ))}
              </div>
              <div className="text-right font-mono-nums space-y-1">
                <p className="text-base font-bold">Total: {formatBs(previewSale.total)}</p>
                <p>Pagado: {formatBs(previewSale.amountPaid)}</p>
                {previewSale.balanceDue > 0 && (
                  <p className="text-[#9D174D] font-bold">
                    Saldo pendiente: {formatBs(previewSale.balanceDue)}
                  </p>
                )}
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 no-print">
              <button
                type="button"
                onClick={() => generateSalePdf(previewSale)}
                className="min-h-[44px] rounded-xl bg-[#1B141E] text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                Descargar PDF
              </button>
              <button
                type="button"
                onClick={() =>
                  onOpenWhatsapp({
                    type: 'sale',
                    sale: previewSale,
                    clientPhone: getClientPhone(previewSale.clientId),
                  })
                }
                className="min-h-[44px] rounded-xl bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <MessageCircle className="w-4 h-4" />
                WhatsApp
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="min-h-[44px] rounded-xl border border-[#EAE6EE] dark:border-[#2C2434] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                Imprimir
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Convert Quote Modal */}
      {convertModalQuote && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#1A151F] border border-[#EAE6EE] dark:border-[#2C2434] rounded-2xl max-w-sm w-full p-6 space-y-4 text-xs">
            <h3 className="font-display text-2xl font-bold">Convertir en Venta</h3>
            <p className="text-[#5E5466] dark:text-[#A99EB4]">
              Folio <strong>{convertModalQuote.folio}</strong> · Total{' '}
              <strong className="font-mono-nums">{formatBs(convertModalQuote.total)}</strong>
            </p>
            <div>
              <label className="block font-semibold mb-1">Método de cobro</label>
              <select
                value={convertMethod}
                onChange={(e) => setConvertMethod(e.target.value as PaymentMethod)}
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#EAE6EE] dark:border-[#2C2434] bg-[#FAF9FB] dark:bg-[#110E14]"
              >
                <option value="Efectivo">Efectivo</option>
                <option value="QR / Transferencia">QR / Transferencia</option>
                <option value="Tarjeta">Tarjeta</option>
              </select>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setConvertModalQuote(null)}
                className="flex-1 min-h-[42px] rounded-xl border border-[#EAE6EE] dark:border-[#2C2434] font-semibold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleConvertQuote}
                className="flex-1 min-h-[42px] rounded-xl bg-[#9D174D] text-white font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                Confirmar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Collect Pending Balance Modal */}
      {collectModalSale && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleCollectBalance}
            className="bg-white dark:bg-[#1A151F] border border-[#EAE6EE] dark:border-[#2C2434] rounded-2xl max-w-sm w-full p-6 space-y-4 text-xs"
          >
            <h3 className="font-display text-2xl font-bold flex items-center gap-2">
              <CreditCard className="w-5 h-5 text-[#9D174D]" />
              Registrar Abono
            </h3>
            <p className="text-[#5E5466] dark:text-[#A99EB4]">
              {collectModalSale.folio} · Saldo pendiente:{' '}
              <strong className="font-mono-nums">{formatBs(collectModalSale.balanceDue)}</strong>
            </p>
            <div>
              <label className="block font-semibold mb-1">Monto recibido (Bs)</label>
              <input
                type="number"
                step="0.5"
                min="0.5"
                max={collectModalSale.balanceDue}
                required
                value={collectAmount}
                onChange={(e) => setCollectAmount(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#EAE6EE] dark:border-[#2C2434] bg-[#FAF9FB] dark:bg-[#110E14] font-mono-nums"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setCollectModalSale(null)}
                className="flex-1 min-h-[42px] rounded-xl border border-[#EAE6EE] dark:border-[#2C2434] font-semibold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={busy}
                className="flex-1 min-h-[42px] rounded-xl bg-[#9D174D] text-white font-bold cursor-pointer"
              >
                Abonar
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
