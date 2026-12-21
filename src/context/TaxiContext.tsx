import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import {
  AuthUser,
  Branch,
  Driver,
  DriverBalanceLog,
  DriverOperationalStatus,
  EmergencyAlert,
  FrequentAddress,
  InternalMessage,
  Operator,
  SecurityReport,
  Service,
  UserRole,
  Vehicle,
} from '../types';
import {
  INITIAL_BALANCE_LOGS,
  INITIAL_BRANCHES,
  INITIAL_DRIVERS,
  INITIAL_EMERGENCIES,
  INITIAL_FREQUENT_ADDRESSES,
  INITIAL_MESSAGES,
  INITIAL_OPERATORS,
  INITIAL_SECURITY_REPORTS,
  INITIAL_SERVICES,
  INITIAL_VEHICLES,
} from '../data/mockDatabase';
import { sounds } from '../services/soundEffects';
import { supabaseService } from '../services/supabaseService';
import { isSupabaseConfigured, getSupabase } from '../services/supabaseClient';

export type ActiveEnvironment = 'landing' | 'pwa-driver' | 'callcenter' | 'admin' | 'sos-monitor';

const SESSION_STORAGE_KEY = 'taxi_active_session';
const OFFLINE_ADMIN_HASH_KEY = 'taxi_offline_staff_hash';
const LEGACY_DEMO_EXPIRY_DATES = new Set(['2026-10-06', '2026-10-16', '2026-09-23', '2026-09-30', '2026-12-15']);

function haversineMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

async function sha256Hex(input: string): Promise<string> {
  const enc = new TextEncoder().encode(input);
  const buf = await crypto.subtle.digest('SHA-256', enc);
  return Array.from(new Uint8Array(buf))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
}

function getDefaultEnvironmentForRole(role?: UserRole): ActiveEnvironment {
  if (role === 'admin' || role === 'superadmin') return 'admin';
  if (role === 'operator') return 'callcenter';
  if (role === 'driver') return 'pwa-driver';
  return 'landing';
}

function canUserAccessEnvironment(user: AuthUser | null, env: ActiveEnvironment, isPilotMode: boolean): boolean {
  if (env === 'landing') return true;
  if (!user || user.id === 'guest') return false;

  if (user.role === 'driver') {
    return env === 'pwa-driver';
  }
  if (user.role === 'operator') {
    return env === 'callcenter' || env === 'sos-monitor';
  }
  if (user.role === 'admin' || user.role === 'superadmin') {
    if (isPilotMode) {
      return env === 'admin' || env === 'callcenter' || env === 'sos-monitor';
    }
    return true;
  }
  return false;
}

interface TaxiContextType {
  // Pilot / Closed Beta Mode & Navigation
  isPilotMode: boolean;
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
  loginAsDriver: (
    ecoNumber: string,
    password?: string
  ) => { success: boolean; message?: string; isLocked?: boolean; driver?: Driver };
  loginWithStaffCredentials: (
    emailOrIdentifier: string,
    password: string
  ) => Promise<{ success: boolean; message?: string; needsBootstrap?: boolean }>;
  bootstrapFirstAdmin: (
    email: string,
    password: string,
    fullName: string
  ) => Promise<{ success: boolean; message?: string }>;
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
  manualAssignService: (
    serviceId: string,
    driverId: string,
    serviceOverride?: Service
  ) => { success: boolean; message: string; driver?: Driver };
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
  activeBranchId: string | 'all';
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

  // Simulators (available only when VITE_ENABLE_DEMO_TOOLS=true)
  simulateIncomingTripForCurrentDriver: () => void;
  simulateNewCustomerCall: () => void;
}

const TaxiContext = createContext<TaxiContextType | undefined>(undefined);

function computeRemainingBalanceDays(expiryDateStr: string): number | null {
  if (!expiryDateStr || !/^\d{4}-\d{2}-\d{2}/.test(expiryDateStr)) return null;
  const expiryEnd = new Date(`${expiryDateStr.slice(0, 10)}T23:59:59`);
  if (Number.isNaN(expiryEnd.getTime())) return null;
  const diffMs = expiryEnd.getTime() - Date.now();
  return Math.max(0, Math.ceil(diffMs / 86400000));
}

function normalizeAndReconcileDriverBalance(driver: Driver): { driver: Driver; changed: boolean } {
  // Normalize legacy demo seed dates once so active test units keep their configured days
  if (driver.balance_days > 0 && LEGACY_DEMO_EXPIRY_DATES.has(driver.balance_expiry_date)) {
    const normalizedExp = new Date(Date.now() + driver.balance_days * 86400000).toISOString().slice(0, 10);
    return {
      driver: { ...driver, balance_expiry_date: normalizedExp },
      changed: true,
    };
  }

  const remaining = computeRemainingBalanceDays(driver.balance_expiry_date);
  if (remaining === null) return { driver, changed: false };

  if (remaining <= 0 && (driver.balance_days > 0 || !driver.is_locked)) {
    return {
      driver: {
        ...driver,
        balance_days: 0,
        is_locked: true,
        current_status: 'fuera',
      },
      changed: true,
    };
  }

  if (remaining > 0 && remaining < driver.balance_days) {
    return {
      driver: {
        ...driver,
        balance_days: remaining,
      },
      changed: true,
    };
  }

  return { driver, changed: false };
}

