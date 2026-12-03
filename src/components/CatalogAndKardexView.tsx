import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Edit3,
  Package,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { api } from '../lib/api';
import { formatBs } from '../lib/currency';
import type {
  BranchKey,
  KardexMovement,
  Product,
  ProductCategory,
  Role,
} from '../types/cosmetics';

interface CatalogAndKardexViewProps {
  mode: 'catalog' | 'kardex';
  effectiveRole: Role;
  products: Product[];
  kardex: KardexMovement[];
  initialBrandFilter: string;
  onClearBrandFilter: () => void;
  onRefreshWorkspace: () => Promise<void>;
  transferModalOpen: boolean;
  onSetTransferModalOpen: (open: boolean) => void;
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

export function CatalogAndKardexView({
  mode,
  effectiveRole,
  products,
  kardex,
  initialBrandFilter,
  onClearBrandFilter,
  onRefreshWorkspace,
  transferModalOpen,
  onSetTransferModalOpen,
}: CatalogAndKardexViewProps) {
  const isAdmin = effectiveRole === 'admin';
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState<'Todas' | ProductCategory>('Todas');
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Product Form State
  const [sku, setSku] = useState('');
  const [name, setName] = useState('');
  const [brand, setBrand] = useState('LUNA BOTANICALS');
  const [category, setCategory] = useState<ProductCategory>('Skincare');
  const [shadeOrVariant, setShadeOrVariant] = useState('');
  const [retailPrice, setRetailPrice] = useState('45');
  const [wholesalePrice, setWholesalePrice] = useState('34');
  const [costPrice, setCostPrice] = useState('20');
  const [stockCentral, setStockCentral] = useState('15');
  const [stockNorte, setStockNorte] = useState('10');
  const [stockWarehouse, setStockWarehouse] = useState('25');
  const [minStock, setMinStock] = useState('10');
  const [batchCode, setBatchCode] = useState('MV-2612');
  const [expiryDate, setExpiryDate] = useState('2028-12-31');

  // Transfer Form State
  const [transferProductId, setTransferProductId] = useState('');
  const [fromBranch, setFromBranch] = useState<BranchKey>('stockWarehouse');
  const [toBranch, setToBranch] = useState<BranchKey>('stockCentral');
  const [transferQty, setTransferQty] = useState('5');
  const [transferNote, setTransferNote] = useState('');

  const activeProducts = useMemo(() => products.filter((p) => p.active), [products]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return activeProducts.filter((p) => {
      if (initialBrandFilter && p.brand !== initialBrandFilter) return false;
      if (catFilter !== 'Todas' && p.category !== catFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        p.shadeOrVariant.toLowerCase().includes(q)
      );
    });
  }, [activeProducts, initialBrandFilter, catFilter, search]);

  const openCreateModal = () => {
    setEditingProduct(null);
    setSku(`MV-COS-${Math.floor(100 + Math.random() * 899)}`);
    setName('');
    setBrand('LUNA BOTANICALS');
    setCategory('Skincare');
    setShadeOrVariant('');
    setRetailPrice('45');
    setWholesalePrice('34');
    setCostPrice('20');
    setStockCentral('15');
    setStockNorte('10');
    setStockWarehouse('25');
    setMinStock('10');
    setBatchCode('MV-2612');
    setExpiryDate('2028-12-31');
    setError(null);
    setProductModalOpen(true);
  };

  const openEditModal = (p: Product) => {
    setEditingProduct(p);
    setSku(p.sku);
    setName(p.name);
    setBrand(p.brand);
    setCategory(p.category);
    setShadeOrVariant(p.shadeOrVariant);
    setRetailPrice(String(p.retailPrice));
    setWholesalePrice(String(p.wholesalePrice));
    setCostPrice(String(p.costPrice ?? 0));
    setStockCentral(String(p.stockCentral));
    setStockNorte(String(p.stockNorte));
    setStockWarehouse(String(p.stockWarehouse));
    setMinStock(String(p.minStock));
    setBatchCode(p.batchCode);
    setExpiryDate(p.expiryDate);
    setError(null);
    setProductModalOpen(true);
  };

