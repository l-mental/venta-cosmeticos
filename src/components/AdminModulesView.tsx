import React, { useMemo, useState } from 'react';
import {
  Activity,
  Download,
  MessageCircle,
  Plus,
  ShieldCheck,
  TrendingUp,
  Truck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { api } from '../lib/api';
import { formatBs } from '../lib/currency';
import type { WhatsappModalPayload } from './WhatsappModal';
import type {
  AuditEntry,
  BranchKey,
  Client,
  Product,
  PurchaseOrder,
  Role,
  Sale,
  UserAccount,
} from '../types/cosmetics';

interface AdminModulesViewProps {
  mode: 'purchases' | 'finance' | 'clients' | 'staff' | 'audit';
  effectiveRole: Role;
  products: Product[];
  sales: Sale[];
  purchases: PurchaseOrder[];
  clients: Client[];
  staff: UserAccount[];
  audit: AuditEntry[];
  onRefreshWorkspace: () => Promise<void>;
  onExportCsv: () => void;
  onOpenWhatsapp: (payload: WhatsappModalPayload) => void;
}

export function AdminModulesView({
  mode,
  effectiveRole,
  products,
  sales,
  purchases,
  clients,
  staff,
  audit,
  onRefreshWorkspace,
  onExportCsv,
  onOpenWhatsapp,
}: AdminModulesViewProps) {
  const isAdmin = effectiveRole === 'admin';
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Purchase modal
  const [purModalOpen, setPurModalOpen] = useState(false);
  const [supplierName, setSupplierName] = useState('Laboratorios Botánicos del Sur S.A.');
  const [branchTarget, setBranchTarget] = useState<BranchKey>('stockWarehouse');
  const [purProductId, setPurProductId] = useState('');
  const [purQty, setPurQty] = useState('20');
  const [purCost, setPurCost] = useState('18');
  const [purBatch, setPurBatch] = useState('LB-2612');
  const [purExpiry, setPurExpiry] = useState('2028-12-31');

  // Client modal
  const [clientModalOpen, setClientModalOpen] = useState(false);
  const [cliName, setCliName] = useState('');
  const [cliPhone, setCliPhone] = useState('');
  const [cliEmail, setCliEmail] = useState('');
  const [cliSegment, setCliSegment] = useState<Client['segment']>('Clienta Frecuente');
  const [cliSkinNote, setCliSkinNote] = useState('');
  const [cliCreditLimit, setCliCreditLimit] = useState('0');

  // Staff modal
  const [staffModalOpen, setStaffModalOpen] = useState(false);
  const [stName, setStName] = useState('');
  const [stUser, setStUser] = useState('');
  const [stPass, setStPass] = useState('');
  const [stRole, setStRole] = useState<Role>('employee');
  const [stBranch, setStBranch] = useState('Boutique Central');
  const [stCommission, setStCommission] = useState('5');
  const [stDiscount, setStDiscount] = useState('10');

  const activeProducts = useMemo(() => products.filter((p) => p.active), [products]);

  const financeMetrics = useMemo(() => {
    const validSales = sales.filter((s) => s.status !== 'voided');
    const revenue = validSales.reduce((acc, s) => acc + s.total, 0);
    const cogs = validSales.reduce(
      (acc, s) =>
        acc + s.items.reduce((ia, item) => ia + (item.unitCost ?? 0) * item.quantity, 0),
      0
    );
    const grossProfit = revenue - cogs;
    const marginPct = revenue > 0 ? (grossProfit / revenue) * 100 : 0;

    const byPayment = new Map<string, number>();
    for (const s of validSales) {
      byPayment.set(s.paymentMethod, (byPayment.get(s.paymentMethod) || 0) + s.total);
    }

    const bySeller = new Map<string, { name: string; count: number; total: number }>();
    for (const s of validSales) {
      const curr = bySeller.get(s.sellerName) || { name: s.sellerName, count: 0, total: 0 };
      curr.count += 1;
      curr.total += s.total;
      bySeller.set(s.sellerName, curr);
    }

    return {
      revenue,
      cogs,
      grossProfit,
      marginPct,
      byPayment: Array.from(byPayment.entries()),
      bySeller: Array.from(bySeller.values()),
    };
  }, [sales]);

  if (!isAdmin && mode !== 'clients') {
    return (
      <div className="bg-white dark:bg-[#1A151F] border border-[#EAE6EE] dark:border-[#2C2434] rounded-2xl p-8 text-center space-y-2">
        <ShieldCheck className="w-8 h-8 text-[#9D174D] mx-auto" />
        <h2 className="font-display text-2xl font-bold">Módulo Exclusivo de Administradores</h2>
        <p className="text-sm text-[#5E5466] dark:text-[#A99EB4] max-w-md mx-auto">
          Tu sesión actual tiene perfil de Empleado. Los reportes de costos, compras, staff y auditoría están protegidos.
        </p>
      </div>
    );
  }

  async function handleCreatePurchase(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const pid = purProductId || activeProducts[0]?.id;
      if (!pid) throw new Error('Selecciona un producto.');
      await api.createPurchase({
        supplierName,
        branchTarget,
        items: [
          {
            productId: pid,
            quantity: Number(purQty),
            unitCost: Number(purCost),
            batchCode: purBatch,
            expiryDate: purExpiry,
          },
        ],
      });
      setPurModalOpen(false);
      await onRefreshWorkspace();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo registrar la compra.');
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateClient(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api.createClient({
        name: cliName,
        phone: cliPhone,
        email: cliEmail || undefined,
        segment: cliSegment,
        skinToneNote: cliSkinNote || undefined,
        creditLimit: Number(cliCreditLimit || 0),
      });
      setClientModalOpen(false);
      setCliName('');
      setCliPhone('');
      setCliEmail('');
      setCliSkinNote('');
      await onRefreshWorkspace();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar el cliente.');
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateStaff(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api.createStaff({
        name: stName,
        username: stUser,
        password: stPass,
        role: stRole,
        branch: stBranch,
        commissionRate: Number(stCommission),
        maxDiscountPct: Number(stDiscount),
      });
      setStaffModalOpen(false);
      setStName('');
      setStUser('');
      setStPass('');
      await onRefreshWorkspace();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo crear el usuario.');
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleStaffActive(member: UserAccount) {
    setError(null);
    try {
      await api.updateStaff(member.id, { active: !member.active });
      await onRefreshWorkspace();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo actualizar el usuario.');
    }
  }

  return (
    <div className="space-y-6">
      {error && (
        <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {/* PURCHASES */}
      {mode === 'purchases' && (
        <>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold tracking-[0.14em] uppercase text-[#9D174D] dark:text-rose-400">
                Abastecimiento y Lotes
              </p>
              <h1 className="font-display text-3xl font-bold">Compras a Proveedores</h1>
            </div>
            <button
              type="button"
              onClick={() => {
                setPurProductId(activeProducts[0]?.id || '');
                setPurModalOpen(true);
              }}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#9D174D] text-white text-xs font-bold flex items-center gap-2 cursor-pointer self-start sm:self-auto"
            >
              <Plus className="w-4 h-4" />
              Registrar Ingreso
            </button>
          </div>

          <div className="bg-white dark:bg-[#1A151F] border border-[#EAE6EE] dark:border-[#2C2434] rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#FAF9FB] dark:bg-[#110E14] border-b border-[#EAE6EE] dark:border-[#2C2434] text-[11px] uppercase tracking-wider text-[#5E5466] dark:text-[#A99EB4]">
                  <tr>
                    <th className="py-3.5 px-4">Folio & Fecha</th>
                    <th className="py-3.5 px-4">Proveedor</th>
                    <th className="py-3.5 px-4">Detalle Lote</th>
                    <th className="py-3.5 px-4 text-right">Inversión Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAE6EE] dark:divide-[#2C2434]">
                  {purchases.map((p) => (
                    <tr key={p.id}>
                      <td className="py-3 px-4 font-mono-nums">
                        <span className="font-bold text-[#9D174D] dark:text-rose-400 block">
                          {p.folio}
                        </span>
                        <span className="text-[11px] text-[#5E5466] dark:text-[#A99EB4]">
                          {new Date(p.createdAt).toLocaleDateString('es-ES')}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <span className="font-semibold block">{p.supplierName}</span>
                        <span className="text-[11px] text-[#5E5466] dark:text-[#A99EB4]">
                          Registró: {p.createdBy}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-[#5E5466] dark:text-[#A99EB4]">
                        {p.items.map((it) => `${it.quantity}x ${it.productName} (${it.batchCode})`).join(' · ')}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-nums font-bold">
                        {formatBs(p.totalCost)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* FINANCE */}
      {mode === 'finance' && (
        <>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold tracking-[0.14em] uppercase text-[#9D174D] dark:text-rose-400">
                Rentabilidad & Márgenes
              </p>
              <h1 className="font-display text-3xl font-bold">Finanzas y Reportes</h1>
            </div>
            <button
              type="button"
              onClick={onExportCsv}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#1B141E] text-white text-xs font-bold flex items-center gap-2 cursor-pointer self-start sm:self-auto"
            >
              <Download className="w-4 h-4" />
              Descargar CSV de Ventas
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white dark:bg-[#1A151F] border border-[#EAE6EE] dark:border-[#2C2434] rounded-2xl p-5">
              <span className="text-[11px] font-semibold uppercase text-[#5E5466] dark:text-[#A99EB4]">
                Ingresos Netos
              </span>
              <p className="text-2xl font-bold font-mono-nums mt-1">
                {formatBs(financeMetrics.revenue)}
              </p>
            </div>
            <div className="bg-white dark:bg-[#1A151F] border border-[#EAE6EE] dark:border-[#2C2434] rounded-2xl p-5">
              <span className="text-[11px] font-semibold uppercase text-[#5E5466] dark:text-[#A99EB4]">
                Costo Mercadería (COGS)
              </span>
              <p className="text-2xl font-bold font-mono-nums mt-1 text-[#5E5466] dark:text-[#A99EB4]">
                {formatBs(financeMetrics.cogs)}
              </p>
            </div>
            <div className="bg-[#F2FBF6] dark:bg-emerald-950/25 border border-emerald-200 dark:border-emerald-900 rounded-2xl p-5">
              <span className="text-[11px] font-semibold uppercase text-emerald-800 dark:text-emerald-300">
                Utilidad Bruta
              </span>
              <p className="text-2xl font-bold font-mono-nums mt-1 text-emerald-700 dark:text-emerald-400">
                {formatBs(financeMetrics.grossProfit)}
              </p>
            </div>
            <div className="bg-[#FDF2F7] dark:bg-[#9D174D]/20 border border-[#F3D1E0] dark:border-[#9D174D]/40 rounded-2xl p-5">
              <span className="text-[11px] font-semibold uppercase text-[#9D174D] dark:text-rose-300">
                Margen Promedio
              </span>
              <p className="text-2xl font-bold font-mono-nums mt-1 text-[#9D174D] dark:text-rose-400">
                {financeMetrics.marginPct.toFixed(1)}%
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white dark:bg-[#1A151F] border border-[#EAE6EE] dark:border-[#2C2434] rounded-2xl p-5 space-y-3">
              <h3 className="text-sm font-bold uppercase tracking-wide flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-[#9D174D]" />
                Recaudación por Método de Pago
              </h3>
              <div className="divide-y divide-[#EAE6EE] dark:divide-[#2C2434] text-xs">
                {financeMetrics.byPayment.map(([method, amount]) => (
                  <div key={method} className="py-3 flex justify-between items-center">
                    <span className="font-medium">{method}</span>
                    <span className="font-mono-nums font-bold">{formatBs(amount)}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white dark:bg-[#1A151F] border border-[#EAE6EE] dark:border-[#2C2434] rounded-2xl p-5 space-y-3">
              <h3 className="text-sm font-bold uppercase tracking-wide">
                Desempeño por Vendedor / Asesora
              </h3>
              <div className="divide-y divide-[#EAE6EE] dark:divide-[#2C2434] text-xs">
                {financeMetrics.bySeller.map((s) => (
                  <div key={s.name} className="py-3 flex justify-between items-center">
                    <div>
                      <span className="font-semibold block">{s.name}</span>
                      <span className="text-[11px] text-[#5E5466] dark:text-[#A99EB4]">
                        {s.count} operaciones
                      </span>
                    </div>
                    <span className="font-mono-nums font-bold">{formatBs(s.total)}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      )}

      {/* CLIENTS */}
      {mode === 'clients' && (
        <>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold tracking-[0.14em] uppercase text-[#9D174D] dark:text-rose-400">
                CRM Belleza & Mayoristas
              </p>
              <h1 className="font-display text-3xl font-bold">Clientes y Salones</h1>
            </div>
            <div className="flex flex-wrap gap-2.5 self-start sm:self-auto">
              <button
                type="button"
                onClick={() => onOpenWhatsapp({ type: 'catalog' })}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold flex items-center gap-2 cursor-pointer"
              >
                <MessageCircle className="w-4 h-4" />
                Enviar Catálogo con Descuento
              </button>
              <button
                type="button"
                onClick={() => setClientModalOpen(true)}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[#9D174D] text-white text-xs font-bold flex items-center gap-2 cursor-pointer"
              >
                <UserPlus className="w-4 h-4" />
                Nuevo Cliente
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {clients.map((c) => (
              <div
                key={c.id}
                className="bg-white dark:bg-[#1A151F] border border-[#EAE6EE] dark:border-[#2C2434] rounded-2xl p-5 flex flex-col justify-between gap-3"
              >
                <div className="space-y-3">
                  <div>
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-[#9D174D] dark:text-rose-400">
                      {c.segment}
                    </span>
                    <h3 className="text-base font-bold mt-0.5">{c.name}</h3>
                    <p className="text-xs text-[#5E5466] dark:text-[#A99EB4]">
                      {c.phone} {c.email ? `· ${c.email}` : ''}
                    </p>
                  </div>
                  {c.skinToneNote && (
                    <p className="text-xs bg-[#FAF9FB] dark:bg-[#110E14] p-2.5 rounded-xl text-[#5E5466] dark:text-[#A99EB4]">
                      {c.skinToneNote}
                    </p>
                  )}
                </div>

                <div className="space-y-3">
                  <div className="pt-2 border-t border-[#EAE6EE] dark:border-[#2C2434] grid grid-cols-3 gap-2 text-xs font-mono-nums">
                    <div>
                      <span className="text-[10px] text-[#5E5466] dark:text-[#A99EB4] block">Compras</span>
                      <strong>{formatBs(c.totalPurchased)}</strong>
                    </div>
                    <div>
                      <span className="text-[10px] text-[#5E5466] dark:text-[#A99EB4] block">Pedidos</span>
                      <strong>{c.purchasesCount}</strong>
                    </div>
                    <div>
                      <span className="text-[10px] text-[#5E5466] dark:text-[#A99EB4] block">Saldo</span>
                      <strong className={c.creditBalance > 0 ? 'text-[#9D174D]' : ''}>
                        {formatBs(c.creditBalance)}
                      </strong>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onOpenWhatsapp({ type: 'catalog', client: c })}
                    className="w-full min-h-[42px] px-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <MessageCircle className="w-4 h-4" />
                    WhatsApp · Catálogo con Descuento
                  </button>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {/* STAFF */}
      {mode === 'staff' && (
        <>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold tracking-[0.14em] uppercase text-[#9D174D] dark:text-rose-400">
                Control de Roles y Permisos
              </p>
              <h1 className="font-display text-3xl font-bold">Equipo / Staff Multi-Rol</h1>
            </div>
            <button
              type="button"
              onClick={() => setStaffModalOpen(true)}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#9D174D] text-white text-xs font-bold flex items-center gap-2 cursor-pointer self-start sm:self-auto"
            >
              <Users className="w-4 h-4" />
              Crear Usuario (Admin / Empleado)
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {staff.map((m) => (
              <div
                key={m.id}
                className="bg-white dark:bg-[#1A151F] border border-[#EAE6EE] dark:border-[#2C2434] rounded-2xl p-5 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#9D174D] dark:text-rose-400">
                      {m.role === 'admin' ? 'Administrador' : 'Empleado / Asesor'}
                    </span>
                    <span
                      className={`text-xs font-semibold ${
                        m.active ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-600'
                      }`}
                    >
                      {m.active ? 'Activo' : 'Suspendido'}
                    </span>
                  </div>
                  <h3 className="text-base font-bold mt-1">{m.name}</h3>
                  <p className="text-xs font-mono-nums text-[#5E5466] dark:text-[#A99EB4]">
                    Usuario: @{m.username} · {m.branch}
                  </p>
                </div>

                <div className="pt-3 border-t border-[#EAE6EE] dark:border-[#2C2434] flex items-center justify-between text-xs">
                  <span className="text-[#5E5466] dark:text-[#A99EB4]">
                    Dto máx: <strong>{m.maxDiscountPct}%</strong> · Com: <strong>{m.commissionRate}%</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => handleToggleStaffActive(m)}
                    className="px-3 py-1.5 rounded-lg border border-[#EAE6EE] dark:border-[#2C2434] font-semibold hover:border-[#9D174D] cursor-pointer"
                  >
                    {m.active ? 'Suspender' : 'Reactivar'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {/* AUDIT */}
      {mode === 'audit' && (
        <>
          <div>
            <p className="text-[11px] font-bold tracking-[0.14em] uppercase text-[#9D174D] dark:text-rose-400">
              Trazabilidad de Acciones
            </p>
            <h1 className="font-display text-3xl font-bold flex items-center gap-2">
              <Activity className="w-6 h-6 text-[#9D174D]" />
              Seguridad y Auditoría
            </h1>
          </div>

          <div className="bg-white dark:bg-[#1A151F] border border-[#EAE6EE] dark:border-[#2C2434] rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#FAF9FB] dark:bg-[#110E14] border-b border-[#EAE6EE] dark:border-[#2C2434] text-[11px] uppercase tracking-wider text-[#5E5466] dark:text-[#A99EB4]">
                  <tr>
                    <th className="py-3.5 px-4">Fecha y Hora</th>
                    <th className="py-3.5 px-4">Usuario / Rol</th>
                    <th className="py-3.5 px-4">Módulo / Acción</th>
                    <th className="py-3.5 px-4">Detalle</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAE6EE] dark:divide-[#2C2434]">
                  {audit.map((a) => (
                    <tr key={a.id}>
                      <td className="py-3 px-4 font-mono-nums text-[#5E5466] dark:text-[#A99EB4] whitespace-nowrap">
                        {new Date(a.timestamp).toLocaleString('es-ES')}
                      </td>
                      <td className="py-3 px-4">
                        <span className="font-semibold block">{a.userName}</span>
                        <span className="text-[11px] uppercase text-[#9D174D] dark:text-rose-400">
                          {a.userRole === 'admin' ? 'Administrador' : 'Empleado'}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <span className="font-semibold block">{a.action}</span>
                        <span className="text-[11px] text-[#5E5466] dark:text-[#A99EB4]">
                          {a.module}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-[#5E5466] dark:text-[#A99EB4]">{a.detail}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* Purchase Modal */}
      {purModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleCreatePurchase}
            className="bg-white dark:bg-[#1A151F] border border-[#EAE6EE] dark:border-[#2C2434] rounded-2xl max-w-md w-full p-6 space-y-3 text-xs"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-2xl font-bold flex items-center gap-2">
                <Truck className="w-5 h-5 text-[#9D174D]" />
                Registrar Compra
              </h3>
              <button
                type="button"
                onClick={() => setPurModalOpen(false)}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block font-semibold mb-1">Proveedor</label>
              <input
                required
                value={supplierName}
                onChange={(e) => setSupplierName(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#EAE6EE] dark:border-[#2C2434] bg-[#FAF9FB] dark:bg-[#110E14]"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Producto</label>
              <select
                value={purProductId}
                onChange={(e) => setPurProductId(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#EAE6EE] dark:border-[#2C2434] bg-[#FAF9FB] dark:bg-[#110E14]"
              >
                {activeProducts.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.sku})
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold mb-1">Destino</label>
                <select
                  value={branchTarget}
                  onChange={(e) => setBranchTarget(e.target.value as BranchKey)}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-[#EAE6EE] dark:border-[#2C2434] bg-[#FAF9FB] dark:bg-[#110E14]"
                >
                  <option value="stockWarehouse">Almacén Principal</option>
                  <option value="stockCentral">Boutique Central</option>
                  <option value="stockNorte">Sucursal Norte</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">Cantidad</label>
                <input
                  type="number"
                  min={1}
                  required
                  value={purQty}
                  onChange={(e) => setPurQty(e.target.value)}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-[#EAE6EE] dark:border-[#2C2434] bg-[#FAF9FB] dark:bg-[#110E14] font-mono-nums"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Costo Unitario (Bs)</label>
                <input
                  type="number"
                  step="0.5"
                  min="0.1"
                  required
                  value={purCost}
                  onChange={(e) => setPurCost(e.target.value)}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-[#EAE6EE] dark:border-[#2C2434] bg-[#FAF9FB] dark:bg-[#110E14] font-mono-nums"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Lote</label>
                <input
                  required
                  value={purBatch}
                  onChange={(e) => setPurBatch(e.target.value)}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-[#EAE6EE] dark:border-[#2C2434] bg-[#FAF9FB] dark:bg-[#110E14]"
                />
              </div>
            </div>
            <div>
              <label className="block font-semibold mb-1">Vencimiento</label>
              <input
                type="date"
                required
                value={purExpiry}
                onChange={(e) => setPurExpiry(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#EAE6EE] dark:border-[#2C2434] bg-[#FAF9FB] dark:bg-[#110E14]"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full min-h-[44px] rounded-xl bg-[#9D174D] text-white font-bold cursor-pointer"
            >
              {busy ? 'Guardando...' : 'Ingresar Stock a Inventario'}
            </button>
          </form>
        </div>
      )}

      {/* Client Modal */}
      {clientModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateClient}
            className="bg-white dark:bg-[#1A151F] border border-[#EAE6EE] dark:border-[#2C2434] rounded-2xl max-w-md w-full p-6 space-y-3 text-xs"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-2xl font-bold">Registrar Cliente</h3>
              <button
                type="button"
                onClick={() => setClientModalOpen(false)}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block font-semibold mb-1">Nombre / Salón</label>
              <input
                required
                value={cliName}
                onChange={(e) => setCliName(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#EAE6EE] dark:border-[#2C2434] bg-[#FAF9FB] dark:bg-[#110E14]"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold mb-1">Teléfono / WhatsApp</label>
                <input
                  required
                  value={cliPhone}
                  onChange={(e) => setCliPhone(e.target.value)}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-[#EAE6EE] dark:border-[#2C2434] bg-[#FAF9FB] dark:bg-[#110E14]"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Segmento</label>
                <select
                  value={cliSegment}
                  onChange={(e) => setCliSegment(e.target.value as Client['segment'])}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-[#EAE6EE] dark:border-[#2C2434] bg-[#FAF9FB] dark:bg-[#110E14]"
                >
                  <option value="Clienta Frecuente">Clienta Frecuente</option>
                  <option value="Maquilladora Pro">Maquilladora Pro</option>
                  <option value="Salón / Spa">Salón / Spa</option>
                  <option value="Distribuidor">Distribuidor</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block font-semibold mb-1">Correo (opcional)</label>
              <input
                type="email"
                value={cliEmail}
                onChange={(e) => setCliEmail(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#EAE6EE] dark:border-[#2C2434] bg-[#FAF9FB] dark:bg-[#110E14]"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Notas de tono / tipo de piel</label>
              <input
                value={cliSkinNote}
                onChange={(e) => setCliSkinNote(e.target.value)}
                placeholder="Ej. Piel mixta · Base tono 220"
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#EAE6EE] dark:border-[#2C2434] bg-[#FAF9FB] dark:bg-[#110E14]"
              />
            </div>
            {isAdmin && (
              <div>
                <label className="block font-semibold mb-1">Límite de Crédito (Bs)</label>
                <input
                  type="number"
                  min={0}
                  value={cliCreditLimit}
                  onChange={(e) => setCliCreditLimit(e.target.value)}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-[#EAE6EE] dark:border-[#2C2434] bg-[#FAF9FB] dark:bg-[#110E14] font-mono-nums"
                />
              </div>
            )}
            <button
              type="submit"
              disabled={busy}
              className="w-full min-h-[44px] rounded-xl bg-[#9D174D] text-white font-bold cursor-pointer"
            >
              {busy ? 'Guardando...' : 'Guardar Cliente'}
            </button>
          </form>
        </div>
      )}

      {/* Staff Modal */}
      {staffModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateStaff}
            className="bg-white dark:bg-[#1A151F] border border-[#EAE6EE] dark:border-[#2C2434] rounded-2xl max-w-md w-full p-6 space-y-3 text-xs"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-2xl font-bold">Nuevo Usuario de Equipo</h3>
              <button
                type="button"
                onClick={() => setStaffModalOpen(false)}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block font-semibold mb-1">Nombre completo</label>
              <input
                required
                value={stName}
                onChange={(e) => setStName(e.target.value)}
                placeholder="Ej. Daniela Quiroga"
                className="w-full min-h-[42px] px-3 rounded-xl border border-[#EAE6EE] dark:border-[#2C2434] bg-[#FAF9FB] dark:bg-[#110E14]"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold mb-1">Usuario de acceso</label>
                <input
                  required
                  value={stUser}
                  onChange={(e) => setStUser(e.target.value)}
                  placeholder="daniela"
                  className="w-full min-h-[42px] px-3 rounded-xl border border-[#EAE6EE] dark:border-[#2C2434] bg-[#FAF9FB] dark:bg-[#110E14]"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Contraseña / PIN</label>
                <input
                  required
                  minLength={4}
                  value={stPass}
                  onChange={(e) => setStPass(e.target.value)}
                  placeholder="Mínimo 4 dígitos"
                  className="w-full min-h-[42px] px-3 rounded-xl border border-[#EAE6EE] dark:border-[#2C2434] bg-[#FAF9FB] dark:bg-[#110E14]"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold mb-1">Rol asignado</label>
                <select
                  value={stRole}
                  onChange={(e) => setStRole(e.target.value as Role)}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-[#EAE6EE] dark:border-[#2C2434] bg-[#FAF9FB] dark:bg-[#110E14]"
                >
                  <option value="employee">Empleado / Asesora</option>
                  <option value="admin">Administrador</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">Sucursal</label>
                <select
                  value={stBranch}
                  onChange={(e) => setStBranch(e.target.value)}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-[#EAE6EE] dark:border-[#2C2434] bg-[#FAF9FB] dark:bg-[#110E14]"
                >
                  <option value="Boutique Central">Boutique Central</option>
                  <option value="Sucursal Norte">Sucursal Norte</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold mb-1">Comisión venta (%)</label>
                <input
                  type="number"
                  min={0}
                  max={40}
                  value={stCommission}
                  onChange={(e) => setStCommission(e.target.value)}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-[#EAE6EE] dark:border-[#2C2434] bg-[#FAF9FB] dark:bg-[#110E14] font-mono-nums"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Descuento máximo (%)</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  disabled={stRole === 'admin'}
                  value={stRole === 'admin' ? '100' : stDiscount}
                  onChange={(e) => setStDiscount(e.target.value)}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-[#EAE6EE] dark:border-[#2C2434] bg-[#FAF9FB] dark:bg-[#110E14] font-mono-nums"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full min-h-[44px] rounded-xl bg-[#9D174D] text-white font-bold cursor-pointer"
            >
              {busy ? 'Creando...' : 'Crear Cuenta de Equipo'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
