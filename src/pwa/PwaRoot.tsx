import React, { useState } from 'react';
import { Smartphone, Zap, Bell, Navigation, Sparkles } from 'lucide-react';
import { useTaxi } from '../context/TaxiContext';
import { PwaHeader } from './components/PwaHeader';
import { PwaMap } from './components/PwaMap';
import { PwaFloatingActions } from './components/PwaFloatingActions';
import { PwaTripIncomingModal } from './components/PwaTripIncomingModal';
import { PwaActiveTripCard } from './components/PwaActiveTripCard';
import { PwaDrawer } from './components/PwaDrawer';
import { PwaScheduledServices } from './components/PwaScheduledServices';
import { PwaMessagesModal } from './components/PwaMessagesModal';
import { PwaHistoryModal } from './components/PwaHistoryModal';
import { PwaCameraModal } from './components/PwaCameraModal';
import { PwaPasswordModal } from './components/PwaPasswordModal';
import { PwaAuthModal } from './components/PwaAuthModal';
import { PwaUrgentMessageBanner } from './components/PwaUrgentMessageBanner';

export const PwaRoot: React.FC = () => {
  const { isPilotMode, isMobileSimulator, activeTrip, currentDriver, logout } = useTaxi();
  const showSimulatorBezel = isMobileSimulator && !isPilotMode;

  // Modal States
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [scheduledOpen, setScheduledOpen] = useState(false);
  const [messagesOpen, setMessagesOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const [cameraModalOpen, setCameraModalOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  return (
    <div className={`w-full flex-1 flex items-center justify-center ${showSimulatorBezel ? 'sm:py-6 p-0' : 'p-0'}`}>
      {/* Mobile Device Frame Container (Desktop Simulator vs Real Mobile edge-to-edge) */}
      <div 
        className={`w-full ${
          showSimulatorBezel 
            ? 'h-[100dvh] sm:h-[840px] sm:max-w-[412px] sm:rounded-[44px] sm:border-[10px] sm:border-slate-900 sm:shadow-2xl sm:shadow-black/80 sm:ring-1 sm:ring-slate-800' 
            : 'w-full h-[calc(100vh-64px)]'
        } bg-slate-950 flex flex-col relative overflow-hidden select-none`}
      >
        {/* Mobile Device Speaker Notch & Status Bar (Only shown when simulator bezel is active) */}
        {showSimulatorBezel && (
          <div className="hidden sm:flex w-full bg-slate-950 pt-2 px-6 items-center justify-between text-[10px] text-slate-400 font-mono z-30 select-none">
            <div className="font-bold text-white">9:41</div>
            <div className="w-24 h-4 bg-slate-900 rounded-full mx-auto" />
            <div className="flex items-center gap-1.5 font-bold">
              <span>5G</span>
              <span className="w-4 h-2 rounded-sm border border-slate-400 p-0.5 flex items-center">
                <span className="w-2 h-full bg-emerald-400 rounded-2xs" />
              </span>
            </div>
          </div>
        )}

        {/* 1. Header with Operational Status Code & Quick Toggle */}
        <PwaHeader onOpenDrawer={() => setDrawerOpen(true)} />

        {/* 2. Main Interactive GPS Central Map */}
        <div className="flex-1 relative overflow-hidden">
          <PwaMap />

          {/* 3. Quick Floating Actions: SOS & Camera Button */}
          <PwaFloatingActions onOpenCamera={() => setCameraModalOpen(true)} />

          {/* 3b. Instant Floating Direct / Urgent Message Banner with LEÍDO Button */}
          <PwaUrgentMessageBanner />

          {/* Red Warning Banner when Unit is Locked / 0 Balance Days */}
          {currentDriver && (currentDriver.balance_days <= 0 || currentDriver.is_locked) && (
            <div className="absolute inset-x-3 bottom-20 z-40 p-4 rounded-3xl bg-gradient-to-b from-red-950/95 via-slate-900/95 to-red-950/95 border-2 border-red-500 shadow-2xl backdrop-blur-md text-white animate-in slide-in-from-bottom">
              <div className="flex items-center gap-3 mb-2">
                <div className="w-9 h-9 rounded-xl bg-red-600 flex items-center justify-center font-black animate-pulse shadow">
                  🛑
                </div>
                <div>
                  <h4 className="text-xs font-black uppercase tracking-wider text-red-400">
                    UNIDAD BLOQUEADA POR SALDO VENCIDO
                  </h4>
                  <p className="text-[10px] text-slate-300 font-mono">
                    Eco-{currentDriver.eco_number} • Saldo: 0 Días Disponibles
                  </p>
                </div>
              </div>
              <p className="text-[11px] text-red-100 leading-snug mb-3">
                Tu unidad se encuentra suspendida de la recepción de viajes satelitales y radiofrecuencia por saldo agotado. Favor de acudir a Central para recargar.
              </p>
              <div className="grid grid-cols-2 gap-2">
                {isPilotMode ? (
                  <button
                    type="button"
                    onClick={logout}
                    className="py-2 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200"
                  >
                    Cerrar Sesión
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setAuthModalOpen(true)}
                    className="py-2 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200"
                  >
                    Cambiar Unidad
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    alert('Central Taxi Amigo: Comunícate con tu sucursal para recargar saldo de servicio.');
                  }}
                  className="py-2 px-3 rounded-xl bg-red-600 hover:bg-red-500 text-xs font-black text-white uppercase shadow"
                >
                  Contactar Central
                </button>
              </div>
            </div>
          )}
        </div>

        {/* 4. Active Trip Workflow Card (En camino -> Llegué -> A Bordo / Taxímetro -> Finalizar) */}
        {activeTrip && <PwaActiveTripCard />}

        {/* 5. Priority Ride Incoming Modal with 20s Countdown */}
        <PwaTripIncomingModal />

        {/* Lateral Drawer Menu */}
        <PwaDrawer
          isOpen={drawerOpen}
          onClose={() => setDrawerOpen(false)}
          onOpenScheduled={() => setScheduledOpen(true)}
          onOpenMessages={() => setMessagesOpen(true)}
          onOpenHistory={() => setHistoryOpen(true)}
          onOpenPasswordModal={() => setPasswordModalOpen(true)}
          onOpenCamera={() => setCameraModalOpen(true)}
          onOpenAuth={() => setAuthModalOpen(true)}
        />

        {/* Sub-Modals */}
        <PwaScheduledServices
          isOpen={scheduledOpen}
          onClose={() => setScheduledOpen(false)}
        />

        <PwaMessagesModal
          isOpen={messagesOpen}
          onClose={() => setMessagesOpen(false)}
        />

        <PwaHistoryModal
          isOpen={historyOpen}
          onClose={() => setHistoryOpen(false)}
        />

        <PwaCameraModal
          isOpen={cameraModalOpen}
          onClose={() => setCameraModalOpen(false)}
        />

        <PwaPasswordModal
          isOpen={passwordModalOpen}
          onClose={() => setPasswordModalOpen(false)}
        />

        <PwaAuthModal
          isOpen={authModalOpen}
          onClose={() => setAuthModalOpen(false)}
        />

        {/* Mobile bottom navigation bar handle (Desktop simulator only) */}
        {isMobileSimulator && (
          <div className="hidden sm:flex w-full bg-slate-950 py-1.5 justify-center z-30">
            <div className="w-32 h-1 bg-slate-700 rounded-full" />
          </div>
        )}
      </div>
    </div>
  );
};
