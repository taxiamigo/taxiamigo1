import React, { useState } from 'react';
import {
  Smartphone,
  Headphones,
  ShieldCheck,
  AlertTriangle,
  Volume2,
  VolumeX,
  Zap,
  Maximize2,
  Minimize2,
  UserCheck,
  LogOut,
  Database,
  Building2,
  FileDown,
} from 'lucide-react';
import { useTaxi } from '../context/TaxiContext';
import { PWAInstallButton } from './PWAInstallButton';
import { SupabaseConfigModal } from './SupabaseConfigModal';
import { downloadObservaciones3ReportPdf } from '../utils/generateClientReportPdf';

export const NavigationHeader: React.FC = () => {
  const {
    isPilotMode,
    environment,
    setEnvironment,
    isMobileSimulator,
    setIsMobileSimulator,
    currentUser,
    isSupabaseOnline,
    loginAsDriver,
    loginAsOperator,
    loginAsAdmin,
    logout,
    currentDriver,
    activeSOSCount,
    soundEnabled,
    toggleSound,
    simulateIncomingTripForCurrentDriver,
    simulateNewCustomerCall,
    branches,
    activeBranchId,
    setActiveBranchId,
  } = useTaxi();

  const [isSupabaseModalOpen, setIsSupabaseModalOpen] = useState<boolean>(false);

  const isDriver = currentUser?.role === 'driver';
  const isOperator = currentUser?.role === 'operator';
  const isAdmin = currentUser?.role === 'admin' || currentUser?.role === 'superadmin';

  return (
    <header className="sticky top-0 z-40 w-full bg-slate-900/95 backdrop-blur-md border-b border-slate-800 text-slate-100 px-3 py-2">
      <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-2">
        {/* Brand & Identity */}
        <div className="flex items-center gap-3 w-full md:w-auto justify-between md:justify-start">
          <div className="flex items-center gap-2.5 text-left">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-400 to-amber-600 flex items-center justify-center shadow-md shadow-amber-500/20 text-slate-950 font-black text-base border border-amber-300">
              🚖
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-extrabold text-sm tracking-wider text-white">TAXI</span>
                <span className="font-black text-sm tracking-wider text-amber-400">AMIGO</span>
                <span className="text-[10px] uppercase font-bold tracking-widest bg-slate-800 text-amber-400 border border-amber-400/30 px-1.5 py-0.5 rounded">
                  {isDriver ? 'Conductor' : isOperator ? 'Central' : 'Admin'}
                </span>
              </div>
              <p className="text-[10px] text-slate-400 font-medium">
                {isDriver ? 'Cabina Digital PWA en Vivo' : 'Plataforma de Despacho & Control'}
              </p>
            </div>
          </div>

          {/* Quick SOS alert notification badge (Only for Staff) */}
          {(isOperator || isAdmin) && activeSOSCount > 0 && (
            <button
              onClick={() => setEnvironment('sos-monitor')}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-red-600 hover:bg-red-500 text-white text-xs font-black animate-pulse shadow-sos-glow"
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>{activeSOSCount} ALERTA SOS</span>
            </button>
          )}
        </div>

        {/* Role-Restricted Environment Tabs */}
        <div className="flex items-center bg-slate-950/80 p-1 rounded-xl border border-slate-800 text-xs font-semibold overflow-x-auto w-full md:w-auto">
          {!isPilotMode && (
            <button
              onClick={() => setEnvironment('landing')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition shrink-0 ${
                environment === 'landing'
                  ? 'bg-amber-400 text-slate-950 shadow-md font-bold'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800'
              }`}
            >
              <span>🏠 Portal</span>
            </button>
          )}

          {(isDriver || (!isPilotMode && isAdmin)) && (
            <button
              onClick={() => setEnvironment('pwa-driver')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition shrink-0 ${
                environment === 'pwa-driver'
                  ? 'bg-amber-400 text-slate-950 shadow-md font-bold'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span>PWA Conductor</span>
              {currentDriver && (
                <span
                  className={`text-[9px] px-1 rounded font-mono ${
                    environment === 'pwa-driver' ? 'bg-slate-950 text-amber-400' : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  Eco-{currentDriver.eco_number}
                </span>
              )}
            </button>
          )}

          {(isOperator || isAdmin) && (
            <button
              onClick={() => setEnvironment('callcenter')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition shrink-0 ${
                environment === 'callcenter'
                  ? 'bg-amber-400 text-slate-950 shadow-md font-bold'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800'
              }`}
            >
              <Headphones className="w-3.5 h-3.5" />
              <span>Call Center (Despacho)</span>
            </button>
          )}

          {isAdmin && (
            <button
              onClick={() => setEnvironment('admin')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition shrink-0 ${
                environment === 'admin'
                  ? 'bg-amber-400 text-slate-950 shadow-md font-bold'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Administración &amp; Saldo</span>
            </button>
          )}

          {(isOperator || isAdmin) && (
            <button
              onClick={() => setEnvironment('sos-monitor')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition shrink-0 ${
                environment === 'sos-monitor'
                  ? 'bg-red-600 text-white shadow-md font-bold'
                  : 'text-slate-300 hover:text-red-400 hover:bg-slate-800'
              }`}
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>Monitor SOS</span>
              {activeSOSCount > 0 && <span className="w-2 h-2 rounded-full bg-red-500 animate-ping" />}
            </button>
          )}
        </div>

        {/* Right Tools */}
        <div className="flex items-center gap-2 w-full md:w-auto justify-end flex-wrap">
          {/* Quick simulator triggers (ONLY when demo tools explicitly enabled) */}
          {!isPilotMode && (
            <div className="hidden lg:flex items-center gap-1.5 bg-slate-950/60 p-1 rounded-lg border border-slate-800/80">
              <button
                onClick={simulateIncomingTripForCurrentDriver}
                className="flex items-center gap-1 px-2 py-1 rounded bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 text-[11px] font-medium transition"
              >
                <Zap className="w-3 h-3 text-amber-400" />
                <span>Simular Asignación</span>
              </button>
              <button
                onClick={simulateNewCustomerCall}
                className="flex items-center gap-1 px-2 py-1 rounded bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 text-[11px] font-medium transition"
              >
                <Headphones className="w-3 h-3 text-emerald-400" />
                <span>Simular Llamada</span>
              </button>
            </div>
          )}

          {/* Toggle frame size only when non-pilot */}
          {!isPilotMode && environment === 'pwa-driver' && (
            <button
              onClick={() => setIsMobileSimulator(!isMobileSimulator)}
              className="flex items-center gap-1 px-2 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs transition"
            >
              {isMobileSimulator ? (
                <>
                  <Maximize2 className="w-3.5 h-3.5 text-amber-400" />
                  <span className="hidden sm:inline">Pantalla Completa</span>
                </>
              ) : (
                <>
                  <Minimize2 className="w-3.5 h-3.5 text-amber-400" />
                  <span className="hidden sm:inline">Marco Móvil (400px)</span>
                </>
              )}
            </button>
          )}

          {/* PDF Report (Staff only) */}
          {(isOperator || isAdmin) && (
            <button
              onClick={downloadObservaciones3ReportPdf}
              title="Descargar Reporte de Ajustes y Plan de Verificación en PDF"
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold transition bg-amber-400 hover:bg-amber-300 text-slate-950 shadow-sm shrink-0 cursor-pointer"
            >
              <FileDown className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Reporte PDF</span>
            </button>
          )}

          {/* Supabase Auth & Cloud Button (Admin only) */}
          {isAdmin && (
            <button
              onClick={() => setIsSupabaseModalOpen(true)}
              title="Configurar Supabase Auth y Base de Datos en la Nube"
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-bold transition border ${
                isSupabaseOnline
                  ? 'bg-emerald-950/60 hover:bg-emerald-900/80 text-emerald-400 border-emerald-800/80'
                  : 'bg-amber-950/60 hover:bg-amber-900/80 text-amber-400 border-amber-800/80 animate-pulse'
              }`}
            >
              <Database className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Supabase</span>
              <span className={`w-2 h-2 rounded-full ${isSupabaseOnline ? 'bg-emerald-400' : 'bg-amber-400'}`} />
            </button>
          )}

          {/* Sound Toggle */}
          <button
            onClick={toggleSound}
            title={soundEnabled ? 'Silenciar sonidos de alerta' : 'Activar sonidos de alerta'}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition"
          >
            {soundEnabled ? <Volume2 className="w-4 h-4 text-emerald-400" /> : <VolumeX className="w-4 h-4 text-slate-500" />}
          </button>

          {/* Branch Selector (Staff only) */}
          {(isOperator || isAdmin) && (
            <div className="flex items-center gap-1.5 bg-slate-950/90 px-2.5 py-1.5 rounded-lg border border-amber-500/40 text-xs shadow">
              <Building2 className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <select
                value={activeBranchId}
                onChange={e => setActiveBranchId(e.target.value)}
                className="bg-transparent text-[11px] text-amber-400 font-bold focus:outline-none cursor-pointer"
                title="Filtrar por sucursal activa o ver todas bajo el Perfil Maestro"
              >
                <option value="all" className="bg-slate-900 text-white">
                  🌐 Todas (Perfil Maestro)
                </option>
                {branches.map(b => (
                  <option key={b.id} value={b.id} className="bg-slate-900 text-white">
                    📍 {b.name} ({b.code})
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* PWA Install Button */}
          <PWAInstallButton variant="header" />

          {/* User Info + Logout (No quick role impersonation in Pilot Mode) */}
          <div className="relative group">
            <button className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200">
              <UserCheck className="w-3.5 h-3.5 text-amber-400" />
              <span className="max-w-[100px] truncate">{currentUser?.name?.split(' ')[0] || 'Usuario'}</span>
            </button>
            <div className="absolute right-0 mt-1 w-56 bg-slate-900 border border-slate-800 rounded-xl shadow-2xl p-2 hidden group-hover:block z-50">
              <div className="px-2 py-1.5 border-b border-slate-800 mb-1 text-[11px]">
                <p className="font-bold text-white truncate">{currentUser?.name}</p>
                <p className="text-slate-400 capitalize">
                  {currentUser?.role}
                  {currentUser?.eco_number ? ` · Eco-${currentUser.eco_number}` : ''}
                </p>
              </div>
              {!isPilotMode && (
                <>
                  <button
                    onClick={() => loginAsDriver('10153', '1234')}
                    className="w-full text-left px-2 py-1.5 rounded text-xs hover:bg-slate-800 text-amber-300 font-semibold flex items-center justify-between"
                  >
                    <span>Luis Alan (Eco 10153)</span>
                  </button>
                  <button
                    onClick={() => loginAsDriver('14', '1234')}
                    className="w-full text-left px-2 py-1.5 rounded text-xs hover:bg-slate-800 text-slate-300"
                  >
                    Conductor (Eco 14)
                  </button>
                  <button
                    onClick={() => loginAsOperator('op-01')}
                    className="w-full text-left px-2 py-1.5 rounded text-xs hover:bg-slate-800 text-slate-300"
                  >
                    Operador Call Center
                  </button>
                  <button
                    onClick={loginAsAdmin}
                    className="w-full text-left px-2 py-1.5 rounded text-xs hover:bg-slate-800 text-slate-300"
                  >
                    Administrador General
                  </button>
                </>
              )}
              <div className={!isPilotMode ? 'border-t border-slate-800 mt-1 pt-1' : ''}>
                <button
                  onClick={logout}
                  className="w-full text-left px-2 py-1.5 rounded text-xs text-red-400 hover:bg-red-500/10 flex items-center gap-1.5 font-semibold"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Cerrar Sesión</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
      <div className="taxi-checker-band-sm mt-1.5 -mx-3" />

      {isAdmin && (
        <SupabaseConfigModal isOpen={isSupabaseModalOpen} onClose={() => setIsSupabaseModalOpen(false)} />
      )}
    </header>
  );
};
