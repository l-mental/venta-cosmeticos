import React, { useCallback, useEffect, useState } from 'react';
import { AdminModulesView } from './components/AdminModulesView';
import { AuthGate } from './components/AuthGate';
import { CatalogAndKardexView } from './components/CatalogAndKardexView';
import { DashboardView } from './components/DashboardView';
import { LayoutShell } from './components/LayoutShell';
import { PosView } from './components/PosView';
import { QuotesAndSalesView } from './components/QuotesAndSalesView';
import { WhatsappModal, type WhatsappModalPayload } from './components/WhatsappModal';
import { api, setAuthToken, type WorkspaceResponse } from './lib/api';
import type { NavSection, Quote, Role, UserAccount } from './types/cosmetics';

export default function App() {
  const [darkMode, setDarkMode] = useState(false);
  const [bootChecking, setBootChecking] = useState(true);
  const [needsBootstrap, setNeedsBootstrap] = useState(false);
  const [user, setUser] = useState<UserAccount | null>(null);
  const [simulateEmployee, setSimulateEmployee] = useState(false);

  const [workspace, setWorkspace] = useState<WorkspaceResponse | null>(null);
  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [catalogBrandFilter, setCatalogBrandFilter] = useState('');
  const [transferModalOpen, setTransferModalOpen] = useState(false);
  const [quotePreviewFromPos, setQuotePreviewFromPos] = useState<Quote | null>(null);
  const [whatsappPayload, setWhatsappPayload] = useState<WhatsappModalPayload | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [darkMode]);

  useEffect(() => {
    let mounted = true;
    api
      .getAuthStatus()
      .then((res) => {
        if (!mounted) return;
        setNeedsBootstrap(res.needsBootstrap);
      })
      .catch(() => {
        if (!mounted) return;
        setNeedsBootstrap(false);
      })
      .finally(() => {
        if (mounted) setBootChecking(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const refreshWorkspace = useCallback(async () => {
    const data = await api.getWorkspace();
    setWorkspace(data);
    setUser(data.user);
  }, []);

  const handleAuthenticated = async (authedUser: UserAccount) => {
    setUser(authedUser);
    setNeedsBootstrap(false);
    setSimulateEmployee(false);
    setActiveSection('dashboard');
    await refreshWorkspace();
  };

  const handleLogout = () => {
    setAuthToken(null);
    setUser(null);
    setWorkspace(null);
    setSimulateEmployee(false);
    setWhatsappPayload(null);
    setActiveSection('dashboard');
  };

  const effectiveRole: Role =
    user?.role === 'admin' && !simulateEmployee ? 'admin' : 'employee';

  const handleSelectSection = (sec: NavSection) => {
    if (
      effectiveRole === 'employee' &&
      (sec === 'purchases' || sec === 'finance' || sec === 'staff' || sec === 'audit')
    ) {
      setActiveSection('dashboard');
      return;
    }
    setActiveSection(sec);
  };

  const handleToggleRolePreview = () => {
    const nextSim = !simulateEmployee;
    setSimulateEmployee(nextSim);
    if (
      nextSim &&
      (activeSection === 'purchases' ||
        activeSection === 'finance' ||
        activeSection === 'staff' ||
        activeSection === 'audit')
    ) {
      setActiveSection('dashboard');
    }
  };

  if (bootChecking) {
    return (
      <div className="min-h-screen bg-[#FAF9FB] dark:bg-[#110E14] flex items-center justify-center text-sm text-[#5E5466] dark:text-[#A99EB4]">
        Iniciando Maison Velour...
      </div>
    );
  }

  if (!user || !workspace) {
    return (
      <AuthGate
        needsBootstrap={needsBootstrap}
        darkMode={darkMode}
        onToggleDark={() => setDarkMode(!darkMode)}
        onAuthenticated={handleAuthenticated}
      />
    );
  }

  return (
    <>
      <LayoutShell
        user={user}
        effectiveRole={effectiveRole}
        isSimulatingEmployee={simulateEmployee}
        onToggleRolePreview={handleToggleRolePreview}
        activeSection={activeSection}
        onSelectSection={handleSelectSection}
        darkMode={darkMode}
        onToggleDark={() => setDarkMode(!darkMode)}
        onExportCsv={() => api.downloadCsvReport()}
        onLogout={handleLogout}
      >
        {activeSection === 'dashboard' && (
          <DashboardView
            user={user}
            effectiveRole={effectiveRole}
            products={workspace.products}
            sales={workspace.sales}
            onNavigate={handleSelectSection}
            onSelectBrandInCatalog={(brand) => {
              setCatalogBrandFilter(brand);
              setActiveSection('catalog');
            }}
            onOpenTransferModal={() => {
              setActiveSection('kardex');
              setTransferModalOpen(true);
            }}
          />
        )}

        {activeSection === 'pos' && (
          <PosView
            user={user}
            effectiveRole={effectiveRole}
            products={workspace.products}
            clients={workspace.clients}
            onRefreshWorkspace={refreshWorkspace}
            onQuoteCreated={(quote) => {
              setQuotePreviewFromPos(quote);
              setActiveSection('quotes');
            }}
            onOpenWhatsapp={setWhatsappPayload}
          />
        )}

        {(activeSection === 'catalog' || activeSection === 'kardex') && (
          <CatalogAndKardexView
            mode={activeSection}
            effectiveRole={effectiveRole}
            products={workspace.products}
            kardex={workspace.kardex}
            initialBrandFilter={catalogBrandFilter}
            onClearBrandFilter={() => setCatalogBrandFilter('')}
            onRefreshWorkspace={refreshWorkspace}
            transferModalOpen={transferModalOpen}
            onSetTransferModalOpen={setTransferModalOpen}
          />
        )}

        {(activeSection === 'quotes' || activeSection === 'sales') && (
          <QuotesAndSalesView
            mode={activeSection}
            effectiveRole={effectiveRole}
            quotes={workspace.quotes}
            sales={workspace.sales}
            clients={workspace.clients}
            selectedQuoteToPreview={quotePreviewFromPos}
            onClearSelectedQuote={() => setQuotePreviewFromPos(null)}
            onRefreshWorkspace={refreshWorkspace}
            onOpenWhatsapp={setWhatsappPayload}
          />
        )}

        {(activeSection === 'purchases' ||
          activeSection === 'finance' ||
          activeSection === 'clients' ||
          activeSection === 'staff' ||
          activeSection === 'audit') && (
          <AdminModulesView
            mode={activeSection}
            effectiveRole={effectiveRole}
            products={workspace.products}
            sales={workspace.sales}
            purchases={workspace.purchases}
            clients={workspace.clients}
            staff={workspace.staff}
            audit={workspace.audit}
            onRefreshWorkspace={refreshWorkspace}
            onExportCsv={() => api.downloadCsvReport()}
            onOpenWhatsapp={setWhatsappPayload}
          />
        )}
      </LayoutShell>

      {whatsappPayload && (
        <WhatsappModal
          payload={whatsappPayload}
          products={workspace.products}
          effectiveRole={effectiveRole}
          maxDiscountAllowed={user.maxDiscountPct}
          onClose={() => setWhatsappPayload(null)}
        />
      )}
    </>
  );
}
