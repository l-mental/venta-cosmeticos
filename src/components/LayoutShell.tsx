import React, { useState } from 'react';
import {
  Activity,
  ArrowLeftRight,
  ChevronDown,
  ChevronRight,
  Download,
  FileText,
  History,
  LayoutGrid,
  LogOut,
  Menu,
  Moon,
  Package,
  Receipt,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Sun,
  TrendingUp,
  Truck,
  Users,
  X,
} from 'lucide-react';
import type { NavSection, Role, UserAccount } from '../types/cosmetics';

interface LayoutShellProps {
  user: UserAccount;
  effectiveRole: Role;
  isSimulatingEmployee: boolean;
  onToggleRolePreview: () => void;
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  darkMode: boolean;
  onToggleDark: () => void;
  onExportCsv: () => void;
  onLogout: () => void;
  children: React.ReactNode;
}

interface NavItem {
  id: NavSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  adminOnly?: boolean;
}

export function LayoutShell({
  user,
  effectiveRole,
  isSimulatingEmployee,
  onToggleRolePreview,
  activeSection,
  onSelectSection,
  darkMode,
  onToggleDark,
  onExportCsv,
  onLogout,
  children,
}: LayoutShellProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [warehouseOpen, setWarehouseOpen] = useState(true);

  const isAdminView = effectiveRole === 'admin';

  const topItems: NavItem[] = [
    { id: 'dashboard', label: 'TABLERO PRINCIPAL', icon: LayoutGrid },
    { id: 'pos', label: 'POS MOSTRADOR', icon: ShoppingBag },
    { id: 'quotes', label: 'COTIZACIONES PDF', icon: FileText },
    { id: 'purchases', label: 'COMPRAS PROVEEDORES', icon: Truck, adminOnly: true },
  ];

  const warehouseChildren: NavItem[] = [
    { id: 'catalog', label: 'Catálogo Cosméticos', icon: Package },
    { id: 'kardex', label: 'Kardex y Traspasos', icon: ArrowLeftRight },
  ];

  const bottomItems: NavItem[] = [
    { id: 'sales', label: 'HISTORIAL VENTAS', icon: Receipt },
    { id: 'finance', label: 'FINANZAS Y REPORTES', icon: TrendingUp, adminOnly: true },
    { id: 'clients', label: 'CLIENTES Y SALONES', icon: Users },
    { id: 'staff', label: 'EQUIPO / STAFF', icon: ShieldCheck, adminOnly: true },
    { id: 'audit', label: 'SEGURIDAD / AUD.', icon: Activity, adminOnly: true },
  ];

  const visibleTop = topItems.filter((item) => !item.adminOnly || isAdminView);
  const visibleBottom = bottomItems.filter((item) => !item.adminOnly || isAdminView);

  const todayFormatted = new Intl.DateTimeFormat('es-ES', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(new Date());

  const handleNavigate = (section: NavSection) => {
    onSelectSection(section);
    setMobileMenuOpen(false);
  };

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full bg-white dark:bg-[#1A151F] border-r border-[#EAE6EE] dark:border-[#2C2434]">
      {/* Brand Logo Zone */}
      <div className="px-5 py-5 flex items-center justify-between border-b border-[#EAE6EE] dark:border-[#2C2434]">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-[#9D174D] text-white flex items-center justify-center shrink-0">
            <Sparkles className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="font-display text-lg font-bold tracking-tight text-[#1B141E] dark:text-white leading-tight truncate">
              MAISON VELOUR
            </p>
            <p className="text-[10px] font-semibold tracking-[0.14em] uppercase text-[#9D174D] dark:text-rose-400 truncate">
              PRO COSMÉTICA
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#5E5466] dark:text-[#A99EB4] cursor-pointer"
          aria-label="Cerrar menú"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {visibleTop.map((item) => {
          const Icon = item.icon;
          const active = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavigate(item.id)}
              className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl text-left flex items-center justify-between gap-2.5 text-xs font-semibold tracking-wide transition-colors cursor-pointer ${
                active
                  ? 'bg-[#FDF2F7] dark:bg-[#9D174D]/20 text-[#9D174D] dark:text-rose-300'
                  : 'text-[#5E5466] dark:text-[#A99EB4] hover:bg-[#F4F0F6] dark:hover:bg-[#231C2A] hover:text-[#1B141E] dark:hover:text-white'
              }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate whitespace-nowrap">{item.label}</span>
              </span>
              {active && <ChevronRight className="w-3.5 h-3.5 shrink-0" />}
            </button>
          );
        })}

        {/* Collapsible Almacén y Stock */}
        <div className="pt-1">
          <button
            type="button"
            onClick={() => setWarehouseOpen(!warehouseOpen)}
            className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl text-left flex items-center justify-between gap-2 text-xs font-semibold tracking-wide transition-colors cursor-pointer ${
              activeSection === 'catalog' || activeSection === 'kardex'
                ? 'text-[#1B141E] dark:text-white bg-[#F4F0F6] dark:bg-[#231C2A]'
                : 'text-[#5E5466] dark:text-[#A99EB4] hover:bg-[#F4F0F6] dark:hover:bg-[#231C2A]'
            }`}
          >
            <span className="flex items-center gap-3 min-w-0">
              <Package className="w-4 h-4 shrink-0" />
              <span className="truncate whitespace-nowrap">ALMACÉN Y STOCK</span>
            </span>
            <ChevronDown
              className={`w-3.5 h-3.5 shrink-0 transition-transform ${warehouseOpen ? 'rotate-180' : ''}`}
            />
          </button>

          {warehouseOpen && (
            <div className="mt-1 ml-4 pl-3 border-l border-[#EAE6EE] dark:border-[#2C2434] space-y-1">
              {warehouseChildren.map((sub) => {
                const SubIcon = sub.icon;
                const active = activeSection === sub.id;
                return (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => handleNavigate(sub.id)}
                    className={`w-full min-h-[40px] px-3 py-2 rounded-lg text-left flex items-center gap-2.5 text-xs font-medium transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#FDF2F7] dark:bg-[#9D174D]/20 text-[#9D174D] dark:text-rose-300 font-semibold'
                        : 'text-[#5E5466] dark:text-[#A99EB4] hover:text-[#1B141E] dark:hover:text-white'
                    }`}
                  >
                    <SubIcon className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate whitespace-nowrap">{sub.label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {visibleBottom.map((item) => {
          const Icon = item.icon;
          const active = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavigate(item.id)}
              className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl text-left flex items-center justify-between gap-2.5 text-xs font-semibold tracking-wide transition-colors cursor-pointer ${
                active
                  ? 'bg-[#FDF2F7] dark:bg-[#9D174D]/20 text-[#9D174D] dark:text-rose-300'
                  : 'text-[#5E5466] dark:text-[#A99EB4] hover:bg-[#F4F0F6] dark:hover:bg-[#231C2A] hover:text-[#1B141E] dark:hover:text-white'
              }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate whitespace-nowrap">{item.label}</span>
              </span>
              {active && <ChevronRight className="w-3.5 h-3.5 shrink-0" />}
            </button>
          );
        })}
      </nav>

      {/* User & Role Footer Card */}
      <div className="p-3.5 border-t border-[#EAE6EE] dark:border-[#2C2434] space-y-2.5">
        <div className="p-3 rounded-xl bg-[#FAF9FB] dark:bg-[#110E14] border border-[#EAE6EE] dark:border-[#2C2434] flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-[#FDF2F7] dark:bg-[#9D174D]/30 text-[#9D174D] dark:text-rose-300 font-bold text-sm flex items-center justify-center shrink-0">
            {user.name.slice(0, 1).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold text-[#1B141E] dark:text-white truncate uppercase">
              {user.name}
            </p>
            <p className="text-[11px] text-[#5E5466] dark:text-[#A99EB4] truncate">
              {isSimulatingEmployee
                ? 'Vista Previa: Empleado'
                : effectiveRole === 'admin'
                  ? 'Administrador Principal'
                  : `Asesora · ${user.branch}`}
            </p>
          </div>
        </div>

        {user.role === 'admin' && (
          <button
            type="button"
            onClick={onToggleRolePreview}
            className="w-full min-h-[40px] px-3 py-2 rounded-lg border border-[#EAE6EE] dark:border-[#2C2434] text-xs font-semibold text-[#5E5466] dark:text-[#A99EB4] hover:text-[#9D174D] dark:hover:text-rose-300 hover:border-[#9D174D]/40 transition-colors cursor-pointer whitespace-nowrap"
          >
            {isSimulatingEmployee ? 'Volver a Vista Admin' : 'Simular Vista Empleado'}
          </button>
        )}

        <button
          type="button"
          onClick={onLogout}
          className="w-full min-h-[40px] px-3 py-2 rounded-lg text-xs font-semibold text-red-600 dark:text-rose-400 hover:bg-red-50 dark:hover:bg-red-950/30 flex items-center justify-center gap-2 transition-colors cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          DESCONECTAR
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#FAF9FB] dark:bg-[#110E14] text-[#1B141E] dark:text-[#F7F4F9] flex">
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative w-72 max-w-[85vw] h-full z-10">{renderSidebarContent()}</div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Utility Header */}
        <header className="sticky top-0 z-30 h-14 lg:h-16 px-4 sm:px-6 lg:px-8 bg-white/95 dark:bg-[#1A151F]/95 backdrop-blur-md border-b border-[#EAE6EE] dark:border-[#2C2434] flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden min-h-[44px] min-w-[44px] -ml-2 flex items-center justify-center rounded-lg text-[#1B141E] dark:text-white cursor-pointer"
              aria-label="Abrir navegación"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 min-w-0 text-xs tracking-wide">
              <span className="font-bold text-[#9D174D] dark:text-rose-400 whitespace-nowrap">
                MAISON VELOUR S.R.L.
              </span>
              <span className="hidden sm:inline text-[#5E5466] dark:text-[#A99EB4]" aria-hidden="true">
                ·
              </span>
              <span className="hidden sm:inline font-medium text-[#5E5466] dark:text-[#A99EB4] truncate uppercase">
                Cosmética Profesional & Dermocuidado
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <div className="hidden md:block text-right pr-2 border-r border-[#EAE6EE] dark:border-[#2C2434]">
              <p className="text-xs font-semibold capitalize text-[#1B141E] dark:text-white whitespace-nowrap">
                {todayFormatted}
              </p>
              <p className="text-[10px] tracking-wider uppercase text-[#5E5466] dark:text-[#A99EB4] whitespace-nowrap">
                {user.branch}
              </p>
            </div>

            {isAdminView && (
              <button
                type="button"
                onClick={onExportCsv}
                className="hidden sm:inline-flex min-h-[38px] px-3.5 py-1.5 rounded-lg border border-[#EAE6EE] dark:border-[#2C2434] bg-[#FAF9FB] dark:bg-[#110E14] hover:border-[#9D174D]/40 text-xs font-semibold text-[#9D174D] dark:text-rose-300 items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                REPORTE (.CSV)
              </button>
            )}

            <button
              type="button"
              onClick={onToggleDark}
              className="min-h-[40px] min-w-[40px] sm:min-h-[38px] sm:px-3.5 rounded-lg border border-[#EAE6EE] dark:border-[#2C2434] bg-[#FAF9FB] dark:bg-[#110E14] hover:bg-[#F4F0F6] dark:hover:bg-[#231C2A] text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              aria-label="Cambiar modo claro u oscuro"
            >
              {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
              <span className="hidden sm:inline">{darkMode ? 'CLARO' : 'NOCTURNO'}</span>
            </button>
          </div>
        </header>

        {/* Scrollable Workspace Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 pb-24 lg:pb-10 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Thumb-Zone Navigation Bar (strictly <= 15% viewport height) */}
      <nav
        aria-label="Navegación rápida móvil"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-white/95 dark:bg-[#1A151F]/95 backdrop-blur-md border-t border-[#EAE6EE] dark:border-[#2C2434] grid grid-cols-4 items-center px-1 no-print"
      >
        <button
          type="button"
          onClick={() => handleNavigate('dashboard')}
          className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold cursor-pointer ${
            activeSection === 'dashboard'
              ? 'text-[#9D174D] dark:text-rose-400'
              : 'text-[#5E5466] dark:text-[#A99EB4]'
          }`}
        >
          <LayoutGrid className="w-5 h-5" />
          <span>Tablero</span>
        </button>
        <button
          type="button"
          onClick={() => handleNavigate('pos')}
          className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold cursor-pointer ${
            activeSection === 'pos'
              ? 'text-[#9D174D] dark:text-rose-400'
              : 'text-[#5E5466] dark:text-[#A99EB4]'
          }`}
        >
          <ShoppingBag className="w-5 h-5" />
          <span>POS Venta</span>
        </button>
        <button
          type="button"
          onClick={() => handleNavigate('catalog')}
          className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold cursor-pointer ${
            activeSection === 'catalog'
              ? 'text-[#9D174D] dark:text-rose-400'
              : 'text-[#5E5466] dark:text-[#A99EB4]'
          }`}
        >
          <Package className="w-5 h-5" />
          <span>Catálogo</span>
        </button>
        <button
          type="button"
          onClick={() => handleNavigate('sales')}
          className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold cursor-pointer ${
            activeSection === 'sales'
              ? 'text-[#9D174D] dark:text-rose-400'
              : 'text-[#5E5466] dark:text-[#A99EB4]'
          }`}
        >
          <History className="w-5 h-5" />
          <span>Ventas</span>
        </button>
      </nav>
    </div>
  );
}
