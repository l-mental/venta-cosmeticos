import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  ArrowUpRight,
  Droplets,
  Layers,
  Package,
  Palette,
  ShoppingBag,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { formatBs } from '../lib/currency';
import type {
  DashboardPeriod,
  NavSection,
  Product,
  Role,
  Sale,
  UserAccount,
} from '../types/cosmetics';

interface DashboardViewProps {
  user: UserAccount;
  effectiveRole: Role;
  products: Product[];
  sales: Sale[];
  onNavigate: (section: NavSection) => void;
  onSelectBrandInCatalog: (brand: string) => void;
  onOpenTransferModal: () => void;
}

const PERIOD_OPTIONS: { id: DashboardPeriod; label: string; days: number }[] = [
  { id: 'today', label: 'HOY (DÍA)', days: 1 },
  { id: 'week', label: 'ESTA SEMANA', days: 7 },
  { id: 'month', label: 'ESTE MES', days: 30 },
  { id: 'bimester', label: 'BIMESTRE', days: 60 },
  { id: 'trimester', label: 'TRIMESTRE', days: 90 },
  { id: 'year', label: 'ESTE AÑO', days: 365 },
];

function brandIcon(brand: string) {
  if (brand.includes('LUNA')) return Droplets;
  if (brand.includes('ÉLÉGANCE') || brand.includes('LUMIÈRE')) return Palette;
  if (brand.includes('AETERNA')) return Sparkles;
  if (brand.includes('AURA')) return Layers;
  return Package;
}

