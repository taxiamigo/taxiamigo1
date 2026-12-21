import React from 'react';
import { Menu, Wifi, Navigation2, CheckCircle2, AlertCircle, Clock } from 'lucide-react';
import { useTaxi } from '../../context/TaxiContext';
import { DriverOperationalStatus } from '../../types';

export const PwaHeader: React.FC<{ onOpenDrawer: () => void }> = ({ onOpenDrawer }) => {
  const { currentDriver, updateDriverStatus, activeTrip, messages } = useTaxi();

  const unreadMessagesCount = messages.filter(m => !m.is_read).length;

  const getStatusConfig = (status: DriverOperationalStatus) => {
    switch (status) {
      case 'libre':
        return {
          label: 'LIBRE',
          color: 'bg-emerald-500',
          unitChipClass: 'bg-emerald-500 text-slate-950 border-emerald-300',
          textColor: 'text-emerald-300',
          borderColor: 'border-emerald-500/60',
          badgeBg: 'bg-emerald-950/90',
          dot: 'bg-emerald-400',
          nextStatus: 'fuera' as DriverOperationalStatus,
          nextLabel: 'OCUPADO',
        };
      case 'asignado':
      case 'encamino':
        return {
          label: 'EN CAMINO AL ORIGEN',
          color: 'bg-amber-500',
          unitChipClass: 'bg-amber-400 text-slate-950 border-amber-300',
          textColor: 'text-amber-300',
          borderColor: 'border-amber-500/60',
          badgeBg: 'bg-amber-950/80',
          dot: 'bg-amber-400',
          nextStatus: 'fuera' as DriverOperationalStatus,
          nextLabel: 'En Servicio',
        };
      case 'abordar':
        return {
          label: 'PASAJERO A BORDO',
          color: 'bg-purple-500',
          unitChipClass: 'bg-purple-500 text-white border-purple-300',
          textColor: 'text-purple-300',
          borderColor: 'border-purple-500/60',
          badgeBg: 'bg-purple-950/80',
          dot: 'bg-purple-400',
          nextStatus: 'libre' as DriverOperationalStatus,
          nextLabel: 'En Viaje',
        };
      case 'fuera':
      default:
        return {
          label: 'OCUPADO',
          color: 'bg-red-600',
          unitChipClass: 'bg-red-600 text-white border-red-400',
          textColor: 'text-red-300',
          borderColor: 'border-red-500/60',
          badgeBg: 'bg-red-950/85',
          dot: 'bg-red-500',
          nextStatus: 'libre' as DriverOperationalStatus,
          nextLabel: 'LIBRE',
        };
    }
  };

  const currentStatusConfig = getStatusConfig(currentDriver?.current_status || 'fuera');
  const isFree = currentDriver?.current_status === 'libre';

  const handleSetStatus = (next: DriverOperationalStatus) => {
    if (activeTrip) return;
    if (currentDriver?.current_status !== next) {
      updateDriverStatus(next);
    }
  };

  return (
    <div className="w-full bg-slate-950/95 border-b border-slate-800 text-slate-100 px-3 pt-3 pb-2.5 select-none">
      {/* Top Bar: Menu Button, Unit Eco Number & Balance */}
      <div className="flex items-center justify-between gap-2 mb-2">
        <button
          onClick={onOpenDrawer}
          className="relative min-w-[48px] min-h-[48px] p-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 flex items-center justify-center text-slate-200 active:scale-95 transition"
          aria-label="Abrir menú"
        >
          <Menu className="w-6 h-6 text-amber-400" />
          {unreadMessagesCount > 0 && (
            <span className="absolute -top-1 -right-1 w-4 h-4 bg-red-600 text-white text-[10px] font-bold rounded-full flex items-center justify-center border border-slate-950">
              {unreadMessagesCount}
            </span>
          )}
        </button>

        {/* Central Unit ID Badge (color reflects LIBRE green vs OCUPADO red) */}
        <div className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border shadow-inner transition-colors ${currentStatusConfig.badgeBg} ${currentStatusConfig.borderColor}`}>
          <div className={`w-7 h-7 rounded-lg font-black flex items-center justify-center text-xs shadow-sm border transition-colors ${currentStatusConfig.unitChipClass}`}>
            {currentDriver?.eco_number || '00'}
          </div>
          <div className="text-left">
            <div className={`text-[10px] font-black uppercase leading-none ${currentStatusConfig.textColor}`}>
              {currentStatusConfig.label}
            </div>
            <div className="text-xs font-black text-white leading-tight">Eco-{currentDriver?.eco_number}</div>
          </div>
        </div>

        {/* Balance Warning / Days Left Chip */}
        <div className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-bold ${
          currentDriver?.balance_days > 5 
            ? 'bg-emerald-950/60 border-emerald-800 text-emerald-400'
            : currentDriver?.balance_days > 0
            ? 'bg-amber-950/60 border-amber-800 text-amber-400'
            : 'bg-red-950/80 border-red-800 text-red-400 animate-pulse'
        }`}>
          <Clock className="w-3.5 h-3.5" />
          <span>{currentDriver?.balance_days || 0}d saldo</span>
        </div>
      </div>

      {/* Clear Two-Button Status Selector: LIBRE (Green) vs OCUPADO (Red) */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => handleSetStatus('libre')}
          disabled={!!activeTrip}
          className={`min-h-[48px] px-3 py-2 rounded-xl font-black text-xs uppercase tracking-wider transition active:scale-95 flex items-center justify-center gap-2 border ${
            isFree
              ? 'bg-emerald-500 text-slate-950 border-emerald-300 shadow-lg shadow-emerald-500/30'
              : 'bg-slate-900 hover:bg-emerald-950/50 text-emerald-400 border-emerald-800/60'
          } ${activeTrip ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
        >
          <span className={`w-2.5 h-2.5 rounded-full ${isFree ? 'bg-slate-950 animate-pulse' : 'bg-emerald-500/60'}`} />
          <span>LIBRE</span>
        </button>

        <button
          type="button"
          onClick={() => handleSetStatus('fuera')}
          disabled={!!activeTrip}
          className={`min-h-[48px] px-3 py-2 rounded-xl font-black text-xs uppercase tracking-wider transition active:scale-95 flex items-center justify-center gap-2 border ${
            !isFree
              ? 'bg-red-600 text-white border-red-400 shadow-lg shadow-red-600/30'
              : 'bg-slate-900 hover:bg-red-950/50 text-red-400 border-red-800/60'
          } ${activeTrip ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
        >
          <span className={`w-2.5 h-2.5 rounded-full ${!isFree ? 'bg-white' : 'bg-red-500/60'}`} />
          <span>OCUPADO</span>
        </button>
      </div>
    </div>
  );
};
