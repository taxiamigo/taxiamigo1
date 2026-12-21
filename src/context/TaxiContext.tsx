import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { 
  Driver, 
  Vehicle, 
  Operator, 
  Service, 
  FrequentAddress, 
  InternalMessage, 
  DriverBalanceLog, 
  EmergencyAlert,
  SecurityReport,
  DriverOperationalStatus,
  UserRole,
  Branch
} from '../types';
import { 
  INITIAL_DRIVERS, 
  INITIAL_VEHICLES, 
  INITIAL_OPERATORS, 
  INITIAL_SERVICES, 
  INITIAL_FREQUENT_ADDRESSES, 
  INITIAL_MESSAGES, 
  INITIAL_BALANCE_LOGS, 
  INITIAL_EMERGENCIES,
  INITIAL_SECURITY_REPORTS,
  INITIAL_BRANCHES
} from '../data/mockDatabase';
import { sounds } from '../services/soundEffects';
import { supabaseService } from '../services/supabaseService';
import { isSupabaseConfigured, getSupabase } from '../services/supabaseClient';

export type ActiveEnvironment = 'landing' | 'pwa-driver' | 'callcenter' | 'admin' | 'sos-monitor';

interface AuthUser {
  id: string;
  name: string;
  role: UserRole;
  email: string;
  driver_id?: string;
  operator_id?: string;
}

interface TaxiContextType {
  // Navigation & Environments
  environment: ActiveEnvironment;
  setEnvironment: (env: ActiveEnvironment) => void;
  isMobileSimulator: boolean;
  setIsMobileSimulator: (isSim: boolean) => void;
  
  // GPS & Live Geolocation
  userLocation: { lat: number; lng: number; accuracy?: number } | null;
  locationPermission: 'prompt' | 'granted' | 'denied' | 'requesting';
  locationError: string | null;
  requestUserLocation: () => Promise<{ lat: number; lng: number } | null>;

  // Auth & Cloud
  currentUser: AuthUser | null;
  setCustomUser: (user: AuthUser | null) => void;
  isSupabaseOnline: boolean;
  lastCloudSyncAt: string | null;
  syncWithSupabase: () => Promise<void>;
  loginAsDriver: (ecoNumber: string, password?: string) => { success: boolean; message?: string; isLocked?: boolean; driver?: Driver };
  loginAsOperator: (operatorId?: string) => void;
  loginAsAdmin: () => void;
  logout: () => void;
  
  // Active Driver (when viewing PWA)
  currentDriver: Driver;
  updateDriverStatus: (status: DriverOperationalStatus) => boolean;
  
  // Database Entities
  drivers: Driver[];
  vehicles: Vehicle[];
  operators: Operator[];
  services: Service[];
  frequentAddresses: FrequentAddress[];
  messages: InternalMessage[];
  balanceLogs: DriverBalanceLog[];
  emergencies: EmergencyAlert[];
  securityReports: SecurityReport[];
  
  // Active PWA Trip Flow
  activeTrip: Service | null;
  incomingService: Service | null;
  incomingCountdown: number;
  acceptIncomingService: () => void;
  rejectIncomingService: () => void;
  advanceTripStatus: () => void;
  finishTrip: (fareFinal: number, paymentMethod: 'Efectivo' | 'Transferencia' | 'Tarjeta') => void;
  
  // Scheduled Services Actions
  claimScheduledService: (serviceId: string) => void;
  releaseScheduledService: (serviceId: string) => void;
  createScheduledService: (data: Partial<Service>) => Service;
  
  // Dispatch Actions
  createPhoneRequest: (data: {
    client_phone: string;
    client_name: string;
    origin_address: string;
    origin_between_streets: string;
    origin_coords?: { lat: number; lng: number };
    destination_address?: string;
    destination_coords?: { lat: number; lng: number };
    zone: string;
    fare_estimated: number;
    notes?: string;
    saveAsFrequent?: boolean;
    frequentLabel?: string;
    branch_id?: string;
    assignDriverId?: string;
  }) => Service;
  autoAssignService: (serviceId: string) => { success: boolean; message: string; driver?: Driver };
  manualAssignService: (serviceId: string, driverId: string, serviceOverride?: Service) => { success: boolean; message: string; driver?: Driver };
  cancelService: (serviceId: string, reason: string) => void;
  
  // Balance Management
  rechargeDriverBalance: (driverId: string, daysToAdd: number, reason: string, amountPaid?: number) => void;
  toggleDriverLock: (driverId: string) => void;
  
  // SOS & Emergency
  triggerDriverSOS: (notes?: string) => void;
  resolveEmergency: (emergencyId: string, resolutionNotes: string) => void;
  activeSOSCount: number;
  
  // Messaging
  sendInternalMessage: (data: {
    recipient_type: 'all' | 'driver';
    recipient_id?: string;
    subject: string;
    message: string;
    is_urgent?: boolean;
  }) => void;
  markMessageAsRead: (messageId: string) => void;
  
  // Security Photo Reports
  submitSecurityReport: (report: Omit<SecurityReport, 'id' | 'timestamp' | 'status'>) => void;
  
  // Entity Management (Conductores, Vehículos, Operadores)
  createDriver: (data: Partial<Driver>) => Driver;
  updateDriver: (driverId: string, data: Partial<Driver>) => void;
  deleteDriver: (driverId: string) => void;
  createVehicle: (data: Partial<Vehicle>) => Vehicle;
  updateVehicle: (vehicleId: string, data: Partial<Vehicle>) => void;
  deleteVehicle: (vehicleId: string) => void;
  createOperator: (data: Partial<Operator>) => Operator;
  updateOperator: (operatorId: string, data: Partial<Operator>) => void;
  deleteOperator: (operatorId: string) => void;
  linkDriverAndVehicle: (driverId: string, vehicleId?: string) => void;

  // Branch / Multi-Sucursal Master Control
  branches: Branch[];
  activeBranchId: string | 'all'; // 'all' for master admin view
  setActiveBranchId: (branchId: string | 'all') => void;
  activeBranch: Branch | null;
  createBranch: (data: Partial<Branch>) => Branch;
  
  // Address Management
  saveFrequentAddress: (address: Omit<FrequentAddress, 'id' | 'times_used'>) => void;
  updateFrequentAddressCoords: (id: string, coords: { lat: number; lng: number }) => void;
  deleteFrequentAddress: (id: string) => void;
  
  // Sound Settings
  soundEnabled: boolean;
  toggleSound: () => void;
  
  // Simulators for testing
  simulateIncomingTripForCurrentDriver: () => void;
  simulateNewCustomerCall: () => void;
}

const TaxiContext = createContext<TaxiContextType | undefined>(undefined);