export function DashboardView({
  user,
  effectiveRole,
  products,
  sales,
  onNavigate,
  onSelectBrandInCatalog,
  onOpenTransferModal,
}: DashboardViewProps) {
  const [period, setPeriod] = useState<DashboardPeriod>('month');
  const isAdmin = effectiveRole === 'admin';

  const activeProducts = useMemo(() => products.filter((p) => p.active), [products]);

  const filteredSales = useMemo(() => {
    const now = new Date();
    const option = PERIOD_OPTIONS.find((o) => o.id === period)!;
    const cutoff = new Date();
    if (option.id === 'today') {
      cutoff.setHours(0, 0, 0, 0);
    } else {
      cutoff.setDate(now.getDate() - option.days);
    }

    return sales.filter((s) => {
      if (s.status === 'voided') return false;
      const d = new Date(s.createdAt);
      if (d < cutoff) return false;
      if (!isAdmin && s.sellerId !== user.id && s.branch !== user.branch) return false;
      return true;
    });
  }, [sales, period, isAdmin, user.id, user.branch]);

  const kpis = useMemo(() => {
    const count = filteredSales.length;
    const revenue = filteredSales.reduce((acc, s) => acc + s.total, 0);
    const avg = count > 0 ? revenue / count : 0;

    const byType = {
      retail: filteredSales.filter((s) => s.saleType === 'retail').reduce((a, b) => a + b.total, 0),
      wholesale: filteredSales.filter((s) => s.saleType === 'wholesale').reduce((a, b) => a + b.total, 0),
      reservation: filteredSales.filter((s) => s.saleType === 'reservation').reduce((a, b) => a + b.total, 0),
      online: filteredSales.filter((s) => s.saleType === 'online').reduce((a, b) => a + b.total, 0),
    };

    return { count, revenue, avg, byType };
  }, [filteredSales]);

  const yearSummary = useMemo(() => {
    const valid = sales.filter((s) => s.status !== 'voided');
    return {
      count: valid.length,
      revenue: valid.reduce((a, b) => a + b.total, 0),
    };
  }, [sales]);

  const brandSummaries = useMemo(() => {
    const map = new Map<string, { brand: string; itemsCount: number; unitsTotal: number }>();
    for (const p of activeProducts) {
      const units = p.stockCentral + p.stockNorte + p.stockWarehouse;
      const curr = map.get(p.brand) || { brand: p.brand, itemsCount: 0, unitsTotal: 0 };
      curr.itemsCount += 1;
      curr.unitsTotal += units;
      map.set(p.brand, curr);
    }
    return Array.from(map.values());
  }, [activeProducts]);

  const lowStockProducts = useMemo(() => {
    return activeProducts.filter((p) => p.stockCentral + p.stockNorte <= p.minStock);
  }, [activeProducts]);

  const pendingBalances = useMemo(() => {
    return sales.filter((s) => s.status === 'pending_balance');
  }, [sales]);

  const activePeriodLabel = PERIOD_OPTIONS.find((p) => p.id === period)?.label || '';

  return (
    <div className="space-y-6">
      {/* Hero Header & Primary Actions */}
      <section className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold tracking-[0.16em] uppercase text-[#9D174D] dark:text-rose-400 mb-1">
            Cosmética Profesional & Dermocuidado Multi-Sucursal
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#1B141E] dark:text-white leading-tight text-balance">
            {isAdmin ? 'Operaciones Maison Velour' : 'Operaciones de Mostrador'}
          </h1>
          <p className="text-sm text-[#5E5466] dark:text-[#A99EB4] mt-1">
            Control de tonos, stock multi-sucursal y ventas para{' '}
            <span className="font-semibold text-[#9D174D] dark:text-rose-300">
              {isAdmin ? `${user.name} (Administrador)` : `${user.name} (Empleado · ${user.branch})`}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('pos')}
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#9D174D] hover:bg-[#831843] text-white text-xs font-bold tracking-wide flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ShoppingBag className="w-4 h-4" />
            VENDER / COTIZAR
          </button>

          {isAdmin && (
            <button
              type="button"
              onClick={onOpenTransferModal}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#1B141E] dark:bg-[#2C2434] hover:bg-[#2E2333] text-white text-xs font-bold tracking-wide flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowLeftRight className="w-4 h-4" />
              TRASPASAR UNIDADES
            </button>
          )}
        </div>
      </section>

      {/* Configurable Sales Performance Panel */}
      <section className="bg-white dark:bg-[#1A151F] border border-[#EAE6EE] dark:border-[#2C2434] rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-[#9D174D] text-white flex items-center justify-center shrink-0">
              <TrendingUp className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold tracking-tight text-[#1B141E] dark:text-white uppercase">
                Rendimiento de Ventas Configurable
              </h2>
              <p className="text-[11px] font-medium tracking-[0.08em] uppercase text-[#5E5466] dark:text-[#A99EB4]">
                {isAdmin
                  ? 'Monitoreo en tiempo real según período seleccionado'
                  : 'Tus operaciones de turno y sucursal según período'}
              </p>
            </div>
          </div>

          {/* Segmented Period Filter */}
          <div className="flex items-center gap-1 p-1 rounded-xl bg-[#FAF9FB] dark:bg-[#110E14] border border-[#EAE6EE] dark:border-[#2C2434] overflow-x-auto">
            {PERIOD_OPTIONS.map((opt) => {
              const active = period === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setPeriod(opt.id)}
                  className={`min-h-[38px] px-3 py-1.5 rounded-lg text-[11px] font-bold tracking-wide transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#9D174D] text-white'
                      : 'text-[#5E5466] dark:text-[#A99EB4] hover:text-[#1B141E] dark:hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* 3 Primary KPI Metrics */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="p-5 rounded-xl bg-[#FAF9FB] dark:bg-[#110E14] border border-[#EAE6EE] dark:border-[#2C2434]">
            <p className="text-[11px] font-semibold tracking-wider uppercase text-[#5E5466] dark:text-[#A99EB4]">
              Cantidad de ventas ({activePeriodLabel})
            </p>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-3xl font-bold font-mono-nums text-[#1B141E] dark:text-white">
                {kpis.count}
              </span>
              <span className="text-xs font-semibold uppercase text-[#5E5466] dark:text-[#A99EB4]">
                Operaciones
              </span>
            </div>
            <p className="text-xs text-[#5E5466] dark:text-[#A99EB4] mt-2">
              Transacciones completadas sin anular
            </p>
          </div>

          <div className="p-5 rounded-xl bg-[#F2FBF6] dark:bg-emerald-950/25 border border-emerald-200 dark:border-emerald-900/60">
            <p className="text-[11px] font-semibold tracking-wider uppercase text-emerald-800 dark:text-emerald-300">
              Ingresos del período ({activePeriodLabel})
            </p>
            <p className="mt-2 text-3xl font-bold font-mono-nums text-emerald-700 dark:text-emerald-400">
              {formatBs(kpis.revenue)}
            </p>
            <p className="text-xs text-emerald-800/80 dark:text-emerald-300/80 mt-2">
              Recaudación neta facturada por canal
            </p>
          </div>

          <div className="p-5 rounded-xl bg-[#FDF2F7] dark:bg-[#9D174D]/15 border border-[#F3D1E0] dark:border-[#9D174D]/40">
            <p className="text-[11px] font-semibold tracking-wider uppercase text-[#9D174D] dark:text-rose-300">
              Ticket promedio
            </p>
            <p className="mt-2 text-3xl font-bold font-mono-nums text-[#9D174D] dark:text-rose-400">
              {formatBs(kpis.avg)}
            </p>
            <p className="text-xs text-[#5E5466] dark:text-[#A99EB4] mt-2">
              Promedio por cada venta realizada
            </p>
          </div>
        </div>

        {/* Channel Breakdown Strip (All Sale Types) */}
        <div className="pt-3 border-t border-[#EAE6EE] dark:border-[#2C2434] grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div>
            <span className="text-[#5E5466] dark:text-[#A99EB4] block">Mostrador Retail</span>
            <span className="font-mono-nums font-bold text-sm text-[#1B141E] dark:text-white">
              {formatBs(kpis.byType.retail)}
            </span>
          </div>
          <div>
            <span className="text-[#5E5466] dark:text-[#A99EB4] block">Mayorista / Salón</span>
            <span className="font-mono-nums font-bold text-sm text-[#1B141E] dark:text-white">
              {formatBs(kpis.byType.wholesale)}
            </span>
          </div>
          <div>
            <span className="text-[#5E5466] dark:text-[#A99EB4] block">Reservas / Señas</span>
            <span className="font-mono-nums font-bold text-sm text-[#1B141E] dark:text-white">
              {formatBs(kpis.byType.reservation)}
            </span>
          </div>
          <div>
            <span className="text-[#5E5466] dark:text-[#A99EB4] block">Pedidos Online / WhatsApp</span>
            <span className="font-mono-nums font-bold text-sm text-[#1B141E] dark:text-white">
              {formatBs(kpis.byType.online)}
            </span>
          </div>
        </div>
      </section>

      {/* Stock Distributed by Cosmetic Brand */}
      <section className="bg-white dark:bg-[#1A151F] border border-[#EAE6EE] dark:border-[#2C2434] rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-bold tracking-[0.12em] uppercase text-[#9D174D] dark:text-rose-400">
              Stock distribuido por línea y laboratorio
            </p>
            <h2 className="text-base sm:text-lg font-bold tracking-tight text-[#1B141E] dark:text-white uppercase">
              Inventario por Marca Cosmética
            </h2>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('catalog')}
            className="min-h-[40px] text-xs font-bold tracking-wide text-[#9D174D] dark:text-rose-400 hover:underline flex items-center gap-1 self-start sm:self-auto cursor-pointer whitespace-nowrap"
          >
            ADMINISTRAR CATÁLOGO COMPLETO ({activeProducts.length})
            <ArrowUpRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3.5">
          {brandSummaries.map((b) => {
            const Icon = brandIcon(b.brand);
            return (
              <button
                key={b.brand}
                type="button"
                onClick={() => onSelectBrandInCatalog(b.brand)}
                className="text-left p-4 rounded-xl bg-[#FAF9FB] dark:bg-[#110E14] border border-[#EAE6EE] dark:border-[#2C2434] hover:border-[#9D174D]/50 transition-colors flex flex-col justify-between gap-4 cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2 w-full">
                  <div className="w-9 h-9 rounded-lg bg-[#FDF2F7] dark:bg-[#9D174D]/20 text-[#9D174D] dark:text-rose-300 flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4" />
                  </div>
                  <span className="text-xs font-mono-nums text-[#5E5466] dark:text-[#A99EB4]">
                    {b.itemsCount} ítems
                  </span>
                </div>

                <div>
                  <p className="text-xs font-bold tracking-wide text-[#1B141E] dark:text-white truncate">
                    {b.brand}
                  </p>
                  <p className="text-xs font-mono-nums text-[#5E5466] dark:text-[#A99EB4] mt-0.5">
                    {b.unitsTotal} uds disp.
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Operational Alerts: Low Stock & Pending Reservation Balances */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-[#1A151F] border border-[#EAE6EE] dark:border-[#2C2434] rounded-2xl p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h3 className="text-sm font-bold uppercase tracking-wide flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400" />
              Alertas de Stock Mínimo en Sucursales
            </h3>
            <span className="text-xs font-mono-nums text-[#5E5466] dark:text-[#A99EB4]">
              {lowStockProducts.length} productos
            </span>
          </div>

          {lowStockProducts.length === 0 ? (
            <p className="text-xs text-[#5E5466] dark:text-[#A99EB4] py-4">
              Todos los productos superan su umbral mínimo en mostrador.
            </p>
          ) : (
            <div className="divide-y divide-[#EAE6EE] dark:divide-[#2C2434]">
              {lowStockProducts.slice(0, 4).map((p) => (
                <div key={p.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold truncate">{p.name}</p>
                    <p className="text-xs text-[#5E5466] dark:text-[#A99EB4] truncate">
                      {p.sku} · {p.shadeOrVariant}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="text-xs font-bold font-mono-nums text-amber-700 dark:text-amber-400 block">
                      {p.stockCentral + p.stockNorte} uds en tienda
                    </span>
                    <span className="text-[11px] text-[#5E5466] dark:text-[#A99EB4]">
                      Stock bajo (mín. {p.minStock})
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white dark:bg-[#1A151F] border border-[#EAE6EE] dark:border-[#2C2434] rounded-2xl p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h3 className="text-sm font-bold uppercase tracking-wide">
              Reservas y Créditos con Saldo Pendiente
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('sales')}
              className="text-xs font-semibold text-[#9D174D] dark:text-rose-400 hover:underline cursor-pointer"
            >
              Gestionar cobros
            </button>
          </div>

          {pendingBalances.length === 0 ? (
            <p className="text-xs text-[#5E5466] dark:text-[#A99EB4] py-4">
              No hay reservas ni créditos pendientes de cobro.
            </p>
          ) : (
            <div className="divide-y divide-[#EAE6EE] dark:divide-[#2C2434]">
              {pendingBalances.slice(0, 4).map((s) => (
                <div key={s.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold truncate">{s.clientName}</p>
                    <p className="text-xs text-[#5E5466] dark:text-[#A99EB4]">
                      {s.folio} · {s.branch}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="text-xs font-bold font-mono-nums text-[#9D174D] dark:text-rose-400 block">
                      Debe {formatBs(s.balanceDue)}
                    </span>
                    <span className="text-[11px] text-[#5E5466] dark:text-[#A99EB4]">
                      Total {formatBs(s.total)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Bottom-Right Floating Summary Anchor (Desktop) */}
      <button
        type="button"
        onClick={() => onNavigate('sales')}
        className="hidden lg:flex fixed bottom-5 right-6 z-30 items-center gap-3 px-4 py-2.5 rounded-2xl bg-[#1B141E] dark:bg-[#2C2434] text-white shadow-lg border border-white/10 hover:bg-[#2C2031] transition-colors cursor-pointer"
      >
        <div className="w-8 h-8 rounded-lg bg-[#9D174D] flex items-center justify-center">
          <TrendingUp className="w-4 h-4" />
        </div>
        <div className="text-left">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-rose-200 block">
            Ventas (Año)
          </span>
          <span className="text-xs font-bold font-mono-nums">
            {yearSummary.count} ventas · {formatBs(yearSummary.revenue)}
          </span>
        </div>
      </button>
    </div>
  );
}
