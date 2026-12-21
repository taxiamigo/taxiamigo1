import React from 'react';
import { 
  X, 
  Calendar, 
  Mail, 
  History, 
  KeyRound, 
  LogOut, 
  ShieldCheck, 
  Clock, 
  Star, 
  Car, 
  Camera, 
  AlertTriangle,
  ChevronRight,
  TrendingUp,
  FileCheck2
} from 'lucide-react';
import { useTaxi } from '../../context/TaxiContext';
import { PWAInstallButton } from '../../components/PWAInstallButton';

interface PwaDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenScheduled: () => void;
  onOpenMessages: () => void;
  onOpenHistory: () => void;
  onOpenPasswordModal: () => void;
  onOpenCamera: () => void;
  onOpenAuth: () => void;
}

export const PwaDrawer: React.FC<PwaDrawerProps> = ({
  isOpen,
  onClose,
  onOpenScheduled,
  onOpenMessages,
  onOpenHistory,
  onOpenPasswordModal,
  onOpenCamera,
  onOpenAuth,
}) => {
  const { isPilotMode, currentDriver, logout, messages, services } = useTaxi();

  if (!isOpen) return null;

  const unreadCount = messages.filter(m => !m.is_read).length;
  const scheduledCount = services.filter(s => s.status === 'agendado').length;

  return (
    <div className="absolute inset-0 z-50 flex justify-start bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div 
        className="w-[85%] max-w-[320px] h-full bg-slate-950 border-r border-slate-800 flex flex-col justify-between overflow-y-auto animate-in slide-in-from-left duration-300 shadow-2xl"
      >
        {/* Top Profile Header */}
        <div className="p-4 bg-slate-900 border-b border-slate-800 relative">
          <button
            onClick={onClose}
            className="absolute top-3 right-3 p-2 rounded-xl bg-slate-800 text-slate-400 hover:text-white"
            aria-label="Cerrar menú"
          >
            <X className="w-5 h-5" />
          </button>

          {/* Logo Brand in Drawer */}
          <div className="flex items-center gap-2 mb-3">
            <div className="w-7 h-7 rounded-lg bg-amber-400 text-slate-950 font-black flex items-center justify-center text-xs">
              🚖
            </div>
            <span className="text-xs font-black tracking-widest text-amber-400 uppercase">
              TAXI AMIGO PWA
            </span>
          </div>

          {/* Driver Avatar & Info */}
          <div className="flex items-center gap-3">
            <div className="relative">
              <div className="w-14 h-14 rounded-2xl bg-amber-500/20 border-2 border-amber-400 flex items-center justify-center text-amber-400 font-black text-xl shadow-md">
                {currentDriver?.full_name?.charAt(0) || 'C'}
              </div>
              <div className="absolute -bottom-1 -right-1 bg-amber-400 text-slate-950 text-[10px] font-black px-1.5 py-0.5 rounded-full border border-slate-950">
                Eco {currentDriver?.eco_number}
              </div>
            </div>

            <div className="flex-1 overflow-hidden">
              <h3 className="text-sm font-black text-white truncate">
                {currentDriver?.full_name || 'Conductor Oficial'}
              </h3>
              <p className="text-[11px] text-slate-400 truncate flex items-center gap-1 mt-0.5">
                <Car className="w-3 h-3 text-amber-400 shrink-0" />
                <span>{currentDriver?.vehicle_info || 'Nissan Versa'}</span>
              </p>
              <div className="flex items-center gap-1 mt-1 text-[10px] font-bold text-amber-400">
                <Star className="w-3 h-3 fill-amber-400" />
                <span>{currentDriver?.rating || 4.9}</span>
                <span className="text-slate-400">({currentDriver?.total_trips || 0} viajes)</span>
              </div>
            </div>
          </div>

          {/* Saldo de Servicio Banner */}
          <div className={`mt-3.5 p-3 rounded-2xl border flex items-center justify-between ${
            currentDriver?.balance_days > 5
              ? 'bg-emerald-950/40 border-emerald-700/60 text-emerald-300'
              : currentDriver?.balance_days > 0
              ? 'bg-amber-950/40 border-amber-700/60 text-amber-300'
              : 'bg-red-950/60 border-red-700 text-red-300 animate-pulse'
          }`}>
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-xl bg-slate-950/60">
                <Clock className="w-4 h-4 text-amber-400" />
              </div>
              <div>
                <div className="text-[10px] uppercase font-bold text-slate-400">Saldo de Servicio</div>
                <div className="text-xs font-black">
                  {currentDriver?.balance_days} Días Restantes
                </div>
              </div>
            </div>
            <div className="text-right">
              <span className="text-[10px] font-mono text-slate-400 block">Vence</span>
              <span className="text-[11px] font-bold font-mono text-white">
                {currentDriver?.balance_expiry_date || '2026-10-06'}
              </span>
            </div>
          </div>
        </div>

        {/* Menu Navigation Items */}
        <div className="p-3 space-y-1.5 flex-1">
          {/* Servicios Agendados */}
          <button
            onClick={() => { onClose(); onOpenScheduled(); }}
            className="w-full min-h-[48px] p-3 rounded-2xl bg-slate-900/60 hover:bg-slate-800 text-slate-200 border border-slate-800/80 flex items-center justify-between transition group"
          >
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-xl bg-amber-400/10 text-amber-400 group-hover:bg-amber-400 group-hover:text-slate-950 transition">
                <Calendar className="w-4 h-4" />
              </div>
              <div className="text-left">
                <div className="text-xs font-bold text-white">Servicios Agendados</div>
                <div className="text-[10px] text-slate-400">Apartar y consultar viajes programados</div>
              </div>
            </div>
            {scheduledCount > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-400 text-[10px] font-black border border-amber-500/30">
                {scheduledCount}
              </span>
            )}
          </button>

          {/* Buzón de Mensajes */}
          <button
            onClick={() => { onClose(); onOpenMessages(); }}
            className="w-full min-h-[48px] p-3 rounded-2xl bg-slate-900/60 hover:bg-slate-800 text-slate-200 border border-slate-800/80 flex items-center justify-between transition group"
          >
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-xl bg-blue-400/10 text-blue-400 group-hover:bg-blue-400 group-hover:text-slate-950 transition">
                <Mail className="w-4 h-4" />
              </div>
              <div className="text-left">
                <div className="text-xs font-bold text-white">Buzón de Mensajes</div>
                <div className="text-[10px] text-slate-400">Comunicados y avisos de Central</div>
              </div>
            </div>
            {unreadCount > 0 ? (
              <span className="px-2 py-0.5 rounded-full bg-red-600 text-white text-[10px] font-black">
                {unreadCount} nuevo
              </span>
            ) : (
              <ChevronRight className="w-4 h-4 text-slate-600" />
            )}
          </button>

          {/* Historial de Viajes */}
          <button
            onClick={() => { onClose(); onOpenHistory(); }}
            className="w-full min-h-[48px] p-3 rounded-2xl bg-slate-900/60 hover:bg-slate-800 text-slate-200 border border-slate-800/80 flex items-center justify-between transition group"
          >
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-xl bg-emerald-400/10 text-emerald-400 group-hover:bg-emerald-400 group-hover:text-slate-950 transition">
                <History className="w-4 h-4" />
              </div>
              <div className="text-left">
                <div className="text-xs font-bold text-white">Historial de Viajes</div>
                <div className="text-[10px] text-slate-400">Ganancias de hoy: ${currentDriver?.today_earnings || 0} MXN</div>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-600" />
          </button>

          {/* Reporte Periódico de Cámara */}
          <button
            onClick={() => { onClose(); onOpenCamera(); }}
            className="w-full min-h-[48px] p-3 rounded-2xl bg-slate-900/60 hover:bg-slate-800 text-slate-200 border border-slate-800/80 flex items-center justify-between transition group"
          >
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-xl bg-purple-400/10 text-purple-400 group-hover:bg-purple-400 group-hover:text-slate-950 transition">
                <Camera className="w-4 h-4" />
              </div>
              <div className="text-left">
                <div className="text-xs font-bold text-white">Reporte de Seguridad</div>
                <div className="text-[10px] text-slate-400">Enviar fotografía periódica de unidad</div>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-600" />
          </button>

          {/* Cambio de Contraseña */}
          <button
            onClick={() => { onClose(); onOpenPasswordModal(); }}
            className="w-full min-h-[48px] p-3 rounded-2xl bg-slate-900/60 hover:bg-slate-800 text-slate-200 border border-slate-800/80 flex items-center justify-between transition group"
          >
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-xl bg-slate-700/40 text-slate-300 group-hover:bg-amber-400 group-hover:text-slate-950 transition">
                <KeyRound className="w-4 h-4" />
              </div>
              <div className="text-left">
                <div className="text-xs font-bold text-white">Cambiar Contraseña</div>
                <div className="text-[10px] text-slate-400">Seguridad de cuenta personal</div>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-600" />
          </button>
        </div>

        {/* Bottom Drawer Actions */}
        <div className="p-4 bg-slate-900/80 border-t border-slate-800 space-y-2">
          {/* PWA Install Button */}
          <PWAInstallButton variant="drawer" />

          {/* Switch Driver (Hidden in Pilot Mode) & Logout */}
          {!isPilotMode && (
            <button
              onClick={() => { onClose(); onOpenAuth(); }}
              className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold transition flex items-center justify-center gap-2"
            >
              <span>Cambiar de Unidad / Conductor</span>
            </button>
          )}

          <button
            onClick={() => { onClose(); logout(); }}
            className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-red-950/40 hover:bg-red-900/60 text-red-400 border border-red-800/50 text-xs font-bold transition flex items-center justify-center gap-2"
          >
            <LogOut className="w-4 h-4" />
            <span>Cerrar Sesión</span>
          </button>

          <div className="text-center pt-1">
            <span className="text-[9px] text-slate-500 font-mono">
              Taxi Amigo PWA • Red Multi-Sucursal en Vivo
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