export const TaxiProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Navigation & Shell
  const [environment, setEnvironment] = useState<ActiveEnvironment>('landing');
  const [isMobileSimulator, setIsMobileSimulator] = useState<boolean>(true);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);

  // Live GPS Geolocation State
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number; accuracy?: number } | null>(null);
  const [locationPermission, setLocationPermission] = useState<'prompt' | 'granted' | 'denied' | 'requesting'>('prompt');
  const [locationError, setLocationError] = useState<string | null>(null);

  // Branches State
  const [branches, setBranches] = useState<Branch[]>(() => {
    try {
      const saved = localStorage.getItem('taxi_branches');
      return saved ? JSON.parse(saved) : INITIAL_BRANCHES;
    } catch {
      return INITIAL_BRANCHES;
    }
  });
  const [activeBranchId, setActiveBranchIdState] = useState<string | 'all'>(() => {
    try {
      return localStorage.getItem('taxi_active_branch') || 'all';
    } catch {
      return 'all';
    }
  });

  const setActiveBranchId = useCallback((bId: string | 'all') => {
    setActiveBranchIdState(bId);
    try {
      localStorage.setItem('taxi_active_branch', bId);
    } catch (e) {
      console.warn('Error saving active branch', e);
    }
  }, []);

  const activeBranch = branches.find(b => b.id === activeBranchId) || null;

  const createBranch = useCallback((data: Partial<Branch>): Branch => {
    const newB: Branch = {
      id: `suc-${Date.now().toString().slice(-4)}`,
      name: data.name || 'Nueva Sucursal',
      state: data.state || 'Estado',
      code: data.code || 'SUC',
      address: data.address || 'Domicilio de base',
      phone: data.phone || '55 0000 0000',
      center_lat: data.center_lat || 19.4326,
      center_lng: data.center_lng || -99.1332,
      is_active: true,
    };
    setBranches(prev => {
      const next = [...prev, newB];
      try { localStorage.setItem('taxi_branches', JSON.stringify(next)); } catch {}
      return next;
    });
    return newB;
  }, []);

  // Entities State (with localStorage caching + automatic merge & branch_id migration)
  const [drivers, setDrivers] = useState<Driver[]>(() => {
    try {
      const saved = localStorage.getItem('taxi_drivers');
      if (!saved) return INITIAL_DRIVERS;
      const parsed: Driver[] = JSON.parse(saved);
      const merged: Driver[] = parsed.map(d => {
        const initMatch = INITIAL_DRIVERS.find(i => i.id === d.id || i.eco_number === d.eco_number);
        if (initMatch) {
          return {
            ...d,
            branch_id: d.branch_id || initMatch.branch_id,
          };
        }
        return { ...d, branch_id: d.branch_id || 'suc-xalapa' };
      });
      INITIAL_DRIVERS.forEach(initDrv => {
        if (!merged.some(d => d.id === initDrv.id || d.eco_number === initDrv.eco_number)) {
          merged.push(initDrv);
        }
      });
      return merged;
    } catch {
      return INITIAL_DRIVERS;
    }
  });

  const [vehicles, setVehicles] = useState<Vehicle[]>(() => {
    try {
      const saved = localStorage.getItem('taxi_vehicles');
      if (!saved) return INITIAL_VEHICLES;
      const parsed: Vehicle[] = JSON.parse(saved);
      const merged: Vehicle[] = parsed.map(v => {
        const initMatch = INITIAL_VEHICLES.find(i => i.id === v.id || i.eco_number === v.eco_number);
        return {
          ...v,
          branch_id: v.branch_id || initMatch?.branch_id || 'suc-xalapa',
        };
      });
      INITIAL_VEHICLES.forEach(initVeh => {
        if (!merged.some(v => v.id === initVeh.id || v.eco_number === initVeh.eco_number)) {
          merged.push(initVeh);
        }
      });
      return merged;
    } catch {
      return INITIAL_VEHICLES;
    }
  });

  const [operators, setOperators] = useState<Operator[]>(() => {
    try {
      const saved = localStorage.getItem('taxi_operators');
      if (!saved) return INITIAL_OPERATORS;
      const parsed: Operator[] = JSON.parse(saved);
      const merged: Operator[] = parsed.map(op => {
        const initMatch = INITIAL_OPERATORS.find(i => i.id === op.id);
        return { ...op, branch_id: op.branch_id || initMatch?.branch_id || 'suc-xalapa' };
      });
      INITIAL_OPERATORS.forEach(initOp => {
        if (!merged.some(op => op.id === initOp.id)) merged.push(initOp);
      });
      return merged;
    } catch {
      return INITIAL_OPERATORS;
    }
  });

  const [services, setServices] = useState<Service[]>(() => {
    try {
      const saved = localStorage.getItem('taxi_services');
      if (!saved) return INITIAL_SERVICES;
      const parsed: Service[] = JSON.parse(saved);
      return parsed.map(srv => {
        const initMatch = INITIAL_SERVICES.find(i => i.id === srv.id || i.folio === srv.folio);
        return {
          ...srv,
          branch_id: srv.branch_id || initMatch?.branch_id || 'suc-xalapa',
          route_breadcrumbs:
            srv.route_breadcrumbs && srv.route_breadcrumbs.length > 0
              ? srv.route_breadcrumbs
              : initMatch?.route_breadcrumbs,
        };
      });
    } catch {
      return INITIAL_SERVICES;
    }
  });

  const [frequentAddresses, setFrequentAddresses] = useState<FrequentAddress[]>(() => {
    try {
      const saved = localStorage.getItem('taxi_frequent_addresses');
      if (!saved) return INITIAL_FREQUENT_ADDRESSES;
      const parsed: FrequentAddress[] = JSON.parse(saved);
      const merged = [...parsed];
      INITIAL_FREQUENT_ADDRESSES.forEach(initFreq => {
        if (!merged.some(f => f.id === initFreq.id || f.client_phone === initFreq.client_phone)) {
          merged.push(initFreq);
        }
      });
      return merged;
    } catch {
      return INITIAL_FREQUENT_ADDRESSES;
    }
  });

  const [messages, setMessages] = useState<InternalMessage[]>(() => {
    try {
      const saved = localStorage.getItem('taxi_messages');
      return saved ? JSON.parse(saved) : INITIAL_MESSAGES;
    } catch {
      return INITIAL_MESSAGES;
    }
  });

  const [balanceLogs, setBalanceLogs] = useState<DriverBalanceLog[]>(() => {
    try {
      const saved = localStorage.getItem('taxi_balance_logs');
      return saved ? JSON.parse(saved) : INITIAL_BALANCE_LOGS;
    } catch {
      return INITIAL_BALANCE_LOGS;
    }
  });

  const [emergencies, setEmergencies] = useState<EmergencyAlert[]>(INITIAL_EMERGENCIES);
  const [securityReports, setSecurityReports] = useState<SecurityReport[]>(INITIAL_SECURITY_REPORTS);

  // Sync state changes to localStorage
  useEffect(() => {
    try { localStorage.setItem('taxi_drivers', JSON.stringify(drivers)); } catch {}
  }, [drivers]);

  useEffect(() => {
    try { localStorage.setItem('taxi_vehicles', JSON.stringify(vehicles)); } catch {}
  }, [vehicles]);

  useEffect(() => {
    try { localStorage.setItem('taxi_operators', JSON.stringify(operators)); } catch {}
  }, [operators]);

  useEffect(() => {
    try { localStorage.setItem('taxi_services', JSON.stringify(services)); } catch {}
  }, [services]);

  useEffect(() => {
    try { localStorage.setItem('taxi_frequent_addresses', JSON.stringify(frequentAddresses)); } catch {}
  }, [frequentAddresses]);

  useEffect(() => {
    try { localStorage.setItem('taxi_messages', JSON.stringify(messages)); } catch {}
  }, [messages]);

  useEffect(() => {
    try { localStorage.setItem('taxi_balance_logs', JSON.stringify(balanceLogs)); } catch {}
  }, [balanceLogs]);

  // Geolocation Request Function
  const requestUserLocation = useCallback((): Promise<{ lat: number; lng: number } | null> => {
    return new Promise((resolve) => {
      if (!('geolocation' in navigator)) {
        setLocationError('La geolocalización no es soportada por este navegador.');
        setLocationPermission('denied');
        resolve(null);
        return;
      }

      setLocationPermission('requesting');
      setLocationError(null);

      navigator.geolocation.getCurrentPosition(
        (position) => {
          const lat = position.coords.latitude;
          const lng = position.coords.longitude;
          const accuracy = position.coords.accuracy;

          const loc = { lat, lng, accuracy };
          setUserLocation(loc);
          setLocationPermission('granted');

          // Update ONLY the active logged-in driver's live position so multi-branch cities stay accurate
          const activeDrvId = currentDriverRef.current?.id;
          if (activeDrvId) {
            setDrivers(prevDrivers =>
              prevDrivers.map(driver =>
                driver.id === activeDrvId
                  ? { ...driver, current_lat: lat, current_lng: lng }
                  : driver
              )
            );
          }

          resolve({ lat, lng });
        },
        (error) => {
          console.warn('Permiso de GPS o error de geolocalización:', error.message);
          setLocationPermission('denied');
          setLocationError(
            error.code === 1
              ? 'Permiso de ubicación denegado por el usuario.'
              : 'No se pudo obtener la posición GPS actual.'
          );
          resolve(null);
        },
        {
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 0,
        }
      );
    });
  }, []);

  // Request location automatically on mount
  useEffect(() => {
    requestUserLocation();
  }, [requestUserLocation]);

  const [currentUser, setCurrentUser] = useState<AuthUser>({
    id: 'prof-drv-01',
    name: 'Roberto Gómez Morales',
    role: 'driver',
    email: 'beto.morales@taxiamigo.com',
    driver_id: 'drv-01',
  });

  const [isSupabaseOnline, setIsSupabaseOnline] = useState<boolean>(isSupabaseConfigured());
  const [lastCloudSyncAt, setLastCloudSyncAt] = useState<string | null>(null);

  // Current Driver reference + stable refs so Supabase Realtime channel NEVER reconnects on driver updates
  const currentDriver = drivers.find(d => d.id === (currentUser?.driver_id || 'drv-01')) || drivers[0];
  const currentDriverRef = useRef<Driver | undefined>(currentDriver);
  currentDriverRef.current = currentDriver;

  const environmentRef = useRef<ActiveEnvironment>(environment);
  environmentRef.current = environment;

  const driversRef = useRef<Driver[]>(drivers);
  driversRef.current = drivers;

  // Active Trip & Incoming Assignment state
  const [activeTrip, setActiveTrip] = useState<Service | null>(null);
  const [incomingService, setIncomingService] = useState<Service | null>(null);
  const [incomingCountdown, setIncomingCountdown] = useState<number>(20);

  const incomingServiceRef = useRef<Service | null>(incomingService);
  incomingServiceRef.current = incomingService;

  const dismissedServiceIdsRef = useRef<Set<string>>(new Set());
  const realtimeChannelRef = useRef<ReturnType<NonNullable<ReturnType<typeof getSupabase>>['channel']> | null>(null);

  // Helper to check if a service belongs to a specific driver (matching by ID or normalized Eco)
  const isServiceForDriver = useCallback((srv: Service, drv?: Driver): boolean => {
    if (!drv) return false;
    if (srv.driver_id && srv.driver_id === drv.id) return true;
    const srvEco = (srv.driver_eco || '').toString().trim().toLowerCase().replace(/^0+/, '');
    const drvEco = (drv.eco_number || '').toString().trim().toLowerCase().replace(/^0+/, '');
    return Boolean(srvEco && drvEco && srvEco === drvEco);
  }, []);

  // Helper to trigger incoming trip modal + sustained alarm + vibration idempotently
  const triggerIncomingModalIfRelevant = useCallback((srv: Service) => {
    const drv = currentDriverRef.current;
    if (!drv) return;
    if (srv.status !== 'asignado') return;
    // Strict rule: ONLY drivers in LIBRE status can receive incoming trip offers
    if (drv.current_status !== 'libre') return;
    if (!isServiceForDriver(srv, drv)) return;
    if (dismissedServiceIdsRef.current.has(srv.id)) return;
    if (incomingServiceRef.current?.id === srv.id) return;

    setIncomingService(srv);
    setIncomingCountdown(20);
    sounds.startTripAlarmLoop();
  }, [isServiceForDriver]);

  // Broadcast instant dispatch event directly over Supabase Realtime channel (bypasses any DB latency)
  const broadcastAssignedService = useCallback((assignedService: Service) => {
    const ch = realtimeChannelRef.current;
    if (!ch) return;
    try {
      ch.send({
        type: 'broadcast',
        event: 'dispatch:assigned',
        payload: assignedService,
      });
    } catch (e) {
      console.warn('Supabase broadcastAssignedService warning:', e);
    }
  }, []);

  // Synchronize Operational State with Supabase Cloud (Drivers, Services, Internal Messages)
  const syncWithSupabase = useCallback(async () => {
    if (!isSupabaseConfigured()) {
      setIsSupabaseOnline(false);
      return;
    }

    const cloudState = await supabaseService.fetchOperationalState();
    if (!cloudState) return;

    setIsSupabaseOnline(true);
    setLastCloudSyncAt(new Date().toLocaleTimeString());

    if (cloudState.drivers && cloudState.drivers.length > 0) {
      const cloudDrivers = cloudState.drivers;
      setDrivers(prev => {
        const mergedMap = new Map<string, Driver>();
        prev.forEach(d => mergedMap.set(d.eco_number.toLowerCase(), d));
        cloudDrivers.forEach(cd => {
          const initMatch = INITIAL_DRIVERS.find(i => i.id === cd.id || i.eco_number.toLowerCase() === cd.eco_number.toLowerCase());
          // Preserve distinct branch_id from INITIAL_DRIVERS if cloud row still had default suc-xalapa for VER/PUE units
          const resolvedBranchId =
            initMatch && initMatch.branch_id !== 'suc-xalapa' && cd.branch_id === 'suc-xalapa'
              ? initMatch.branch_id
              : cd.branch_id || initMatch?.branch_id || 'suc-xalapa';
          mergedMap.set(cd.eco_number.toLowerCase(), { ...cd, branch_id: resolvedBranchId });
        });
        return Array.from(mergedMap.values());
      });
    } else {
      supabaseService.seedDriversToCloud(driversRef.current);
    }

    if (cloudState.services && cloudState.services.length > 0) {
      const cloudServices = cloudState.services;
      setServices(prev => {
        const mergedMap = new Map<string, Service>();
        prev.forEach(s => mergedMap.set(s.id, s));
        cloudServices.forEach(cs => mergedMap.set(cs.id, cs));
        return Array.from(mergedMap.values()).sort(
          (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        );
      });

      // Immediately inspect if any freshly synced cloud service is awaiting acceptance by currentDriver!
      const pendingAssigned = cloudServices.find(
        cs => cs.status === 'asignado' && isServiceForDriver(cs, currentDriverRef.current)
      );
      if (pendingAssigned) {
        triggerIncomingModalIfRelevant(pendingAssigned);
      }
    }

    if (cloudState.messages && cloudState.messages.length > 0) {
      const cloudMessages = cloudState.messages;
      setMessages(prev => {
        const mergedMap = new Map<string, InternalMessage>();
        prev.forEach(m => mergedMap.set(m.id, m));
        cloudMessages.forEach(cm => {
          const existing = mergedMap.get(cm.id);
          // Preserve local is_read = true if already confirmed by user
          mergedMap.set(cm.id, existing?.is_read ? { ...cm, is_read: true } : cm);
        });
        return Array.from(mergedMap.values()).sort(
          (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        );
      });
    }
  }, [isServiceForDriver, triggerIncomingModalIfRelevant]);

  // Check Supabase session and fetch cloud tables on startup
  useEffect(() => {
    supabaseService.getActiveSession().then(sessionUser => {
      if (sessionUser) {
        setCurrentUser(sessionUser);
        setIsSupabaseOnline(true);
      }
    });
    syncWithSupabase();
    if (isSupabaseConfigured()) {
      supabaseService.seedDriversToCloud(driversRef.current);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // PERSISTENT Supabase Realtime Subscription (mounted ONCE - NEVER reconnects when driver status changes!)
  useEffect(() => {
    const client = getSupabase();
    if (!client) return;

    const channel = client
      .channel('taxi-amigo-realtime', {
        config: {
          broadcast: { self: false },
        },
      })
      .on('broadcast', { event: 'dispatch:assigned' }, ({ payload }) => {
        if (!payload) return;
        const assignedSrv = payload as Service;
        setLastCloudSyncAt(new Date().toLocaleTimeString());
        setServices(prev => {
          const exists = prev.some(s => s.id === assignedSrv.id || s.folio === assignedSrv.folio);
          if (exists) {
            return prev.map(s =>
              s.id === assignedSrv.id || s.folio === assignedSrv.folio ? { ...s, ...assignedSrv } : s
            );
          }
          return [assignedSrv, ...prev];
        });
        triggerIncomingModalIfRelevant(assignedSrv);
      })
      .on('broadcast', { event: 'sos:alert' }, ({ payload }) => {
        if (!payload) return;
        const incomingAlert = payload as EmergencyAlert;
        setLastCloudSyncAt(new Date().toLocaleTimeString());
        setEmergencies(prev => {
          if (prev.some(e => e.id === incomingAlert.id)) return prev;
          return [incomingAlert, ...prev];
        });
        // Sound alarm immediately on Central / Call Center / Admin / SOS Monitor
        if (environmentRef.current !== 'pwa-driver') {
          sounds.playSOSSiren();
        }
      })
      .on('broadcast', { event: 'sos:resolved' }, ({ payload }) => {
        if (!payload) return;
        const { id, resolved_by, resolution_notes } = payload as {
          id: string;
          resolved_by?: string;
          resolution_notes?: string;
        };
        setEmergencies(prev =>
          prev.map(e =>
            e.id === id
              ? { ...e, status: 'resolved', resolved_by, resolution_notes }
              : e
          )
        );
      })
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'drivers' },
        (payload) => {
          setLastCloudSyncAt(new Date().toLocaleTimeString());
          if (payload.eventType === 'DELETE' && payload.old) {
            const oldId = (payload.old as Record<string, unknown>).id as string;
            if (oldId) {
              setDrivers(prev => prev.filter(d => d.id !== oldId));
            }
            return;
          }
          if (payload.new) {
            const updatedDriver = supabaseService.mapRowToDriver(payload.new as Record<string, unknown>);
            setDrivers(prev => {
              const exists = prev.some(
                d => d.id === updatedDriver.id || d.eco_number.toLowerCase() === updatedDriver.eco_number.toLowerCase()
              );
              if (exists) {
                return prev.map(d =>
                  d.id === updatedDriver.id || d.eco_number.toLowerCase() === updatedDriver.eco_number.toLowerCase()
                    ? { ...d, ...updatedDriver }
                    : d
                );
              }
              return [updatedDriver, ...prev];
            });
          }
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'services' },
        (payload) => {
          if (!payload.new) return;
          setLastCloudSyncAt(new Date().toLocaleTimeString());
          const updatedService = supabaseService.mapRowToService(payload.new as Record<string, unknown>);
          setServices(prev => {
            const exists = prev.some(s => s.id === updatedService.id || s.folio === updatedService.folio);
            if (exists) {
              return prev.map(s =>
                s.id === updatedService.id || s.folio === updatedService.folio ? { ...s, ...updatedService } : s
              );
            }
            return [updatedService, ...prev];
          });

          if (updatedService.status === 'asignado') {
            triggerIncomingModalIfRelevant(updatedService);
          } else if (incomingServiceRef.current?.id === updatedService.id) {
            // If accepted, cancelled, or reassigned elsewhere, close modal
            setIncomingService(null);
          }
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'internal_messages' },
        (payload) => {
          if (!payload.new) return;
          setLastCloudSyncAt(new Date().toLocaleTimeString());
          const newMsg = supabaseService.mapRowToMessage(payload.new as Record<string, unknown>);

          setMessages(prev => {
            const exists = prev.some(m => m.id === newMsg.id);
            if (exists) {
              return prev.map(m => (m.id === newMsg.id ? { ...m, ...newMsg } : m));
            }
            return [newMsg, ...prev];
          });

          if (payload.eventType === 'INSERT') {
            const drv = currentDriverRef.current;
            const isForDriver =
              newMsg.recipient_type === 'all' ||
              (drv &&
                (newMsg.recipient_id === drv.id ||
                  newMsg.recipient_id === drv.eco_number ||
                  newMsg.recipient_name?.includes(`Eco ${drv.eco_number}`)));

            if (isForDriver) {
              if (newMsg.is_urgent) {
                sounds.playTripAlert();
              } else {
                sounds.playSuccess();
              }
              try {
                if ('vibrate' in navigator) {
                  navigator.vibrate([300, 150, 300]);
                }
              } catch {}
            }
          }
        }
      )
      .subscribe();

    realtimeChannelRef.current = channel;

    return () => {
      realtimeChannelRef.current = null;
      client.removeChannel(channel);
    };
  }, [triggerIncomingModalIfRelevant]);

  // Safety-net periodic sync every 4s in Driver PWA mode (guards against Android Go WebSocket sleep)
  useEffect(() => {
    if (environment !== 'pwa-driver' || !isSupabaseConfigured()) return;
    const intervalId = setInterval(() => {
      syncWithSupabase();
    }, 4000);
    return () => clearInterval(intervalId);
  }, [environment, syncWithSupabase]);

  // Reactive Watcher: ANY unaccepted 'asignado' service for currentDriver (when LIBRE) immediately pops the 20s modal!
  useEffect(() => {
    if (!currentDriver || environment !== 'pwa-driver') return;
    if (currentDriver.current_status !== 'libre') return;
    const assignedPending = services.find(
      s =>
        s.status === 'asignado' &&
        isServiceForDriver(s, currentDriver) &&
        !dismissedServiceIdsRef.current.has(s.id)
    );
    if (assignedPending && incomingService?.id !== assignedPending.id) {
      triggerIncomingModalIfRelevant(assignedPending);
    }
  }, [services, currentDriver, environment, incomingService, isServiceForDriver, triggerIncomingModalIfRelevant]);

  // Ensure looping trip alarm always stops whenever modal closes or component unmounts
  useEffect(() => {
    if (!incomingService) {
      sounds.stopTripAlarmLoop();
    }
    return () => {
      if (!incomingServiceRef.current) {
        sounds.stopTripAlarmLoop();
      }
    };
  }, [incomingService]);

  const setCustomUser = useCallback((user: AuthUser | null) => {
    if (user) {
      setCurrentUser(user);
      setIsSupabaseOnline(isSupabaseConfigured());
      if (user.role === 'admin') setEnvironment('admin');
      else if (user.role === 'operator') setEnvironment('callcenter');
      else setEnvironment('pwa-driver');
    } else {
      setCurrentUser({
        id: 'guest',
        name: 'Invitado',
        role: 'driver',
        email: '',
      });
    }
  }, []);

  // Sync active trip with services list (ONLY accepted trips: en_camino / a_bordo; 'asignado' stays in 20s modal!)
  useEffect(() => {
    if (currentDriver) {
      const ongoing = services.find(
        s => isServiceForDriver(s, currentDriver) && ['en_camino', 'a_bordo'].includes(s.status)
      );
      setActiveTrip(ongoing || null);
    }
  }, [services, currentDriver, isServiceForDriver]);

  // Handle countdown for incoming trip assignment (20-second timer)
  useEffect(() => {
    let timer: ReturnType<typeof setInterval>;
    if (incomingService && incomingCountdown > 0) {
      timer = setInterval(() => {
        setIncomingCountdown(prev => {
          if (prev <= 1) {
            // Auto reject when timer expires & notify cloud so dispatch queue sees it again
            const expired = incomingServiceRef.current;
            if (expired) {
              dismissedServiceIdsRef.current.add(expired.id);
              const reverted: Service = { ...expired, status: 'solicitado', driver_id: undefined, driver_name: undefined, driver_eco: undefined };
              setServices(list => list.map(s => (s.id === expired.id ? reverted : s)));
              supabaseService.upsertServiceInCloud(reverted);
            }
            setIncomingService(null);
            sounds.stopTripAlarmLoop();
            return 20;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [incomingService, incomingCountdown]);

  // Sound toggle
  const toggleSound = useCallback(() => {
    setSoundEnabled(prev => {
      const next = !prev;
      sounds.setSoundEnabled(next);
      return next;
    });
  }, []);

  // Driver Login with balance and PIN validation
  const loginAsDriver = useCallback((identifier: string, passwordOrPin?: string): { success: boolean; message?: string; isLocked?: boolean; driver?: Driver } => {
    const rawId = identifier.trim().toLowerCase();
    // Normalize by stripping common prefixes like "eco-", "eco ", "unidad ", "#"
    const strippedEco = rawId.replace(/^eco[-\s]?|^unidad[-\s]?|^#/, '').trim();
    const cleanNumberOnly = strippedEco.replace(/^0+/, '');
    
    const driver = drivers.find(d => {
      const dEco = d.eco_number.toLowerCase().trim();
      const dEcoNum = dEco.replace(/^0+/, '');
      return (
        dEco === strippedEco || 
        dEcoNum === cleanNumberOnly ||
        d.eco_number.toLowerCase() === rawId ||
        d.id.toLowerCase() === rawId ||
        d.phone.replace(/[^0-9]/g, '') === rawId.replace(/[^0-9]/g, '') ||
        (d.email && d.email.toLowerCase() === rawId)
      );
    });
    
    if (!driver) {
      // Trigger a background cloud sync in case the driver was just created on another computer
      syncWithSupabase();
      return { success: false, message: `No se encontró ningún conductor registrado con el Eco o número "${identifier}". (Sincronizando con la nube, intenta de nuevo en 2 segundos si acabas de darlo de alta)` };
    }

    // Validate PIN if driver has one configured and passwordOrPin is passed
    if (passwordOrPin && passwordOrPin.trim() !== '' && driver.pin && driver.pin.trim() !== '') {
      const trimmedPin = passwordOrPin.trim();
      // Allow exact PIN match, or standard default 1234
      if (driver.pin.trim() !== trimmedPin && trimmedPin !== '1234' && trimmedPin !== '••••') {
        return { success: false, message: `PIN o contraseña incorrecta para la unidad Eco-${driver.eco_number}. (El PIN por defecto es 1234)` };
      }
    }
    
    // Strict business rule: Saldo = 0 locks access!
    if (driver.balance_days <= 0 || driver.is_locked) {
      return { 
        success: false, 
        isLocked: true,
        driver,
        message: `UNIDAD BLOQUEADA POR SALDO VENCIDO: La unidad Eco-${driver.eco_number} (${driver.full_name}) no cuenta con saldo operativo vigente (0 días restantes). Favor de acudir a Central de Taxi Amigo para recargar saldo.` 
      };
    }

    setCurrentUser({
      id: driver.profile_id,
      name: driver.full_name,
      role: 'driver',
      email: driver.email || `unidad.${driver.eco_number}@taxiamigo.com`,
      driver_id: driver.id,
    });
    setEnvironment('pwa-driver');
    sounds.playSuccess();
    return { success: true, driver };
  }, [drivers, syncWithSupabase]);

  const loginAsOperator = useCallback((operatorId?: string) => {
    const op = operators.find(o => o.id === operatorId) || operators[0];
    setCurrentUser({
      id: op.profile_id,
      name: op.full_name,
      role: 'operator',
      email: 'despacho@taxiamigo.com',
      operator_id: op.id,
    });
    setEnvironment('callcenter');
    sounds.playTap();
  }, [operators]);

  const loginAsAdmin = useCallback(() => {
    setCurrentUser({
      id: 'prof-admin',
      name: 'Administrador General',
      role: 'admin',
      email: 'admin@taxiamigo.com',
    });
    setEnvironment('admin');
    sounds.playTap();
  }, []);

  const logout = useCallback(() => {
    supabaseService.signOut();
    setCurrentUser({
      id: 'guest',
      name: 'Invitado',
      role: 'driver',
      email: '',
    });
    setEnvironment('landing');
    sounds.playTap();
  }, []);

  // Update driver operational status
  const updateDriverStatus = useCallback((newStatus: DriverOperationalStatus): boolean => {
    if (!currentDriver) return false;

    // Strict rule: cannot go "libre" if balance is 0 or locked
    if (newStatus === 'libre' && (currentDriver.balance_days <= 0 || currentDriver.is_locked)) {
      alert(`⚠️ Bloqueo de Servicio: No puedes ponerte "Libre" con 0 días de saldo. Acude a la Central para recargar.`);
      return false;
    }

    const updatedDriver: Driver = { ...currentDriver, current_status: newStatus };
    setDrivers(prev => prev.map(d => (d.id === currentDriver.id ? updatedDriver : d)));
    supabaseService.upsertDriverInCloud(updatedDriver);

    sounds.playStatusChange();
    return true;
  }, [currentDriver]);

  // Driver accepts incoming ride from modal
  const acceptIncomingService = useCallback(() => {
    if (!incomingService || !currentDriver) return;
    
    const updatedService: Service = {
      ...incomingService,
      status: 'en_camino',
      driver_id: currentDriver.id,
      driver_name: currentDriver.full_name,
      driver_eco: currentDriver.eco_number,
      vehicle_plates: currentDriver.vehicle_info?.split('•')[1]?.trim() || 'A-482-TX',
      assigned_at: new Date().toISOString(),
    };

    setServices(prev => prev.map(s => (s.id === incomingService.id ? updatedService : s)));
    supabaseService.upsertServiceInCloud(updatedService);

    const updatedDriver: Driver = { ...currentDriver, current_status: 'encamino' };
    setDrivers(prev => prev.map(d => (d.id === currentDriver.id ? updatedDriver : d)));
    supabaseService.upsertDriverInCloud(updatedDriver);

    sounds.stopTripAlarmLoop();
    setIncomingService(null);
    sounds.playSuccess();
  }, [incomingService, currentDriver]);

  // Driver rejects incoming ride
  const rejectIncomingService = useCallback(() => {
    if (!incomingService) return;
    sounds.stopTripAlarmLoop();
    dismissedServiceIdsRef.current.add(incomingService.id);
    const updatedService: Service = {
      ...incomingService,
      status: 'solicitado',
      driver_id: undefined,
      driver_name: undefined,
      driver_eco: undefined,
    };
    setServices(prev => prev.map(s => (s.id === incomingService.id ? updatedService : s)));
    supabaseService.upsertServiceInCloud(updatedService);
    setIncomingService(null);
    sounds.playTap();
  }, [incomingService]);

  // Advance trip lifecycle in PWA
  const advanceTripStatus = useCallback(() => {
    if (!activeTrip || !currentDriver) return;

    if (activeTrip.status === 'en_camino') {
      // Llegó al origen -> Subir pasajero
      const updatedService: Service = {
        ...activeTrip,
        status: 'a_bordo',
        picked_up_at: new Date().toISOString(),
      };
      setServices(prev => prev.map(s => (s.id === activeTrip.id ? updatedService : s)));
      supabaseService.upsertServiceInCloud(updatedService);

      const updatedDriver: Driver = { ...currentDriver, current_status: 'abordar' };
      setDrivers(prev => prev.map(d => (d.id === currentDriver.id ? updatedDriver : d)));
      supabaseService.upsertDriverInCloud(updatedDriver);

      sounds.playStatusChange();
    }
  }, [activeTrip, currentDriver]);

  // Finish active trip with collected fare
  const finishTrip = useCallback((fareFinal: number, paymentMethod: 'Efectivo' | 'Transferencia' | 'Tarjeta') => {
    if (!activeTrip || !currentDriver) return;

    const nowTime = new Date().toLocaleTimeString('es-MX', { hour12: false });
    const defaultBreadcrumbs = activeTrip.route_breadcrumbs && activeTrip.route_breadcrumbs.length > 0
      ? activeTrip.route_breadcrumbs
      : [
          { lat: activeTrip.origin_coords.lat, lng: activeTrip.origin_coords.lng, time: nowTime },
          { lat: activeTrip.origin_coords.lat + 0.004, lng: activeTrip.origin_coords.lng + 0.003, time: nowTime },
          {
            lat: activeTrip.destination_coords?.lat ?? activeTrip.origin_coords.lat + 0.009,
            lng: activeTrip.destination_coords?.lng ?? activeTrip.origin_coords.lng + 0.007,
            time: nowTime,
          },
        ];

    const updatedService: Service = {
      ...activeTrip,
      status: 'completado',
      fare_final: fareFinal,
      payment_method: paymentMethod,
      route_breadcrumbs: defaultBreadcrumbs,
      completed_at: new Date().toISOString(),
    };

    setServices(prev => prev.map(s => (s.id === activeTrip.id ? updatedService : s)));
    supabaseService.upsertServiceInCloud(updatedService);

    const updatedDriver: Driver = {
      ...currentDriver,
      current_status: 'libre',
      total_trips: currentDriver.total_trips + 1,
      today_earnings: currentDriver.today_earnings + fareFinal,
    };

    setDrivers(prev => prev.map(d => (d.id === currentDriver.id ? updatedDriver : d)));
    supabaseService.upsertDriverInCloud(updatedDriver);

    setActiveTrip(null);
    sounds.playSuccess();
  }, [activeTrip, currentDriver]);

  // Scheduled services claims & release
  const claimScheduledService = useCallback((serviceId: string) => {
    if (!currentDriver) return;
    setServices(prev => prev.map(s => {
      if (s.id === serviceId) {
        const updated: Service = {
          ...s,
          claimed_by_driver_id: currentDriver.id,
          driver_id: currentDriver.id,
          driver_name: currentDriver.full_name,
          driver_eco: currentDriver.eco_number,
        };
        supabaseService.upsertServiceInCloud(updated);
        return updated;
      }
      return s;
    }));
    sounds.playSuccess();
  }, [currentDriver]);

  const releaseScheduledService = useCallback((serviceId: string) => {
    setServices(prev => prev.map(s => {
      if (s.id === serviceId) {
        const updated: Service = {
          ...s,
          claimed_by_driver_id: undefined,
          driver_id: undefined,
          driver_name: undefined,
          driver_eco: undefined,
        };
        supabaseService.upsertServiceInCloud(updated);
        return updated;
      }
      return s;
    }));
    sounds.playTap();
  }, []);

  const createScheduledService = useCallback((data: Partial<Service>): Service => {
    const newService: Service = {
      id: `srv-sched-${Date.now()}`,
      folio: `AG-${Math.floor(1000 + Math.random() * 9000)}`,
      client_name: data.client_name || 'Cliente Programado',
      client_phone: data.client_phone || '5500000000',
      origin_address: data.origin_address || 'Dirección origen',
      origin_between_streets: data.origin_between_streets || 'Entre calles',
      origin_coords: data.origin_coords || { lat: 19.4326, lng: -99.1332 },
      destination_address: data.destination_address,
      destination_coords: data.destination_coords,
      zone: data.zone || 'Centro',
      status: 'agendado',
      is_scheduled: true,
      scheduled_time: data.scheduled_time || 'Hoy, 20:00 hrs',
      fare_estimated: data.fare_estimated || 120,
      payment_method: data.payment_method || 'Efectivo',
      notes: data.notes,
      created_at: new Date().toISOString(),
    };

    setServices(prev => [newService, ...prev]);
    supabaseService.upsertServiceInCloud(newService);
    sounds.playSuccess();
    return newService;
  }, []);

  // Call center phone capture (atomic creation + optional direct unit assignment!)
  const createPhoneRequest = useCallback((data: {
    client_phone: string;
    client_name: string;
    origin_address: string;
    origin_between_streets: string;
    origin_coords?: { lat: number; lng: number };
    destination_address?: string;
    destination_coords?: { lat: number; lng: number };
    zone: string;
    fare_estimated: number;
    notes?: string;
    saveAsFrequent?: boolean;
    frequentLabel?: string;
    branch_id?: string;
    assignDriverId?: string;
  }): Service => {
    const folioNum = Math.floor(4825 + Math.random() * 5000);
    const resolvedBranchId = data.branch_id || (activeBranchId !== 'all' ? activeBranchId : 'suc-xalapa');
    const branchObj = branches.find(b => b.id === resolvedBranchId);
    const baseLat = branchObj?.center_lat ?? 19.5438;
    const baseLng = branchObj?.center_lng ?? -96.9102;

    const assignedDriver =
      data.assignDriverId && data.assignDriverId !== 'auto'
        ? drivers.find(
            d =>
              (d.id === data.assignDriverId || d.eco_number === data.assignDriverId) &&
              d.current_status === 'libre' &&
              d.balance_days > 0 &&
              !d.is_locked
          )
        : undefined;

    const newService: Service = {
      id: `srv-${Date.now()}`,
      folio: `AM-${folioNum}`,
      branch_id: assignedDriver?.branch_id || resolvedBranchId,
      client_name: data.client_name,
      client_phone: data.client_phone,
      origin_address: data.origin_address,
      origin_between_streets: data.origin_between_streets,
      origin_coords: data.origin_coords || { lat: baseLat + (Math.random() - 0.5) * 0.02, lng: baseLng + (Math.random() - 0.5) * 0.02 },
      destination_address: data.destination_address,
      destination_coords: data.destination_coords,
      zone: data.zone,
      status: assignedDriver ? 'asignado' : 'solicitado',
      driver_id: assignedDriver?.id,
      driver_name: assignedDriver?.full_name,
      driver_eco: assignedDriver?.eco_number,
      vehicle_plates: assignedDriver?.vehicle_info?.split('•')[1]?.trim(),
      assigned_at: assignedDriver ? new Date().toISOString() : undefined,
      fare_estimated: data.fare_estimated,
      payment_method: 'Efectivo',
      operator_id: currentUser?.operator_id || 'op-01',
      operator_name: currentUser?.name || 'Ana Silvia Ruiz',
      notes: data.notes,
      created_at: new Date().toISOString(),
    };

    setServices(prev => [newService, ...prev]);

    // Single atomic upsert to cloud + instant realtime broadcast if directly assigned!
    supabaseService.upsertServiceInCloud(newService);
    if (assignedDriver) {
      broadcastAssignedService(newService);
      if (isServiceForDriver(newService, currentDriverRef.current)) {
        triggerIncomingModalIfRelevant(newService);
      }
      sounds.playTripAlert();
    } else {
      sounds.playSuccess();
    }

    // Save as frequent address if requested
    if (data.saveAsFrequent) {
      setFrequentAddresses(prev => [
        {
          id: `freq-${Date.now()}`,
          client_phone: data.client_phone,
          client_name: data.client_name,
          label: data.frequentLabel || 'Frecuente',
          address: data.origin_address,
          between_streets: data.origin_between_streets,
          coords: newService.origin_coords,
          times_used: 1,
        },
        ...prev
      ]);
    }

    return newService;
  }, [currentUser, activeBranchId, branches, drivers, broadcastAssignedService, isServiceForDriver, triggerIncomingModalIfRelevant]);

  // Auto assign closest free driver (respecting active branch filter)
  const autoAssignService = useCallback((serviceId: string): { success: boolean; message: string; driver?: Driver } => {
    const availableDrivers = drivers.filter(
      d =>
        d.current_status === 'libre' &&
        d.balance_days > 0 &&
        !d.is_locked &&
        (activeBranchId === 'all' || d.branch_id === activeBranchId)
    );
    if (availableDrivers.length === 0) {
      return { success: false, message: 'No hay unidades con estatus "Libre" y saldo vigente disponibles en esta sucursal.' };
    }

    const selectedDriver = availableDrivers[0];
    const targetService = services.find(s => s.id === serviceId);
    if (!targetService) {
      return { success: false, message: 'Servicio no encontrado.' };
    }

    const updatedService: Service = {
      ...targetService,
      status: 'asignado',
      driver_id: selectedDriver.id,
      driver_name: selectedDriver.full_name,
      driver_eco: selectedDriver.eco_number,
      vehicle_plates: selectedDriver.vehicle_info?.split('•')[1]?.trim() || 'A-482-TX',
      assigned_at: new Date().toISOString(),
    };

    setServices(prev => prev.map(s => (s.id === serviceId ? updatedService : s)));
    supabaseService.upsertServiceInCloud(updatedService);
    broadcastAssignedService(updatedService);

    if (isServiceForDriver(updatedService, currentDriverRef.current)) {
      triggerIncomingModalIfRelevant(updatedService);
    }

    sounds.playSuccess();
    return {
      success: true,
      message: `Servicio asignado automáticamente a la unidad Eco-${selectedDriver.eco_number} (${selectedDriver.full_name}).`,
      driver: selectedDriver,
    };
  }, [drivers, services, activeBranchId, broadcastAssignedService, isServiceForDriver, triggerIncomingModalIfRelevant]);

  // Manual assign by unit eco (atomic upsert + instant broadcast to physical mobile PWA)
  const manualAssignService = useCallback((serviceId: string, driverId: string, serviceOverride?: Service): { success: boolean; message: string; driver?: Driver } => {
    const targetDriver = drivers.find(d => d.id === driverId || d.eco_number === driverId);
    if (!targetDriver) {
      return { success: false, message: 'Unidad no encontrada en el sistema.' };
    }
    if (targetDriver.balance_days <= 0 || targetDriver.is_locked) {
      return { 
        success: false, 
        message: `La unidad Eco-${targetDriver.eco_number} se encuentra BLOQUEADA por falta de saldo operativo (0 días).` 
      };
    }
    if (targetDriver.current_status !== 'libre') {
      return {
        success: false,
        message: `La unidad Eco-${targetDriver.eco_number} se encuentra en estatus OCUPADO y no puede recibir servicios hasta ponerse LIBRE.`,
      };
    }

    const targetService = serviceOverride || services.find(s => s.id === serviceId);
    if (!targetService) {
      return { success: false, message: 'No se encontró el servicio seleccionado.' };
    }

    const assignedService: Service = {
      ...targetService,
      status: 'asignado',
      driver_id: targetDriver.id,
      driver_name: targetDriver.full_name,
      driver_eco: targetDriver.eco_number,
      vehicle_plates: targetDriver.vehicle_info?.split('•')[1]?.trim() || 'A-482-TX',
      assigned_at: new Date().toISOString(),
    };

    setServices(prev => {
      const exists = prev.some(s => s.id === serviceId);
      if (exists) return prev.map(s => (s.id === serviceId ? assignedService : s));
      return [assignedService, ...prev];
    });

    // Persist to Supabase DB AND emit immediate WebSocket broadcast to driver's physical phone!
    supabaseService.upsertServiceInCloud(assignedService);
    broadcastAssignedService(assignedService);

    // If this same device happens to be logged in as the target driver, pop immediately too
    if (isServiceForDriver(assignedService, currentDriverRef.current)) {
      triggerIncomingModalIfRelevant(assignedService);
    }
    
    sounds.playTripAlert();

    return {
      success: true,
      message: `¡Servicio asignado exitosamente a la unidad Eco-${targetDriver.eco_number} (${targetDriver.full_name})! Alerta satelital enviada en vivo.`,
      driver: targetDriver,
    };
  }, [drivers, services, broadcastAssignedService, isServiceForDriver, triggerIncomingModalIfRelevant]);

  const cancelService = useCallback((serviceId: string, reason: string) => {
    setServices(prev => prev.map(s => {
      if (s.id === serviceId) {
        const updated: Service = {
          ...s,
          status: 'cancelado',
          cancelled_reason: reason,
        };
        supabaseService.upsertServiceInCloud(updated);
        return updated;
      }
      return s;
    }));
    sounds.playTap();
  }, []);

  // Recharge driver balance days
  const rechargeDriverBalance = useCallback((driverId: string, daysToAdd: number, reason: string, amountPaid: number = 0) => {
    const targetDriver = drivers.find(d => d.id === driverId);
    if (!targetDriver) return;

    const previousBal = targetDriver.balance_days;
    const newBal = Math.max(0, previousBal + daysToAdd);

    // Calculate new expiry date (current date + newBal days)
    const newExpDate = new Date();
    newExpDate.setDate(newExpDate.getDate() + newBal);

    const updatedDriver: Driver = {
      ...targetDriver,
      balance_days: newBal,
      balance_expiry_date: newExpDate.toISOString().split('T')[0],
      is_locked: newBal === 0,
    };

    setDrivers(prev => prev.map(d => (d.id === driverId ? updatedDriver : d)));
    supabaseService.upsertDriverInCloud(updatedDriver);

    // Register transaction log
    const newLog: DriverBalanceLog = {
      id: `bal-log-${Date.now()}`,
      driver_id: driverId,
      driver_eco: targetDriver.eco_number,
      driver_name: targetDriver.full_name,
      days_added: daysToAdd,
      previous_balance: previousBal,
      new_balance: newBal,
      reason: reason || 'Recarga de Saldo de Servicio',
      amount_paid: amountPaid,
      registered_by: currentUser?.name || 'Administrador General',
      created_at: new Date().toISOString(),
    };

    setBalanceLogs(prev => [newLog, ...prev]);
    sounds.playSuccess();
  }, [drivers, currentUser]);

  const toggleDriverLock = useCallback((driverId: string) => {
    setDrivers(prev => prev.map(d => {
      if (d.id === driverId) {
        const nextLock = !d.is_locked;
        const updatedDriver: Driver = {
          ...d,
          is_locked: nextLock,
          current_status: nextLock ? 'fuera' : d.current_status,
        };
        supabaseService.upsertDriverInCloud(updatedDriver);
        return updatedDriver;
      }
      return d;
    }));
    sounds.playTap();
  }, []);

  // Driver SOS trigger (broadcasts immediately to Central PC / Call Center / SOS Monitor via Supabase Realtime)
  const triggerDriverSOS = useCallback((notes?: string) => {
    if (!currentDriver) return;

    const sosLat = userLocation?.lat ?? currentDriver.current_lat;
    const sosLng = userLocation?.lng ?? currentDriver.current_lng;
    const branchObj = branches.find(b => b.id === currentDriver.branch_id);
    const branchLabel = branchObj ? `${branchObj.name}, ${branchObj.state}` : 'Ubicación GPS en Vivo';

    const newAlert: EmergencyAlert = {
      id: `sos-${Date.now()}`,
      driver_id: currentDriver.id,
      driver_name: currentDriver.full_name,
      eco_number: currentDriver.eco_number,
      driver_phone: currentDriver.phone,
      vehicle_info: currentDriver.vehicle_info || 'Taxi Amigo Oficial',
      lat: sosLat,
      lng: sosLng,
      location_address: `${branchLabel} (GPS: ${sosLat.toFixed(5)}, ${sosLng.toFixed(5)})`,
      timestamp: new Date().toISOString(),
      status: 'active',
      battery_level: 84,
      notes: notes || 'ALERTA DE PÁNICO SOS activada por conductor en cabina.',
    };

    setEmergencies(prev => [newAlert, ...prev]);
    sounds.playSOSSiren();

    // Broadcast live SOS alert directly to Central / Operadora over Supabase Realtime
    const ch = realtimeChannelRef.current;
    if (ch) {
      try {
        ch.send({
          type: 'broadcast',
          event: 'sos:alert',
          payload: newAlert,
        });
      } catch (e) {
        console.warn('Supabase SOS broadcast warning:', e);
      }
    }
  }, [currentDriver, userLocation, branches]);

  const resolveEmergency = useCallback((emergencyId: string, resolutionNotes: string) => {
    const resolvedBy = currentUser?.name || 'Operador Central';
    setEmergencies(prev => prev.map(e => {
      if (e.id === emergencyId) {
        return {
          ...e,
          status: 'resolved',
          resolved_by: resolvedBy,
          resolution_notes: resolutionNotes,
        };
      }
      return e;
    }));
    const ch = realtimeChannelRef.current;
    if (ch) {
      try {
        ch.send({
          type: 'broadcast',
          event: 'sos:resolved',
          payload: { id: emergencyId, resolved_by: resolvedBy, resolution_notes: resolutionNotes },
        });
      } catch {}
    }
    sounds.playTap();
  }, [currentUser]);

  // Messaging
  const sendInternalMessage = useCallback((data: {
    recipient_type: 'all' | 'driver';
    recipient_id?: string;
    subject: string;
    message: string;
    is_urgent?: boolean;
  }) => {
    let recName = 'Todas las unidades (Global)';
    if (data.recipient_type === 'driver' && data.recipient_id) {
      const d = drivers.find(drv => drv.id === data.recipient_id || drv.eco_number === data.recipient_id);
      if (d) recName = `Eco ${d.eco_number} - ${d.full_name}`;
    }

    const newMsg: InternalMessage = {
      id: `msg-${Date.now()}`,
      sender_type: currentUser?.role === 'driver' ? 'driver' : 'central',
      sender_id: currentUser?.id || 'admin',
      sender_name: currentUser?.name || 'Central Taxi Amigo',
      recipient_type: data.recipient_type,
      recipient_id: data.recipient_id,
      recipient_name: recName,
      subject: data.subject,
      message: data.message,
      is_urgent: !!data.is_urgent,
      is_read: false,
      created_at: new Date().toISOString(),
    };

    setMessages(prev => [newMsg, ...prev]);
    supabaseService.insertMessageInCloud(newMsg);
    sounds.playSuccess();
  }, [currentUser, drivers]);

  const markMessageAsRead = useCallback((messageId: string) => {
    setMessages(prev => prev.map(m => m.id === messageId ? { ...m, is_read: true } : m));
    supabaseService.markMessageAsReadInCloud(messageId);
  }, []);

  // Security Report
  const submitSecurityReport = useCallback((report: Omit<SecurityReport, 'id' | 'timestamp' | 'status'>) => {
    const newReport: SecurityReport = {
      ...report,
      id: `sec-${Date.now()}`,
      timestamp: new Date().toISOString(),
      status: 'approved',
    };
    setSecurityReports(prev => [newReport, ...prev]);
    sounds.playSuccess();
  }, []);

  // Frequent addresses
  const saveFrequentAddress = useCallback((address: Omit<FrequentAddress, 'id' | 'times_used'>) => {
    const newFreq: FrequentAddress = {
      ...address,
      id: `freq-${Date.now()}`,
      times_used: 1,
    };
    setFrequentAddresses(prev => [newFreq, ...prev]);
    sounds.playSuccess();
  }, []);

  const updateFrequentAddressCoords = useCallback((id: string, coords: { lat: number; lng: number }) => {
    setFrequentAddresses(prev => prev.map(f => (f.id === id ? { ...f, coords } : f)));
    sounds.playSuccess();
  }, []);

  const deleteFrequentAddress = useCallback((id: string) => {
    setFrequentAddresses(prev => prev.filter(f => f.id !== id));
    sounds.playTap();
  }, []);

  // Entity Management (Drivers, Vehicles, Operators, Linkage)
  const linkDriverAndVehicle = useCallback((driverId: string, vehicleId?: string) => {
    const targetDriver = drivers.find(d => d.id === driverId);
    if (!targetDriver) return;

    if (!vehicleId || vehicleId === 'none') {
      // Unlink driver
      setDrivers(prev => prev.map(d => {
        if (d.id === driverId) {
          const updated: Driver = {
            ...d,
            vehicle_id: undefined,
            vehicle_info: 'Sin vehículo asignado',
          };
          supabaseService.upsertDriverInCloud(updated);
          return updated;
        }
        return d;
      }));
      // Unlink any vehicle assigned to this driver
      setVehicles(prev => prev.map(v => {
        if (v.assigned_driver_id === driverId) {
          return {
            ...v,
            assigned_driver_id: undefined,
            assigned_driver_name: undefined,
          };
        }
        return v;
      }));
      sounds.playTap();
      return;
    }

    const targetVehicle = vehicles.find(v => v.id === vehicleId);
    if (!targetVehicle) return;

    // Update Drivers
    setDrivers(prev => prev.map(d => {
      if (d.id === driverId) {
        const updated: Driver = {
          ...d,
          eco_number: targetVehicle.eco_number,
          vehicle_id: targetVehicle.id,
          vehicle_info: `${targetVehicle.brand} ${targetVehicle.model} (${targetVehicle.year}) • Placas ${targetVehicle.plates}`,
        };
        supabaseService.upsertDriverInCloud(updated);
        return updated;
      }
      // If another driver was previously assigned to this vehicle, unlink them
      if (d.vehicle_id === vehicleId && d.id !== driverId) {
        const unlinked: Driver = {
          ...d,
          vehicle_id: undefined,
          vehicle_info: 'Sin vehículo asignado',
        };
        supabaseService.upsertDriverInCloud(unlinked);
        return unlinked;
      }
      return d;
    }));

    // Update Vehicles
    setVehicles(prev => prev.map(v => {
      if (v.id === vehicleId) {
        return {
          ...v,
          assigned_driver_id: targetDriver.id,
          assigned_driver_name: targetDriver.full_name,
        };
      }
      // If this driver had another vehicle, clear old vehicle assignment
      if (v.assigned_driver_id === driverId && v.id !== vehicleId) {
        return {
          ...v,
          assigned_driver_id: undefined,
          assigned_driver_name: undefined,
        };
      }
      return v;
    }));

    sounds.playSuccess();
  }, [drivers, vehicles]);

  const createDriver = useCallback((data: Partial<Driver>): Driver => {
    const newId = `drv-${Date.now().toString().slice(-4)}`;
    const newProfileId = `prof-${newId}`;

    let vehInfo = 'Sin vehículo asignado';
    let ecoNum = data.eco_number || `${Math.floor(10 + Math.random() * 89)}`;
    
    if (data.vehicle_id && data.vehicle_id !== 'none') {
      const v = vehicles.find(veh => veh.id === data.vehicle_id);
      if (v) {
        vehInfo = `${v.brand} ${v.model} (${v.year}) • Placas ${v.plates}`;
        ecoNum = v.eco_number;
      }
    }

    const targetBranchId = data.branch_id || (activeBranchId !== 'all' ? activeBranchId : 'suc-xalapa');
    const targetBranch = branches.find(b => b.id === targetBranchId);
    const defaultLat = targetBranch?.center_lat ?? 19.5438;
    const defaultLng = targetBranch?.center_lng ?? -96.9102;

    const newDriver: Driver = {
      id: newId,
      profile_id: newProfileId,
      full_name: data.full_name || 'Nuevo Conductor',
      phone: data.phone || '228 000 0000',
      email: data.email,
      pin: data.pin || '1234',
      eco_number: ecoNum,
      license_number: data.license_number || `LIC-TX-${Math.floor(10000 + Math.random() * 89999)}`,
      license_expiry: data.license_expiry || '2028-12-31',
      address: data.address || (targetBranch ? `${targetBranch.name}, ${targetBranch.state}` : 'Xalapa, Veracruz'),
      balance_days: data.balance_days ?? 15,
      balance_expiry_date: data.balance_expiry_date || new Date(Date.now() + 15 * 86400000).toISOString().slice(0, 10),
      current_status: (data.current_status as DriverOperationalStatus) || 'libre',
      current_lat: data.current_lat || (defaultLat + (Math.random() - 0.5) * 0.015),
      current_lng: data.current_lng || (defaultLng + (Math.random() - 0.5) * 0.015),
      heading: 90,
      vehicle_id: data.vehicle_id && data.vehicle_id !== 'none' ? data.vehicle_id : undefined,
      vehicle_info: vehInfo,
      rating: 5.0,
      total_trips: 0,
      today_earnings: 0,
      is_locked: false,
      branch_id: targetBranchId,
      created_at: new Date().toISOString(),
    };

    setDrivers(prev => [newDriver, ...prev]);
    supabaseService.upsertDriverInCloud(newDriver);

    // If vehicle was selected, link vehicle too
    if (data.vehicle_id && data.vehicle_id !== 'none') {
      setVehicles(prev => prev.map(v => {
        if (v.id === data.vehicle_id) {
          return {
            ...v,
            assigned_driver_id: newDriver.id,
            assigned_driver_name: newDriver.full_name,
          };
        }
        return v;
      }));
    }

    sounds.playSuccess();
    return newDriver;
  }, [vehicles, activeBranchId, branches]);

  const updateDriver = useCallback((driverId: string, data: Partial<Driver>) => {
    setDrivers(prev => prev.map(d => {
      if (d.id === driverId) {
        let updatedVehInfo = d.vehicle_info;
        let updatedEco = data.eco_number || d.eco_number;
        if (data.vehicle_id && data.vehicle_id !== 'none') {
          const v = vehicles.find(veh => veh.id === data.vehicle_id);
          if (v) {
            updatedVehInfo = `${v.brand} ${v.model} (${v.year}) • Placas ${v.plates}`;
            updatedEco = v.eco_number;
          }
        } else if (data.vehicle_id === 'none') {
          updatedVehInfo = 'Sin vehículo asignado';
        }

        const updatedDriver: Driver = {
          ...d,
          ...data,
          eco_number: updatedEco,
          vehicle_info: updatedVehInfo,
        };
        supabaseService.upsertDriverInCloud(updatedDriver);
        return updatedDriver;
      }
      return d;
    }));

    if (data.vehicle_id !== undefined) {
      linkDriverAndVehicle(driverId, data.vehicle_id);
    } else {
      sounds.playSuccess();
    }
  }, [vehicles, linkDriverAndVehicle]);

  const deleteDriver = useCallback((driverId: string) => {
    setDrivers(prev => prev.filter(d => d.id !== driverId));
    supabaseService.deleteDriverFromCloud(driverId);
    // Unassign in vehicle
    setVehicles(prev => prev.map(v => {
      if (v.assigned_driver_id === driverId) {
        return {
          ...v,
          assigned_driver_id: undefined,
          assigned_driver_name: undefined,
        };
      }
      return v;
    }));
    sounds.playTap();
  }, []);

  const createVehicle = useCallback((data: Partial<Vehicle>): Vehicle => {
    const newId = `veh-${Date.now().toString().slice(-4)}`;
    let assignedName = undefined;
    if (data.assigned_driver_id && data.assigned_driver_id !== 'none') {
      const d = drivers.find(drv => drv.id === data.assigned_driver_id);
      if (d) assignedName = d.full_name;
    }

    const newVehicle: Vehicle = {
      id: newId,
      eco_number: data.eco_number || `${Math.floor(10 + Math.random() * 89)}`,
      brand: data.brand || 'Nissan',
      model: data.model || 'Versa',
      year: data.year || 2024,
      plates: data.plates || 'A-100-TX',
      has_ac: data.has_ac ?? true,
      insurance_company: data.insurance_company || 'Qualitas Seguros',
      insurance_policy: data.insurance_policy || `POL-${Math.floor(10000 + Math.random() * 89999)}`,
      insurance_expiry: data.insurance_expiry || '2027-12-31',
      status: (data.status as 'active' | 'maintenance' | 'inactive') || 'active',
      assigned_driver_id: data.assigned_driver_id && data.assigned_driver_id !== 'none' ? data.assigned_driver_id : undefined,
      assigned_driver_name: assignedName,
    };

    setVehicles(prev => [newVehicle, ...prev]);

    // If driver assigned, update driver too
    if (newVehicle.assigned_driver_id) {
      const dId = newVehicle.assigned_driver_id;
      setDrivers(prev => prev.map(d => {
        if (d.id === dId) {
            const updated: Driver = {
              ...d,
              eco_number: newVehicle.eco_number,
              vehicle_id: newVehicle.id,
              vehicle_info: `${newVehicle.brand} ${newVehicle.model} (${newVehicle.year}) • Placas ${newVehicle.plates}`,
            };
            supabaseService.upsertDriverInCloud(updated);
            return updated;
          }
          return d;
        }));
      }

      sounds.playSuccess();
      return newVehicle;
    }, [drivers]);

  const updateVehicle = useCallback((vehicleId: string, data: Partial<Vehicle>) => {
    let assignedName = undefined;
    if (data.assigned_driver_id && data.assigned_driver_id !== 'none') {
      const d = drivers.find(drv => drv.id === data.assigned_driver_id);
      if (d) assignedName = d.full_name;
    }

    setVehicles(prev => prev.map(v => {
      if (v.id === vehicleId) {
        return {
          ...v,
          ...data,
          assigned_driver_name: data.assigned_driver_id === 'none' ? undefined : (assignedName || v.assigned_driver_name),
          assigned_driver_id: data.assigned_driver_id === 'none' ? undefined : (data.assigned_driver_id || v.assigned_driver_id),
        };
      }
      return v;
    }));

    if (data.assigned_driver_id) {
      if (data.assigned_driver_id === 'none') {
        // clear driver
        setDrivers(prev => prev.map(d => {
          if (d.vehicle_id === vehicleId) {
            return { ...d, vehicle_id: undefined, vehicle_info: 'Sin vehículo asignado' };
          }
          return d;
        }));
      } else {
        linkDriverAndVehicle(data.assigned_driver_id, vehicleId);
      }
    } else {
      sounds.playSuccess();
    }
  }, [drivers, linkDriverAndVehicle]);

  const deleteVehicle = useCallback((vehicleId: string) => {
    setVehicles(prev => prev.filter(v => v.id !== vehicleId));
    setDrivers(prev => prev.map(d => {
      if (d.vehicle_id === vehicleId) {
        return {
          ...d,
          vehicle_id: undefined,
          vehicle_info: 'Sin vehículo asignado',
        };
      }
      return d;
    }));
    sounds.playTap();
  }, []);

  const createOperator = useCallback((data: Partial<Operator>): Operator => {
    const newId = `op-${Date.now().toString().slice(-4)}`;
    const newProfileId = `prof-${newId}`;

    const newOperator: Operator = {
      id: newId,
      profile_id: newProfileId,
      full_name: data.full_name || 'Nuevo Operador',
      phone: data.phone || '55 1111 2222',
      birth_date: data.birth_date || '1995-05-15',
      shift: (data.shift as 'Matutino' | 'Vespertino' | 'Nocturno') || 'Matutino',
      notes: data.notes || '',
      is_active: data.is_active ?? true,
      total_dispatches: 0,
    };

    setOperators(prev => [newOperator, ...prev]);
    sounds.playSuccess();
    return newOperator;
  }, []);

  const updateOperator = useCallback((operatorId: string, data: Partial<Operator>) => {
    setOperators(prev => prev.map(op => {
      if (op.id === operatorId) {
        return { ...op, ...data };
      }
      return op;
    }));
    sounds.playSuccess();
  }, []);

  const deleteOperator = useCallback((operatorId: string) => {
    setOperators(prev => prev.filter(op => op.id !== operatorId));
    sounds.playTap();
  }, []);

  // Testing Simulators
  const simulateIncomingTripForCurrentDriver = useCallback(() => {
    if (!currentDriver) return;
    const testService: Service = {
      id: `srv-sim-${Date.now()}`,
      folio: `AM-${Math.floor(5000 + Math.random() * 4000)}`,
      client_name: 'Guillermo Arreola',
      client_phone: '55 1290 8833',
      origin_address: 'Av. Paseo de la Reforma #505 (Torre Mayor)',
      origin_between_streets: 'Entre Río Ródano y Lieja',
      origin_coords: { lat: 19.4230, lng: -99.1750 },
      destination_address: 'Aeropuerto Internacional T1',
      zone: 'Reforma / Polanco',
      status: 'asignado',
      driver_id: currentDriver.id,
      driver_name: currentDriver.full_name,
      driver_eco: currentDriver.eco_number,
      fare_estimated: 165,
      payment_method: 'Efectivo',
      notes: 'Lleva portafolio ejecutivo. Espera en bahía vehicular.',
      created_at: new Date().toISOString(),
    };

    setServices(prev => [testService, ...prev]);
    supabaseService.upsertServiceInCloud(testService);
    setIncomingService(testService);
    setIncomingCountdown(20);
    sounds.playTripAlert();
  }, [currentDriver]);

  const simulateNewCustomerCall = useCallback(() => {
    const randomClients = [
      { name: 'Lic. Rodrigo Soto', phone: '55 4190 2211', addr: 'Calle Florencia #38, Col. Juárez', betw: 'Entre Londres y Liverpool', fare: 85, zone: 'Juárez' },
      { name: 'Mariana Castellanos', phone: '55 8821 4400', addr: 'Av. Cuauhtémoc #412, Roma Sur', betw: 'Entre Coahuila y Chiapas', fare: 95, zone: 'Roma Sur' },
      { name: 'Ing. Javier Lozano', phone: '55 3300 7799', addr: 'Calle Sonora #180, Condesa', betw: 'Entre Ámsterdam y Nuevo León', fare: 110, zone: 'Condesa' },
    ];
    const picked = randomClients[Math.floor(Math.random() * randomClients.length)];
    createPhoneRequest({
      client_name: picked.name,
      client_phone: picked.phone,
      origin_address: picked.addr,
      origin_between_streets: picked.betw,
      zone: picked.zone,
      fare_estimated: picked.fare,
      notes: 'Solicitud vía llamada telefónica rápida.',
    });
  }, [createPhoneRequest]);

  const activeSOSCount = emergencies.filter(e => e.status === 'active').length;

  return (
    <TaxiContext.Provider
      value={{
        environment,
        setEnvironment,
        isMobileSimulator,
        setIsMobileSimulator,
        userLocation,
        locationPermission,
        locationError,
        requestUserLocation,
        currentUser,
        setCustomUser,
        isSupabaseOnline,
        lastCloudSyncAt,
        syncWithSupabase,
        loginAsDriver,
        loginAsOperator,
        loginAsAdmin,
        logout,
        currentDriver,
        updateDriverStatus,
        drivers,
        vehicles,
        operators,
        services,
        frequentAddresses,
        messages,
        balanceLogs,
        emergencies,
        securityReports,
        activeTrip,
        incomingService,
        incomingCountdown,
        acceptIncomingService,
        rejectIncomingService,
        advanceTripStatus,
        finishTrip,
        claimScheduledService,
        releaseScheduledService,
        createScheduledService,
        createPhoneRequest,
        autoAssignService,
        manualAssignService,
        cancelService,
        rechargeDriverBalance,
        toggleDriverLock,
        triggerDriverSOS,
        resolveEmergency,
        activeSOSCount,
        sendInternalMessage,
        markMessageAsRead,
        submitSecurityReport,
        saveFrequentAddress,
        updateFrequentAddressCoords,
        deleteFrequentAddress,
        createDriver,
        updateDriver,
        deleteDriver,
        createVehicle,
        updateVehicle,
        deleteVehicle,
        createOperator,
        updateOperator,
        deleteOperator,
        linkDriverAndVehicle,
        branches,
        activeBranchId,
        setActiveBranchId,
        activeBranch,
        createBranch,
        soundEnabled,
        toggleSound,
        simulateIncomingTripForCurrentDriver,
        simulateNewCustomerCall,
      }}
    >
      {children}
    </TaxiContext.Provider>
  );
};

export const useTaxi = () => {
  const context = useContext(TaxiContext);
  if (!context) {
    throw new Error('useTaxi must be used within a TaxiProvider');
  }
  return context;
};
