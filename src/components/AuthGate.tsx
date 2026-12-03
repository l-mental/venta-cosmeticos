import React, { useState } from 'react';
import { Eye, EyeOff, Lock, Moon, ShieldCheck, Sparkles, Sun, UserCheck } from 'lucide-react';
import { api, setAuthToken } from '../lib/api';
import type { UserAccount } from '../types/cosmetics';

interface AuthGateProps {
  needsBootstrap: boolean;
  darkMode: boolean;
  onToggleDark: () => void;
  onAuthenticated: (user: UserAccount) => void;
}

export function AuthGate({
  needsBootstrap,
  darkMode,
  onToggleDark,
  onAuthenticated,
}: AuthGateProps) {
  const [adminName, setAdminName] = useState('');
  const [adminUsername, setAdminUsername] = useState('admin');
  const [adminPassword, setAdminPassword] = useState('');
  const [createEmployee, setCreateEmployee] = useState(true);
  const [employeeName, setEmployeeName] = useState('Sofía Vargas');
  const [employeeUsername, setEmployeeUsername] = useState('asesora');
  const [employeePassword, setEmployeePassword] = useState('');

  const [loginUser, setLoginUser] = useState('');
  const [loginPass, setLoginPass] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [imgError, setImgError] = useState(false);

  async function handleBootstrap(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await api.bootstrapAdmin({
        adminName,
        adminUsername,
        adminPassword,
        createEmployee,
        employeeName,
        employeeUsername,
        employeePassword,
      });
      setAuthToken(res.token);
      onAuthenticated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo inicializar el sistema.');
    } finally {
      setLoading(false);
    }
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await api.login(loginUser, loginPass);
      setAuthToken(res.token);
      onAuthenticated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Credenciales inválidas.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#FAF9FB] dark:bg-[#110E14] text-[#1B141E] dark:text-[#F7F4F9] flex flex-col lg:flex-row">
      {/* Editorial Beauty Left Showcase */}
      <div className="relative lg:w-[48%] xl:w-[50%] bg-[#1B141E] text-white flex flex-col justify-between p-6 sm:p-10 lg:p-14 overflow-hidden min-h-[260px] lg:min-h-screen">
        {!imgError && (
          <img
            src="/src/assets/images/cosmetic_serum_glow_1796262489285.jpg"
            alt="Colección botánica y dermocuidado Maison Velour"
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="absolute inset-0 w-full h-full object-cover opacity-45"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#110E14] via-[#1B141E]/65 to-[#1B141E]/40" />

        <div className="relative z-10 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#9D174D] flex items-center justify-center text-white shadow-sm">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <span className="font-display text-2xl font-semibold tracking-tight block leading-none">
                Maison Velour
              </span>
              <span className="text-[11px] tracking-[0.18em] uppercase text-rose-200/80">
                Cosmética & Dermocuidado
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onToggleDark}
            className="min-h-[44px] min-w-[44px] px-3 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-medium flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            <span className="hidden sm:inline">{darkMode ? 'Claro' : 'Nocturno'}</span>
          </button>
        </div>

        <div className="relative z-10 mt-8 lg:mt-0 max-w-lg">
          <p className="text-xs tracking-[0.2em] uppercase text-rose-200/90 mb-3">
            Control Comercial Multi-Rol
          </p>
          <h1 className="font-display text-3xl sm:text-5xl font-semibold leading-[1.08] text-balance mb-4">
            Gestión integral de ventas, tonos y sucursales cosméticas.
          </h1>
          <p className="text-sm sm:text-base text-white/80 leading-relaxed">
            Operación unificada para mostrador retail, ventas mayoristas a salones, reservas con seña, cotizaciones PDF y control estricto entre Administradores y Empleados.
          </p>
        </div>

        <div className="relative z-10 hidden lg:flex items-center gap-6 pt-8 border-t border-white/15 text-xs text-white/75">
          <span className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-rose-300" />
            Permisos por rol en servidor
          </span>
          <span aria-hidden="true">·</span>
          <span className="flex items-center gap-2">
            <UserCheck className="w-4 h-4 text-rose-300" />
            POS móvil y escritorio
          </span>
        </div>
      </div>

      {/* Right Authentication Form */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-10 lg:p-14">
        <div className="w-full max-w-md">
          {needsBootstrap ? (
            <div>
              <p className="text-xs font-semibold tracking-[0.14em] uppercase text-[#9D174D] dark:text-rose-400 mb-2">
                Configuración Inicial
              </p>
              <h2 className="font-display text-3xl font-semibold mb-2">
                Crea tu acceso Administrador
              </h2>
              <p className="text-sm text-[#5E5466] dark:text-[#A99EB4] mb-6">
                Define la contraseña del Administrador Principal y, si deseas probar ambos roles de inmediato, habilita también una cuenta de Empleada.
              </p>

              <form onSubmit={handleBootstrap} className="space-y-4">
                <div className="p-4 rounded-xl bg-white dark:bg-[#1A151F] border border-[#EAE6EE] dark:border-[#2C2434] space-y-3">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#5E5466] dark:text-[#A99EB4]">
                    1. Cuenta Administrador (Control Total)
                  </p>
                  <div>
                    <label className="block text-xs font-medium mb-1">Nombre completo</label>
                    <input
                      type="text"
                      required
                      value={adminName}
                      onChange={(e) => setAdminName(e.target.value)}
                      placeholder="Ej. Carolina Durán"
                      className="w-full min-h-[44px] px-3 rounded-lg border border-[#EAE6EE] dark:border-[#2C2434] bg-[#FAF9FB] dark:bg-[#110E14] text-sm focus:outline-none focus:ring-2 focus:ring-[#9D174D]"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium mb-1">Usuario</label>
                      <input
                        type="text"
                        required
                        value={adminUsername}
                        onChange={(e) => setAdminUsername(e.target.value)}
                        placeholder="admin"
                        className="w-full min-h-[44px] px-3 rounded-lg border border-[#EAE6EE] dark:border-[#2C2434] bg-[#FAF9FB] dark:bg-[#110E14] text-sm focus:outline-none focus:ring-2 focus:ring-[#9D174D]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">Contraseña (mín. 6)</label>
                      <input
                        type={showPass ? 'text' : 'password'}
                        required
                        minLength={6}
                        value={adminPassword}
                        onChange={(e) => setAdminPassword(e.target.value)}
                        placeholder="••••••"
                        className="w-full min-h-[44px] px-3 rounded-lg border border-[#EAE6EE] dark:border-[#2C2434] bg-[#FAF9FB] dark:bg-[#110E14] text-sm focus:outline-none focus:ring-2 focus:ring-[#9D174D]"
                      />
                    </div>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-white dark:bg-[#1A151F] border border-[#EAE6EE] dark:border-[#2C2434] space-y-3">
                  <label className="flex items-center justify-between gap-3 cursor-pointer">
                    <span className="text-xs font-semibold uppercase tracking-wider text-[#5E5466] dark:text-[#A99EB4]">
                      2. Crear también cuenta Empleada inicial
                    </span>
                    <input
                      type="checkbox"
                      checked={createEmployee}
                      onChange={(e) => setCreateEmployee(e.target.checked)}
                      className="w-4 h-4 accent-[#9D174D]"
                    />
                  </label>
                  {createEmployee && (
                    <>
                      <div>
                        <label className="block text-xs font-medium mb-1">Nombre asesora</label>
                        <input
                          type="text"
                          required
                          value={employeeName}
                          onChange={(e) => setEmployeeName(e.target.value)}
                          className="w-full min-h-[44px] px-3 rounded-lg border border-[#EAE6EE] dark:border-[#2C2434] bg-[#FAF9FB] dark:bg-[#110E14] text-sm focus:outline-none focus:ring-2 focus:ring-[#9D174D]"
                        />
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-medium mb-1">Usuario empleado</label>
                          <input
                            type="text"
                            required
                            value={employeeUsername}
                            onChange={(e) => setEmployeeUsername(e.target.value)}
                            className="w-full min-h-[44px] px-3 rounded-lg border border-[#EAE6EE] dark:border-[#2C2434] bg-[#FAF9FB] dark:bg-[#110E14] text-sm focus:outline-none focus:ring-2 focus:ring-[#9D174D]"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium mb-1">Clave / PIN (mín. 4)</label>
                          <input
                            type={showPass ? 'text' : 'password'}
                            required
                            minLength={4}
                            value={employeePassword}
                            onChange={(e) => setEmployeePassword(e.target.value)}
                            placeholder="••••"
                            className="w-full min-h-[44px] px-3 rounded-lg border border-[#EAE6EE] dark:border-[#2C2434] bg-[#FAF9FB] dark:bg-[#110E14] text-sm focus:outline-none focus:ring-2 focus:ring-[#9D174D]"
                          />
                        </div>
                      </div>
                    </>
                  )}
                </div>

                <label className="flex items-center gap-2 text-xs text-[#5E5466] dark:text-[#A99EB4] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showPass}
                    onChange={(e) => setShowPass(e.target.checked)}
                    className="accent-[#9D174D]"
                  />
                  Mostrar contraseñas mientras escribo
                </label>

                {error && (
                  <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#9D174D] hover:bg-[#831843] disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
                >
                  {loading ? 'Configurando espacio...' : 'Inicializar Sistema y Entrar'}
                </button>
              </form>
            </div>
          ) : (
            <div>
              <p className="text-xs font-semibold tracking-[0.14em] uppercase text-[#9D174D] dark:text-rose-400 mb-2">
                Acceso al Sistema
              </p>
              <h2 className="font-display text-3xl font-semibold mb-2">
                Iniciar sesión por rol
              </h2>
              <p className="text-sm text-[#5E5466] dark:text-[#A99EB4] mb-6">
                Ingresa con tu usuario de Administrador o Empleado para cargar tus permisos correspondientes.
              </p>

              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium mb-1.5">Usuario</label>
                  <input
                    type="text"
                    required
                    autoComplete="username"
                    value={loginUser}
                    onChange={(e) => setLoginUser(e.target.value)}
                    placeholder="admin o nombre de usuario"
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-[#EAE6EE] dark:border-[#2C2434] bg-white dark:bg-[#1A151F] text-sm focus:outline-none focus:ring-2 focus:ring-[#9D174D]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium mb-1.5">Contraseña o PIN</label>
                  <div className="relative">
                    <input
                      type={showPass ? 'text' : 'password'}
                      required
                      autoComplete="current-password"
                      value={loginPass}
                      onChange={(e) => setLoginPass(e.target.value)}
                      placeholder="Ingresa tu contraseña"
                      className="w-full min-h-[44px] pl-3.5 pr-11 rounded-xl border border-[#EAE6EE] dark:border-[#2C2434] bg-white dark:bg-[#1A151F] text-sm focus:outline-none focus:ring-2 focus:ring-[#9D174D]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPass(!showPass)}
                      className="absolute right-1 top-1 min-h-[36px] min-w-[36px] flex items-center justify-center text-[#5E5466] dark:text-[#A99EB4] hover:text-[#1B141E] dark:hover:text-white cursor-pointer"
                      aria-label="Mostrar u ocultar contraseña"
                    >
                      {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {error && (
                  <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#9D174D] hover:bg-[#831843] disabled:opacity-60 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Lock className="w-4 h-4" />
                  {loading ? 'Verificando acceso...' : 'Entrar al Sistema'}
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
