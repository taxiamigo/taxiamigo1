import React, { useState } from 'react';
import { 
  Car, 
  ShieldCheck, 
  Smartphone, 
  Clock, 
  PhoneCall, 
  MapPin, 
  CheckCircle2, 
  ArrowRight, 
  Lock, 
  Mail, 
  X, 
  Radio,
  ChevronRight,
  Database,
  Users,
  Award
} from 'lucide-react';
import { useTaxi } from '../context/TaxiContext';
import { PWAInstallButton } from '../components/PWAInstallButton';
import { SupabaseConfigModal } from '../components/SupabaseConfigModal';

export const LandingPortal: React.FC = () => {
  const {
    loginAsDriver,
    loginWithStaffCredentials,
    bootstrapFirstAdmin,
    isSupabaseOnline,
    createDriver,
    drivers,
  } = useTaxi();

  // Login Modal State
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
  const [loginRoleTab, setLoginRoleTab] = useState<'driver' | 'admin'>('driver');
  const [driverEcoInput, setDriverEcoInput] = useState('');
  const [driverPinInput, setDriverPinInput] = useState('');
  const [adminIdentifier, setAdminIdentifier] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [adminFullName, setAdminFullName] = useState('');
  const [needsAdminBootstrap, setNeedsAdminBootstrap] = useState(false);
  const [isAuthLoading, setIsAuthLoading] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  // Quick Balance Modal State
  const [isBalanceModalOpen, setIsBalanceModalOpen] = useState(false);
  const [balanceEcoInput, setBalanceEcoInput] = useState('');
  const [balanceResult, setBalanceResult] = useState<{
    found: boolean;
    name?: string;
    eco?: string;
    days?: number;
    expiry?: string;
    isLocked?: boolean;
  } | null>(null);

  // Driver Application Form State
  const [affiliateForm, setAffiliateForm] = useState({
    fullName: '',
    phone: '',
    email: '',
    pinDesired: '',
    ecoDesired: '',
    licenseNumber: '',
    vehicleModel: '',
    vehiclePlates: '',
  });
  const [affiliateSuccess, setAffiliateSuccess] = useState(false);

  // Supabase Config Modal
  const [isSupabaseModalOpen, setIsSupabaseModalOpen] = useState(false);

  // Handle Driver Login (Eco + strict PIN check)
  const handleDriverLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);

    const eco = driverEcoInput.trim();
    if (!eco) {
      setLoginError('Por favor ingresa tu número económico (Eco) o teléfono.');
      return;
    }

    const res = loginAsDriver(eco, driverPinInput);
    if (res.success) {
      setIsLoginModalOpen(false);
    } else {
      setLoginError(res.message || 'No se pudo iniciar sesión. Verifica tu número económico y PIN.');
    }
  };

  // Handle Admin / Operator Login via Supabase Auth or verified offline hash
  const handleAdminLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setIsAuthLoading(true);

    if (needsAdminBootstrap) {
      const bootRes = await bootstrapFirstAdmin(adminIdentifier, adminPassword, adminFullName);
      setIsAuthLoading(false);
      if (bootRes.success) {
        setNeedsAdminBootstrap(false);
        setIsLoginModalOpen(false);
      } else {
        setLoginError(bootRes.message || 'No se pudo crear la cuenta de Administrador.');
      }
      return;
    }

    const res = await loginWithStaffCredentials(adminIdentifier, adminPassword);
    setIsAuthLoading(false);
    if (res.success) {
      setIsLoginModalOpen(false);
    } else {
      if (res.needsBootstrap) {
        setNeedsAdminBootstrap(true);
      }
      setLoginError(res.message || 'Credenciales inválidas.');
    }
  };

  // Handle Balance Check
  const handleCheckBalance = (e: React.FormEvent) => {
    e.preventDefault();
    if (!balanceEcoInput.trim()) return;
    const raw = balanceEcoInput.trim().toLowerCase();
    const clean = raw.replace(/^eco[-\s]?|^unidad[-\s]?|^#/, '').trim();
    const cleanNum = clean.replace(/^0+/, '');

    const found = drivers.find(d => {
      const dEco = d.eco_number.toLowerCase().trim();
      const dEcoClean = dEco.replace(/^0+/, '');
      return (
        dEco === clean || 
        dEcoClean === cleanNum || 
        dEco === raw ||
        d.id.toLowerCase() === raw ||
        d.phone.replace(/[^0-9]/g, '') === raw.replace(/[^0-9]/g, '')
      );
    });

    if (found) {
      setBalanceResult({
        found: true,
        name: found.full_name,
        eco: found.eco_number,
        days: found.balance_days,
        expiry: found.balance_expiry_date,
        isLocked: found.is_locked || found.balance_days <= 0,
      });
    } else {
      setBalanceResult({ found: false });
    }
  };

  // Handle Driver Application Submit
  const handleAffiliateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!affiliateForm.fullName || !affiliateForm.phone) return;

    createDriver({
      profile_id: `prof-${Date.now()}`,
      full_name: affiliateForm.fullName,
      phone: affiliateForm.phone,
      email: affiliateForm.email || undefined,
      pin: affiliateForm.pinDesired || '1234',
      eco_number: affiliateForm.ecoDesired || `${Math.floor(20 + Math.random() * 80)}`,
      license_number: affiliateForm.licenseNumber || 'LIC-EN-TRAMITE',
      license_expiry: '2028-12-31',
      address: 'Solicitud web pendiente de validación',
      balance_days: 0,
      balance_expiry_date: new Date().toISOString().slice(0, 10),
      current_status: 'fuera',
      current_lat: 19.5438,
      current_lng: -96.9102,
      vehicle_info: `${affiliateForm.vehicleModel || 'Taxi Verificado'} • ${affiliateForm.vehiclePlates || 'S/P'}`,
      rating: 5.0,
      total_trips: 0,
      today_earnings: 0,
      is_locked: true,
    });

    setAffiliateSuccess(true);
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans antialiased selection:bg-amber-400 selection:text-slate-950">
      
      {/* 1. TOP COMMERCIAL NAVBAR */}
      <header className="sticky top-0 z-40 bg-slate-950/90 backdrop-blur-md border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
          
          {/* Logo & Brand */}
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-400 flex items-center justify-center font-black text-slate-950 text-xl shadow-md shadow-amber-400/20">
              🚕
            </div>
            <div>
              <span className="font-extrabold text-lg text-white tracking-tight">TAXI AMIGO</span>
              <p className="text-[11px] text-slate-400 hidden sm:block">Central de Radio Taxis &amp; App Satelital</p>
            </div>
          </div>

          {/* Nav Links */}
          <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-slate-300">
            <a href="#conductores" className="hover:text-amber-400 transition">Para Conductores</a>
            <a href="#servicios" className="hover:text-amber-400 transition">Servicios y Central</a>
            <a href="#afiliate" className="hover:text-amber-400 transition">Afiliar mi Taxi</a>
            <button 
              onClick={() => setIsBalanceModalOpen(true)}
              className="text-amber-400 hover:text-amber-300 transition font-semibold"
            >
              Consultar Saldo
            </button>
          </nav>

          {/* Action CTAs */}
          <div className="flex items-center gap-3">
            <button
              onClick={() => setIsSupabaseModalOpen(true)}
              className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 text-xs text-slate-400 hover:text-white rounded-lg border border-slate-800 transition"
              title="Estado de base de datos"
            >
              <Database className="w-3.5 h-3.5" />
              <span className={`w-2 h-2 rounded-full ${isSupabaseOnline ? 'bg-emerald-400' : 'bg-amber-400'}`} />
            </button>

            <button
              onClick={() => {
                setLoginError(null);
                setIsLoginModalOpen(true);
              }}
              className="px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-sm transition shadow-lg shadow-amber-400/10 cursor-pointer"
            >
              Iniciar Sesión
            </button>
          </div>
        </div>
      </header>

      {/* 2. HERO SECTION */}
      <section className="relative overflow-hidden py-16 sm:py-24 border-b border-slate-800/80 bg-gradient-to-b from-slate-900/50 via-slate-950 to-slate-950">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-amber-400/10 border border-amber-400/20 text-amber-400 text-xs font-semibold">
                <Radio className="w-3.5 h-3.5 animate-pulse" />
                <span>Despacho Inteligente y App PWA en Tiempo Real</span>
              </div>

              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black text-white tracking-tight leading-[1.1]">
                La plataforma moderna para tu <span className="text-amber-400">flotilla de taxis</span>.
              </h1>

              <p className="text-slate-400 text-base sm:text-lg leading-relaxed max-w-2xl">
                Conectamos pasajeros, operadoras de radio y choferes con geolocalización en vivo, cronómetro de asignación justa, botón de auxilio SOS y control de saldos diarios.
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-2">
                <button
                  onClick={() => {
                    setLoginError(null);
                    setIsLoginModalOpen(true);
                  }}
                  className="px-6 py-3.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-base transition shadow-xl shadow-amber-400/20 flex items-center gap-2 cursor-pointer"
                >
                  <span>Ingresar a mi Cuenta</span>
                  <ArrowRight className="w-5 h-5" />
                </button>

                <a
                  href="#afiliate"
                  className="px-6 py-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-800 font-bold text-base transition"
                >
                  Registrar mi Taxi
                </a>
              </div>

              {/* Quick Trust Badges */}
              <div className="grid grid-cols-3 gap-4 pt-6 border-t border-slate-800/80 text-slate-400 text-xs">
                <div>
                  <span className="block text-xl font-black text-white font-mono">100%</span>
                  <span>Sin comisiones abusivas</span>
                </div>
                <div>
                  <span className="block text-xl font-black text-white font-mono">&lt; 20s</span>
                  <span>Despacho por cercanía</span>
                </div>
                <div>
                  <span className="block text-xl font-black text-white font-mono">24/7</span>
                  <span>Monitoreo SOS satelital</span>
                </div>
              </div>
            </div>

            {/* Right: Quick Role Cards & PWA Install Preview */}
            <div className="lg:col-span-5 space-y-4">
              <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 shadow-2xl space-y-4">
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <Smartphone className="w-5 h-5 text-amber-400" />
                  Acceso Rápido por Rol
                </h3>
                <p className="text-xs text-slate-400">
                  Elige tu perfil para abrir la interfaz correspondiente:
                </p>

                <div className="space-y-2.5">
                  <button
                    onClick={() => {
                      setLoginRoleTab('driver');
                      setLoginError(null);
                      setIsLoginModalOpen(true);
                    }}
                    className="w-full p-3.5 rounded-xl bg-slate-950 hover:bg-slate-800/80 border border-slate-800 flex items-center justify-between text-left transition group cursor-pointer"
                  >
                    <div className="flex items-center gap-3">
                      <div className="p-2 rounded-lg bg-amber-400/10 text-amber-400 group-hover:bg-amber-400 group-hover:text-slate-950 transition">
                        <Car className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="text-sm font-bold text-white">Soy Conductor</div>
                        <div className="text-xs text-slate-400">Acceso con Eco asignado y PIN</div>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-500" />
                  </button>

                  <button
                    onClick={() => {
                      setLoginRoleTab('admin');
                      setLoginError(null);
                      setIsLoginModalOpen(true);
                    }}
                    className="w-full p-3.5 rounded-xl bg-slate-950 hover:bg-slate-800/80 border border-slate-800 flex items-center justify-between text-left transition group cursor-pointer"
                  >
                    <div className="flex items-center gap-3">
                      <div className="p-2 rounded-lg bg-emerald-400/10 text-emerald-400 group-hover:bg-emerald-400 group-hover:text-slate-950 transition">
                        <PhoneCall className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="text-sm font-bold text-white">Operador de Central</div>
                        <div className="text-xs text-slate-400">Ingreso con cuenta de cabina</div>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-500" />
                  </button>

                  <button
                    onClick={() => {
                      setLoginRoleTab('admin');
                      setLoginError(null);
                      setIsLoginModalOpen(true);
                    }}
                    className="w-full p-3.5 rounded-xl bg-slate-950 hover:bg-slate-800/80 border border-slate-800 flex items-center justify-between text-left transition group cursor-pointer"
                  >
                    <div className="flex items-center gap-3">
                      <div className="p-2 rounded-lg bg-sky-400/10 text-sky-400 group-hover:bg-sky-400 group-hover:text-slate-950 transition">
                        <ShieldCheck className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="text-sm font-bold text-white">Administrador de Base</div>
                        <div className="text-xs text-slate-400">Ingreso restringido con contraseña</div>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-500" />
                  </button>
                </div>

                <div className="pt-2 border-t border-slate-800 flex items-center justify-between">
                  <span className="text-xs text-slate-400">¿Estás en tu celular?</span>
                  <PWAInstallButton variant="header" />
                </div>
              </div>
            </div>

          </div>
        </div>
      </section>

      {/* 3. FEATURES FOR DRIVERS */}
      <section id="conductores" className="py-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-3xl mx-auto mb-16">
          <span className="text-xs font-bold uppercase tracking-widest text-amber-400 bg-amber-400/10 px-3 py-1 rounded-full border border-amber-400/20">
            Para Taxistas y Propietarios
          </span>
          <h2 className="text-3xl sm:text-4xl font-black text-white mt-4 tracking-tight">
            Diseñado para trabajar sin complicaciones
          </h2>
          <p className="text-slate-400 text-sm sm:text-base mt-3">
            Olvídate de comisiones por viaje que se comen tus ganancias. Con Taxi Amigo pagas únicamente una cuota diaria accesible.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="p-8 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
            <div className="w-12 h-12 rounded-xl bg-amber-400/10 text-amber-400 flex items-center justify-center font-bold text-xl">
              ⏱️
            </div>
            <h3 className="text-lg font-bold text-white">Asignación Justa</h3>
            <p className="text-sm text-slate-400 leading-relaxed">
              Los servicios se envían al taxi libre más cercano con un cronómetro de 20 segundos para aceptar o rechazar con total transparencia.
            </p>
          </div>

          <div className="p-8 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
            <div className="w-12 h-12 rounded-xl bg-emerald-400/10 text-emerald-400 flex items-center justify-center font-bold text-xl">
              💳
            </div>
            <h3 className="text-lg font-bold text-white">Saldo Prepago por Días</h3>
            <p className="text-sm text-slate-400 leading-relaxed">
              Recarga días de servicio en la base. Conservas el 100% del dinero de los viajes que cobres en efectivo o transferencia.
            </p>
          </div>

          <div className="p-8 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
            <div className="w-12 h-12 rounded-xl bg-red-400/10 text-red-400 flex items-center justify-center font-bold text-xl">
              🚨
            </div>
            <h3 className="text-lg font-bold text-white">Botón de Pánico SOS</h3>
            <p className="text-sm text-slate-400 leading-relaxed">
              Si estás en peligro, activa la alerta de auxilio con un solo toque y la central recibirá de inmediato tus coordenadas satelitales.
            </p>
          </div>
        </div>
      </section>

      {/* 4. DRIVER AFFILIATION REGISTRATION FORM */}
      <section id="afiliate" className="py-16 bg-slate-900/50 border-t border-b border-slate-800">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-10">
            <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
              Solicitud de Afiliación a la Base
            </h2>
            <p className="text-slate-400 text-sm mt-2">
              Ingresa tus datos y recibe 7 días de saldo promocional para probar el sistema en tu celular.
            </p>
          </div>

          {affiliateSuccess ? (
            <div className="p-8 rounded-2xl bg-emerald-950/40 border border-emerald-800 text-center space-y-4">
              <CheckCircle2 className="w-12 h-12 text-emerald-400 mx-auto" />
              <h3 className="text-xl font-bold text-white">¡Solicitud Registrada con Éxito!</h3>
              <p className="text-sm text-slate-300 max-w-md mx-auto">
                Tu registro de unidad <span className="font-mono font-bold text-amber-300">Eco-{affiliateForm.ecoDesired || 'Asignado'}</span> quedó enviado a Central. Un administrador validará tus datos y activará tu saldo para iniciar turno.
              </p>
              <button
                type="button"
                onClick={() => {
                  setAffiliateSuccess(false);
                  setAffiliateForm({
                    fullName: '',
                    phone: '',
                    email: '',
                    pinDesired: '',
                    ecoDesired: '',
                    licenseNumber: '',
                    vehicleModel: '',
                    vehiclePlates: '',
                  });
                }}
                className="px-6 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-sm transition"
              >
                Registrar Otra Solicitud
              </button>
            </div>
          ) : (
            <form onSubmit={handleAffiliateSubmit} className="bg-slate-900 border border-slate-800 rounded-2xl p-6 sm:p-8 space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">Nombre Completo *</label>
                  <input
                    type="text"
                    required
                    value={affiliateForm.fullName}
                    onChange={(e) => setAffiliateForm({ ...affiliateForm, fullName: e.target.value })}
                    placeholder="Ej. Juan Carlos Pérez"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-amber-400"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">Teléfono Celular *</label>
                  <input
                    type="tel"
                    required
                    value={affiliateForm.phone}
                    onChange={(e) => setAffiliateForm({ ...affiliateForm, phone: e.target.value })}
                    placeholder="Ej. 55 1234 5678"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-amber-400"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-amber-400 mb-1.5">PIN Deseado para tu App (4 dígitos) *</label>
                  <input
                    type="text"
                    required
                    value={affiliateForm.pinDesired}
                    onChange={(e) => setAffiliateForm({ ...affiliateForm, pinDesired: e.target.value })}
                    placeholder="Ej. 1234"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-amber-400 font-mono font-bold focus:outline-none focus:border-amber-400"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">Correo Electrónico (Opcional)</label>
                  <input
                    type="email"
                    value={affiliateForm.email}
                    onChange={(e) => setAffiliateForm({ ...affiliateForm, email: e.target.value })}
                    placeholder="chofer@correo.com"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-amber-400"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">Número Económico Deseado</label>
                  <input
                    type="text"
                    value={affiliateForm.ecoDesired}
                    onChange={(e) => setAffiliateForm({ ...affiliateForm, ecoDesired: e.target.value })}
                    placeholder="Ej. 42"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-white font-mono focus:outline-none focus:border-amber-400"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">Vehículo (Marca / Modelo)</label>
                  <input
                    type="text"
                    value={affiliateForm.vehicleModel}
                    onChange={(e) => setAffiliateForm({ ...affiliateForm, vehicleModel: e.target.value })}
                    placeholder="Ej. Nissan Versa 2023"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-amber-400"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">Placas</label>
                  <input
                    type="text"
                    value={affiliateForm.vehiclePlates}
                    onChange={(e) => setAffiliateForm({ ...affiliateForm, vehiclePlates: e.target.value })}
                    placeholder="Ej. A-123-BC"
                    className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-white font-mono focus:outline-none focus:border-amber-400"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-3.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-sm transition shadow-lg shadow-amber-400/10 cursor-pointer"
              >
                Enviar Solicitud de Registro
              </button>
            </form>
          )}
        </div>
      </section>

      {/* 5. FOOTER */}
      <footer className="mt-auto border-t border-slate-800/80 bg-slate-950 py-10 text-xs text-slate-500">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-6 h-6 rounded bg-amber-400 text-slate-950 font-black flex items-center justify-center text-xs">
              TA
            </div>
            <span>© {new Date().getFullYear()} Taxi Amigo • Plataforma Integral de Despacho Satelital</span>
          </div>

          <div className="flex flex-wrap items-center gap-6">
            <a
              href="/informe-alpha.html"
              target="_blank"
              rel="noopener noreferrer"
              className="text-amber-400 hover:text-amber-300 font-bold transition flex items-center gap-1"
              title="Abrir informe ejecutivo para el cliente o exportar a PDF"
            >
              <span>📄 Informe Alpha (PDF)</span>
            </a>
            <button
              onClick={() => setIsBalanceModalOpen(true)}
              className="text-slate-400 hover:text-amber-400 transition"
            >
              Consultar Días
            </button>
            <button
              onClick={() => {
                setLoginRoleTab('admin');
                setLoginError(null);
                setIsLoginModalOpen(true);
              }}
              className="text-red-400 hover:text-red-300 transition"
            >
              Acceso Monitor SOS
            </button>
            <button
              onClick={() => setIsSupabaseModalOpen(true)}
              className="text-slate-400 hover:text-white transition"
            >
              Nube / Base de Datos
            </button>
          </div>
        </div>
      </footer>

      {/* ========================================================================= */}
      {/* REAL AUTH LOGIN MODAL (Conductor PWA vs Central/Admin) */}
      {/* ========================================================================= */}
      {isLoginModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fadeIn">
          <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-2xl relative">
            
            {/* Close Button */}
            <button
              onClick={() => { setIsLoginModalOpen(false); setLoginError(null); }}
              className="absolute top-5 right-5 p-1.5 rounded-lg bg-slate-800 text-slate-400 hover:text-white transition"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="text-center mb-5">
              <h3 className="text-xl font-black text-white">Ingreso a Plataforma</h3>
              <p className="text-xs text-slate-400 mt-1">
                Selecciona tu tipo de cuenta para acceder al sistema
              </p>
            </div>

            {/* Segmented Tabs: Conductor vs Central */}
            <div className="grid grid-cols-2 gap-1.5 bg-slate-950 p-1.5 rounded-2xl border border-slate-800 mb-6">
              <button
                type="button"
                onClick={() => { setLoginRoleTab('driver'); setLoginError(null); }}
                className={`py-2.5 px-3 rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 ${
                  loginRoleTab === 'driver'
                    ? 'bg-amber-400 text-slate-950 shadow-md shadow-amber-400/20'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Car className="w-4 h-4" />
                <span>Soy Conductor</span>
              </button>

              <button
                type="button"
                onClick={() => { setLoginRoleTab('admin'); setLoginError(null); }}
                className={`py-2.5 px-3 rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 ${
                  loginRoleTab === 'admin'
                    ? 'bg-amber-400 text-slate-950 shadow-md shadow-amber-400/20'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <ShieldCheck className="w-4 h-4" />
                <span>Central / Admin</span>
              </button>
            </div>

            {loginError && (
              <div className="mb-4 p-3 rounded-xl bg-red-950/50 border border-red-800 text-red-300 text-xs text-center">
                {loginError}
              </div>
            )}

            {/* TAB 1: CONDUCTOR LOGIN */}
            {loginRoleTab === 'driver' && (
              <form onSubmit={handleDriverLoginSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1.5 flex items-center justify-between">
                    <span>Número Económico (Eco) de tu Taxi:</span>
                    <span className="text-[10px] text-amber-400 font-normal">O número de celular</span>
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      required
                      value={driverEcoInput}
                      onChange={(e) => setDriverEcoInput(e.target.value)}
                      placeholder="Ej. 14, 07, 01..."
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-white font-mono font-bold focus:outline-none focus:border-amber-400"
                    />
                    <Car className="w-4 h-4 text-slate-500 absolute right-3.5 top-3" />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1.5 flex items-center justify-between">
                    <span>PIN / Clave de Acceso:</span>
                    <span className="text-[10px] text-slate-500 font-mono">Asignado en Central</span>
                  </label>
                  <div className="relative">
                    <input
                      type="password"
                      required
                      value={driverPinInput}
                      onChange={(e) => setDriverPinInput(e.target.value)}
                      placeholder="Ingresa tu PIN de 4 dígitos"
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-white font-mono focus:outline-none focus:border-amber-400"
                    />
                    <Lock className="w-4 h-4 text-slate-500 absolute right-3.5 top-3" />
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full py-3.5 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-sm transition shadow-lg shadow-amber-400/20 cursor-pointer active:scale-[0.98] flex items-center justify-center gap-2 mt-2"
                >
                  <span>Ingresar a mi Volante PWA</span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                <p className="text-[11px] text-slate-500 text-center pt-2">
                  ¿No conoces tu número de Eco o PIN? Solicítalo en la central de radio.
                </p>
              </form>
            )}

            {/* TAB 2: CENTRAL & ADMIN LOGIN (Supabase Auth + One-Time Initial Admin Setup) */}
            {loginRoleTab === 'admin' && (
              <form onSubmit={handleAdminLoginSubmit} className="space-y-4">
                {needsAdminBootstrap && (
                  <div className="p-3 rounded-xl bg-amber-950/50 border border-amber-500/40 text-amber-200 text-[11px] leading-snug">
                    <strong className="block text-amber-300 mb-0.5">Configuración Inicial (Única Vez):</strong>
                    <span>
                      No existe aún una cuenta de Administrador registrada. Crea aquí el primer correo y contraseña maestra.
                    </span>
                  </div>
                )}

                {needsAdminBootstrap && (
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-1.5">Nombre Completo:</label>
                    <input
                      type="text"
                      required
                      value={adminFullName}
                      onChange={(e) => setAdminFullName(e.target.value)}
                      placeholder="Ej. Carlos Farías"
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-amber-400"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1.5">
                    Correo Electrónico Autorizado:
                  </label>
                  <div className="relative">
                    <input
                      type="email"
                      required
                      value={adminIdentifier}
                      onChange={(e) => setAdminIdentifier(e.target.value)}
                      placeholder="correo@taxiamigo.com"
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-amber-400"
                    />
                    <Mail className="w-4 h-4 text-slate-500 absolute right-3.5 top-3" />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1.5">Contraseña:</label>
                  <div className="relative">
                    <input
                      type="password"
                      required
                      value={adminPassword}
                      onChange={(e) => setAdminPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-amber-400"
                    />
                    <Lock className="w-4 h-4 text-slate-500 absolute right-3.5 top-3" />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isAuthLoading}
                  className="w-full py-3.5 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-60 text-slate-950 font-black text-sm transition shadow-lg shadow-amber-400/20 cursor-pointer active:scale-[0.98] flex items-center justify-center gap-2 mt-2"
                >
                  <span>
                    {isAuthLoading
                      ? 'Verificando...'
                      : needsAdminBootstrap
                        ? 'Crear Primer Administrador e Ingresar'
                        : 'Ingresar al Panel de Control'}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                <p className="text-[11px] text-slate-500 text-center pt-2">
                  Acceso restringido para personal autorizado de despacho y administración.
                </p>
              </form>
            )}

          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* QUICK BALANCE CHECK MODAL */}
      {/* ========================================================================= */}
      {isBalanceModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fadeIn">
          <div className="w-full max-w-sm bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-2xl relative">
            <button
              onClick={() => { setIsBalanceModalOpen(false); setBalanceResult(null); }}
              className="absolute top-4 right-4 p-1.5 rounded-lg bg-slate-800 text-slate-400 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>

            <h3 className="text-base font-bold text-white mb-2">Consulta de Saldo de Días</h3>
            <p className="text-xs text-slate-400 mb-4">
              Ingresa el número de tu taxi para ver tus días restantes:
            </p>

            <form onSubmit={handleCheckBalance} className="space-y-3">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={balanceEcoInput}
                  onChange={(e) => setBalanceEcoInput(e.target.value)}
                  placeholder="Ej. 14, 07..."
                  className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-sm text-white font-mono focus:border-amber-400"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs"
                >
                  Buscar
                </button>
              </div>
            </form>

            {balanceResult && (
              <div className="mt-4">
                {balanceResult.found ? (
                  balanceResult.isLocked || (balanceResult.days ?? 0) <= 0 ? (
                    /* RED WARNING SCREEN FOR UNIDAD BLOQUEADA POR SALDO VENCIDO */
                    <div className="p-4 rounded-2xl bg-gradient-to-b from-red-950 via-slate-900 to-red-950 border-2 border-red-500 shadow-2xl shadow-red-500/20 text-left animate-in fade-in">
                      <div className="flex items-center gap-2.5 pb-2.5 border-b border-red-500/40 mb-3">
                        <div className="w-9 h-9 rounded-xl bg-red-600 text-white flex items-center justify-center font-black animate-pulse shadow">
                          🛑
                        </div>
                        <div>
                          <h4 className="text-xs font-black text-red-400 uppercase tracking-wider">
                            UNIDAD BLOQUEADA POR SALDO VENCIDO
                          </h4>
                          <span className="text-[10px] text-red-200 font-mono">
                            Eco-{balanceResult.eco} • {balanceResult.name}
                          </span>
                        </div>
                      </div>

                      <div className="bg-red-950/70 p-3 rounded-xl border border-red-800/80 mb-3 text-center">
                        <span className="text-4xl font-black font-mono text-red-400 block tracking-tight">
                          0 DÍAS
                        </span>
                        <span className="text-[10px] uppercase font-bold text-red-300">
                          Saldo Operativo Agotado
                        </span>
                      </div>

                      <p className="text-xs text-red-100 font-medium leading-relaxed mb-3">
                        Esta unidad ha sido suspendida automáticamente de la recepción de viajes satelitales y radio de Central por saldo vencido.
                      </p>

                      <div className="p-2.5 rounded-xl bg-slate-950 border border-red-900/60 text-[11px] text-slate-300 space-y-1 mb-3">
                        <p className="font-bold text-amber-400">¿Cómo reactivar la unidad?</p>
                        <p>Acuda a la Central de Taxi Amigo o contacte a su administrador para registrar una recarga de saldo.</p>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setIsBalanceModalOpen(false);
                          setLoginRoleTab('admin');
                          setIsLoginModalOpen(true);
                        }}
                        className="w-full py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white font-black text-xs uppercase tracking-wider transition shadow-lg shadow-red-600/30"
                      >
                        Acceso Central / Recargas (Admin)
                      </button>
                    </div>
                  ) : (
                    /* ACTIVE UNIT CARD */
                    <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 text-left space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-xs font-bold text-amber-400">ECO {balanceResult.eco}</span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-950 text-emerald-400 border border-emerald-800">
                          ACTIVO
                        </span>
                      </div>
                      <p className="text-xs text-slate-200 font-semibold">{balanceResult.name}</p>
                      <div className="flex items-baseline gap-2">
                        <span className="text-3xl font-black font-mono text-white">{balanceResult.days}</span>
                        <span className="text-xs text-slate-400">días disponibles</span>
                      </div>
                      <p className="text-[11px] text-slate-500">
                        Vence: <span className="font-mono text-slate-300">{balanceResult.expiry}</span>
                      </p>
                    </div>
                  )
                ) : (
                  <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-center">
                    <p className="text-xs text-red-400 font-semibold">
                      No se encontró ninguna unidad con el Eco o número ingresado.
                    </p>
                    <p className="text-[10px] text-slate-500 mt-1">
                      Verifique que el número coincida (ej. 14, 07, 01).
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Cloud Settings Modal */}
      <SupabaseConfigModal
        isOpen={isSupabaseModalOpen}
        onClose={() => setIsSupabaseModalOpen(false)}
      />
    </div>
  );
};