  async function handleSaveProduct(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      if (editingProduct) {
        await api.updateProduct(editingProduct.id, {
          name,
          brand,
          category,
          shadeOrVariant,
          retailPrice: Number(retailPrice),
          wholesalePrice: Number(wholesalePrice),
          costPrice: Number(costPrice),
          stockCentral: Number(stockCentral),
          stockNorte: Number(stockNorte),
          stockWarehouse: Number(stockWarehouse),
          minStock: Number(minStock),
          batchCode,
          expiryDate,
        });
      } else {
        await api.createProduct({
          sku,
          name,
          brand,
          category,
          shadeOrVariant,
          retailPrice: Number(retailPrice),
          wholesalePrice: Number(wholesalePrice),
          costPrice: Number(costPrice),
          stockCentral: Number(stockCentral),
          stockNorte: Number(stockNorte),
          stockWarehouse: Number(stockWarehouse),
          minStock: Number(minStock),
          batchCode,
          expiryDate,
        });
      }
      setProductModalOpen(false);
      await onRefreshWorkspace();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar el producto.');
    } finally {
      setSaving(false);
    }
  }

  async function handleArchiveProduct(p: Product) {
    setError(null);
    try {
      await api.deleteProduct(p.id);
      await onRefreshWorkspace();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo archivar.');
    }
  }

  async function handleTransfer(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const targetId = transferProductId || activeProducts[0]?.id;
      if (!targetId) throw new Error('Selecciona un producto.');
      await api.createTransfer({
        productId: targetId,
        fromBranch,
        toBranch,
        quantity: Number(transferQty),
        note: transferNote,
      });
      onSetTransferModalOpen(false);
      setTransferNote('');
      await onRefreshWorkspace();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo traspasar unidades.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold tracking-[0.14em] uppercase text-[#9D174D] dark:text-rose-400">
            Almacén y Stock Cosmético
          </p>
          <h1 className="font-display text-3xl font-bold text-[#1B141E] dark:text-white">
            {mode === 'catalog' ? 'Catálogo de Cosméticos' : 'Kardex y Traspasos'}
          </h1>
        </div>

        {isAdmin && (
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => {
                setTransferProductId(activeProducts[0]?.id || '');
                setError(null);
                onSetTransferModalOpen(true);
              }}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-[#EAE6EE] dark:border-[#2C2434] bg-white dark:bg-[#1A151F] text-xs font-bold flex items-center gap-2 cursor-pointer"
            >
              <ArrowLeftRight className="w-4 h-4" />
              Traspasar Stock
            </button>
            {mode === 'catalog' && (
              <button
                type="button"
                onClick={openCreateModal}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[#9D174D] hover:bg-[#831843] text-white text-xs font-bold flex items-center gap-2 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Nuevo Cosmético
              </button>
            )}
          </div>
        )}
      </div>

      {mode === 'catalog' ? (
        <>
          <div className="flex flex-col md:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#5E5466] dark:text-[#A99EB4]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar por nombre, tono, marca o SKU..."
                className="w-full min-h-[44px] pl-10 pr-4 rounded-xl bg-white dark:bg-[#1A151F] border border-[#EAE6EE] dark:border-[#2C2434] text-sm"
              />
            </div>
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {CATEGORIES.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCatFilter(c)}
                  className={`min-h-[42px] px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                    catFilter === c
                      ? 'bg-[#9D174D] text-white'
                      : 'bg-white dark:bg-[#1A151F] border border-[#EAE6EE] dark:border-[#2C2434] text-[#5E5466] dark:text-[#A99EB4]'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>

          {initialBrandFilter && (
            <div className="flex items-center justify-between px-4 py-2.5 rounded-xl bg-[#FDF2F7] dark:bg-[#9D174D]/20 border border-[#F3D1E0] dark:border-[#9D174D]/40 text-xs">
              <span>
                Filtrando por marca: <strong>{initialBrandFilter}</strong>
              </span>
              <button
                type="button"
                onClick={onClearBrandFilter}
                className="font-bold text-[#9D174D] dark:text-rose-300 hover:underline cursor-pointer"
              >
                Ver todas las marcas
              </button>
            </div>
          )}

          {/* Responsive Catalog Table (Desktop) & Cards (Mobile) */}
          <div className="hidden md:block bg-white dark:bg-[#1A151F] border border-[#EAE6EE] dark:border-[#2C2434] rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#FAF9FB] dark:bg-[#110E14] border-b border-[#EAE6EE] dark:border-[#2C2434] text-[11px] uppercase tracking-wider text-[#5E5466] dark:text-[#A99EB4]">
                  <tr>
                    <th className="py-3.5 px-4">Producto & Tono</th>
                    <th className="py-3.5 px-4">Categoría / Lote</th>
                    <th className="py-3.5 px-4 text-right">Retail</th>
                    <th className="py-3.5 px-4 text-right">Mayorista</th>
                    {isAdmin && <th className="py-3.5 px-4 text-right">Costo</th>}
                    <th className="py-3.5 px-4 text-right">Central</th>
                    <th className="py-3.5 px-4 text-right">Norte</th>
                    <th className="py-3.5 px-4 text-right">Almacén</th>
                    {isAdmin && <th className="py-3.5 px-4 text-right">Acciones</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAE6EE] dark:divide-[#2C2434]">
                  {filteredProducts.map((p) => {
                    const low = p.stockCentral + p.stockNorte <= p.minStock;
                    return (
                      <tr key={p.id} className="hover:bg-[#FAF9FB] dark:hover:bg-[#110E14]/60">
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-lg bg-[#F4F0F6] dark:bg-[#231C2A] overflow-hidden shrink-0 flex items-center justify-center">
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
                            <div className="min-w-0">
                              <p className="font-bold text-sm text-[#1B141E] dark:text-white truncate max-w-[240px]">
                                {p.name}
                              </p>
                              <p className="text-[11px] text-[#5E5466] dark:text-[#A99EB4]">
                                {p.sku} · {p.brand} · {p.shadeOrVariant}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-[#5E5466] dark:text-[#A99EB4]">
                          <span className="font-medium text-[#1B141E] dark:text-white block">
                            {p.category}
                          </span>
                          <span>
                            Lote {p.batchCode} · Vence {p.expiryDate}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right font-mono-nums font-bold text-[#9D174D] dark:text-rose-400">
                          {formatBs(p.retailPrice)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono-nums">
                          {formatBs(p.wholesalePrice)}
                        </td>
                        {isAdmin && (
                          <td className="py-3 px-4 text-right font-mono-nums text-[#5E5466] dark:text-[#A99EB4]">
                            {formatBs(p.costPrice ?? 0)}
                          </td>
                        )}
                        <td className="py-3 px-4 text-right font-mono-nums font-semibold">
                          {p.stockCentral}
                          {low && (
                            <span className="block text-[10px] text-amber-700 dark:text-amber-400">
                              Stock bajo
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right font-mono-nums">{p.stockNorte}</td>
                        <td className="py-3 px-4 text-right font-mono-nums text-[#5E5466] dark:text-[#A99EB4]">
                          {p.stockWarehouse}
                        </td>
                        {isAdmin && (
                          <td className="py-3 px-4 text-right">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => openEditModal(p)}
                                className="p-2 rounded-lg hover:bg-[#F4F0F6] dark:hover:bg-[#231C2A] cursor-pointer"
                                title="Editar producto"
                              >
                                <Edit3 className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleArchiveProduct(p)}
                                className="p-2 rounded-lg text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                                title="Archivar producto"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile Catalog Cards */}
          <div className="md:hidden space-y-3">
            {filteredProducts.map((p) => (
              <div
                key={p.id}
                className="bg-white dark:bg-[#1A151F] border border-[#EAE6EE] dark:border-[#2C2434] rounded-2xl p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-semibold uppercase text-[#5E5466] dark:text-[#A99EB4]">
                      {p.brand} · {p.sku}
                    </p>
                    <h3 className="text-sm font-bold">{p.name}</h3>
                    <p className="text-xs text-[#5E5466] dark:text-[#A99EB4]">{p.shadeOrVariant}</p>
                  </div>
                  <span className="font-mono-nums font-bold text-sm text-[#9D174D] dark:text-rose-400">
                    {formatBs(p.retailPrice)}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#EAE6EE] dark:border-[#2C2434] text-xs font-mono-nums">
                  <div>
                    <span className="text-[10px] text-[#5E5466] dark:text-[#A99EB4] block">Central</span>
                    <strong>{p.stockCentral} uds</strong>
                  </div>
                  <div>
                    <span className="text-[10px] text-[#5E5466] dark:text-[#A99EB4] block">Norte</span>
                    <strong>{p.stockNorte} uds</strong>
                  </div>
                  <div>
                    <span className="text-[10px] text-[#5E5466] dark:text-[#A99EB4] block">Almacén</span>
                    <strong>{p.stockWarehouse} uds</strong>
                  </div>
                </div>
                {isAdmin && (
                  <div className="flex gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => openEditModal(p)}
                      className="flex-1 min-h-[40px] rounded-xl border border-[#EAE6EE] dark:border-[#2C2434] text-xs font-semibold cursor-pointer"
                    >
                      Editar
                    </button>
                    <button
                      type="button"
                      onClick={() => handleArchiveProduct(p)}
                      className="min-h-[40px] px-4 rounded-xl border border-red-200 dark:border-red-900 text-xs font-semibold text-red-600 cursor-pointer"
                    >
                      Archivar
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </>
      ) : (
        /* Kardex Ledger */
        <div className="bg-white dark:bg-[#1A151F] border border-[#EAE6EE] dark:border-[#2C2434] rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#FAF9FB] dark:bg-[#110E14] border-b border-[#EAE6EE] dark:border-[#2C2434] text-[11px] uppercase tracking-wider text-[#5E5466] dark:text-[#A99EB4]">
                <tr>
                  <th className="py-3.5 px-4">Fecha</th>
                  <th className="py-3.5 px-4">Producto</th>
                  <th className="py-3.5 px-4">Movimiento</th>
                  <th className="py-3.5 px-4">Ubicación</th>
                  <th className="py-3.5 px-4 text-right">Cantidad</th>
                  <th className="py-3.5 px-4">Referencia / Responsable</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAE6EE] dark:divide-[#2C2434]">
                {kardex.map((k) => (
                  <tr key={k.id}>
                    <td className="py-3 px-4 font-mono-nums text-[#5E5466] dark:text-[#A99EB4] whitespace-nowrap">
                      {new Date(k.createdAt).toLocaleString('es-ES')}
                    </td>
                    <td className="py-3 px-4">
                      <span className="font-semibold block">{k.productName}</span>
                      <span className="text-[11px] text-[#5E5466] dark:text-[#A99EB4]">{k.sku}</span>
                    </td>
                    <td className="py-3 px-4 font-semibold capitalize">
                      {k.type === 'sale'
                        ? 'Salida por venta'
                        : k.type === 'purchase'
                          ? 'Ingreso compra'
                          : k.type === 'transfer'
                            ? 'Traspaso sucursal'
                            : k.type === 'void_return'
                              ? 'Reintegro anulación'
                              : 'Ajuste inicial'}
                    </td>
                    <td className="py-3 px-4 text-[#5E5466] dark:text-[#A99EB4]">
                      {k.fromLocation && k.toLocation
                        ? `${k.fromLocation} → ${k.toLocation}`
                        : k.toLocation || k.fromLocation || '—'}
                    </td>
                    <td
                      className={`py-3 px-4 text-right font-mono-nums font-bold ${
                        k.quantityDelta >= 0
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-[#9D174D] dark:text-rose-400'
                      }`}
                    >
                      {k.quantityDelta > 0 ? `+${k.quantityDelta}` : k.quantityDelta}
                    </td>
                    <td className="py-3 px-4 text-[#5E5466] dark:text-[#A99EB4]">
                      <span className="font-mono-nums font-semibold text-[#1B141E] dark:text-white">
                        {k.referenceFolio}
                      </span>{' '}
                      · {k.userName}
                      <span className="block text-[11px]">{k.note}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Admin Product Create / Edit Modal */}
      {productModalOpen && isAdmin && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#1A151F] border border-[#EAE6EE] dark:border-[#2C2434] rounded-2xl max-w-2xl w-full p-6 max-h-[90vh] overflow-y-auto space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-bold flex items-center gap-2">
                <Package className="w-5 h-5 text-[#9D174D]" />
                {editingProduct ? 'Editar Cosmético' : 'Nuevo Producto Cosmético'}
              </h2>
              <button
                type="button"
                onClick={() => setProductModalOpen(false)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Nombre del producto</label>
                  <input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Ej. Rubor Líquido Satinado"
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[#EAE6EE] dark:border-[#2C2434] bg-[#FAF9FB] dark:bg-[#110E14]"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Marca / Laboratorio</label>
                  <input
                    required
                    value={brand}
                    onChange={(e) => setBrand(e.target.value)}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[#EAE6EE] dark:border-[#2C2434] bg-[#FAF9FB] dark:bg-[#110E14]"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">SKU</label>
                  <input
                    required
                    disabled={Boolean(editingProduct)}
                    value={sku}
                    onChange={(e) => setSku(e.target.value)}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[#EAE6EE] dark:border-[#2C2434] bg-[#FAF9FB] dark:bg-[#110E14] font-mono-nums disabled:opacity-60"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Categoría</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as ProductCategory)}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[#EAE6EE] dark:border-[#2C2434] bg-[#FAF9FB] dark:bg-[#110E14]"
                  >
                    {CATEGORIES.filter((c) => c !== 'Todas').map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-semibold mb-1">Tono / Presentación / ml</label>
                  <input
                    required
                    value={shadeOrVariant}
                    onChange={(e) => setShadeOrVariant(e.target.value)}
                    placeholder="Ej. Tono 02 · Petal Rose · 15 ml"
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[#EAE6EE] dark:border-[#2C2434] bg-[#FAF9FB] dark:bg-[#110E14]"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Precio Público (Bs)</label>
                  <input
                    type="number"
                    step="0.5"
                    required
                    value={retailPrice}
                    onChange={(e) => setRetailPrice(e.target.value)}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[#EAE6EE] dark:border-[#2C2434] bg-[#FAF9FB] dark:bg-[#110E14] font-mono-nums"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Precio Mayorista (Bs)</label>
                  <input
                    type="number"
                    step="0.5"
                    required
                    value={wholesalePrice}
                    onChange={(e) => setWholesalePrice(e.target.value)}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[#EAE6EE] dark:border-[#2C2434] bg-[#FAF9FB] dark:bg-[#110E14] font-mono-nums"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Costo Proveedor (Bs)</label>
                  <input
                    type="number"
                    step="0.5"
                    required
                    value={costPrice}
                    onChange={(e) => setCostPrice(e.target.value)}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[#EAE6EE] dark:border-[#2C2434] bg-[#FAF9FB] dark:bg-[#110E14] font-mono-nums"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Stock mínimo alerta</label>
                  <input
                    type="number"
                    required
                    value={minStock}
                    onChange={(e) => setMinStock(e.target.value)}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[#EAE6EE] dark:border-[#2C2434] bg-[#FAF9FB] dark:bg-[#110E14] font-mono-nums"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Stock Boutique Central</label>
                  <input
                    type="number"
                    required
                    value={stockCentral}
                    onChange={(e) => setStockCentral(e.target.value)}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[#EAE6EE] dark:border-[#2C2434] bg-[#FAF9FB] dark:bg-[#110E14] font-mono-nums"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Stock Sucursal Norte</label>
                  <input
                    type="number"
                    required
                    value={stockNorte}
                    onChange={(e) => setStockNorte(e.target.value)}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[#EAE6EE] dark:border-[#2C2434] bg-[#FAF9FB] dark:bg-[#110E14] font-mono-nums"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Stock Almacén Central</label>
                  <input
                    type="number"
                    required
                    value={stockWarehouse}
                    onChange={(e) => setStockWarehouse(e.target.value)}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[#EAE6EE] dark:border-[#2C2434] bg-[#FAF9FB] dark:bg-[#110E14] font-mono-nums"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1">Lote & Vencimiento</label>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      value={batchCode}
                      onChange={(e) => setBatchCode(e.target.value)}
                      className="w-full min-h-[42px] px-2.5 rounded-xl border border-[#EAE6EE] dark:border-[#2C2434] bg-[#FAF9FB] dark:bg-[#110E14]"
                    />
                    <input
                      type="date"
                      value={expiryDate}
                      onChange={(e) => setExpiryDate(e.target.value)}
                      className="w-full min-h-[42px] px-2.5 rounded-xl border border-[#EAE6EE] dark:border-[#2C2434] bg-[#FAF9FB] dark:bg-[#110E14]"
                    />
                  </div>
                </div>
              </div>

              {error && (
                <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300">
                  {error}
                </div>
              )}

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setProductModalOpen(false)}
                  className="min-h-[44px] px-4 rounded-xl border border-[#EAE6EE] dark:border-[#2C2434] font-semibold cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="min-h-[44px] px-5 rounded-xl bg-[#9D174D] text-white font-bold cursor-pointer"
                >
                  {saving ? 'Guardando...' : 'Guardar Producto'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Admin Stock Transfer Modal */}
      {transferModalOpen && isAdmin && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#1A151F] border border-[#EAE6EE] dark:border-[#2C2434] rounded-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-bold">Traspasar Unidades</h2>
              <button
                type="button"
                onClick={() => onSetTransferModalOpen(false)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleTransfer} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold mb-1">Producto cosmético</label>
                <select
                  value={transferProductId || activeProducts[0]?.id || ''}
                  onChange={(e) => setTransferProductId(e.target.value)}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-[#EAE6EE] dark:border-[#2C2434] bg-[#FAF9FB] dark:bg-[#110E14]"
                >
                  {activeProducts.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} (C:{p.stockCentral} · N:{p.stockNorte} · A:{p.stockWarehouse})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Origen</label>
                  <select
                    value={fromBranch}
                    onChange={(e) => setFromBranch(e.target.value as BranchKey)}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[#EAE6EE] dark:border-[#2C2434] bg-[#FAF9FB] dark:bg-[#110E14]"
                  >
                    <option value="stockWarehouse">Almacén Principal</option>
                    <option value="stockCentral">Boutique Central</option>
                    <option value="stockNorte">Sucursal Norte</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Destino</label>
                  <select
                    value={toBranch}
                    onChange={(e) => setToBranch(e.target.value as BranchKey)}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[#EAE6EE] dark:border-[#2C2434] bg-[#FAF9FB] dark:bg-[#110E14]"
                  >
                    <option value="stockCentral">Boutique Central</option>
                    <option value="stockNorte">Sucursal Norte</option>
                    <option value="stockWarehouse">Almacén Principal</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-semibold mb-1">Cantidad a traspasar</label>
                <input
                  type="number"
                  min={1}
                  required
                  value={transferQty}
                  onChange={(e) => setTransferQty(e.target.value)}
                  className="w-full min-h-[42px] px-3 rounded-xl border border-[#EAE6EE] dark:border-[#2C2434] bg-[#FAF9FB] dark:bg-[#110E14] font-mono-nums"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Motivo / Nota</label>
                <input
                  value={transferNote}
                  onChange={(e) => setTransferNote(e.target.value)}
                  placeholder="Ej. Reposición vitrina fin de semana"
                  className="w-full min-h-[42px] px-3 rounded-xl border border-[#EAE6EE] dark:border-[#2C2434] bg-[#FAF9FB] dark:bg-[#110E14]"
                />
              </div>

              {error && (
                <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={saving}
                className="w-full min-h-[44px] rounded-xl bg-[#9D174D] text-white font-bold cursor-pointer"
              >
                {saving ? 'Transfiriendo...' : 'Confirmar Traspaso'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
