import React, { useState, useEffect } from 'react';
import { 
  ShieldAlert, 
  AlertTriangle, 
  MapPin, 
  Phone, 
  Car, 
  CheckCircle2, 
  Clock, 
  Navigation, 
  Radio, 
  ExternalLink,
  ShieldCheck,
  Siren
} from 'lucide-react';
import { useTaxi } from '../../context/TaxiContext';
import { EmergencyAlert, Driver } from '../../types';
import { SOSMapView } from './SOSMapView';

export const SOSMonitorView: React.FC = () => {
  const { isPilotMode, emergencies, resolveEmergency, triggerDriverSOS, drivers, sendInternalMessage } = useTaxi();
  const [selectedAlert, setSelectedAlert] = useState<EmergencyAlert | null>(emergencies[0] || null);
  const [resolutionNotes, setResolutionNotes] = useState('Unidad de apoyo contactó a patrulla de sector. Conductor fuera de peligro.');
  const [dispatchToast, setDispatchToast] = useState<string | null>(null);

  // Auto-select newest active SOS alert when one arrives live from a driver's phone
  useEffect(() => {
    if (emergencies.length === 0) return;
    const latestActive = emergencies.find(e => e.status === 'active');
    if (latestActive && (!selectedAlert || selectedAlert.status === 'resolved' || latestActive.id !== selectedAlert.id)) {
      setSelectedAlert(latestActive);
    } else if (selectedAlert) {
      const updated = emergencies.find(e => e.id === selectedAlert.id);
      if (updated && updated.status !== selectedAlert.status) {
        setSelectedAlert(updated);
      }
    }
  }, [emergencies]);

  const handleResolve = (alertId: string) => {
    resolveEmergency(alertId, resolutionNotes);
    alert('Alerta SOS marcada como Resuelta y archivada en bitácora.');
  };

  const handleDispatchNearest = (nearestDriver: Driver) => {
    if (!selectedAlert) return;
    sendInternalMessage({
      recipient_type: 'driver',
      recipient_id: nearestDriver.id,
      subject: `🚨 AUXILIO: Apoyo a Unidad Eco-${selectedAlert.eco_number}`,
      message: `Compañero: Se te solicita apoyo urgente para la unidad Eco-${selectedAlert.eco_number} en ${selectedAlert.location_address}. Acude con precaución.`,
      is_urgent: true,
    });
    setDispatchToast(`¡Mensaje de auxilio enviado a Eco-${nearestDriver.eco_number} (${nearestDriver.full_name})!`);
    setTimeout(() => setDispatchToast(null), 4000);
  };

  const activeAlerts = emergencies.filter(a => a.status === 'active' || a.status === 'attending');
  const resolvedAlerts = emergencies.filter(a => a.status === 'resolved');

  return (
    <div className="w-full max-w-7xl mx-auto px-4 py-6 space-y-6">
      {/* Top Warning Banner */}
      <div className="bg-gradient-to-r from-red-950/90 via-slate-900 to-red-950/90 border-2 border-red-500/80 p-5 rounded-3xl shadow-2xl flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-red-600 text-white flex items-center justify-center font-black text-xl shadow-sos-glow animate-bounce">
            <Siren className="w-7 h-7" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-black text-white uppercase tracking-wider">CENTRAL DE MONITOREO SOS &amp; PÁNICO</h1>
              <span className="bg-red-600 text-white text-[10px] font-black px-2.5 py-0.5 rounded-full animate-pulse">
                {activeAlerts.length} ACTIVAS
              </span>
            </div>
            <p className="text-xs text-slate-300">
              Protocolo de auxilio geolocalizado en tiempo real con OpenStreetMap
            </p>
          </div>
        </div>

        {/* Test Simulator Button (hidden in Pilot Mode) */}
        {!isPilotMode && (
          <button
            onClick={() => triggerDriverSOS('Simulación de Alerta SOS para prueba de Central')}
            className="px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white font-black text-xs uppercase tracking-wider shadow-lg shadow-red-600/30 transition active:scale-95 flex items-center gap-2"
          >
            <AlertTriangle className="w-4 h-4" />
            <span>Simular Alerta de Auxilio</span>
          </button>
        )}
      </div>

      {dispatchToast && (
        <div className="bg-emerald-500 text-slate-950 px-4 py-3 rounded-2xl font-black text-xs flex items-center gap-2 shadow-xl animate-in slide-in-from-top duration-300">
          <CheckCircle2 className="w-5 h-5" />
          <span>{dispatchToast}</span>
        </div>
      )}

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Alerts List (4 cols) */}
        <div className="lg:col-span-4 space-y-4">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 shadow-xl space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-slate-800">
              <h3 className="text-sm font-black text-white flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-red-500" />
                <span>Alertas Recientes</span>
              </h3>
              <span className="text-xs text-slate-400 font-mono">Total: {emergencies.length}</span>
            </div>

            <div className="space-y-2.5 overflow-y-auto max-h-[600px] pr-1">
              {emergencies.length === 0 ? (
                <div className="text-center py-8 bg-slate-950/60 rounded-2xl border border-slate-800 p-4">
                  <ShieldCheck className="w-8 h-8 text-emerald-500 mx-auto mb-1" />
                  <p className="text-xs font-bold text-slate-300">Sin emergencias activas en este momento.</p>
                </div>
              ) : (
                emergencies.map((alert: EmergencyAlert) => (
                  <div
                    key={alert.id}
                    onClick={() => setSelectedAlert(alert)}
                    className={`p-4 rounded-2xl border text-left cursor-pointer transition ${
                      selectedAlert?.id === alert.id
                        ? 'border-red-500 bg-red-950/40 shadow-xl'
                        : alert.status === 'active'
                        ? 'border-red-600/60 bg-slate-950 animate-pulse'
                        : 'border-slate-800 bg-slate-950/60 opacity-70'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <div className="flex items-center gap-2">
                        <span className="bg-red-600 text-white font-mono font-black text-xs px-2 py-0.5 rounded">
                          Eco-{alert.eco_number}
                        </span>
                        <h4 className="text-xs font-black text-white">{alert.driver_name}</h4>
                      </div>
                      <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full ${
                        alert.status === 'active'
                          ? 'bg-red-500 text-white'
                          : 'bg-emerald-950 text-emerald-400 border border-emerald-800'
                      }`}>
                        {alert.status}
                      </span>
                    </div>

                    <p className="text-xs text-slate-300 leading-relaxed mb-2 font-semibold">
                      {alert.location_address}
                    </p>

                    <div className="flex items-center justify-between text-[10px] text-slate-400 border-t border-slate-800/80 pt-1.5 font-mono">
                      <span>{alert.vehicle_info}</span>
                      <span>{new Date(alert.timestamp).toLocaleTimeString()}</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Selected Alert Action Details & OpenStreetMap Radar (8 cols) */}
        <div className="lg:col-span-8 space-y-4">
          {selectedAlert ? (
            <div className="space-y-4">
              {/* Interactive OpenStreetMap SOS Radar */}
              <SOSMapView 
                selectedAlert={selectedAlert}
                drivers={drivers}
                onDispatchNearestDriver={handleDispatchNearest}
              />

              <div className="bg-slate-900 border-2 border-red-500/70 rounded-3xl p-6 shadow-2xl space-y-5 text-left">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-2xl bg-red-600 text-white flex items-center justify-center font-black text-lg shadow-sos-glow">
                      {selectedAlert.eco_number}
                    </div>
                    <div>
                      <h3 className="text-base font-black text-white">{selectedAlert.driver_name}</h3>
                      <p className="text-xs text-slate-400 font-mono">
                        Unidad Eco-{selectedAlert.eco_number} • {selectedAlert.vehicle_info}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <a
                      href={`tel:${selectedAlert.driver_phone}`}
                      className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold transition flex items-center gap-1.5 border border-slate-700"
                    >
                      <Phone className="w-4 h-4 text-emerald-400" />
                      <span>Llamar al Conductor</span>
                    </a>
                  </div>
                </div>

                {/* Protocol Steps Checklist */}
                <div className="bg-slate-950/60 p-4 rounded-2xl border border-slate-800 space-y-2 text-xs">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">
                    Protocolo de Atención Inmediata:
                  </span>
                  <div className="space-y-1.5 text-slate-300">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input type="checkbox" defaultChecked className="rounded text-red-600 bg-slate-900" />
                      <span>1. Notificación recibida y coordenadas geolocalizadas en OpenStreetMap.</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input type="checkbox" defaultChecked className="rounded text-red-600 bg-slate-900" />
                      <span>2. Intento de enlace telefónico con el conductor de la unidad.</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input type="checkbox" className="rounded text-red-600 bg-slate-900" />
                      <span>3. Enlace con radiooperador y unidades de cuadrante cercanas.</span>
                    </label>
                  </div>
                </div>

                {/* Resolution Form if Active */}
                {selectedAlert.status === 'active' ? (
                  <div className="space-y-3 pt-2">
                    <label className="text-xs font-bold text-slate-300 block">
                      Notas de Cierre e Informe de Incidencia:
                    </label>
                    <textarea
                      rows={2}
                      value={resolutionNotes}
                      onChange={e => setResolutionNotes(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-xs text-white focus:outline-none focus:border-red-500 resize-none"
                    />

                    <button
                      onClick={() => handleResolve(selectedAlert.id)}
                      className="w-full min-h-[48px] rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs uppercase tracking-wider shadow-lg shadow-emerald-600/30 transition flex items-center justify-center gap-2 active:scale-95"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>RESOLVER Y CERRAR ALERTA SOS</span>
                    </button>
                  </div>
                ) : (
                  <div className="p-3 bg-emerald-950/40 border border-emerald-800 rounded-2xl text-emerald-300 text-xs">
                    <strong className="block mb-1">Alerta Resuelta:</strong>
                    {selectedAlert.resolution_notes || 'Incidencia atendida con éxito.'}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="bg-slate-900 border border-slate-800 rounded-3xl p-12 text-center text-slate-400">
              <p>Selecciona una alerta de la lista para ver el desglose y opciones de despacho.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