export const TaxiProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const isPilotMode = import.meta.env.VITE_ENABLE_DEMO_TOOLS !== 'true';

  // Restore saved session (without tokens/passwords) so driver/staff never lose active view on reload
  const [currentUser, setCurrentUserState] = useState<AuthUser | null>(() => {
    try {
      const saved = localStorage.getItem(SESSION_STORAGE_KEY);
      if (!saved) return null;
      const parsed = JSON.parse(saved) as AuthUser;
      if (!parsed || !parsed.id || parsed.id === 'guest') return null;
      return parsed;
    } catch {
      return null;
    }
  });

  const persistSessionUser = useCallback((user: AuthUser | null) => {
    setCurrentUserState(user);
    try {
      if (user && user.id !== 'guest') {
        const safeSession: AuthUser = {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
          eco_number: user.eco_number,
          branch_id: user.branch_id,
          driver_id: user.driver_id,
          operator_id: user.operator_id,
        };
        localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(safeSession));
      } else {
        localStorage.removeItem(SESSION_STORAGE_KEY);
      }
    } catch {}
  }, []);

  const [environment, setEnvironmentState] = useState<ActiveEnvironment>(() => {
    try {
      const saved = localStorage.getItem(SESSION_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as AuthUser;
        if (parsed && parsed.id && parsed.id !== 'guest') {
          return getDefaultEnvironmentForRole(parsed.role);
        }
      }
    } catch {}
    return 'landing';
  });

  const currentUserRef = useRef<AuthUser | null>(currentUser);
  currentUserRef.current = currentUser;

  const setEnvironment = useCallback(
    (env: ActiveEnvironment) => {
      if (!canUserAccessEnvironment(currentUserRef.current, env, isPilotMode)) {
        return;
      }
      setEnvironmentState(env);
    },
    [isPilotMode]
  );

  // Use native full-bleed viewport on mobile or pilot mode; desktop simulator only when non-pilot
  const [isMobileSimulator, setIsMobileSimulator] = useState<boolean>(() => {
    if (typeof window !== 'undefined' && window.innerWidth < 640) return false;
    return true;
  });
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
      phone: data.phone || '228 000 0000',
      center_lat: data.center_lat || 19.5438,
      center_lng: data.center_lng || -96.9102,
      is_active: true,
    };
    setBranches(prev => {
      const next = [...prev, newB];
      try {
        localStorage.setItem('taxi_branches', JSON.stringify(next));
      } catch {}
      return next;
    });
    supabaseService.upsertBranchInCloud(newB);
    return newB;
  }, []);

  // Entities State
  const [drivers, setDrivers] = useState<Driver[]>(() => {
    try {
      const saved = localStorage.getItem('taxi_drivers');
      if (!saved) return INITIAL_DRIVERS;
      const parsed: Driver[] = JSON.parse(saved);
      const merged: Driver[] = parsed.map(d => {
        const initMatch = INITIAL_DRIVERS.find(i => i.id === d.id || i.eco_number === d.eco_number);
        const withBranch: Driver = {
          ...d,
          branch_id: d.branch_id || initMatch?.branch_id || 'suc-xalapa',
        };
        return normalizeAndReconcileDriverBalance(withBranch).driver;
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

  const [emergencies, setEmergencies] = useState<EmergencyAlert[]>(() => {
    try {
      const saved = localStorage.getItem('taxi_emergencies');
      return saved ? JSON.parse(saved) : INITIAL_EMERGENCIES;
    } catch {
      return INITIAL_EMERGENCIES;
    }
  });

  const [securityReports, setSecurityReports] = useState<SecurityReport[]>(() => {
    try {
      const saved = localStorage.getItem('taxi_security_reports');
      return saved ? JSON.parse(saved) : INITIAL_SECURITY_REPORTS;
    } catch {
      return INITIAL_SECURITY_REPORTS;
    }
  });

  // Sync state changes to localStorage
  useEffect(() => {
    try { localStorage.setItem('taxi_branches', JSON.stringify(branches)); } catch {}
  }, [branches]);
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
  useEffect(() => {
    try { localStorage.setItem('taxi_emergencies', JSON.stringify(emergencies)); } catch {}
  }, [emergencies]);
  useEffect(() => {
    try { localStorage.setItem('taxi_security_reports', JSON.stringify(securityReports)); } catch {}
  }, [securityReports]);

  const [isSupabaseOnline, setIsSupabaseOnline] = useState<boolean>(isSupabaseConfigured());
  const [lastCloudSyncAt, setLastCloudSyncAt] = useState<string | null>(null);

  // Current Driver reference + stable refs
  const currentDriver = drivers.find(d => d.id === (currentUser?.driver_id || 'drv-01')) || drivers[0];
  const currentDriverRef = useRef<Driver | undefined>(currentDriver);
  currentDriverRef.current = currentDriver;

  const environmentRef = useRef<ActiveEnvironment>(environment);
  environmentRef.current = environment;

  const driversRef = useRef<Driver[]>(drivers);
  driversRef.current = drivers;

  const vehiclesRef = useRef<Vehicle[]>(vehicles);
  vehiclesRef.current = vehicles;

  const operatorsRef = useRef<Operator[]>(operators);
  operatorsRef.current = operators;

  const frequentAddressesRef = useRef<FrequentAddress[]>(frequentAddresses);
  frequentAddressesRef.current = frequentAddresses;

  // Active Trip & Incoming Assignment state
  const [activeTrip, setActiveTrip] = useState<Service | null>(null);
  const activeTripRef = useRef<Service | null>(activeTrip);
  activeTripRef.current = activeTrip;

  const [incomingService, setIncomingService] = useState<Service | null>(null);
  const [incomingCountdown, setIncomingCountdown] = useState<number>(20);
  const incomingServiceRef = useRef<Service | null>(incomingService);
  incomingServiceRef.current = incomingService;

  const dismissedServiceIdsRef = useRef<Set<string>>(new Set());
  const realtimeChannelRef = useRef<ReturnType<NonNullable<ReturnType<typeof getSupabase>>['channel']> | null>(null);
  const lastCloudGpsPushRef = useRef<{ lat: number; lng: number; at: number } | null>(null);

  // Process a real GPS coordinate update (updates state, throttles Supabase push, records trip breadcrumbs)
  const handleLiveGpsFix = useCallback((lat: number, lng: number, accuracy?: number, heading?: number | null) => {
    setUserLocation({ lat, lng, accuracy });
    setLocationPermission('granted');
    setLocationError(null);

    const activeDrv = currentDriverRef.current;
    const isDriverSession = currentUserRef.current?.role === 'driver' && environmentRef.current === 'pwa-driver';
    if (!activeDrv || !isDriverSession) return;

    const nowMs = Date.now();
    const prevPush = lastCloudGpsPushRef.current;
    const movedMeters = prevPush ? haversineMeters(prevPush.lat, prevPush.lng, lat, lng) : 999;
    const elapsedMs = prevPush ? nowMs - prevPush.at : 999999;
    const shouldPushCloud = elapsedMs >= 10000 || movedMeters >= 20;

    setDrivers(prevDrivers =>
      prevDrivers.map(driver => {
        if (driver.id !== activeDrv.id) return driver;
        const updated: Driver = {
          ...driver,
          current_lat: lat,
          current_lng: lng,
          heading: typeof heading === 'number' && !Number.isNaN(heading) ? Math.round(heading) : driver.heading,
        };
        if (shouldPushCloud) {
          lastCloudGpsPushRef.current = { lat, lng, at: nowMs };
          supabaseService.upsertDriverInCloud(updated);
        }
        return updated;
      })
    );

    // Record real GPS breadcrumb if driver has an active trip
    const trip = activeTripRef.current;
    if (trip && (trip.status === 'en_camino' || trip.status === 'a_bordo')) {
      const existingCrumbs = trip.route_breadcrumbs || [];
      const lastCrumb = existingCrumbs[existingCrumbs.length - 1];
      const crumbDist = lastCrumb ? haversineMeters(lastCrumb.lat, lastCrumb.lng, lat, lng) : 999;
      if (crumbDist >= 15) {
        const nowTime = new Date().toLocaleTimeString('es-MX', { hour12: false });
        const nextCrumbs = [...existingCrumbs, { lat, lng, time: nowTime }];
        const updatedTrip: Service = { ...trip, route_breadcrumbs: nextCrumbs };
        setServices(prev => prev.map(s => (s.id === trip.id ? updatedTrip : s)));
        if (shouldPushCloud) {
          supabaseService.upsertServiceInCloud(updatedTrip);
        }
      }
    }
  }, []);

  // Manual GPS Request Function
  const requestUserLocation = useCallback((): Promise<{ lat: number; lng: number } | null> => {
    return new Promise(resolve => {
      if (!('geolocation' in navigator)) {
        setLocationError('La geolocalización no es soportada por este navegador.');
        setLocationPermission('denied');
        resolve(null);
        return;
      }

      setLocationPermission('requesting');
      setLocationError(null);

      navigator.geolocation.getCurrentPosition(
        position => {
          const lat = position.coords.latitude;
          const lng = position.coords.longitude;
          handleLiveGpsFix(lat, lng, position.coords.accuracy, position.coords.heading);
          resolve({ lat, lng });
        },
        error => {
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
          timeout: 12000,
          maximumAge: 0,
        }
      );
    });
  }, [handleLiveGpsFix]);

  // Request location once on mount; run continuous watchPosition when in Driver PWA
  useEffect(() => {
    requestUserLocation();
  }, [requestUserLocation]);

  useEffect(() => {
    if (environment !== 'pwa-driver' || currentUser?.role !== 'driver') return;
    if (!('geolocation' in navigator)) return;

    const watchId = navigator.geolocation.watchPosition(
      position => {
        handleLiveGpsFix(
          position.coords.latitude,
          position.coords.longitude,
          position.coords.accuracy,
          position.coords.heading
        );
      },
      error => {
        if (error.code === 1) {
          setLocationPermission('denied');
          setLocationError('Permiso de ubicación denegado. Actívalo para despachar viajes cercanos.');
        }
      },
      {
        enableHighAccuracy: true,
        maximumAge: 4000,
        timeout: 15000,
      }
    );

    return () => {
      navigator.geolocation.clearWatch(watchId);
    };
  }, [environment, currentUser?.role, handleLiveGpsFix]);

  // Screen Wake Lock while Driver PWA is active on duty
  useEffect(() => {
    if (environment !== 'pwa-driver' || currentUser?.role !== 'driver') return;
    if (!currentDriver || currentDriver.current_status === 'fuera') return;

    let wakeLockSentinel: { release: () => Promise<void> } | null = null;
    let cancelled = false;

    const acquireWakeLock = async () => {
      try {
        const navAny = navigator as Navigator & {
          wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> };
        };
        if (navAny.wakeLock && document.visibilityState === 'visible' && !cancelled) {
          wakeLockSentinel = await navAny.wakeLock.request('screen');
        }
      } catch {
        // Wake Lock unsupported or battery saver blocked — fail silently
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && !wakeLockSentinel) {
        acquireWakeLock();
      }
    };

    acquireWakeLock();
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (wakeLockSentinel) {
        wakeLockSentinel.release().catch(() => {});
        wakeLockSentinel = null;
      }
    };
  }, [environment, currentUser?.role, currentDriver?.current_status]);

  // Helper to check if a service belongs to a specific driver
  const isServiceForDriver = useCallback((srv: Service, drv?: Driver): boolean => {
    if (!drv) return false;
    if (srv.driver_id && srv.driver_id === drv.id) return true;
    const srvEco = (srv.driver_eco || '').toString().trim().toLowerCase().replace(/^0+/, '');
    const drvEco = (drv.eco_number || '').toString().trim().toLowerCase().replace(/^0+/, '');
    return Boolean(srvEco && drvEco && srvEco === drvEco);
  }, []);

  // Helper to trigger incoming trip modal + sustained alarm + vibration idempotently
  const triggerIncomingModalIfRelevant = useCallback(
    (srv: Service) => {
      const drv = currentDriverRef.current;
      if (!drv) return;
      if (currentUserRef.current?.role !== 'driver') return;
      if (srv.status !== 'asignado') return;
      if (drv.current_status !== 'libre') return;
      if (drv.balance_days <= 0 || drv.is_locked) return;
      if (!isServiceForDriver(srv, drv)) return;
      if (dismissedServiceIdsRef.current.has(srv.id)) return;
      if (incomingServiceRef.current?.id === srv.id) return;

      setIncomingService(srv);
      setIncomingCountdown(20);
      sounds.startTripAlarmLoop();
    },
    [isServiceForDriver]
  );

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

  // Reconcile balance expirations periodically (every 30 mins)
  useEffect(() => {
    const runReconciliation = () => {
      setDrivers(prev => {
        let anyChanged = false;
        const next = prev.map(d => {
          const res = normalizeAndReconcileDriverBalance(d);
          if (res.changed) {
            anyChanged = true;
            supabaseService.upsertDriverInCloud(res.driver);
          }
          return res.driver;
        });
        return anyChanged ? next : prev;
      });
    };

    runReconciliation();
    const id = setInterval(runReconciliation, 30 * 60 * 1000);
    return () => clearInterval(id);
  }, []);

  // Full Synchronize Operational State with Supabase Cloud (all 10 tables)
  const syncWithSupabase = useCallback(async () => {
    if (!isSupabaseConfigured()) {
      setIsSupabaseOnline(false);
      return;
    }

    const cloudState = await supabaseService.fetchOperationalState();
    if (!cloudState) return;

    setIsSupabaseOnline(true);
    setLastCloudSyncAt(new Date().toLocaleTimeString());

    if (cloudState.branches && cloudState.branches.length > 0) {
      setBranches(prev => {
        const map = new Map<string, Branch>();
        prev.forEach(b => map.set(b.id, b));
        cloudState.branches!.forEach(cb => map.set(cb.id, cb));
        return Array.from(map.values());
      });
    }

    if (cloudState.drivers && cloudState.drivers.length > 0) {
      const cloudDrivers = cloudState.drivers;
      setDrivers(prev => {
        const mergedMap = new Map<string, Driver>();
        prev.forEach(d => mergedMap.set(d.eco_number.toLowerCase(), d));
        cloudDrivers.forEach(cd => {
          const initMatch = INITIAL_DRIVERS.find(
            i => i.id === cd.id || i.eco_number.toLowerCase() === cd.eco_number.toLowerCase()
          );
          const resolvedBranchId =
            initMatch && initMatch.branch_id !== 'suc-xalapa' && cd.branch_id === 'suc-xalapa'
              ? initMatch.branch_id
              : cd.branch_id || initMatch?.branch_id || 'suc-xalapa';
          const reconciled = normalizeAndReconcileDriverBalance({ ...cd, branch_id: resolvedBranchId });
          if (reconciled.changed) {
            supabaseService.upsertDriverInCloud(reconciled.driver);
          }
          mergedMap.set(cd.eco_number.toLowerCase(), reconciled.driver);
        });
        return Array.from(mergedMap.values());
      });
    } else if (!isPilotMode) {
      supabaseService.seedDriversToCloud(driversRef.current);
    }

    if (cloudState.vehicles && cloudState.vehicles.length > 0) {
      setVehicles(prev => {
        const map = new Map<string, Vehicle>();
        prev.forEach(v => map.set(v.id, v));
        cloudState.vehicles!.forEach(cv => map.set(cv.id, cv));
        return Array.from(map.values());
      });
    } else if (!isPilotMode) {
      supabaseService.seedVehiclesToCloud(vehiclesRef.current);
    }

    if (cloudState.operators && cloudState.operators.length > 0) {
      setOperators(prev => {
        const map = new Map<string, Operator>();
        prev.forEach(o => map.set(o.id, o));
        cloudState.operators!.forEach(co => map.set(co.id, co));
        return Array.from(map.values());
      });
    } else if (!isPilotMode) {
      supabaseService.seedOperatorsToCloud(operatorsRef.current);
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

      const pendingAssigned = cloudServices.find(
        cs => cs.status === 'asignado' && isServiceForDriver(cs, currentDriverRef.current)
      );
      if (pendingAssigned) {
        triggerIncomingModalIfRelevant(pendingAssigned);
      }
    }

    if (cloudState.frequentAddresses && cloudState.frequentAddresses.length > 0) {
      setFrequentAddresses(prev => {
        const map = new Map<string, FrequentAddress>();
        prev.forEach(f => map.set(f.id, f));
        cloudState.frequentAddresses!.forEach(cf => map.set(cf.id, cf));
        return Array.from(map.values()).sort((a, b) => b.times_used - a.times_used);
      });
    } else if (!isPilotMode) {
      supabaseService.seedFrequentAddressesToCloud(frequentAddressesRef.current);
    }

    if (cloudState.balanceLogs && cloudState.balanceLogs.length > 0) {
      setBalanceLogs(prev => {
        const map = new Map<string, DriverBalanceLog>();
        prev.forEach(b => map.set(b.id, b));
        cloudState.balanceLogs!.forEach(cb => map.set(cb.id, cb));
        return Array.from(map.values()).sort(
          (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        );
      });
    }

    if (cloudState.emergencies && cloudState.emergencies.length > 0) {
      setEmergencies(prev => {
        const map = new Map<string, EmergencyAlert>();
        prev.forEach(e => map.set(e.id, e));
        cloudState.emergencies!.forEach(ce => map.set(ce.id, ce));
        return Array.from(map.values()).sort(
          (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
        );
      });
    }

    if (cloudState.messages && cloudState.messages.length > 0) {
      const cloudMessages = cloudState.messages;
      setMessages(prev => {
        const mergedMap = new Map<string, InternalMessage>();
        prev.forEach(m => mergedMap.set(m.id, m));
        cloudMessages.forEach(cm => {
          const existing = mergedMap.get(cm.id);
          mergedMap.set(cm.id, existing?.is_read ? { ...cm, is_read: true } : cm);
        });
        return Array.from(mergedMap.values()).sort(
          (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        );
      });
    }

    if (cloudState.securityReports && cloudState.securityReports.length > 0) {
      setSecurityReports(prev => {
        const map = new Map<string, SecurityReport>();
        prev.forEach(r => map.set(r.id, r));
        cloudState.securityReports!.forEach(cr => map.set(cr.id, cr));
        return Array.from(map.values()).sort(
          (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
        );
      });
    }
  }, [isPilotMode, isServiceForDriver, triggerIncomingModalIfRelevant]);

  // Check Supabase session and fetch cloud tables on startup
  useEffect(() => {
    supabaseService.getActiveSession().then(sessionUser => {
      if (sessionUser) {
        const matchedDriver =
          sessionUser.role === 'driver' && sessionUser.eco_number
            ? driversRef.current.find(d => d.eco_number === sessionUser.eco_number)
            : undefined;
        const enrichedUser: AuthUser = matchedDriver
          ? { ...sessionUser, driver_id: matchedDriver.id, branch_id: matchedDriver.branch_id }
          : sessionUser;
        persistSessionUser(enrichedUser);
        setEnvironmentState(getDefaultEnvironmentForRole(enrichedUser.role));
        setIsSupabaseOnline(true);
      }
    });
    syncWithSupabase();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // PERSISTENT Supabase Realtime Subscription across all key operational tables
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
        if (environmentRef.current !== 'pwa-driver' && currentUserRef.current && currentUserRef.current.role !== 'driver') {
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
          prev.map(e => (e.id === id ? { ...e, status: 'resolved', resolved_by, resolution_notes } : e))
        );
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'drivers' }, payload => {
        setLastCloudSyncAt(new Date().toLocaleTimeString());
        if (payload.eventType === 'DELETE' && payload.old) {
          const oldId = (payload.old as Record<string, unknown>).id as string;
          if (oldId) setDrivers(prev => prev.filter(d => d.id !== oldId));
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
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'services' }, payload => {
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
          setIncomingService(null);
        }
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'frequent_addresses' }, payload => {
        setLastCloudSyncAt(new Date().toLocaleTimeString());
        if (payload.eventType === 'DELETE' && payload.old) {
          const oldId = (payload.old as Record<string, unknown>).id as string;
          if (oldId) setFrequentAddresses(prev => prev.filter(f => f.id !== oldId));
          return;
        }
        if (payload.new) {
          const updatedAddr = supabaseService.mapRowToFrequentAddress(payload.new as Record<string, unknown>);
          setFrequentAddresses(prev => {
            const exists = prev.some(f => f.id === updatedAddr.id);
            if (exists) return prev.map(f => (f.id === updatedAddr.id ? { ...f, ...updatedAddr } : f));
            return [updatedAddr, ...prev];
          });
        }
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'emergency_alerts' }, payload => {
        if (!payload.new) return;
        setLastCloudSyncAt(new Date().toLocaleTimeString());
        const alertRow = supabaseService.mapRowToEmergencyAlert(payload.new as Record<string, unknown>);
        setEmergencies(prev => {
          const exists = prev.some(e => e.id === alertRow.id);
          if (exists) return prev.map(e => (e.id === alertRow.id ? { ...e, ...alertRow } : e));
          return [alertRow, ...prev];
        });
        if (
          payload.eventType === 'INSERT' &&
          alertRow.status === 'active' &&
          environmentRef.current !== 'pwa-driver' &&
          currentUserRef.current &&
          currentUserRef.current.role !== 'driver'
        ) {
          sounds.playSOSSiren();
        }
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'balance_logs' }, payload => {
        if (!payload.new) return;
        const logRow = supabaseService.mapRowToBalanceLog(payload.new as Record<string, unknown>);
        setBalanceLogs(prev => {
          if (prev.some(b => b.id === logRow.id)) return prev;
          return [logRow, ...prev];
        });
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'vehicles' }, payload => {
        if (payload.eventType === 'DELETE' && payload.old) {
          const oldId = (payload.old as Record<string, unknown>).id as string;
          if (oldId) setVehicles(prev => prev.filter(v => v.id !== oldId));
          return;
        }
        if (payload.new) {
          const vehRow = supabaseService.mapRowToVehicle(payload.new as Record<string, unknown>);
          setVehicles(prev => {
            const exists = prev.some(v => v.id === vehRow.id);
            if (exists) return prev.map(v => (v.id === vehRow.id ? { ...v, ...vehRow } : v));
            return [vehRow, ...prev];
          });
        }
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'operators' }, payload => {
        if (payload.eventType === 'DELETE' && payload.old) {
          const oldId = (payload.old as Record<string, unknown>).id as string;
          if (oldId) setOperators(prev => prev.filter(o => o.id !== oldId));
          return;
        }
        if (payload.new) {
          const opRow = supabaseService.mapRowToOperator(payload.new as Record<string, unknown>);
          setOperators(prev => {
            const exists = prev.some(o => o.id === opRow.id);
            if (exists) return prev.map(o => (o.id === opRow.id ? { ...o, ...opRow } : o));
            return [opRow, ...prev];
          });
        }
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'internal_messages' }, payload => {
        if (!payload.new) return;
        setLastCloudSyncAt(new Date().toLocaleTimeString());
        const newMsg = supabaseService.mapRowToMessage(payload.new as Record<string, unknown>);

        setMessages(prev => {
          const exists = prev.some(m => m.id === newMsg.id);
          if (exists) return prev.map(m => (m.id === newMsg.id ? { ...m, ...newMsg } : m));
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
            if (newMsg.is_urgent) sounds.playTripAlert();
            else sounds.playSuccess();
            try {
              if ('vibrate' in navigator) navigator.vibrate([300, 150, 300]);
            } catch {}
          }
        }
      })
      .subscribe();

    realtimeChannelRef.current = channel;

    return () => {
      realtimeChannelRef.current = null;
      client.removeChannel(channel);
    };
  }, [triggerIncomingModalIfRelevant]);

  // Safety-net periodic sync every 4s in Driver PWA mode
  useEffect(() => {
    if (environment !== 'pwa-driver' || !isSupabaseConfigured()) return;
    const intervalId = setInterval(() => {
      syncWithSupabase();
    }, 4000);
    return () => clearInterval(intervalId);
  }, [environment, syncWithSupabase]);

  // Reactive Watcher: unaccepted 'asignado' service pops 20s modal immediately when LIBRE
  useEffect(() => {
    if (!currentDriver || environment !== 'pwa-driver' || currentUser?.role !== 'driver') return;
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
  }, [services, currentDriver, currentUser?.role, environment, incomingService, isServiceForDriver, triggerIncomingModalIfRelevant]);

  // Stop looping alarm whenever modal closes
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

  const setCustomUser = useCallback(
    (user: AuthUser | null) => {
      if (user) {
        const matchedDriver =
          user.role === 'driver' && user.eco_number
            ? driversRef.current.find(d => d.eco_number === user.eco_number)
            : undefined;
        const enriched: AuthUser = matchedDriver
          ? { ...user, driver_id: matchedDriver.id, branch_id: matchedDriver.branch_id }
          : user;
        persistSessionUser(enriched);
        setIsSupabaseOnline(isSupabaseConfigured());
        setEnvironmentState(getDefaultEnvironmentForRole(enriched.role));
      } else {
        persistSessionUser(null);
        setEnvironmentState('landing');
      }
    },
    [persistSessionUser]
  );

  // Sync active trip with services list
  useEffect(() => {
    if (currentDriver) {
      const ongoing = services.find(
        s => isServiceForDriver(s, currentDriver) && ['en_camino', 'a_bordo'].includes(s.status)
      );
      setActiveTrip(ongoing || null);
    }
  }, [services, currentDriver, isServiceForDriver]);

  // Handle countdown for incoming trip assignment (20s)
  useEffect(() => {
    let timer: ReturnType<typeof setInterval>;
    if (incomingService && incomingCountdown > 0) {
      timer = setInterval(() => {
        setIncomingCountdown(prev => {
          if (prev <= 1) {
            const expired = incomingServiceRef.current;
            if (expired) {
              dismissedServiceIdsRef.current.add(expired.id);
              const reverted: Service = {
                ...expired,
                status: 'solicitado',
                driver_id: undefined,
                driver_name: undefined,
                driver_eco: undefined,
              };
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

  const toggleSound = useCallback(() => {
    setSoundEnabled(prev => {
      const next = !prev;
      sounds.setSoundEnabled(next);
      return next;
    });
  }, []);

  // Driver Login with strict PIN & balance validation
  const loginAsDriver = useCallback(
    (
      identifier: string,
      passwordOrPin?: string
    ): { success: boolean; message?: string; isLocked?: boolean; driver?: Driver } => {
      const rawId = identifier.trim().toLowerCase();
      const strippedEco = rawId.replace(/^eco[-\s]?|^unidad[-\s]?|^#/, '').trim();
      const cleanNumberOnly = strippedEco.replace(/^0+/, '');

      const foundDriver = drivers.find(d => {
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

      if (!foundDriver) {
        syncWithSupabase();
        return {
          success: false,
          message: `No se encontró ningún conductor registrado con el Eco o número "${identifier}".`,
        };
      }

      const driver = normalizeAndReconcileDriverBalance(foundDriver).driver;

      // Require PIN validation against driver's configured PIN
      const expectedPin = (driver.pin || '1234').trim();
      const providedPin = (passwordOrPin || '').trim();
      if (!providedPin || providedPin !== expectedPin) {
        return {
          success: false,
          message: `PIN incorrecto para la unidad Eco-${driver.eco_number}. Solicita tu PIN al administrador de Central.`,
        };
      }

      if (driver.balance_days <= 0 || driver.is_locked) {
        return {
          success: false,
          isLocked: true,
          driver,
          message: `UNIDAD BLOQUEADA POR SALDO VENCIDO: La unidad Eco-${driver.eco_number} (${driver.full_name}) tiene 0 días de saldo vigente. Acude a Central para recargar.`,
        };
      }

      const loggedUser: AuthUser = {
        id: driver.profile_id,
        name: driver.full_name,
        role: 'driver',
        email: driver.email || `unidad.${driver.eco_number}@taxiamigo.com`,
        eco_number: driver.eco_number,
        branch_id: driver.branch_id,
        driver_id: driver.id,
      };

      persistSessionUser(loggedUser);
      setEnvironmentState('pwa-driver');
      sounds.playSuccess();
      return { success: true, driver };
    },
    [drivers, syncWithSupabase, persistSessionUser]
  );

  // Staff Login (Admin / Operator) backed by Supabase Auth (or first-run offline hash claim when Supabase is not configured)
  const loginWithStaffCredentials = useCallback(
    async (
      emailOrIdentifier: string,
      password: string
    ): Promise<{ success: boolean; message?: string; needsBootstrap?: boolean }> => {
      const cleanId = emailOrIdentifier.trim();
      const cleanPass = password.trim();
      if (!cleanId || !cleanPass) {
        return { success: false, message: 'Ingresa correo y contraseña.' };
      }

      if (isSupabaseConfigured()) {
        const res = await supabaseService.signInWithEmail(cleanId, cleanPass);
        if (res.success && res.user) {
          if (res.user.role === 'driver') {
            return {
              success: false,
              message: 'Esta cuenta pertenece a un Conductor. Usa la pestaña "Soy Conductor".',
            };
          }
          persistSessionUser(res.user);
          if (res.user.branch_id) setActiveBranchId(res.user.branch_id);
          setEnvironmentState(getDefaultEnvironmentForRole(res.user.role));
          sounds.playSuccess();
          return { success: true };
        }

        const hasAdmin = await supabaseService.hasAnyAdminProfile();
        if (!hasAdmin) {
          return {
            success: false,
            needsBootstrap: true,
            message:
              res.error ||
              'Aún no existe ningún administrador en Supabase Auth. Crea la primera cuenta de Administrador abajo.',
          };
        }

        return {
          success: false,
          message:
            res.error ||
            'Credenciales inválidas. Verifica tu correo y contraseña registrados en Supabase Auth.',
        };
      }

      // Offline fallback (only when Supabase is NOT configured): verify against locally claimed SHA-256 hash
      const savedHashRaw = localStorage.getItem(OFFLINE_ADMIN_HASH_KEY);
      if (!savedHashRaw) {
        return {
          success: false,
          needsBootstrap: true,
          message: 'Primer arranque local: configura tu cuenta inicial de Administrador.',
        };
      }

      try {
        const saved = JSON.parse(savedHashRaw) as { email: string; hash: string };
        const candidateHash = await sha256Hex(`${cleanId.toLowerCase()}::${cleanPass}`);
        if (candidateHash !== saved.hash) {
          return { success: false, message: 'Correo o contraseña incorrectos.' };
        }
        const role: UserRole = cleanId.toLowerCase().includes('op-') ? 'operator' : 'admin';
        const user: AuthUser = {
          id: role === 'operator' ? 'prof-op-01' : 'prof-admin',
          email: cleanId,
          name: role === 'operator' ? 'Operador Central' : 'Administrador General',
          role,
        };
        persistSessionUser(user);
        setEnvironmentState(getDefaultEnvironmentForRole(role));
        sounds.playSuccess();
        return { success: true };
      } catch {
        return { success: false, message: 'Error verificando credenciales locales.' };
      }
    },
    [persistSessionUser, setActiveBranchId]
  );

  // One-time bootstrap to create the very first Admin when zero admins exist in Supabase profiles
  const bootstrapFirstAdmin = useCallback(
    async (
      email: string,
      password: string,
      fullName: string
    ): Promise<{ success: boolean; message?: string }> => {
      const cleanEmail = email.trim();
      const cleanName = fullName.trim() || 'Administrador General';
      if (!cleanEmail || password.length < 6) {
        return { success: false, message: 'Ingresa un correo válido y contraseña de al menos 6 caracteres.' };
      }

      if (isSupabaseConfigured()) {
        const alreadyHasAdmin = await supabaseService.hasAnyAdminProfile();
        if (alreadyHasAdmin) {
          return {
            success: false,
            message: 'Ya existe un administrador registrado. Inicia sesión con tus credenciales.',
          };
        }
        const res = await supabaseService.signUpWithEmail(cleanEmail, password, cleanName, 'admin');
        if (res.success && res.user) {
          persistSessionUser(res.user);
          setEnvironmentState('admin');
          sounds.playSuccess();
          return { success: true };
        }
        return { success: false, message: res.error || 'No se pudo registrar el administrador inicial.' };
      }

      // Offline SHA-256 first-run claim
      const hash = await sha256Hex(`${cleanEmail.toLowerCase()}::${password.trim()}`);
      localStorage.setItem(OFFLINE_ADMIN_HASH_KEY, JSON.stringify({ email: cleanEmail.toLowerCase(), hash }));
      const user: AuthUser = {
        id: 'prof-admin',
        email: cleanEmail,
        name: cleanName,
        role: 'admin',
      };
      persistSessionUser(user);
      setEnvironmentState('admin');
      sounds.playSuccess();
      return { success: true };
    },
    [persistSessionUser]
  );

  const loginAsOperator = useCallback(
    (operatorId?: string) => {
      if (isPilotMode) return;
      const op = operators.find(o => o.id === operatorId) || operators[0];
      const user: AuthUser = {
        id: op.profile_id,
        name: op.full_name,
        role: 'operator',
        email: 'despacho@taxiamigo.com',
        operator_id: op.id,
        branch_id: op.branch_id,
      };
      persistSessionUser(user);
      setEnvironmentState('callcenter');
      sounds.playTap();
    },
    [operators, isPilotMode, persistSessionUser]
  );

  const loginAsAdmin = useCallback(() => {
    if (isPilotMode) return;
    const user: AuthUser = {
      id: 'prof-admin',
      name: 'Administrador General',
      role: 'admin',
      email: 'admin@taxiamigo.com',
    };
    persistSessionUser(user);
    setEnvironmentState('admin');
    sounds.playTap();
  }, [isPilotMode, persistSessionUser]);

  const logout = useCallback(() => {
    supabaseService.signOut();
    sounds.stopTripAlarmLoop();
    setIncomingService(null);
    persistSessionUser(null);
    setEnvironmentState('landing');
    sounds.playTap();
  }, [persistSessionUser]);

  // Update driver operational status
  const updateDriverStatus = useCallback(
    (newStatus: DriverOperationalStatus): boolean => {
      if (!currentDriver) return false;

      if (newStatus === 'libre' && (currentDriver.balance_days <= 0 || currentDriver.is_locked)) {
        alert('⚠️ Bloqueo de Servicio: No puedes ponerte "Libre" con 0 días de saldo. Acude a Central para recargar.');
        return false;
      }

      const updatedDriver: Driver = { ...currentDriver, current_status: newStatus };
      setDrivers(prev => prev.map(d => (d.id === currentDriver.id ? updatedDriver : d)));
      supabaseService.upsertDriverInCloud(updatedDriver);

      sounds.playStatusChange();
      return true;
    },
    [currentDriver]
  );

  // Driver accepts incoming ride from modal
  const acceptIncomingService = useCallback(() => {
    if (!incomingService || !currentDriver) return;

    const nowTime = new Date().toLocaleTimeString('es-MX', { hour12: false });
    const startCoords = userLocation || { lat: currentDriver.current_lat, lng: currentDriver.current_lng };

    const updatedService: Service = {
      ...incomingService,
      status: 'en_camino',
      driver_id: currentDriver.id,
      driver_name: currentDriver.full_name,
      driver_eco: currentDriver.eco_number,
      vehicle_plates: currentDriver.vehicle_info?.split('•')[1]?.trim() || 'A-482-TX',
      assigned_at: new Date().toISOString(),
      route_breadcrumbs: [{ lat: startCoords.lat, lng: startCoords.lng, time: nowTime }],
    };

    setServices(prev => prev.map(s => (s.id === incomingService.id ? updatedService : s)));
    supabaseService.upsertServiceInCloud(updatedService);

    const updatedDriver: Driver = { ...currentDriver, current_status: 'encamino' };
    setDrivers(prev => prev.map(d => (d.id === currentDriver.id ? updatedDriver : d)));
    supabaseService.upsertDriverInCloud(updatedDriver);

    sounds.stopTripAlarmLoop();
    setIncomingService(null);
    sounds.playSuccess();
  }, [incomingService, currentDriver, userLocation]);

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
      const nowTime = new Date().toLocaleTimeString('es-MX', { hour12: false });
      const pickupCoords = userLocation || { lat: currentDriver.current_lat, lng: currentDriver.current_lng };
      const existingCrumbs = activeTrip.route_breadcrumbs || [];

      const updatedService: Service = {
        ...activeTrip,
        status: 'a_bordo',
        picked_up_at: new Date().toISOString(),
        route_breadcrumbs: [...existingCrumbs, { lat: pickupCoords.lat, lng: pickupCoords.lng, time: nowTime }],
      };
      setServices(prev => prev.map(s => (s.id === activeTrip.id ? updatedService : s)));
      supabaseService.upsertServiceInCloud(updatedService);

      const updatedDriver: Driver = { ...currentDriver, current_status: 'abordar' };
      setDrivers(prev => prev.map(d => (d.id === currentDriver.id ? updatedDriver : d)));
      supabaseService.upsertDriverInCloud(updatedDriver);

      sounds.playStatusChange();
    }
  }, [activeTrip, currentDriver, userLocation]);

  // Finish active trip with collected fare
  const finishTrip = useCallback(
    (fareFinal: number, paymentMethod: 'Efectivo' | 'Transferencia' | 'Tarjeta') => {
      if (!activeTrip || !currentDriver) return;

      const nowTime = new Date().toLocaleTimeString('es-MX', { hour12: false });
      const endCoords = userLocation || { lat: currentDriver.current_lat, lng: currentDriver.current_lng };
      const existingCrumbs = activeTrip.route_breadcrumbs || [];
      const finalBreadcrumbs =
        existingCrumbs.length >= 2
          ? [...existingCrumbs, { lat: endCoords.lat, lng: endCoords.lng, time: nowTime }]
          : [
              { lat: activeTrip.origin_coords.lat, lng: activeTrip.origin_coords.lng, time: nowTime },
              { lat: endCoords.lat, lng: endCoords.lng, time: nowTime },
            ];

      const updatedService: Service = {
        ...activeTrip,
        status: 'completado',
        fare_final: fareFinal,
        payment_method: paymentMethod,
        route_breadcrumbs: finalBreadcrumbs,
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
    },
    [activeTrip, currentDriver, userLocation]
  );

  // Scheduled services claims & release
  const claimScheduledService = useCallback(
    (serviceId: string) => {
      if (!currentDriver) return;
      setServices(prev =>
        prev.map(s => {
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
        })
      );
      sounds.playSuccess();
    },
    [currentDriver]
  );

  const releaseScheduledService = useCallback((serviceId: string) => {
    setServices(prev =>
      prev.map(s => {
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
      })
    );
    sounds.playTap();
  }, []);

  const createScheduledService = useCallback((data: Partial<Service>): Service => {
    const newService: Service = {
      id: `srv-sched-${Date.now()}`,
      folio: `AG-${Math.floor(1000 + Math.random() * 9000)}`,
      branch_id: data.branch_id || (activeBranchId !== 'all' ? activeBranchId : 'suc-xalapa'),
      client_name: data.client_name || 'Cliente Programado',
      client_phone: data.client_phone || '2280000000',
      origin_address: data.origin_address || 'Dirección origen',
      origin_between_streets: data.origin_between_streets || 'Entre calles',
      origin_coords: data.origin_coords || { lat: 19.5438, lng: -96.9102 },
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
  }, [activeBranchId]);

  // Call center phone capture
  const createPhoneRequest = useCallback(
    (data: {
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

      const finalBranchId = assignedDriver?.branch_id || resolvedBranchId;

      const newService: Service = {
        id: `srv-${Date.now()}`,
        folio: `AM-${folioNum}`,
        branch_id: finalBranchId,
        client_name: data.client_name,
        client_phone: data.client_phone,
        origin_address: data.origin_address,
        origin_between_streets: data.origin_between_streets,
        origin_coords: data.origin_coords || {
          lat: baseLat + (Math.random() - 0.5) * 0.02,
          lng: baseLng + (Math.random() - 0.5) * 0.02,
        },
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
        operator_name: currentUser?.name || 'Central Taxi Amigo',
        notes: data.notes,
        created_at: new Date().toISOString(),
      };

      setServices(prev => [newService, ...prev]);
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

      if (data.saveAsFrequent) {
        const newFreq: FrequentAddress = {
          id: `freq-${Date.now()}`,
          client_phone: data.client_phone,
          client_name: data.client_name,
          label: data.frequentLabel || 'Frecuente',
          address: data.origin_address,
          between_streets: data.origin_between_streets,
          coords: newService.origin_coords,
          times_used: 1,
        };
        setFrequentAddresses(prev => [newFreq, ...prev]);
        supabaseService.upsertFrequentAddressInCloud(newFreq, finalBranchId);
      }

      return newService;
    },
    [currentUser, activeBranchId, branches, drivers, broadcastAssignedService, isServiceForDriver, triggerIncomingModalIfRelevant]
  );

  // Auto assign closest free driver (sorted by real GPS distance to origin!)
  const autoAssignService = useCallback(
    (serviceId: string): { success: boolean; message: string; driver?: Driver } => {
      const targetService = services.find(s => s.id === serviceId);
      if (!targetService) {
        return { success: false, message: 'Servicio no encontrado.' };
      }

      const targetBranch = targetService.branch_id || (activeBranchId !== 'all' ? activeBranchId : 'all');
      const availableDrivers = drivers
        .filter(
          d =>
            d.current_status === 'libre' &&
            d.balance_days > 0 &&
            !d.is_locked &&
            (targetBranch === 'all' || d.branch_id === targetBranch)
        )
        .sort((a, b) => {
          const distA = haversineMeters(
            a.current_lat,
            a.current_lng,
            targetService.origin_coords.lat,
            targetService.origin_coords.lng
          );
          const distB = haversineMeters(
            b.current_lat,
            b.current_lng,
            targetService.origin_coords.lat,
            targetService.origin_coords.lng
          );
          return distA - distB;
        });

      if (availableDrivers.length === 0) {
        return {
          success: false,
          message: 'No hay unidades con estatus "Libre" y saldo vigente disponibles en esta sucursal.',
        };
      }

      const selectedDriver = availableDrivers[0];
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
        message: `Servicio asignado automáticamente a la unidad más cercana: Eco-${selectedDriver.eco_number} (${selectedDriver.full_name}).`,
        driver: selectedDriver,
      };
    },
    [drivers, services, activeBranchId, broadcastAssignedService, isServiceForDriver, triggerIncomingModalIfRelevant]
  );

  // Manual assign by unit eco
  const manualAssignService = useCallback(
    (
      serviceId: string,
      driverId: string,
      serviceOverride?: Service
    ): { success: boolean; message: string; driver?: Driver } => {
      const targetDriver = drivers.find(d => d.id === driverId || d.eco_number === driverId);
      if (!targetDriver) {
        return { success: false, message: 'Unidad no encontrada en el sistema.' };
      }
      if (targetDriver.balance_days <= 0 || targetDriver.is_locked) {
        return {
          success: false,
          message: `La unidad Eco-${targetDriver.eco_number} se encuentra BLOQUEADA por falta de saldo operativo (0 días).`,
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

      supabaseService.upsertServiceInCloud(assignedService);
      broadcastAssignedService(assignedService);

      if (isServiceForDriver(assignedService, currentDriverRef.current)) {
        triggerIncomingModalIfRelevant(assignedService);
      }

      sounds.playTripAlert();

      return {
        success: true,
        message: `¡Servicio asignado exitosamente a la unidad Eco-${targetDriver.eco_number} (${targetDriver.full_name})! Alerta satelital enviada en vivo.`,
        driver: targetDriver,
      };
    },
    [drivers, services, broadcastAssignedService, isServiceForDriver, triggerIncomingModalIfRelevant]
  );

  const cancelService = useCallback((serviceId: string, reason: string) => {
    setServices(prev =>
      prev.map(s => {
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
      })
    );
    sounds.playTap();
  }, []);

  // Recharge driver balance days (persisted to drivers + balance_logs in Supabase)
  const rechargeDriverBalance = useCallback(
    (driverId: string, daysToAdd: number, reason: string, amountPaid: number = 0) => {
      const targetDriver = drivers.find(d => d.id === driverId);
      if (!targetDriver) return;

      const previousBal = targetDriver.balance_days;
      const newBal = Math.max(0, previousBal + daysToAdd);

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
      supabaseService.insertBalanceLogInCloud(newLog);
      sounds.playSuccess();
    },
    [drivers, currentUser]
  );

  const toggleDriverLock = useCallback((driverId: string) => {
    setDrivers(prev =>
      prev.map(d => {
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
      })
    );
    sounds.playTap();
  }, []);

  // Driver SOS trigger (persists to emergency_alerts + broadcasts immediately via Realtime)
  const triggerDriverSOS = useCallback(
    (notes?: string) => {
      if (!currentDriver) return;

      const sosLat = userLocation?.lat ?? currentDriver.current_lat;
      const sosLng = userLocation?.lng ?? currentDriver.current_lng;
      const branchObj = branches.find(b => b.id === currentDriver.branch_id);
      const branchLabel = branchObj ? `${branchObj.name}, ${branchObj.state}` : 'Ubicación GPS en Vivo';

      const newAlert: EmergencyAlert = {
        id: `sos-${Date.now()}`,
        branch_id: currentDriver.branch_id || 'suc-xalapa',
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
      supabaseService.upsertEmergencyAlertInCloud(newAlert);
      sounds.playSOSSiren();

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
    },
    [currentDriver, userLocation, branches]
  );

  const resolveEmergency = useCallback(
    (emergencyId: string, resolutionNotes: string) => {
      const resolvedBy = currentUser?.name || 'Operador Central';
      setEmergencies(prev =>
        prev.map(e => {
          if (e.id === emergencyId) {
            const resolved: EmergencyAlert = {
              ...e,
              status: 'resolved',
              resolved_by: resolvedBy,
              resolution_notes: resolutionNotes,
            };
            supabaseService.upsertEmergencyAlertInCloud(resolved);
            return resolved;
          }
          return e;
        })
      );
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
    },
    [currentUser]
  );

  // Messaging
  const sendInternalMessage = useCallback(
    (data: {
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
    },
    [currentUser, drivers]
  );

  const markMessageAsRead = useCallback((messageId: string) => {
    setMessages(prev => prev.map(m => (m.id === messageId ? { ...m, is_read: true } : m)));
    supabaseService.markMessageAsReadInCloud(messageId);
  }, []);

  // Security Report (persisted in Supabase)
  const submitSecurityReport = useCallback(
    (report: Omit<SecurityReport, 'id' | 'timestamp' | 'status'>) => {
      const newReport: SecurityReport = {
        ...report,
        branch_id: report.branch_id || currentDriverRef.current?.branch_id || 'suc-xalapa',
        id: `sec-${Date.now()}`,
        timestamp: new Date().toISOString(),
        status: 'approved',
      };
      setSecurityReports(prev => [newReport, ...prev]);
      supabaseService.insertSecurityReportInCloud(newReport);
      sounds.playSuccess();
    },
    []
  );

  // Frequent addresses (persisted to frequent_addresses in Supabase)
  const saveFrequentAddress = useCallback(
    (address: Omit<FrequentAddress, 'id' | 'times_used'>) => {
      const newFreq: FrequentAddress = {
        ...address,
        id: `freq-${Date.now()}`,
        times_used: 1,
      };
      setFrequentAddresses(prev => [newFreq, ...prev]);
      const branchId = activeBranchId !== 'all' ? activeBranchId : 'suc-xalapa';
      supabaseService.upsertFrequentAddressInCloud(newFreq, branchId);
      sounds.playSuccess();
    },
    [activeBranchId]
  );

  const updateFrequentAddressCoords = useCallback(
    (id: string, coords: { lat: number; lng: number }) => {
      const branchId = activeBranchId !== 'all' ? activeBranchId : 'suc-xalapa';
      setFrequentAddresses(prev =>
        prev.map(f => {
          if (f.id === id) {
            const updated: FrequentAddress = { ...f, coords };
            supabaseService.upsertFrequentAddressInCloud(updated, branchId);
            return updated;
          }
          return f;
        })
      );
      sounds.playSuccess();
    },
    [activeBranchId]
  );

  const deleteFrequentAddress = useCallback((id: string) => {
    setFrequentAddresses(prev => prev.filter(f => f.id !== id));
    supabaseService.deleteFrequentAddressFromCloud(id);
    sounds.playTap();
  }, []);

  // Entity Management (Drivers, Vehicles, Operators, Linkage)
  const linkDriverAndVehicle = useCallback(
    (driverId: string, vehicleId?: string) => {
      const targetDriver = drivers.find(d => d.id === driverId);
      if (!targetDriver) return;

      if (!vehicleId || vehicleId === 'none') {
        setDrivers(prev =>
          prev.map(d => {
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
          })
        );
        setVehicles(prev =>
          prev.map(v => {
            if (v.assigned_driver_id === driverId) {
              const updatedV: Vehicle = {
                ...v,
                assigned_driver_id: undefined,
                assigned_driver_name: undefined,
              };
              supabaseService.upsertVehicleInCloud(updatedV);
              return updatedV;
            }
            return v;
          })
        );
        sounds.playTap();
        return;
      }

      const targetVehicle = vehicles.find(v => v.id === vehicleId);
      if (!targetVehicle) return;

      setDrivers(prev =>
        prev.map(d => {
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
        })
      );

      setVehicles(prev =>
        prev.map(v => {
          if (v.id === vehicleId) {
            const updatedV: Vehicle = {
              ...v,
              assigned_driver_id: targetDriver.id,
              assigned_driver_name: targetDriver.full_name,
            };
            supabaseService.upsertVehicleInCloud(updatedV);
            return updatedV;
          }
          if (v.assigned_driver_id === driverId && v.id !== vehicleId) {
            const clearedV: Vehicle = {
              ...v,
              assigned_driver_id: undefined,
              assigned_driver_name: undefined,
            };
            supabaseService.upsertVehicleInCloud(clearedV);
            return clearedV;
          }
          return v;
        })
      );

      sounds.playSuccess();
    },
    [drivers, vehicles]
  );

  const createDriver = useCallback(
    (data: Partial<Driver>): Driver => {
      const newId = `drv-${Date.now().toString().slice(-4)}`;
      const newProfileId = `prof-${newId}`;

      let vehInfo = data.vehicle_info || 'Sin vehículo asignado';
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
      const balDays = data.balance_days ?? 15;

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
        balance_days: balDays,
        balance_expiry_date:
          data.balance_expiry_date || new Date(Date.now() + balDays * 86400000).toISOString().slice(0, 10),
        current_status: (data.current_status as DriverOperationalStatus) || 'libre',
        current_lat: data.current_lat || defaultLat + (Math.random() - 0.5) * 0.015,
        current_lng: data.current_lng || defaultLng + (Math.random() - 0.5) * 0.015,
        heading: 90,
        vehicle_id: data.vehicle_id && data.vehicle_id !== 'none' ? data.vehicle_id : undefined,
        vehicle_info: vehInfo,
        rating: 5.0,
        total_trips: 0,
        today_earnings: 0,
        is_locked: Boolean(data.is_locked),
        branch_id: targetBranchId,
        created_at: new Date().toISOString(),
      };

      setDrivers(prev => [newDriver, ...prev]);
      supabaseService.upsertDriverInCloud(newDriver);

      if (data.vehicle_id && data.vehicle_id !== 'none') {
        setVehicles(prev =>
          prev.map(v => {
            if (v.id === data.vehicle_id) {
              const updatedV: Vehicle = {
                ...v,
                assigned_driver_id: newDriver.id,
                assigned_driver_name: newDriver.full_name,
              };
              supabaseService.upsertVehicleInCloud(updatedV);
              return updatedV;
            }
            return v;
          })
        );
      }

      sounds.playSuccess();
      return newDriver;
    },
    [vehicles, activeBranchId, branches]
  );

  const updateDriver = useCallback(
    (driverId: string, data: Partial<Driver>) => {
      setDrivers(prev =>
        prev.map(d => {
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
        })
      );

      if (data.vehicle_id !== undefined) {
        linkDriverAndVehicle(driverId, data.vehicle_id);
      } else {
        sounds.playSuccess();
      }
    },
    [vehicles, linkDriverAndVehicle]
  );

  const deleteDriver = useCallback((driverId: string) => {
    setDrivers(prev => prev.filter(d => d.id !== driverId));
    supabaseService.deleteDriverFromCloud(driverId);
    setVehicles(prev =>
      prev.map(v => {
        if (v.assigned_driver_id === driverId) {
          const updatedV: Vehicle = {
            ...v,
            assigned_driver_id: undefined,
            assigned_driver_name: undefined,
          };
          supabaseService.upsertVehicleInCloud(updatedV);
          return updatedV;
        }
        return v;
      })
    );
    sounds.playTap();
  }, []);

  const createVehicle = useCallback(
    (data: Partial<Vehicle>): Vehicle => {
      const newId = `veh-${Date.now().toString().slice(-4)}`;
      let assignedName = undefined;
      if (data.assigned_driver_id && data.assigned_driver_id !== 'none') {
        const d = drivers.find(drv => drv.id === data.assigned_driver_id);
        if (d) assignedName = d.full_name;
      }

      const targetBranchId = data.branch_id || (activeBranchId !== 'all' ? activeBranchId : 'suc-xalapa');

      const newVehicle: Vehicle = {
        id: newId,
        eco_number: data.eco_number || `${Math.floor(10 + Math.random() * 89)}`,
        branch_id: targetBranchId,
        brand: data.brand || 'Nissan',
        model: data.model || 'Versa',
        year: data.year || 2024,
        plates: data.plates || 'A-100-TX',
        has_ac: data.has_ac ?? true,
        insurance_company: data.insurance_company || 'Qualitas Seguros',
        insurance_policy: data.insurance_policy || `POL-${Math.floor(10000 + Math.random() * 89999)}`,
        insurance_expiry: data.insurance_expiry || '2027-12-31',
        status: (data.status as 'active' | 'maintenance' | 'inactive') || 'active',
        assigned_driver_id:
          data.assigned_driver_id && data.assigned_driver_id !== 'none' ? data.assigned_driver_id : undefined,
        assigned_driver_name: assignedName,
      };

      setVehicles(prev => [newVehicle, ...prev]);
      supabaseService.upsertVehicleInCloud(newVehicle);

      if (newVehicle.assigned_driver_id) {
        const dId = newVehicle.assigned_driver_id;
        setDrivers(prev =>
          prev.map(d => {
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
          })
        );
      }

      sounds.playSuccess();
      return newVehicle;
    },
    [drivers, activeBranchId]
  );

  const updateVehicle = useCallback(
    (vehicleId: string, data: Partial<Vehicle>) => {
      let assignedName = undefined;
      if (data.assigned_driver_id && data.assigned_driver_id !== 'none') {
        const d = drivers.find(drv => drv.id === data.assigned_driver_id);
        if (d) assignedName = d.full_name;
      }

      setVehicles(prev =>
        prev.map(v => {
          if (v.id === vehicleId) {
            const updatedV: Vehicle = {
              ...v,
              ...data,
              assigned_driver_name:
                data.assigned_driver_id === 'none' ? undefined : assignedName || v.assigned_driver_name,
              assigned_driver_id:
                data.assigned_driver_id === 'none' ? undefined : data.assigned_driver_id || v.assigned_driver_id,
            };
            supabaseService.upsertVehicleInCloud(updatedV);
            return updatedV;
          }
          return v;
        })
      );

      if (data.assigned_driver_id) {
        if (data.assigned_driver_id === 'none') {
          setDrivers(prev =>
            prev.map(d => {
              if (d.vehicle_id === vehicleId) {
                const updated: Driver = { ...d, vehicle_id: undefined, vehicle_info: 'Sin vehículo asignado' };
                supabaseService.upsertDriverInCloud(updated);
                return updated;
              }
              return d;
            })
          );
        } else {
          linkDriverAndVehicle(data.assigned_driver_id, vehicleId);
        }
      } else {
        sounds.playSuccess();
      }
    },
    [drivers, linkDriverAndVehicle]
  );

  const deleteVehicle = useCallback((vehicleId: string) => {
    setVehicles(prev => prev.filter(v => v.id !== vehicleId));
    supabaseService.deleteVehicleFromCloud(vehicleId);
    setDrivers(prev =>
      prev.map(d => {
        if (d.vehicle_id === vehicleId) {
          const updated: Driver = { ...d, vehicle_id: undefined, vehicle_info: 'Sin vehículo asignado' };
          supabaseService.upsertDriverInCloud(updated);
          return updated;
        }
        return d;
      })
    );
    sounds.playTap();
  }, []);

  const createOperator = useCallback(
    (data: Partial<Operator>): Operator => {
      const newId = `op-${Date.now().toString().slice(-4)}`;
      const newProfileId = `prof-${newId}`;

      const newOperator: Operator = {
        id: newId,
        profile_id: newProfileId,
        full_name: data.full_name || 'Nuevo Operador',
        phone: data.phone || '228 000 0000',
        birth_date: data.birth_date || '1995-05-15',
        shift: (data.shift as Operator['shift']) || 'Matutino',
        shift_custom_hours: data.shift_custom_hours,
        branch_id: data.branch_id || (activeBranchId !== 'all' ? activeBranchId : 'suc-xalapa'),
        notes: data.notes || '',
        is_active: data.is_active ?? true,
        total_dispatches: 0,
      };

      setOperators(prev => [newOperator, ...prev]);
      supabaseService.upsertOperatorInCloud(newOperator);
      sounds.playSuccess();
      return newOperator;
    },
    [activeBranchId]
  );

  const updateOperator = useCallback((operatorId: string, data: Partial<Operator>) => {
    setOperators(prev =>
      prev.map(op => {
        if (op.id === operatorId) {
          const updated: Operator = { ...op, ...data };
          supabaseService.upsertOperatorInCloud(updated);
          return updated;
        }
        return op;
      })
    );
    sounds.playSuccess();
  }, []);

  const deleteOperator = useCallback((operatorId: string) => {
    setOperators(prev => prev.filter(op => op.id !== operatorId));
    supabaseService.deleteOperatorFromCloud(operatorId);
    sounds.playTap();
  }, []);

  // Testing Simulators (blocked in Pilot Mode)
  const simulateIncomingTripForCurrentDriver = useCallback(() => {
    if (isPilotMode || !currentDriver) return;
    const testService: Service = {
      id: `srv-sim-${Date.now()}`,
      folio: `AM-${Math.floor(5000 + Math.random() * 4000)}`,
      branch_id: currentDriver.branch_id || 'suc-xalapa',
      client_name: 'Pasajero de Prueba',
      client_phone: '228 129 8833',
      origin_address: 'Av. Manuel Ávila Camacho #120',
      origin_between_streets: 'Entre Sayago y Victoria',
      origin_coords: { lat: currentDriver.current_lat + 0.004, lng: currentDriver.current_lng + 0.004 },
      destination_address: 'Plaza Ánimas',
      zone: 'Centro',
      status: 'asignado',
      driver_id: currentDriver.id,
      driver_name: currentDriver.full_name,
      driver_eco: currentDriver.eco_number,
      fare_estimated: 85,
      payment_method: 'Efectivo',
      created_at: new Date().toISOString(),
    };

    setServices(prev => [testService, ...prev]);
    supabaseService.upsertServiceInCloud(testService);
    triggerIncomingModalIfRelevant(testService);
  }, [isPilotMode, currentDriver, triggerIncomingModalIfRelevant]);

  const simulateNewCustomerCall = useCallback(() => {
    if (isPilotMode) return;
    createPhoneRequest({
      client_name: 'Pasajero de Prueba',
      client_phone: '228 419 2211',
      origin_address: 'Av. Xalapa #180, Col. Obrero Campesina',
      origin_between_streets: 'Entre Mártires de Chicago y Acatlán',
      zone: 'Centro',
      fare_estimated: 75,
      notes: 'Solicitud de prueba operativa.',
    });
  }, [isPilotMode, createPhoneRequest]);

  const activeSOSCount = emergencies.filter(e => e.status === 'active').length;

  return (
    <TaxiContext.Provider
      value={{
        isPilotMode,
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
        loginWithStaffCredentials,
        bootstrapFirstAdmin,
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
