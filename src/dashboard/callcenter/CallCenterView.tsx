import React, { useState, useMemo } from 'react';
import { 
  PhoneCall, 
  MapPin, 
  User, 
  Send, 
  Clock, 
  DollarSign, 
  Sparkles, 
  Check, 
  X, 
  Car, 
  Calendar, 
  Bookmark, 
  Search, 
  AlertCircle,
  Radio,
  AirVent,
  MessageSquare,
  Navigation,
  RefreshCw,
  Plus,
  Compass,
  LocateFixed,
  History,
  Building2,
  Phone,
  Crosshair,
  AlertTriangle
} from 'lucide-react';
import { useTaxi } from '../../context/TaxiContext';
import { FleetMap } from './FleetMap';
import { PinAdjusterModal } from './PinAdjusterModal';
import { FrequentAddress, Service } from '../../types';
import { searchAddressOSM, reverseGeocodeOSM, GeocodingResult } from '../../services/osmGeocoding';

export const CallCenterView: React.FC = () => {
  const { 
    services, 
    drivers, 
    frequentAddresses, 
    createPhoneRequest, 
    autoAssignService,
    manualAssignService,
    cancelService,
    sendInternalMessage,
    currentUser,
    simulateNewCustomerCall,
    userLocation,
    requestUserLocation,
    branches,
    activeBranchId,
    setActiveBranchId,
    activeBranch,
    syncWithSupabase,
    lastCloudSyncAt,
    isSupabaseOnline,
    updateFrequentAddressCoords,
    emergencies,
    activeSOSCount,
    setEnvironment,
    isPilotMode
  } = useTaxi();

  // Form State
  const [clientPhone, setClientPhone] = useState('');
  const [clientName, setClientName] = useState('');
  const [originAddress, setOriginAddress] = useState('');
  const [originCoords, setOriginCoords] = useState<{ lat: number; lng: number }>({ lat: 19.5438, lng: -96.9102 });
  const [pinAdjustedManually, setPinAdjustedManually] = useState<boolean>(false);
  const [originBetween, setOriginBetween] = useState('');
  const [destinationAddress, setDestinationAddress] = useState('');
  const [destinationCoords, setDestinationCoords] = useState<{ lat: number; lng: number } | undefined>(undefined);
  const [zone, setZone] = useState('Centro');
  const [fareEstimated, setFareEstimated] = useState<number>(75);
  const [notes, setNotes] = useState('');
  const [requiresAC, setRequiresAC] = useState(false);
  const [saveAsFrequent, setSaveAsFrequent] = useState(false);
  const [isScheduled, setIsScheduled] = useState(false);
  const [scheduledDateTime, setScheduledDateTime] = useState('');
  const [directUnitAssign, setDirectUnitAssign] = useState<string>('auto');

  // Phone Address History Modal & GPS Pin Adjuster State
  const [showPhoneHistoryModal, setShowPhoneHistoryModal] = useState<boolean>(false);
  const [assignUnitSelected, setAssignUnitSelected] = useState<{ [serviceId: string]: string }>({});
  const [pinAdjusterTarget, setPinAdjusterTarget] = useState<{
    mode: 'origin' | 'frequent';
    frequentId?: string;
    address: string;
    coords: { lat: number; lng: number };
  } | null>(null);

  // Strict Branch filter for drivers (Master Profile / Perfil Maestro)
  const branchFilteredDrivers = useMemo(() => {
    return drivers.filter(d => {
      if (!activeBranchId || activeBranchId === 'all') return true;
      return d.branch_id === activeBranchId;
    });
  }, [drivers, activeBranchId]);

  // Aggregate all registered addresses associated with this phone number
  const phoneAddressHistory = useMemo(() => {
    const cleanPhone = clientPhone.replace(/[^0-9]/g, '');
    if (cleanPhone.length < 3) return [];

    const results: Array<{
      id?: string;
      source: 'frecuente' | 'historial';
      address: string;
      between?: string;
      clientName: string;
      clientPhone: string;
      coords?: { lat: number; lng: number };
      date?: string;
      timesUsed?: number;
    }> = [];

    // 1. From frequent addresses
    frequentAddresses
      .filter(f => f.client_phone.replace(/[^0-9]/g, '').includes(cleanPhone))
      .sort((a, b) => b.times_used - a.times_used)
      .forEach(f => {
        results.push({
          id: f.id,
          source: 'frecuente',
          address: f.address,
          between: f.between_streets,
          clientName: f.client_name,
          clientPhone: f.client_phone,
          coords: f.coords,
          timesUsed: f.times_used,
        });
      });

    // 2. From services history
    services
      .filter(s => s.client_phone && s.client_phone.replace(/[^0-9]/g, '').includes(cleanPhone))
      .forEach(s => {
        if (!results.some(r => r.address.toLowerCase().trim() === s.origin_address.toLowerCase().trim())) {
          results.push({
            source: 'historial',
            address: s.origin_address,
            between: s.origin_between_streets,
            clientName: s.client_name,
            clientPhone: s.client_phone,
            coords: s.origin_coords,
            date: s.created_at,
          });
        }
      });

    return results;
  }, [clientPhone, frequentAddresses, services]);

  // OSM Search state
  const [originOsmResults, setOriginOsmResults] = useState<GeocodingResult[]>([]);
  const [destOsmResults, setDestOsmResults] = useState<GeocodingResult[]>([]);
  const [isSearchingOrigin, setIsSearchingOrigin] = useState(false);
  const [isSearchingDest, setIsSearchingDest] = useState(false);

  // UI Control states
  const [selectedDriverId, setSelectedDriverId] = useState<string | null>(null);
  const [cancelModalService, setCancelModalService] = useState<Service | null>(null);
  const [cancelReason, setCancelReason] = useState('Cliente canceló por tiempo');
  const [broadcastModalOpen, setBroadcastModalOpen] = useState(false);
  const [broadcastMessage, setBroadcastMessage] = useState('');
  const [broadcastSubject, setBroadcastSubject] = useState('Aviso Operativo de Central');
  const [broadcastUrgent, setBroadcastUrgent] = useState(false);
  const [createdFeedback, setCreatedFeedback] = useState<string | null>(null);

  // Search OSM for Origin
  const handleSearchOriginOSM = async () => {
    if (!originAddress || originAddress.length < 3) return;
    setIsSearchingOrigin(true);
    const res = await searchAddressOSM(originAddress);
    setOriginOsmResults(res);
    setIsSearchingOrigin(false);
  };

  const handleSelectOriginOSM = (res: GeocodingResult) => {
    setOriginAddress(res.display_name);
    setOriginCoords({ lat: parseFloat(res.lat), lng: parseFloat(res.lon) });
    setOriginOsmResults([]);
  };

  // Search OSM for Destination
  const handleSearchDestOSM = async () => {
    if (!destinationAddress || destinationAddress.length < 3) return;
    setIsSearchingDest(true);
    const res = await searchAddressOSM(destinationAddress);
    setDestOsmResults(res);
    setIsSearchingDest(false);
  };

  const handleSelectDestOSM = (res: GeocodingResult) => {
    setDestinationAddress(res.display_name);
    setDestinationCoords({ lat: parseFloat(res.lat), lng: parseFloat(res.lon) });
    setDestOsmResults([]);
  };

  // Get current real GPS location for Origin
  const handleUseCurrentLocation = async () => {
    setIsSearchingOrigin(true);
    let coords = userLocation;
    if (!coords) {
      coords = await requestUserLocation();
    }
    if (coords) {
      setOriginCoords({ lat: coords.lat, lng: coords.lng });
      const address = await reverseGeocodeOSM(coords.lat, coords.lng);
      setOriginAddress(address);
    } else {
      alert('Por favor concede permiso de ubicación GPS en tu navegador.');
    }
    setIsSearchingOrigin(false);
  };

  // Filter frequent addresses by phone match ONLY after 7+ numeric digits (past the 3-digit LADA area code), sorted by usage
  const cleanClientPhone = clientPhone.replace(/[^0-9]/g, '');
  const matchingFrequentAddresses = useMemo(() => {
    if (cleanClientPhone.length < 7) return [];
    return frequentAddresses
      .filter(f => f.client_phone.replace(/[^0-9]/g, '').includes(cleanClientPhone))
      .sort((a, b) => b.times_used - a.times_used);
  }, [frequentAddresses, cleanClientPhone]);

  const handleSelectFrequent = (item: FrequentAddress) => {
    setClientPhone(item.client_phone);
    setClientName(item.client_name);
    setOriginAddress(item.address);
    setOriginBetween(item.between_streets);
    if (item.coords) {
      setOriginCoords(item.coords);
    }
    setPinAdjustedManually(false);
    setZone('Centro');
    setFareEstimated(85);
    if (item.reference) setNotes(item.reference);
  };

  const handleCreateService = (e: React.FormEvent) => {
    e.preventDefault();
    if (!originAddress || !clientName) {
      alert('Por favor completa al menos el nombre del cliente y la dirección de origen.');
      return;
    }

    const isDirectAssign = Boolean(directUnitAssign && directUnitAssign !== 'auto');
    const newService = createPhoneRequest({
      client_name: clientName,
      client_phone: clientPhone || '228-000-0000',
      origin_address: originAddress,
      origin_between_streets: originBetween || 'Calles aledañas',
      origin_coords: originCoords,
      destination_address: destinationAddress || undefined,
      destination_coords: destinationCoords,
      zone,
      fare_estimated: fareEstimated,
      notes: notes || undefined,
      saveAsFrequent,
      frequentLabel: 'Trabajo / Frecuente',
      branch_id: activeBranchId !== 'all' ? activeBranchId : undefined,
      assignDriverId: isDirectAssign ? directUnitAssign : undefined,
    });

    if (isDirectAssign && newService.driver_eco) {
      setCreatedFeedback(
        `¡Servicio ${newService.folio} asignado en vivo a Eco-${newService.driver_eco} (${newService.driver_name})! Alerta enviada al celular.`
      );
    } else {
      setCreatedFeedback(`¡Servicio Folio ${newService.folio} creado y despachado con éxito!`);
    }
    setTimeout(() => setCreatedFeedback(null), 4500);

    // Reset Form
    setClientPhone('');
    setClientName('');
    setOriginAddress('');
    setOriginBetween('');
    setDestinationAddress('');
    setDestinationCoords(undefined);
    setPinAdjustedManually(false);
    setNotes('');
    setIsScheduled(false);
    setScheduledDateTime('');
    setDirectUnitAssign('auto');
  };

  const handleAutoAssign = (serviceId: string) => {
    const res = autoAssignService(serviceId);
    if (!res.success) {
      alert(res.message);
    }
  };

  const handleSendBroadcast = (e: React.FormEvent) => {
    e.preventDefault();
    if (!broadcastMessage) return;

    sendInternalMessage({
      recipient_type: 'all',
      subject: broadcastSubject,
      message: broadcastMessage,
      is_urgent: broadcastUrgent,
    });

    setBroadcastMessage('');
    setBroadcastModalOpen(false);
    alert('Mensaje transmitido a todas las unidades activas.');
  };

  const branchFilteredServices = useMemo(() => {
    return services.filter(s => activeBranchId === 'all' || s.branch_id === activeBranchId);
  }, [services, activeBranchId]);

  const pendingServices = branchFilteredServices.filter(s => s.status === 'solicitado' || s.status === 'asignado');
  const activeServices = branchFilteredServices.filter(s => ['en_camino', 'a_bordo'].includes(s.status));
  const scheduledServices = branchFilteredServices.filter(s => s.status === 'agendado');

  const activeSOSEmergency = emergencies.find(e => e.status === 'active') || null;

  return (
    <div className="w-full max-w-7xl mx-auto px-4 py-6 space-y-4">
      {/* Live SOS Alert Banner for Call Center Operator */}
      {activeSOSCount > 0 && activeSOSEmergency && (
        <div className="bg-red-950/95 border-2 border-red-500 rounded-2xl p-4 shadow-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-in fade-in duration-200">
          <div className="flex items-start sm:items-center gap-3 text-left">
            <div className="w-11 h-11 rounded-xl bg-red-600 text-white flex items-center justify-center shrink-0 animate-pulse shadow-lg shadow-red-600/40">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-black uppercase tracking-wider text-red-200">
                  ALERTA SOS EN VIVO ({activeSOSCount})
                </span>
                <span className="px-2 py-0.5 rounded bg-red-600 text-white font-mono font-black text-xs">
                  Eco-{activeSOSEmergency.eco_number}
                </span>
                <span className="text-xs font-bold text-white">{activeSOSEmergency.driver_name}</span>
              </div>
              <p className="text-xs text-red-100/90 mt-0.5">
                {activeSOSEmergency.location_address} · {activeSOSEmergency.notes}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setEnvironment('sos-monitor')}
            className="px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white font-black text-xs uppercase tracking-wider shadow-lg shrink-0 transition cursor-pointer whitespace-nowrap"
          >
            Atender en Monitor SOS
          </button>
        </div>
      )}

      {/* Top Header & Simulation Trigger Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-slate-900/90 border border-slate-800 p-4 rounded-3xl shadow-xl">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-amber-400 text-slate-950 flex items-center justify-center font-black text-xl shadow-md">
            🎧
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-xl font-black text-white">CONSOLA DE DESPACHO &amp; CALL CENTER</h1>
              <span className="bg-emerald-950 text-emerald-400 text-[10px] font-bold px-2 py-0.5 rounded-full border border-emerald-800">
                En Vivo
              </span>
              {isSupabaseOnline && (
                <span className="bg-blue-950 text-blue-300 text-[10px] font-mono font-bold px-2 py-0.5 rounded-full border border-blue-800">
                  ☁️ Sync Realtime {lastCloudSyncAt ? `(${lastCloudSyncAt})` : 'Activo'}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400">
              Operador activo: <strong className="text-amber-400">{currentUser?.name || 'Operador en Turno'}</strong> • Registro rápido de llamadas y asignación inteligente
            </p>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => syncWithSupabase()}
            title="Sincronizar flota y viajes con Supabase Cloud ahora"
            className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-emerald-400 border border-emerald-500/30 text-xs font-bold transition flex items-center gap-1.5 shadow"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Sincronizar Nube</span>
          </button>

          {!isPilotMode && (
            <button
              onClick={simulateNewCustomerCall}
              className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-400 border border-amber-400/40 text-xs font-bold transition flex items-center gap-1.5 shadow"
            >
              <PhoneCall className="w-4 h-4 animate-bounce" />
              <span>Simular Llamada Entrante</span>
            </button>
          )}

          <button
            onClick={() => setBroadcastModalOpen(true)}
            className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold transition flex items-center gap-1.5 shadow-md"
          >
            <MessageSquare className="w-4 h-4" />
            <span>Mensaje General</span>
          </button>
        </div>
      </div>

      {/* Prominent Master Profile (Perfil Maestro Multi-Sucursal) Bar */}
      <div className="bg-slate-900/95 border border-amber-500/40 rounded-2xl px-4 py-3 shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-left">
          <div className="p-2 rounded-xl bg-amber-400/15 text-amber-400 border border-amber-400/30">
            <Building2 className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-black uppercase tracking-wider text-amber-400">
                PERFIL MAESTRO MULTI-SUCURSAL
              </span>
              <span className="text-[10px] font-mono bg-slate-950 text-slate-300 px-2 py-0.5 rounded border border-slate-800">
                {branchFilteredDrivers.length} unidades visibles
              </span>
            </div>
            <p className="text-[11px] text-slate-400">
              Filtra unidades y despacho por ciudad/base o supervisa toda la red nacional
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setActiveBranchId('all')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 border ${
              activeBranchId === 'all'
                ? 'bg-amber-400 text-slate-950 border-amber-300 shadow-md font-black'
                : 'bg-slate-950 text-slate-300 border-slate-800 hover:border-amber-400/50 hover:text-white'
            }`}
          >
            <span>🌐 Todas (Perfil Maestro)</span>
          </button>
          {branches.map(b => (
            <button
              key={b.id}
              type="button"
              onClick={() => setActiveBranchId(b.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 border ${
                activeBranchId === b.id
                  ? 'bg-amber-400 text-slate-950 border-amber-300 shadow-md font-black'
                  : 'bg-slate-950 text-slate-300 border-slate-800 hover:border-amber-400/50 hover:text-white'
              }`}
            >
              <span>📍 {b.name.replace('Sucursal ', '')} ({b.code})</span>
            </button>
          ))}
        </div>
      </div>

      {/* Main Grid: Left Column (Capture Form) & Right Column (Interactive Fleet Map & Queues) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* LEFT COLUMN (5 cols): Rapid Capture Form */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 shadow-xl relative overflow-hidden">
            <div className="taxi-checker-band absolute top-0 inset-x-0" />

            <div className="flex items-center justify-between pb-3 border-b border-slate-800 mt-2 mb-4">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-amber-400/20 text-amber-400">
                  <PhoneCall className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-black text-white">Captura Rápida de Llamada</h2>
                  <p className="text-[10px] text-slate-400">Atención a pasajero y cotización</p>
                </div>
              </div>
              <span className="text-[10px] font-mono text-amber-400 font-bold bg-amber-950/60 px-2 py-0.5 rounded border border-amber-800">
                Nuevo Viaje
              </span>
            </div>

            {createdFeedback && (
              <div className="mb-4 p-3 rounded-2xl bg-emerald-950/80 border border-emerald-500 text-emerald-300 text-xs font-bold flex items-center gap-2 animate-in fade-in">
                <Check className="w-4 h-4 text-emerald-400" />
                <span>{createdFeedback}</span>
              </div>
            )}

            <form onSubmit={handleCreateService} className="space-y-3.5 text-left">
              {/* Phone & Frequent Address Autocomplete Bar */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-bold text-slate-300">
                    Teléfono del Pasajero (Autocompleta al 7° dígito):
                  </label>
                  {cleanClientPhone.length >= 3 && (
                    <button
                      type="button"
                      onClick={() => setShowPhoneHistoryModal(true)}
                      className="text-[10px] text-amber-400 hover:text-amber-300 font-bold flex items-center gap-1 bg-amber-950/70 hover:bg-amber-900/80 px-2 py-0.5 rounded-lg border border-amber-800/80 transition"
                      title="Ver todos los domicilios registrados con este número"
                    >
                      <History className="w-3 h-3 text-amber-400" />
                      <span>Ver Domicilios ({phoneAddressHistory.length})</span>
                    </button>
                  )}
                </div>
                <div className="relative">
                  <input
                    type="tel"
                    value={clientPhone}
                    onChange={e => setClientPhone(e.target.value)}
                    placeholder="Ej. 228 159 0922 (Sugerencias a partir de 7 dígitos)"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-amber-400"
                  />
                  <Search className="w-4 h-4 text-slate-500 absolute right-3 top-2.5" />
                </div>

                {cleanClientPhone.length > 0 && cleanClientPhone.length < 7 && (
                  <p className="text-[10px] text-slate-400 mt-1 font-mono">
                    💡 LADA detectada ({cleanClientPhone.length}/7 dígitos mín.). Continúa capturando el número para filtrar domicilios frecuentes sin saturar la pantalla.
                  </p>
                )}

                {/* Bounded Frequent Addresses Dropdown Suggestions (7+ digits, max 4 visible + internal scroll + Ver todos) */}
                {matchingFrequentAddresses.length > 0 && (
                  <div className="mt-1.5 p-2 bg-slate-950 border border-amber-500/40 rounded-xl shadow-lg">
                    <div className="flex items-center justify-between px-1 pb-1.5 mb-1 border-b border-slate-800/80">
                      <span className="text-[10px] font-bold text-amber-400 tracking-wide">
                        Domicilios frecuentes encontrados ({matchingFrequentAddresses.length})
                      </span>
                      <span className="text-[10px] text-slate-400 font-mono tabular-nums">
                        Máx. 4 visibles · Desliza
                      </span>
                    </div>

                    <div className="max-h-52 overflow-y-auto space-y-1 pr-1">
                      {matchingFrequentAddresses.map(fa => (
                        <button
                          key={fa.id}
                          type="button"
                          onClick={() => handleSelectFrequent(fa)}
                          className="w-full text-left p-2 rounded-lg hover:bg-slate-900 flex items-center justify-between gap-2 text-xs transition cursor-pointer"
                        >
                          <div className="overflow-hidden">
                            <span className="font-bold text-white block truncate">{fa.address}</span>
                            <div className="flex items-center gap-1.5 text-[10px] text-slate-400 truncate">
                              <span className="font-mono tabular-nums text-amber-300">{fa.client_phone}</span>
                              <span>·</span>
                              <span className="truncate">{fa.client_name} ({fa.label})</span>
                            </div>
                          </div>
                          <span className="text-[10px] font-mono tabular-nums text-emerald-400 font-bold shrink-0">
                            {fa.times_used}x
                          </span>
                        </button>
                      ))}
                    </div>

                    {matchingFrequentAddresses.length > 4 && (
                      <button
                        type="button"
                        onClick={() => setShowPhoneHistoryModal(true)}
                        className="mt-1.5 w-full py-1.5 rounded-lg bg-amber-400/10 hover:bg-amber-400/20 text-amber-300 text-[11px] font-bold border border-amber-500/30 transition cursor-pointer"
                      >
                        Ver todos los domicilios ({phoneAddressHistory.length}) en el Directorio
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Client Name */}
              <div>
                <label className="text-xs font-bold text-slate-300 block mb-1">
                  Nombre del Cliente / Solicitante:
                </label>
                <input
                  type="text"
                  required
                  value={clientName}
                  onChange={e => setClientName(e.target.value)}
                  placeholder="Ej. Sra. Guadalupe Mendoza"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400"
                />
              </div>

              {/* Origin Address & Between Streets */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div className="sm:col-span-2">
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-bold text-slate-300">
                      Dirección de Origen (Calle y Número):
                    </label>
                    <div className="flex items-center gap-1.5 flex-wrap justify-end">
                      <button
                        type="button"
                        onClick={() =>
                          setPinAdjusterTarget({
                            mode: 'origin',
                            address: originAddress,
                            coords: originCoords || {
                              lat: activeBranch?.center_lat ?? 19.5438,
                              lng: activeBranch?.center_lng ?? -96.9102,
                            },
                          })
                        }
                        className="text-[10px] text-sky-300 hover:text-sky-200 font-bold flex items-center gap-1 bg-sky-950/70 hover:bg-sky-900/80 px-2 py-0.5 rounded border border-sky-700/80 transition cursor-pointer whitespace-nowrap"
                        title="Mover manualmente el pin GPS en el mapa para precisión exacta"
                      >
                        <Crosshair className="w-3 h-3" />
                        <span>Ajustar Pin GPS</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleUseCurrentLocation}
                        className="text-[10px] text-emerald-400 hover:text-emerald-300 font-bold flex items-center gap-1 bg-emerald-950/60 px-2 py-0.5 rounded border border-emerald-800 whitespace-nowrap cursor-pointer"
                        title="Usar mi posición GPS actual"
                      >
                        <LocateFixed className="w-3 h-3" />
                        <span>Mi GPS</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleSearchOriginOSM}
                        className="text-[10px] text-amber-400 hover:text-amber-300 font-bold flex items-center gap-1 whitespace-nowrap cursor-pointer"
                      >
                        <MapPin className="w-3 h-3" />
                        <span>{isSearchingOrigin ? 'Buscando...' : 'Buscar OSM'}</span>
                      </button>
                    </div>
                  </div>

                  {pinAdjustedManually && (
                    <div className="mb-1.5 text-[10px] font-mono tabular-nums text-sky-300 flex items-center gap-1.5">
                      <Crosshair className="w-3 h-3 text-sky-400" />
                      <span>
                        Pin GPS ajustado manualmente: {originCoords.lat.toFixed(5)}, {originCoords.lng.toFixed(5)}
                      </span>
                    </div>
                  )}

                  <div className="relative">
                    <input
                      type="text"
                      required
                      value={originAddress}
                      onChange={e => setOriginAddress(e.target.value)}
                      onKeyDown={e => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                          e.preventDefault();
                          handleSearchOriginOSM();
                        }
                      }}
                      placeholder="Ej. Calle Havre 28, Col. Juárez"
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400"
                    />
                  </div>

                  {/* OSM Origin Suggestions */}
                  {originOsmResults.length > 0 && (
                    <div className="mt-1.5 p-1.5 bg-slate-950 border border-amber-400/50 rounded-xl space-y-1 shadow-2xl max-h-40 overflow-y-auto">
                      <span className="text-[10px] font-black text-amber-400 uppercase tracking-wider block px-1">
                        📍 Ubicaciones encontradas en OpenStreetMap:
                      </span>
                      {originOsmResults.map(item => (
                        <button
                          key={item.place_id}
                          type="button"
                          onClick={() => handleSelectOriginOSM(item)}
                          className="w-full text-left p-1.5 rounded-lg hover:bg-slate-900 flex items-start gap-1.5 text-xs text-slate-200 transition"
                        >
                          <MapPin className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                          <span className="truncate">{item.display_name}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="sm:col-span-2">
                  <label className="text-xs font-bold text-slate-300 block mb-1">
                    Entre Calles (Cruces de referencia):
                  </label>
                  <input
                    type="text"
                    value={originBetween}
                    onChange={e => setOriginBetween(e.target.value)}
                    placeholder="Ej. Entre Londres y Liverpool"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400"
                  />
                </div>
              </div>

              {/* Destination Address */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-bold text-slate-300">
                    Dirección de Destino (Opcional):
                  </label>
                  <button
                    type="button"
                    onClick={handleSearchDestOSM}
                    className="text-[10px] text-amber-400 hover:text-amber-300 font-bold flex items-center gap-1"
                  >
                    <Compass className="w-3 h-3" />
                    <span>{isSearchingDest ? 'Buscando...' : 'Buscar en OSM'}</span>
                  </button>
                </div>

                <input
                  type="text"
                  value={destinationAddress}
                  onChange={e => setDestinationAddress(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleSearchDestOSM();
                    }
                  }}
                  placeholder="Ej. Terminal CAXA Xalapa / Central de Autobuses"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400"
                />

                {/* OSM Dest Suggestions */}
                {destOsmResults.length > 0 && (
                  <div className="mt-1.5 p-1.5 bg-slate-950 border border-amber-400/50 rounded-xl space-y-1 shadow-2xl max-h-40 overflow-y-auto">
                    <span className="text-[10px] font-black text-amber-400 uppercase tracking-wider block px-1">
                      🏁 Destinos sugeridos OpenStreetMap:
                    </span>
                    {destOsmResults.map(item => (
                      <button
                        key={item.place_id}
                        type="button"
                        onClick={() => handleSelectDestOSM(item)}
                        className="w-full text-left p-1.5 rounded-lg hover:bg-slate-900 flex items-start gap-1.5 text-xs text-slate-200 transition"
                      >
                        <Compass className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                        <span className="truncate">{item.display_name}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Zone Selector & Estimated Fare */}
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="text-xs font-bold text-slate-300 block mb-1">Zona Operativa:</label>
                  <select
                    value={zone}
                    onChange={e => setZone(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-2 text-xs text-white focus:outline-none focus:border-amber-400"
                  >
                    <option value="Centro">Centro / Primer Cuadro</option>
                    <option value="Zona Norte">Zona Norte</option>
                    <option value="Zona Sur">Zona Sur</option>
                    <option value="Zona Oriente / Central Autobuses">Zona Oriente / Centrales (CAXA / CAPU)</option>
                    <option value="Zona Poniente / Hospitales">Zona Poniente / Hospitales</option>
                    <option value="Plazas y Zona Comercial">Plazas y Zona Comercial</option>
                    <option value="Puerto / Boca del Río">Puerto / Boca del Río</option>
                    <option value="Aeropuerto / Foráneo">Aeropuerto / Foráneo</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-300 block mb-1">Tarifa Estimada ($):</label>
                  <input
                    type="number"
                    value={fareEstimated}
                    onChange={e => setFareEstimated(Number(e.target.value))}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs font-mono font-bold text-emerald-400 focus:outline-none focus:border-amber-400"
                  />
                </div>
              </div>

              {/* Checkboxes: AC & Programmed Service */}
              <div className="grid grid-cols-2 gap-2 pt-1">
                <label className="flex items-center gap-2 p-2 rounded-xl bg-slate-950 border border-slate-800 cursor-pointer hover:border-slate-700">
                  <input
                    type="checkbox"
                    checked={requiresAC}
                    onChange={e => setRequiresAC(e.target.checked)}
                    className="w-4 h-4 rounded text-amber-400 focus:ring-0 bg-slate-900 border-slate-700"
                  />
                  <div className="text-[11px] font-bold text-slate-300 flex items-center gap-1">
                    <AirVent className="w-3.5 h-3.5 text-cyan-400" />
                    <span>Requiere A/A</span>
                  </div>
                </label>

                <label className="flex items-center gap-2 p-2 rounded-xl bg-slate-950 border border-slate-800 cursor-pointer hover:border-slate-700">
                  <input
                    type="checkbox"
                    checked={saveAsFrequent}
                    onChange={e => setSaveAsFrequent(e.target.checked)}
                    className="w-4 h-4 rounded text-amber-400 focus:ring-0 bg-slate-900 border-slate-700"
                  />
                  <div className="text-[11px] font-bold text-slate-300 flex items-center gap-1">
                    <Bookmark className="w-3.5 h-3.5 text-amber-400" />
                    <span>Guardar Frecuente</span>
                  </div>
                </label>
              </div>

              {/* Notes */}
              <div>
                <label className="text-xs font-bold text-slate-300 block mb-1">
                  Notas de Despacho (Equipaje, mascota, indicaciones):
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={e => setNotes(e.target.value)}
                  placeholder="Ej. Lleva 2 maletas grandes, portón blanco"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400"
                />
              </div>

              {/* Direct Unit Assignment Dropdown */}
              <div>
                <label className="text-xs font-bold text-slate-300 block mb-1">
                  Asignar directamente a Unidad (Opcional):
                </label>
                <div className="relative">
                  <select
                    value={directUnitAssign}
                    onChange={e => setDirectUnitAssign(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-amber-300 focus:outline-none focus:border-amber-400 font-mono"
                  >
                    <option value="auto">⚡ Despacho Inteligente (Auto-asignación satelital)</option>
                    {branchFilteredDrivers.map(d => {
                      const isBlocked = d.balance_days <= 0 || d.is_locked;
                      const isOccupied = d.current_status !== 'libre';
                      const statusLabel = d.current_status === 'libre' ? 'LIBRE' : 'OCUPADO';
                      return (
                        <option key={d.id} value={d.id} disabled={isBlocked || isOccupied}>
                          Eco-{d.eco_number} • {d.full_name} [{statusLabel}] {isBlocked ? '(0 Días - BLOQUEADO)' : isOccupied ? '(No disponible)' : `(${d.balance_days} días)`}
                        </option>
                      );
                    })}
                  </select>
                </div>
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                className="w-full min-h-[50px] rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-sm uppercase tracking-wider transition active:scale-95 shadow-lg shadow-amber-400/20 flex items-center justify-center gap-2"
              >
                <Send className="w-4 h-4" />
                <span>DESPACHAR SERVICIO A FLOTA</span>
              </button>
            </form>
          </div>
        </div>

        {/* RIGHT COLUMN (7 cols): Live Fleet Map & Pending Queue */}
        <div className="lg:col-span-7 space-y-6">
          {/* 1. Live Interactive Fleet Map */}
          <div className="h-[380px]">
            <FleetMap
              selectedDriverId={selectedDriverId}
              onSelectDriver={d => setSelectedDriverId(d.id)}
            />
          </div>

          {/* 2. Pending Requests Queue */}
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800 mb-4">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-amber-400/10 text-amber-400">
                  <Radio className="w-5 h-5 animate-pulse" />
                </div>
                <div>
                  <h3 className="text-base font-black text-white">Cola de Servicios Pendientes</h3>
                  <p className="text-[11px] text-slate-400">Solicitudes en espera de asignación de unidad</p>
                </div>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-amber-400/20 text-amber-400 text-xs font-black font-mono border border-amber-400/30">
                {pendingServices.length} pendientes
              </span>
            </div>

            {pendingServices.length === 0 ? (
              <div className="text-center py-8 bg-slate-950/60 rounded-2xl border border-slate-800 p-4">
                <Check className="w-8 h-8 text-emerald-500 mx-auto mb-1" />
                <p className="text-xs font-bold text-slate-300">¡Cola al día! No hay servicios en espera.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {pendingServices.map(service => (
                  <div
                    key={service.id}
                    className="bg-slate-950 p-4 rounded-2xl border border-amber-500/40 shadow-md flex flex-col gap-3 text-left"
                  >
                    <div className="flex flex-col md:flex-row md:items-start justify-between gap-2">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-black text-amber-400 bg-amber-950/80 px-2 py-0.5 rounded border border-amber-800">
                            {service.folio}
                          </span>
                          <h4 className="text-sm font-black text-white">{service.client_name}</h4>
                          <span className="text-[10px] text-slate-400 font-mono">({service.client_phone})</span>
                        </div>

                        <div className="flex items-start gap-1.5 text-xs text-slate-300">
                          <MapPin className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                          <div>
                            <strong>Origen:</strong> {service.origin_address}
                            <span className="text-slate-400 block text-[11px]">Entre: {service.origin_between_streets}</span>
                          </div>
                        </div>

                        {service.destination_address && (
                          <div className="text-xs text-slate-400">
                            <strong>Destino:</strong> {service.destination_address}
                          </div>
                        )}
                      </div>

                      <div className="text-right shrink-0">
                        <span className="text-base font-black font-mono text-emerald-400 block">
                          ${service.fare_estimated}
                        </span>
                        <span className="text-[10px] text-slate-400">{service.zone}</span>
                      </div>
                    </div>

                    {/* Manual Driver Assignment & Actions Row */}
                    <div className="flex flex-wrap items-center gap-2 pt-2.5 border-t border-slate-800/80">
                      <div className="flex items-center gap-1.5 flex-1 min-w-[220px]">
                        <Car className="w-4 h-4 text-amber-400 shrink-0" />
                        <select
                          value={assignUnitSelected[service.id] || ''}
                          onChange={e => setAssignUnitSelected(prev => ({ ...prev, [service.id]: e.target.value }))}
                          className="bg-slate-900 border border-slate-700 rounded-xl px-2.5 py-1.5 text-xs text-slate-200 font-mono w-full focus:outline-none focus:border-amber-400"
                        >
                          <option value="">-- Asignar Unidad Manualmente --</option>
                          {branchFilteredDrivers.map(d => {
                            const isBlocked = d.balance_days <= 0 || d.is_locked;
                            const isOccupied = d.current_status !== 'libre';
                            const statusLabel = d.current_status === 'libre' ? 'LIBRE' : 'OCUPADO';
                            return (
                              <option 
                                key={d.id} 
                                value={d.id}
                                disabled={isBlocked || isOccupied}
                              >
                                Eco-{d.eco_number} • {d.full_name} [{statusLabel}] {isBlocked ? 'Bloqueado (0d)' : isOccupied ? 'Ocupado' : `${d.balance_days}d`}
                              </option>
                            );
                          })}
                        </select>
                      </div>

                      <button
                        type="button"
                        disabled={!assignUnitSelected[service.id]}
                        onClick={() => {
                          const driverId = assignUnitSelected[service.id];
                          if (driverId) {
                            const res = manualAssignService(service.id, driverId);
                            if (res.success) {
                              setCreatedFeedback(res.message);
                              setTimeout(() => setCreatedFeedback(null), 4000);
                            } else {
                              alert(res.message);
                            }
                          }
                        }}
                        className="px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-40 disabled:cursor-not-allowed text-slate-950 font-bold text-xs uppercase tracking-wider transition shadow active:scale-95"
                      >
                        Asignar
                      </button>

                      <button
                        type="button"
                        onClick={() => handleAutoAssign(service.id)}
                        className="px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs uppercase tracking-wider shadow transition active:scale-95 flex items-center gap-1"
                        title="Auto-asignar a la unidad más cercana"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Auto</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setCancelModalService(service)}
                        className="p-2 rounded-xl bg-slate-800 hover:bg-red-950 hover:text-red-400 text-slate-400 border border-slate-700 transition"
                        title="Cancelar servicio"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 3. Services in Progress Table */}
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 shadow-xl">
            <h3 className="text-base font-black text-white mb-3">Servicios en Curso Activos</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-300">
                <thead className="bg-slate-950 text-[10px] text-slate-400 uppercase font-mono">
                  <tr>
                    <th className="p-2.5 rounded-l-xl">Folio</th>
                    <th className="p-2.5">Unidad</th>
                    <th className="p-2.5">Cliente</th>
                    <th className="p-2.5">Origen</th>
                    <th className="p-2.5">Estatus</th>
                    <th className="p-2.5 rounded-r-xl text-right">Tarifa</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {activeServices.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="text-center py-4 text-slate-500">
                        No hay servicios en ruta actualmente.
                      </td>
                    </tr>
                  ) : (
                    activeServices.map(s => (
                      <tr key={s.id} className="hover:bg-slate-850">
                        <td className="p-2.5 font-mono font-bold text-amber-400">{s.folio}</td>
                        <td className="p-2.5 font-bold text-white">
                          <span className="bg-slate-800 px-2 py-0.5 rounded border border-slate-700">
                            Eco-{s.driver_eco}
                          </span>
                        </td>
                        <td className="p-2.5">{s.client_name}</td>
                        <td className="p-2.5 truncate max-w-[150px]">{s.origin_address}</td>
                        <td className="p-2.5">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            s.status === 'en_camino'
                              ? 'bg-amber-950 text-amber-400 border border-amber-800'
                              : 'bg-purple-950 text-purple-300 border border-purple-800'
                          }`}>
                            {s.status === 'en_camino' ? 'En Camino' : 'Pasajero a Bordo'}
                          </span>
                        </td>
                        <td className="p-2.5 text-right font-mono font-bold text-emerald-400">
                          ${s.fare_estimated} MXN
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      {/* Broadcast Message Modal */}
      {broadcastModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-in fade-in">
          <div className="w-full max-w-md bg-slate-900 rounded-3xl border border-slate-800 p-5 shadow-2xl text-left">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800 mb-3">
              <h3 className="text-base font-black text-white flex items-center gap-2">
                <MessageSquare className="w-5 h-5 text-blue-400" />
                <span>Transmitir Comunicado a Flota</span>
              </h3>
              <button
                onClick={() => setBroadcastModalOpen(false)}
                className="p-1 rounded-lg bg-slate-800 text-slate-400"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSendBroadcast} className="space-y-3">
              <div>
                <label className="text-xs font-bold text-slate-300 block mb-1">Asunto / Título:</label>
                <input
                  type="text"
                  value={broadcastSubject}
                  onChange={e => setBroadcastSubject(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-300 block mb-1">Mensaje para Conductores:</label>
                <textarea
                  rows={3}
                  required
                  value={broadcastMessage}
                  onChange={e => setBroadcastMessage(e.target.value)}
                  placeholder="Escribe el aviso general..."
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl p-2.5 text-xs text-white focus:outline-none focus:border-amber-400 resize-none"
                />
              </div>

              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={broadcastUrgent}
                  onChange={e => setBroadcastUrgent(e.target.checked)}
                  className="w-4 h-4 rounded text-red-600 bg-slate-950 border-slate-800"
                />
                <span className="text-xs font-bold text-red-400">Marcar como URGENTE (Alerta sonora a conductores)</span>
              </label>

              <div className="grid grid-cols-2 gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setBroadcastModalOpen(false)}
                  className="py-2.5 rounded-xl bg-slate-800 text-slate-300 font-bold text-xs"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs shadow"
                >
                  Transmitir Mensaje
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Cancel Service Confirmation Modal */}
      {cancelModalService && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-in fade-in">
          <div className="w-full max-w-sm bg-slate-900 rounded-3xl border border-red-500/50 p-5 shadow-2xl text-left">
            <h3 className="text-base font-black text-white mb-2">Cancelar Servicio {cancelModalService.folio}</h3>
            <p className="text-xs text-slate-300 mb-3">
              Selecciona el motivo de cancelación para registrar en la bitácora:
            </p>

            <select
              value={cancelReason}
              onChange={e => setCancelReason(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white mb-4"
            >
              <option value="Cliente canceló por tiempo de espera">Cliente canceló por tiempo de espera</option>
              <option value="Cliente no se encontró en el domicilio">Cliente no se encontró en el domicilio</option>
              <option value="Unidad no disponible en la zona">Unidad no disponible en la zona</option>
              <option value="Error en captura de dirección">Error en captura de dirección</option>
            </select>

            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => setCancelModalService(null)}
                className="py-2 rounded-xl bg-slate-800 text-slate-300 font-bold text-xs"
              >
                Volver
              </button>
              <button
                onClick={() => {
                  cancelService(cancelModalService.id, cancelReason);
                  setCancelModalService(null);
                }}
                className="py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold text-xs shadow"
              >
                Confirmar Cancelación
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Phone Address History Lookup Modal */}
      {showPhoneHistoryModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-in fade-in">
          <div className="w-full max-w-lg bg-slate-900 rounded-3xl border border-amber-400/40 p-5 shadow-2xl text-left max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center font-black">
                  <History className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base font-black text-white">Directorio de Domicilios del Teléfono</h3>
                  <p className="text-xs text-amber-400 font-mono">{clientPhone}</p>
                </div>
              </div>
              <button
                onClick={() => setShowPhoneHistoryModal(false)}
                className="p-1.5 rounded-xl bg-slate-800 text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="py-3 flex-1 overflow-y-auto space-y-2.5">
              {phoneAddressHistory.length === 0 ? (
                <div className="text-center py-8 bg-slate-950/60 rounded-2xl border border-slate-800 p-4">
                  <AlertCircle className="w-8 h-8 text-slate-500 mx-auto mb-2" />
                  <p className="text-xs font-bold text-slate-300">Sin domicilios guardados para este teléfono</p>
                  <p className="text-[11px] text-slate-500 mt-1">Al despachar con la opción "Guardar Frecuente", los domicilios aparecerán aquí automáticamente.</p>
                </div>
              ) : (
                phoneAddressHistory.map((item, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-2xl bg-slate-950 border border-slate-800 hover:border-amber-400/40 transition flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1 overflow-hidden flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`text-[9px] font-bold uppercase px-2 py-0.5 rounded-full ${
                          item.source === 'frecuente'
                            ? 'bg-amber-950 text-amber-400 border border-amber-800'
                            : 'bg-blue-950 text-blue-300 border border-blue-800'
                        }`}>
                          {item.source === 'frecuente' ? `Frecuente (${item.timesUsed || 1} usos)` : 'Historial de Viaje'}
                        </span>
                        <span className="text-xs font-bold text-white truncate">{item.clientName}</span>
                        <span className="text-[11px] font-mono tabular-nums text-amber-300">{item.clientPhone}</span>
                      </div>
                      <p className="text-xs text-slate-200 font-semibold truncate flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                        <span className="truncate">{item.address}</span>
                      </p>
                      {item.between && (
                        <p className="text-[11px] text-slate-400 truncate pl-4">
                          Entre: {item.between}
                        </p>
                      )}
                      {item.coords && (
                        <p className="text-[10px] font-mono tabular-nums text-emerald-400 pl-4">
                          GPS: {item.coords.lat.toFixed(5)}, {item.coords.lng.toFixed(5)}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          const fallbackCoords = activeBranch
                            ? { lat: activeBranch.center_lat, lng: activeBranch.center_lng }
                            : originCoords;
                          setPinAdjusterTarget({
                            mode: 'frequent',
                            frequentId: item.id,
                            address: item.address,
                            coords: item.coords || fallbackCoords,
                          });
                        }}
                        title="Corregir ubicación GPS en el mapa"
                        className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-300 border border-slate-700 font-bold text-xs flex items-center gap-1 transition cursor-pointer whitespace-nowrap"
                      >
                        <Crosshair className="w-3.5 h-3.5" />
                        <span>Ajustar Pin</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setOriginAddress(item.address);
                          if (item.between) setOriginBetween(item.between);
                          if (item.clientName) setClientName(item.clientName);
                          if (item.clientPhone) setClientPhone(item.clientPhone);
                          if (item.coords) {
                            setOriginCoords(item.coords);
                            setPinAdjustedManually(true);
                          }
                          setShowPhoneHistoryModal(false);
                        }}
                        className="px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs uppercase tracking-wider transition shadow active:scale-95 cursor-pointer whitespace-nowrap"
                      >
                        Usar
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="pt-3 border-t border-slate-800 text-right">
              <button
                type="button"
                onClick={() => setShowPhoneHistoryModal(false)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Interactive GPS Pin Adjuster Modal */}
      {pinAdjusterTarget && (
        <PinAdjusterModal
          isOpen={true}
          onClose={() => setPinAdjusterTarget(null)}
          title={
            pinAdjusterTarget.mode === 'frequent'
              ? 'Corregir Pin GPS de Domicilio Guardado'
              : 'Ajustar Pin GPS de Origen en Mapa'
          }
          initialAddress={pinAdjusterTarget.address}
          initialCoords={pinAdjusterTarget.coords}
          onConfirm={(coords, resolvedAddress) => {
            setOriginCoords(coords);
            setPinAdjustedManually(true);

            if (pinAdjusterTarget.mode === 'frequent') {
              if (pinAdjusterTarget.frequentId) {
                updateFrequentAddressCoords(pinAdjusterTarget.frequentId, coords);
              }
              if (resolvedAddress) {
                setOriginAddress(resolvedAddress);
              } else if (pinAdjusterTarget.address) {
                setOriginAddress(pinAdjusterTarget.address);
              }
              setCreatedFeedback(
                `Pin GPS actualizado (${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}) para el domicilio seleccionado.`
              );
            } else {
              if (resolvedAddress) {
                setOriginAddress(resolvedAddress);
              }
              setCreatedFeedback(
                `Ubicación GPS ajustada manualmente (${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}).`
              );
            }
            setTimeout(() => setCreatedFeedback(null), 5000);
          }}
        />
      )}
    </div>
  );
};
