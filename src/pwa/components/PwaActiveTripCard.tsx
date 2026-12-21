import React, { useState, useEffect } from 'react';
import { 
  Navigation, 
  Phone, 
  MapPin, 
  CheckCircle2, 
  Flag, 
  DollarSign, 
  Clock, 
  Star, 
  ShieldCheck, 
  AlertCircle,
  Car,
  CreditCard,
  Banknote,
  Smartphone
} from 'lucide-react';
import { useTaxi } from '../../context/TaxiContext';
import { Service } from '../../types';

export const PwaActiveTripCard: React.FC = () => {
  const { activeTrip, advanceTripStatus, finishTrip } = useTaxi();
  
  // Taximeter State for "Pasajero a bordo" state (starts cleanly from 00:00, 0.00 km, and base minimum fare)
  const BASE_MINIMUM_FARE = 35;
  const [tripSeconds, setTripSeconds] = useState<number>(0);
  const [tripDistanceKm, setTripDistanceKm] = useState<number>(0);
  const [calculatedFare, setCalculatedFare] = useState<number>(BASE_MINIMUM_FARE);

  // Finishing Trip State
  const [isFinishing, setIsFinishing] = useState<boolean>(false);
  const [finalFareInput, setFinalFareInput] = useState<number>(BASE_MINIMUM_FARE);
  const [paymentMethod, setPaymentMethod] = useState<'Efectivo' | 'Transferencia' | 'Tarjeta'>('Efectivo');
  const [rating, setRating] = useState<number>(5);

  useEffect(() => {
    if (activeTrip) {
      setTripSeconds(0);
      setTripDistanceKm(0);
      setCalculatedFare(BASE_MINIMUM_FARE);
      setFinalFareInput(activeTrip.fare_estimated || BASE_MINIMUM_FARE);
    }
  }, [activeTrip?.id, activeTrip?.status]);

  // Taximeter live counter during "a_bordo" status (gradual increment from base fare)
  useEffect(() => {
    let interval: ReturnType<typeof setInterval>;
    if (activeTrip && activeTrip.status === 'a_bordo' && !isFinishing) {
      interval = setInterval(() => {
        setTripSeconds(prev => prev + 1);
        setTripDistanceKm(prev => +(prev + 0.008).toFixed(2));
        setCalculatedFare(prev => +(prev + 0.06).toFixed(2));
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [activeTrip?.id, activeTrip?.status, isFinishing]);

  if (!activeTrip) return null;

  const formatTimer = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const handleCallPassenger = () => {
    if (activeTrip.client_phone) {
      window.open(`tel:${activeTrip.client_phone}`, '_self');
    }
  };

  const handleOpenMaps = () => {
    const isHeadingToPickup = activeTrip.status === 'en_camino';
    const targetCoords = isHeadingToPickup
      ? activeTrip.origin_coords
      : activeTrip.destination_coords;

    if (targetCoords && Number.isFinite(targetCoords.lat) && Number.isFinite(targetCoords.lng)) {
      window.open(
        `https://www.google.com/maps/dir/?api=1&destination=${targetCoords.lat},${targetCoords.lng}&travelmode=driving`,
        '_blank',
        'noopener,noreferrer'
      );
      return;
    }

    const fallbackAddress = isHeadingToPickup
      ? activeTrip.origin_address
      : activeTrip.destination_address || activeTrip.origin_address;
    const query = encodeURIComponent(fallbackAddress);
    window.open(
      `https://www.google.com/maps/dir/?api=1&destination=${query}&travelmode=driving`,
      '_blank',
      'noopener,noreferrer'
    );
  };

  const handleCompletePayment = () => {
    finishTrip(finalFareInput, paymentMethod);
    setIsFinishing(false);
  };

  return (
    <div className="w-full bg-slate-900 border-t-2 border-amber-400 p-4 shadow-2xl text-slate-100 rounded-t-3xl relative animate-in slide-in-from-bottom duration-300">
      
      {/* Top Grabber Handle */}
      <div className="w-12 h-1.5 bg-slate-700 rounded-full mx-auto mb-3" />

      {!isFinishing ? (
        <>
          {/* Status Header */}
          <div className="flex items-center justify-between mb-3 pb-2 border-b border-slate-800">
            <div className="flex items-center gap-2">
              <span className={`w-3 h-3 rounded-full ${
                activeTrip.status === 'en_camino' ? 'bg-amber-400 animate-pulse' : 'bg-purple-400 animate-ping-slow'
              }`} />
              <span className="text-xs font-black uppercase tracking-wider text-amber-400">
                {activeTrip.status === 'en_camino' ? '1. En Camino al Origen' : '2. Pasajero a Bordo (En Ruta)'}
              </span>
            </div>
            <span className="text-xs font-mono font-bold bg-slate-950 px-2 py-0.5 rounded border border-slate-800 text-slate-300">
              {activeTrip.folio}
            </span>
          </div>

          {/* Taximeter Box (When Pasajero a Bordo) */}
          {activeTrip.status === 'a_bordo' && (
            <div className="bg-slate-950 p-3.5 rounded-2xl border border-purple-500/50 mb-3 shadow-inner">
              <div className="text-[10px] uppercase font-bold text-purple-400 tracking-wider flex items-center justify-between mb-1">
                <span>TAXÍMETRO DIGITAL EN VIVO</span>
                <span className="flex items-center gap-1 text-emerald-400">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                  Tarifa Activa
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 text-center pt-1">
                <div className="bg-slate-900/90 p-2 rounded-xl border border-slate-800">
                  <div className="text-[10px] text-slate-400 font-bold uppercase">Tiempo</div>
                  <div className="text-sm font-black font-mono text-white">{formatTimer(tripSeconds)}</div>
                </div>
                <div className="bg-slate-900/90 p-2 rounded-xl border border-slate-800">
                  <div className="text-[10px] text-slate-400 font-bold uppercase">Distancia</div>
                  <div className="text-sm font-black font-mono text-white">{tripDistanceKm} km</div>
                </div>
                <div className="bg-slate-900/90 p-2 rounded-xl border border-emerald-500/40">
                  <div className="text-[10px] text-emerald-400 font-bold uppercase">Total $</div>
                  <div className="text-sm font-black font-mono text-emerald-400">${Math.round(calculatedFare)} MXN</div>
                </div>
              </div>
            </div>
          )}

          {/* Passenger & Address Details */}
          <div className="bg-slate-950/60 p-3 rounded-2xl border border-slate-800 mb-3.5 space-y-2 text-left">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-[10px] text-slate-400 font-bold uppercase block">Pasajero</span>
                <span className="text-sm font-black text-white">{activeTrip.client_name}</span>
              </div>
              <span className="text-xs font-mono font-bold text-emerald-400 bg-emerald-950/60 px-2 py-1 rounded border border-emerald-800/80">
                ${activeTrip.fare_estimated} MXN Est.
              </span>
            </div>

            <div className="flex items-start gap-2 pt-1">
              <MapPin className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <div className="overflow-hidden">
                <div className="text-xs font-bold text-slate-100 leading-tight">
                  {activeTrip.origin_address}
                </div>
                <div className="text-[11px] text-slate-400">
                  <span className="font-semibold">Entre:</span> {activeTrip.origin_between_streets}
                </div>
              </div>
            </div>

            {activeTrip.destination_address && (
              <div className="flex items-start gap-2 pt-1 border-t border-slate-800/60">
                <Flag className="w-4 h-4 text-purple-400 shrink-0 mt-0.5" />
                <div className="overflow-hidden">
                  <div className="text-[10px] text-purple-400 font-bold uppercase">Destino</div>
                  <div className="text-xs font-bold text-slate-200 truncate">
                    {activeTrip.destination_address}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Quick Support Actions: Navigation & Phone */}
          <div className="grid grid-cols-2 gap-2 mb-3">
            <button
              onClick={handleOpenMaps}
              className="min-h-[44px] py-2 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold transition flex items-center justify-center gap-1.5 border border-slate-700"
            >
              <Navigation className="w-4 h-4 text-amber-400" />
              <span>{activeTrip.status === 'en_camino' ? 'Navegar al Origen' : 'Navegar al Destino'}</span>
            </button>

            <button
              onClick={handleCallPassenger}
              className="min-h-[44px] py-2 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold transition flex items-center justify-center gap-1.5 border border-slate-700"
            >
              <Phone className="w-4 h-4 text-emerald-400" />
              <span>Llamar Pasajero</span>
            </button>
          </div>

          {/* Big Progression Button (Touch Target > 52px) */}
          {activeTrip.status === 'en_camino' ? (
            <button
              onClick={advanceTripStatus}
              className="w-full min-h-[52px] rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-sm uppercase tracking-wider shadow-lg shadow-amber-500/20 active:scale-95 transition flex items-center justify-center gap-2 border border-amber-300"
            >
              <CheckCircle2 className="w-5 h-5 text-slate-950 stroke-[2.5]" />
              <span>¡LLEGUÉ AL ORIGEN! (Abordar)</span>
            </button>
          ) : (
            <button
              onClick={() => {
                setFinalFareInput(Math.round(calculatedFare));
                setIsFinishing(true);
              }}
              className="w-full min-h-[52px] rounded-2xl bg-purple-600 hover:bg-purple-500 text-white font-black text-sm uppercase tracking-wider shadow-lg shadow-purple-600/30 active:scale-95 transition flex items-center justify-center gap-2 border border-purple-400"
            >
              <Flag className="w-5 h-5 text-white" />
              <span>FINALIZAR VIAJE &amp; COBRAR</span>
            </button>
          )}
        </>
      ) : (
        /* STEP 3: Finishing & Payment Collection Modal Sheet */
        <div className="space-y-4 animate-in fade-in duration-200 text-left">
          <div className="flex items-center justify-between pb-2 border-b border-slate-800">
            <h3 className="text-base font-black text-white flex items-center gap-2">
              <DollarSign className="w-5 h-5 text-emerald-400" />
              <span>Resumen de Cobro Final</span>
            </h3>
            <span className="text-xs text-slate-400 font-mono">Folio: {activeTrip.folio}</span>
          </div>

          {/* Big Fare Display & Manual Adjuster */}
          <div className="bg-slate-950 p-4 rounded-2xl border border-emerald-500/40 text-center">
            <span className="text-[10px] font-bold text-slate-400 uppercase">Monto Total a Cobrar</span>
            <div className="flex items-center justify-center gap-1 my-1">
              <span className="text-2xl font-black text-emerald-400 font-mono">$</span>
              <input
                type="number"
                value={finalFareInput}
                onChange={(e) => setFinalFareInput(Number(e.target.value))}
                className="text-3xl font-black text-emerald-400 font-mono bg-transparent w-32 text-center focus:outline-none border-b border-emerald-500/60"
              />
              <span className="text-sm font-bold text-slate-400">MXN</span>
            </div>
            <p className="text-[10px] text-slate-400">Puedes ajustar el monto final si hubo paradas extras o tiempo de espera.</p>
          </div>

          {/* Payment Method Selector */}
          <div>
            <label className="text-xs font-bold text-slate-300 block mb-1.5 uppercase tracking-wider">
              Método de Pago Recibido:
            </label>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setPaymentMethod('Efectivo')}
                className={`min-h-[46px] p-2 rounded-xl text-xs font-bold flex flex-col items-center justify-center gap-1 border transition ${
                  paymentMethod === 'Efectivo'
                    ? 'bg-amber-400 text-slate-950 border-amber-300 shadow-md font-black'
                    : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-750'
                }`}
              >
                <Banknote className="w-4 h-4" />
                <span>Efectivo</span>
              </button>

              <button
                type="button"
                onClick={() => setPaymentMethod('Transferencia')}
                className={`min-h-[46px] p-2 rounded-xl text-xs font-bold flex flex-col items-center justify-center gap-1 border transition ${
                  paymentMethod === 'Transferencia'
                    ? 'bg-amber-400 text-slate-950 border-amber-300 shadow-md font-black'
                    : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-750'
                }`}
              >
                <Smartphone className="w-4 h-4" />
                <span>Transfer</span>
              </button>

              <button
                type="button"
                onClick={() => setPaymentMethod('Tarjeta')}
                className={`min-h-[46px] p-2 rounded-xl text-xs font-bold flex flex-col items-center justify-center gap-1 border transition ${
                  paymentMethod === 'Tarjeta'
                    ? 'bg-amber-400 text-slate-950 border-amber-300 shadow-md font-black'
                    : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-750'
                }`}
              >
                <CreditCard className="w-4 h-4" />
                <span>Tarjeta</span>
              </button>
            </div>
          </div>

          {/* Passenger Rating Stars */}
          <div className="flex items-center justify-between bg-slate-950/60 p-2.5 rounded-xl border border-slate-800">
            <span className="text-xs font-bold text-slate-300">Calificar Pasajero:</span>
            <div className="flex items-center gap-1">
              {[1, 2, 3, 4, 5].map(star => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRating(star)}
                  className="p-1 text-amber-400 hover:scale-125 transition-transform"
                >
                  <Star className={`w-5 h-5 ${star <= rating ? 'fill-amber-400' : 'text-slate-600'}`} />
                </button>
              ))}
            </div>
          </div>

          {/* Action Buttons */}
          <div className="grid grid-cols-2 gap-3 pt-1">
            <button
              onClick={() => setIsFinishing(false)}
              className="min-h-[48px] rounded-2xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs transition"
            >
              Volver a Ruta
            </button>

            <button
              onClick={handleCompletePayment}
              className="min-h-[48px] rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs uppercase tracking-wider shadow-lg shadow-emerald-500/30 transition flex items-center justify-center gap-1.5"
            >
              <CheckCircle2 className="w-4 h-4 text-slate-950 stroke-[2.5]" />
              <span>COBRO REALIZADO</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
