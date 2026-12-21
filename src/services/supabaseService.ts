import { getSupabase } from './supabaseClient';
import {
  AuthUser,
  Branch,
  Driver,
  DriverBalanceLog,
  EmergencyAlert,
  FrequentAddress,
  InternalMessage,
  Operator,
  SecurityReport,
  Service,
  UserRole,
  Vehicle,
} from '../types';

export interface SupabaseAuthResponse {
  success: boolean;
  user?: AuthUser;
  error?: string;
}

export const supabaseService = {
  /**
   * Iniciar sesión con email y contraseña
   */
  async signInWithEmail(email: string, password: string): Promise<SupabaseAuthResponse> {
    const client = getSupabase();
    if (!client) {
      return { success: false, error: 'Supabase no está configurado.' };
    }

    try {
      const { data, error } = await client.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) {
        return { success: false, error: error.message };
      }

      if (!data.user) {
        return { success: false, error: 'Usuario no encontrado.' };
      }

      const { data: profile } = await client
        .from('profiles')
        .select('*')
        .eq('id', data.user.id)
        .single();

      if (profile && profile.is_active === false) {
        await client.auth.signOut();
        return { success: false, error: 'Esta cuenta se encuentra desactivada por el administrador.' };
      }

      const userRole = (profile?.role || data.user.user_metadata?.role || 'driver') as UserRole;
      const fullName = profile?.full_name || data.user.user_metadata?.full_name || email.split('@')[0];
      const ecoNumber = profile?.eco_number || data.user.user_metadata?.eco_number;
      const branchId = profile?.branch_id || data.user.user_metadata?.branch_id;

      const authUser: AuthUser = {
        id: data.user.id,
        email: data.user.email || email,
        name: fullName,
        role: userRole,
        eco_number: ecoNumber,
        branch_id: branchId,
        token: data.session?.access_token,
      };

      return { success: true, user: authUser };
    } catch (err: any) {
      return { success: false, error: err.message || 'Error inesperado al iniciar sesión' };
    }
  },

  /**
   * Registrar nuevo usuario con rol y perfil
   */
  async signUpWithEmail(
    email: string,
    password: string,
    fullName: string,
    role: UserRole,
    ecoNumber?: string,
    phone?: string,
    branchId: string = 'suc-xalapa'
  ): Promise<SupabaseAuthResponse> {
    const client = getSupabase();
    if (!client) {
      return { success: false, error: 'Supabase no está configurado.' };
    }

    try {
      const { data, error } = await client.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: {
            full_name: fullName,
            role,
            eco_number: ecoNumber || '',
            phone: phone || '',
            branch_id: branchId,
          },
        },
      });

      if (error) {
        return { success: false, error: error.message };
      }

      if (!data.user) {
        return { success: false, error: 'No se pudo crear la cuenta de usuario.' };
      }

      try {
        await client.from('profiles').upsert({
          id: data.user.id,
          email: email.trim(),
          role,
          full_name: fullName,
          eco_number: ecoNumber || null,
          phone: phone || null,
          branch_id: branchId,
          status: 'activo',
          is_active: true,
        });
      } catch (profileErr) {
        console.warn('Trigger automático puede haber creado el perfil:', profileErr);
      }

      const authUser: AuthUser = {
        id: data.user.id,
        email: data.user.email || email,
        name: fullName,
        role,
        eco_number: ecoNumber,
        branch_id: branchId,
        token: data.session?.access_token,
      };

      return { success: true, user: authUser };
    } catch (err: any) {
      return { success: false, error: err.message || 'Error inesperado en registro' };
    }
  },

  /**
   * Verificar si existe al menos un administrador en profiles (para habilitar setup inicial una sola vez)
   */
  async hasAnyAdminProfile(): Promise<boolean> {
    const client = getSupabase();
    if (!client) return false;
    try {
      const { count, error } = await client
        .from('profiles')
        .select('id', { count: 'exact', head: true })
        .in('role', ['admin', 'superadmin']);
      if (error) return false;
      return (count ?? 0) > 0;
    } catch {
      return false;
    }
  },

  /**
   * Cerrar sesión en Supabase
   */
  async signOut(): Promise<void> {
    const client = getSupabase();
    if (client) {
      try {
        await client.auth.signOut();
      } catch (e) {
        console.error('Error signing out of Supabase:', e);
      }
    }
  },

  /**
   * Obtener sesión activa de Supabase
   */
  async getActiveSession(): Promise<AuthUser | null> {
    const client = getSupabase();
    if (!client) return null;

    try {
      const {
        data: { session },
      } = await client.auth.getSession();
      if (!session?.user) return null;

      const user = session.user;
      const { data: profile } = await client
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .single();

      return {
        id: user.id,
        email: user.email || '',
        name:
          profile?.full_name ||
          user.user_metadata?.full_name ||
          (user.email ? user.email.split('@')[0] : 'Usuario'),
        role: (profile?.role || user.user_metadata?.role || 'driver') as UserRole,
        eco_number: profile?.eco_number || user.user_metadata?.eco_number,
        branch_id: profile?.branch_id || user.user_metadata?.branch_id,
        token: session.access_token,
      };
    } catch (e) {
      console.warn('Error fetching active Supabase session:', e);
      return null;
    }
  },

  /**
   * Testear conexión a Supabase
   */
  async testConnection(): Promise<{ ok: boolean; message: string }> {
    const client = getSupabase();
    if (!client) {
      return { ok: false, message: 'Falta configurar la URL y la Llave Anon.' };
    }

    try {
      const { error } = await client.from('profiles').select('count', { count: 'exact', head: true });
      if (error) {
        if (error.code === '42P01') {
          return {
            ok: true,
            message: '¡Conexión exitosa a Supabase! (Recuerda ejecutar el script SQL para crear las tablas).',
          };
        }
        return { ok: false, message: `Error de conexión: ${error.message}` };
      }
      return { ok: true, message: '¡Conexión y tablas de Supabase verificadas correctamente!' };
    } catch (e: any) {
      return { ok: false, message: e.message || 'No se pudo conectar a Supabase' };
    }
  },

  /**
   * ============================================================================
   * MAPPERS DE ENTIDADES (ROW <-> APP TYPES)
   * ============================================================================
   */

  mapRowToBranch(r: any): Branch {
    return {
      id: r.id,
      name: r.name || 'Sucursal',
      state: r.state || 'Veracruz',
      code: r.code || 'SUC',
      address: r.address || '',
      phone: r.phone || '',
      center_lat: Number(r.center_lat ?? 19.5438),
      center_lng: Number(r.center_lng ?? -96.9102),
      is_active: r.is_active !== false,
    };
  },

  mapBranchToRow(b: Branch) {
    return {
      id: b.id,
      name: b.name,
      state: b.state,
      code: b.code,
      address: b.address || '',
      phone: b.phone || '',
      center_lat: Number(b.center_lat),
      center_lng: Number(b.center_lng),
      is_active: Boolean(b.is_active),
    };
  },

  mapRowToDriver(r: any): Driver {
    return {
      id: r.id,
      profile_id: r.profile_id || `prof-${r.id}`,
      full_name: r.full_name || 'Conductor',
      phone: r.phone || '',
      email: r.email || undefined,
      pin: r.pin || '1234',
      eco_number: String(r.eco_number || '01'),
      branch_id: r.branch_id || 'suc-xalapa',
      license_number: r.license_number || 'LIC-TX-00000',
      license_expiry: r.license_expiry || '2028-12-31',
      address: r.address || 'Base Central',
      balance_days: typeof r.balance_days === 'number' ? r.balance_days : Number(r.balance_days ?? 15),
      balance_expiry_date: r.balance_expiry_date || '2028-12-31',
      current_status: (r.current_status || 'libre') as any,
      current_lat: Number(r.current_lat || 19.5438),
      current_lng: Number(r.current_lng || -96.9102),
      heading: Number(r.heading || 0),
      vehicle_id: r.vehicle_id || undefined,
      vehicle_info: r.vehicle_info || 'Taxi Amigo Oficial',
      rating: Number(r.rating || 5.0),
      total_trips: Number(r.total_trips || 0),
      today_earnings: Number(r.today_earnings || 0),
      is_locked: Boolean(r.is_locked),
      created_at: r.created_at || new Date().toISOString(),
    };
  },

  mapDriverToRow(d: Driver) {
    return {
      id: d.id,
      profile_id: d.profile_id || `prof-${d.id}`,
      eco_number: String(d.eco_number),
      branch_id: d.branch_id || 'suc-xalapa',
      full_name: d.full_name,
      phone: d.phone || '',
      email: d.email || null,
      pin: d.pin || '1234',
      license_number: d.license_number || 'LIC-TX-00000',
      license_expiry: d.license_expiry || '2028-12-31',
      address: d.address || 'Base Central',
      balance_days: Number(d.balance_days ?? 15),
      balance_expiry_date: d.balance_expiry_date || '2028-12-31',
      current_status: d.current_status || 'libre',
      current_lat: Number(d.current_lat || 19.5438),
      current_lng: Number(d.current_lng || -96.9102),
      heading: Number(d.heading || 0),
      vehicle_id: d.vehicle_id || null,
      vehicle_info: d.vehicle_info || 'Taxi Amigo Oficial',
      rating: Number(d.rating || 5.0),
      total_trips: Number(d.total_trips || 0),
      today_earnings: Number(d.today_earnings || 0),
      is_locked: Boolean(d.is_locked),
      last_gps_at: new Date().toISOString(),
    };
  },

  mapRowToVehicle(r: any): Vehicle {
    return {
      id: r.id,
      eco_number: String(r.eco_number || ''),
      branch_id: r.branch_id || 'suc-xalapa',
      brand: r.brand || 'Nissan',
      model: r.model || 'Versa',
      year: Number(r.year || 2023),
      plates: r.plates || '',
      has_ac: r.has_ac !== false,
      insurance_company: r.insurance_company || '',
      insurance_policy: r.insurance_policy || '',
      insurance_expiry: r.insurance_expiry || '2028-12-31',
      status: (r.status === 'activo' ? 'active' : r.status || 'active') as Vehicle['status'],
      assigned_driver_id: r.assigned_driver_id || r.current_driver_id || undefined,
      assigned_driver_name: r.assigned_driver_name || undefined,
    };
  },

  mapVehicleToRow(v: Vehicle) {
    return {
      id: v.id,
      eco_number: String(v.eco_number),
      branch_id: v.branch_id || 'suc-xalapa',
      brand: v.brand,
      model: v.model,
      year: Number(v.year),
      plates: v.plates,
      has_ac: Boolean(v.has_ac),
      insurance_company: v.insurance_company || '',
      insurance_policy: v.insurance_policy || '',
      insurance_expiry: v.insurance_expiry || '2028-12-31',
      status: v.status || 'active',
      assigned_driver_id: v.assigned_driver_id || null,
      assigned_driver_name: v.assigned_driver_name || null,
      current_driver_id: v.assigned_driver_id || null,
    };
  },

  mapRowToOperator(r: any): Operator {
    return {
      id: r.id,
      profile_id: r.profile_id || `prof-${r.id}`,
      full_name: r.full_name || 'Operador',
      birth_date: r.birth_date || '1995-05-15',
      phone: r.phone || '',
      shift: (r.shift || 'Matutino') as Operator['shift'],
      shift_custom_hours: r.shift_custom_hours || undefined,
      branch_id: r.branch_id || 'suc-xalapa',
      notes: r.notes || undefined,
      is_active: r.is_active !== false,
      total_dispatches: Number(r.total_dispatches || 0),
    };
  },

  mapOperatorToRow(o: Operator) {
    return {
      id: o.id,
      profile_id: o.profile_id || `prof-${o.id}`,
      full_name: o.full_name,
      birth_date: o.birth_date || '1995-05-15',
      phone: o.phone || '',
      shift: o.shift || 'Matutino',
      shift_custom_hours: o.shift_custom_hours || null,
      branch_id: o.branch_id || 'suc-xalapa',
      notes: o.notes || null,
      is_active: Boolean(o.is_active),
      total_dispatches: Number(o.total_dispatches || 0),
    };
  },

  mapRowToService(r: any): Service {
    return {
      id: r.id,
      folio: r.folio || 'AM-0000',
      branch_id: r.branch_id || 'suc-xalapa',
      client_name: r.client_name || 'Pasajero',
      client_phone: r.client_phone || '',
      origin_address: r.origin_address || '',
      origin_between_streets: r.origin_between_streets || '',
      origin_coords: {
        lat: Number(r.origin_lat || 19.5438),
        lng: Number(r.origin_lng || -96.9102),
      },
      destination_address: r.destination_address || undefined,
      destination_coords:
        r.destination_lat && r.destination_lng
          ? {
              lat: Number(r.destination_lat),
              lng: Number(r.destination_lng),
            }
          : undefined,
      zone: r.zone || 'Centro',
      status: (r.status || 'solicitado') as any,
      driver_id: r.driver_id || undefined,
      driver_name: r.driver_name || undefined,
      driver_eco: r.driver_eco || undefined,
      vehicle_plates: r.vehicle_plates || undefined,
      fare_estimated: Number(r.fare_estimated || 60),
      fare_final: r.fare_final ? Number(r.fare_final) : undefined,
      payment_method: (r.payment_method || 'Efectivo') as any,
      operator_id: r.operator_id || 'op-01',
      operator_name: r.operator_name || 'Central Taxi Amigo',
      notes: r.notes || undefined,
      is_scheduled: Boolean(r.is_scheduled || r.status === 'agendado'),
      scheduled_time: r.scheduled_datetime || undefined,
      claimed_by_driver_id: r.claimed_by_driver_id || undefined,
      route_breadcrumbs: Array.isArray(r.route_breadcrumbs) ? r.route_breadcrumbs : undefined,
      created_at: r.created_at || new Date().toISOString(),
      assigned_at: r.assigned_at || undefined,
      picked_up_at: r.picked_up_at || undefined,
      completed_at: r.completed_at || undefined,
      cancelled_reason: r.cancelled_reason || undefined,
    };
  },

  mapServiceToRow(s: Service) {
    return {
      id: s.id,
      folio: s.folio,
      branch_id: s.branch_id || 'suc-xalapa',
      client_name: s.client_name,
      client_phone: s.client_phone || '',
      origin_address: s.origin_address,
      origin_between_streets: s.origin_between_streets || '',
      origin_lat: Number(s.origin_coords?.lat || 19.5438),
      origin_lng: Number(s.origin_coords?.lng || -96.9102),
      destination_address: s.destination_address || null,
      destination_lat: s.destination_coords?.lat ? Number(s.destination_coords.lat) : null,
      destination_lng: s.destination_coords?.lng ? Number(s.destination_coords.lng) : null,
      zone: s.zone || 'Centro',
      status: s.status || 'solicitado',
      driver_id: s.driver_id || null,
      driver_name: s.driver_name || null,
      driver_eco: s.driver_eco ? String(s.driver_eco) : null,
      vehicle_plates: s.vehicle_plates || null,
      fare_estimated: Number(s.fare_estimated || 60),
      fare_final: s.fare_final ? Number(s.fare_final) : null,
      payment_method: s.payment_method || 'Efectivo',
      operator_id: s.operator_id || 'op-01',
      operator_name: s.operator_name || 'Central Taxi Amigo',
      notes: s.notes || null,
      is_scheduled: Boolean(s.status === 'agendado' || s.is_scheduled),
      scheduled_datetime: s.scheduled_time || null,
      claimed_by_driver_id: s.claimed_by_driver_id || null,
      route_breadcrumbs: Array.isArray(s.route_breadcrumbs) ? s.route_breadcrumbs : null,
      assigned_at: s.assigned_at || null,
      picked_up_at: s.picked_up_at || null,
      completed_at: s.completed_at || null,
      cancelled_reason: s.cancelled_reason || null,
      created_at: s.created_at || new Date().toISOString(),
    };
  },

  mapRowToFrequentAddress(r: any): FrequentAddress {
    return {
      id: r.id,
      client_phone: r.client_phone || '',
      client_name: r.client_name || 'Cliente',
      label: r.label || 'Frecuente',
      address: r.address || '',
      between_streets: r.between_streets || '',
      reference: r.reference || undefined,
      coords: {
        lat: Number(r.lat ?? 19.5438),
        lng: Number(r.lng ?? -96.9102),
      },
      times_used: Number(r.times_used || 1),
    };
  },

  mapFrequentAddressToRow(f: FrequentAddress, branchId: string = 'suc-xalapa') {
    return {
      id: f.id,
      branch_id: branchId,
      client_phone: f.client_phone,
      client_name: f.client_name,
      label: f.label || 'Frecuente',
      address: f.address,
      between_streets: f.between_streets || '',
      reference: f.reference || null,
      lat: Number(f.coords?.lat ?? 19.5438),
      lng: Number(f.coords?.lng ?? -96.9102),
      times_used: Number(f.times_used || 1),
    };
  },

  mapRowToBalanceLog(r: any): DriverBalanceLog {
    return {
      id: r.id,
      driver_id: r.driver_id || '',
      driver_eco: String(r.driver_eco || ''),
      driver_name: r.driver_name || 'Conductor',
      days_added: Number(r.days_added || 0),
      previous_balance: Number(r.previous_balance || 0),
      new_balance: Number(r.new_balance || 0),
      reason: r.reason || r.notes || 'Recarga de saldo',
      amount_paid: r.amount_paid !== null && r.amount_paid !== undefined ? Number(r.amount_paid) : 0,
      registered_by: r.registered_by || r.operator_name || 'Administrador General',
      created_at: r.created_at || new Date().toISOString(),
    };
  },

  mapBalanceLogToRow(b: DriverBalanceLog) {
    return {
      id: b.id,
      driver_id: b.driver_id,
      driver_eco: String(b.driver_eco),
      driver_name: b.driver_name,
      days_added: Number(b.days_added),
      previous_balance: Number(b.previous_balance),
      new_balance: Number(b.new_balance),
      reason: b.reason || 'Recarga de saldo',
      amount_paid: Number(b.amount_paid || 0),
      registered_by: b.registered_by || 'Administrador General',
      operator_name: b.registered_by || 'Administrador General',
      notes: b.reason || null,
      created_at: b.created_at || new Date().toISOString(),
    };
  },

  mapRowToEmergencyAlert(r: any): EmergencyAlert {
    return {
      id: r.id,
      branch_id: r.branch_id || 'suc-xalapa',
      driver_id: r.driver_id || '',
      driver_name: r.driver_name || 'Conductor',
      eco_number: String(r.eco_number || ''),
      driver_phone: r.driver_phone || '',
      vehicle_info: r.vehicle_info || 'Taxi Amigo Oficial',
      vehicle_plates: r.vehicle_plates || undefined,
      lat: Number(r.lat ?? 19.5438),
      lng: Number(r.lng ?? -96.9102),
      location_address: r.location_address || r.location_name || 'Ubicación GPS en Vivo',
      timestamp: r.timestamp || new Date().toISOString(),
      status: (r.status || 'active') as EmergencyAlert['status'],
      resolved_by: r.resolved_by || undefined,
      resolution_notes: r.resolution_notes || undefined,
      notes: r.notes || undefined,
      message: r.message || undefined,
      battery_level: r.battery_level !== null && r.battery_level !== undefined ? Number(r.battery_level) : undefined,
    };
  },

  mapEmergencyAlertToRow(e: EmergencyAlert) {
    return {
      id: e.id,
      branch_id: e.branch_id || 'suc-xalapa',
      driver_id: e.driver_id,
      driver_name: e.driver_name,
      eco_number: String(e.eco_number),
      driver_phone: e.driver_phone || '',
      vehicle_info: e.vehicle_info || 'Taxi Amigo Oficial',
      vehicle_plates: e.vehicle_plates || null,
      lat: Number(e.lat),
      lng: Number(e.lng),
      location_address: e.location_address || '',
      location_name: e.location_address || '',
      timestamp: e.timestamp || new Date().toISOString(),
      status: e.status || 'active',
      resolved_by: e.resolved_by || null,
      resolved_at: e.status === 'resolved' ? new Date().toISOString() : null,
      resolution_notes: e.resolution_notes || null,
      notes: e.notes || null,
      message: e.message || null,
      battery_level: e.battery_level ?? null,
    };
  },

  mapRowToMessage(r: any): InternalMessage {
    const isDriverMsg = r.recipient && r.recipient !== 'all';
    return {
      id: r.id,
      sender_type: (r.sender_type || 'central') as 'central' | 'driver',
      sender_id: r.sender_id || 'central',
      sender_name: r.sender_name || 'Central Taxi Amigo',
      recipient_type: (r.recipient_type || (isDriverMsg ? 'driver' : 'all')) as 'all' | 'driver',
      recipient_id: r.recipient_id || (isDriverMsg ? r.recipient : undefined),
      recipient_name: r.recipient_name || (isDriverMsg ? `Unidad ${r.recipient}` : 'Todas las unidades (Global)'),
      subject: r.subject || 'Aviso de Central',
      message: r.body || '',
      is_urgent: Boolean(r.is_urgent),
      is_read: Boolean(r.is_read),
      created_at: r.created_at || new Date().toISOString(),
    };
  },

  mapMessageToRow(m: InternalMessage) {
    return {
      id: m.id,
      sender_type: m.sender_type || 'central',
      sender_id: m.sender_id || 'central',
      sender_name: m.sender_name || 'Central Taxi Amigo',
      recipient: m.recipient_type === 'driver' && m.recipient_id ? m.recipient_id : 'all',
      recipient_type: m.recipient_type || 'all',
      recipient_id: m.recipient_id || null,
      recipient_name: m.recipient_name || null,
      subject: m.subject || 'Aviso de Central',
      body: m.message || '',
      is_urgent: Boolean(m.is_urgent),
      is_read: Boolean(m.is_read),
      created_at: m.created_at || new Date().toISOString(),
    };
  },

  mapRowToSecurityReport(r: any): SecurityReport {
    return {
      id: r.id,
      branch_id: r.branch_id || 'suc-xalapa',
      driver_id: r.driver_id || '',
      driver_name: r.driver_name || 'Conductor',
      eco_number: String(r.eco_number || ''),
      image_url: r.image_url || '',
      timestamp: r.timestamp || new Date().toISOString(),
      odometer_km: r.odometer_km || undefined,
      fuel_level: r.fuel_level || undefined,
      cleanliness: (r.cleanliness || 'Bueno') as SecurityReport['cleanliness'],
      observations: r.observations || '',
      status: (r.status || 'approved') as SecurityReport['status'],
    };
  },

  mapSecurityReportToRow(sr: SecurityReport) {
    return {
      id: sr.id,
      branch_id: sr.branch_id || 'suc-xalapa',
      driver_id: sr.driver_id,
      driver_name: sr.driver_name,
      eco_number: String(sr.eco_number),
      image_url: sr.image_url,
      timestamp: sr.timestamp || new Date().toISOString(),
      odometer_km: sr.odometer_km || null,
      fuel_level: sr.fuel_level || null,
      cleanliness: sr.cleanliness || 'Bueno',
      observations: sr.observations || '',
      status: sr.status || 'approved',
    };
  },

  /**
   * ============================================================================
   * SINCRONIZACIÓN OPERATIVA COMPLETA EN LA NUBE
   * ============================================================================
   */

  async fetchOperationalState() {
    const client = getSupabase();
    if (!client) return null;

    try {
      const [
        brRes,
        drvRes,
        vehRes,
        opRes,
        srvRes,
        freqRes,
        balRes,
        sosRes,
        msgRes,
        secRes,
      ] = await Promise.all([
        client.from('branches').select('*'),
        client.from('drivers').select('*').order('created_at', { ascending: false }),
        client.from('vehicles').select('*').order('eco_number', { ascending: true }),
        client.from('operators').select('*').order('full_name', { ascending: true }),
        client.from('services').select('*').order('created_at', { ascending: false }).limit(80),
        client.from('frequent_addresses').select('*').order('times_used', { ascending: false }).limit(150),
        client.from('balance_logs').select('*').order('created_at', { ascending: false }).limit(100),
        client.from('emergency_alerts').select('*').order('timestamp', { ascending: false }).limit(60),
        client.from('internal_messages').select('*').order('created_at', { ascending: false }).limit(50),
        client.from('security_reports').select('*').order('timestamp', { ascending: false }).limit(40),
      ]);

      return {
        branches: brRes.data ? brRes.data.map(r => this.mapRowToBranch(r)) : null,
        drivers: drvRes.data ? drvRes.data.map(r => this.mapRowToDriver(r)) : null,
        vehicles: vehRes.data ? vehRes.data.map(r => this.mapRowToVehicle(r)) : null,
        operators: opRes.data ? opRes.data.map(r => this.mapRowToOperator(r)) : null,
        services: srvRes.data ? srvRes.data.map(r => this.mapRowToService(r)) : null,
        frequentAddresses: freqRes.data ? freqRes.data.map(r => this.mapRowToFrequentAddress(r)) : null,
        balanceLogs: balRes.data ? balRes.data.map(r => this.mapRowToBalanceLog(r)) : null,
        emergencies: sosRes.data ? sosRes.data.map(r => this.mapRowToEmergencyAlert(r)) : null,
        messages: msgRes.data ? msgRes.data.map(r => this.mapRowToMessage(r)) : null,
        securityReports: secRes.data ? secRes.data.map(r => this.mapRowToSecurityReport(r)) : null,
        error: drvRes.error || srvRes.error || msgRes.error || null,
      };
    } catch (err) {
      console.warn('Error fetching operational state from Supabase:', err);
      return null;
    }
  },

  async upsertBranchInCloud(branch: Branch) {
    const client = getSupabase();
    if (!client) return;
    try {
      const { error } = await client.from('branches').upsert(this.mapBranchToRow(branch), { onConflict: 'id' });
      if (error) console.warn('Supabase upsertBranchInCloud error:', error.message);
    } catch (e) {
      console.warn('Supabase upsertBranchInCloud warning:', e);
    }
  },

  async upsertDriverInCloud(driver: Driver) {
    const client = getSupabase();
    if (!client) return;
    try {
      const { error } = await client.from('drivers').upsert(this.mapDriverToRow(driver), { onConflict: 'id' });
      if (error) console.warn('Supabase upsertDriverInCloud error:', error.message);
    } catch (e) {
      console.warn('Supabase upsertDriverInCloud warning:', e);
    }
  },

  async seedDriversToCloud(drivers: Driver[]) {
    const client = getSupabase();
    if (!client || !drivers.length) return;
    try {
      const rows = drivers.map(d => this.mapDriverToRow(d));
      const { error } = await client.from('drivers').upsert(rows, { onConflict: 'id' });
      if (error) console.warn('Supabase seedDriversToCloud error:', error.message);
    } catch (e) {
      console.warn('Supabase seedDriversToCloud warning:', e);
    }
  },

  async deleteDriverFromCloud(driverId: string) {
    const client = getSupabase();
    if (!client) return;
    try {
      const { error } = await client.from('drivers').delete().eq('id', driverId);
      if (error) console.warn('Supabase deleteDriverFromCloud error:', error.message);
    } catch (e) {
      console.warn('Supabase deleteDriverFromCloud warning:', e);
    }
  },

  async upsertVehicleInCloud(vehicle: Vehicle) {
    const client = getSupabase();
    if (!client) return;
    try {
      const { error } = await client.from('vehicles').upsert(this.mapVehicleToRow(vehicle), { onConflict: 'id' });
      if (error) console.warn('Supabase upsertVehicleInCloud error:', error.message);
    } catch (e) {
      console.warn('Supabase upsertVehicleInCloud warning:', e);
    }
  },

  async seedVehiclesToCloud(vehicles: Vehicle[]) {
    const client = getSupabase();
    if (!client || !vehicles.length) return;
    try {
      const rows = vehicles.map(v => this.mapVehicleToRow(v));
      const { error } = await client.from('vehicles').upsert(rows, { onConflict: 'id' });
      if (error) console.warn('Supabase seedVehiclesToCloud error:', error.message);
    } catch (e) {
      console.warn('Supabase seedVehiclesToCloud warning:', e);
    }
  },

  async deleteVehicleFromCloud(vehicleId: string) {
    const client = getSupabase();
    if (!client) return;
    try {
      const { error } = await client.from('vehicles').delete().eq('id', vehicleId);
      if (error) console.warn('Supabase deleteVehicleFromCloud error:', error.message);
    } catch (e) {
      console.warn('Supabase deleteVehicleFromCloud warning:', e);
    }
  },

  async upsertOperatorInCloud(op: Operator) {
    const client = getSupabase();
    if (!client) return;
    try {
      const { error } = await client.from('operators').upsert(this.mapOperatorToRow(op), { onConflict: 'id' });
      if (error) console.warn('Supabase upsertOperatorInCloud error:', error.message);
    } catch (e) {
      console.warn('Supabase upsertOperatorInCloud warning:', e);
    }
  },

  async seedOperatorsToCloud(operators: Operator[]) {
    const client = getSupabase();
    if (!client || !operators.length) return;
    try {
      const rows = operators.map(o => this.mapOperatorToRow(o));
      const { error } = await client.from('operators').upsert(rows, { onConflict: 'id' });
      if (error) console.warn('Supabase seedOperatorsToCloud error:', error.message);
    } catch (e) {
      console.warn('Supabase seedOperatorsToCloud warning:', e);
    }
  },

  async deleteOperatorFromCloud(operatorId: string) {
    const client = getSupabase();
    if (!client) return;
    try {
      const { error } = await client.from('operators').delete().eq('id', operatorId);
      if (error) console.warn('Supabase deleteOperatorFromCloud error:', error.message);
    } catch (e) {
      console.warn('Supabase deleteOperatorFromCloud warning:', e);
    }
  },

  async upsertServiceInCloud(service: Service): Promise<boolean> {
    const client = getSupabase();
    if (!client) return false;
    try {
      const { error } = await client.from('services').upsert(this.mapServiceToRow(service), { onConflict: 'id' });
      if (error) {
        console.warn('Supabase upsertServiceInCloud error:', error.message);
        return false;
      }
      return true;
    } catch (e) {
      console.warn('Supabase upsertServiceInCloud warning:', e);
      return false;
    }
  },

  async upsertFrequentAddressInCloud(address: FrequentAddress, branchId: string = 'suc-xalapa') {
    const client = getSupabase();
    if (!client) return;
    try {
      const { error } = await client
        .from('frequent_addresses')
        .upsert(this.mapFrequentAddressToRow(address, branchId), { onConflict: 'id' });
      if (error) console.warn('Supabase upsertFrequentAddressInCloud error:', error.message);
    } catch (e) {
      console.warn('Supabase upsertFrequentAddressInCloud warning:', e);
    }
  },

  async seedFrequentAddressesToCloud(addresses: FrequentAddress[]) {
    const client = getSupabase();
    if (!client || !addresses.length) return;
    try {
      const rows = addresses.map(f => this.mapFrequentAddressToRow(f));
      const { error } = await client.from('frequent_addresses').upsert(rows, { onConflict: 'id' });
      if (error) console.warn('Supabase seedFrequentAddressesToCloud error:', error.message);
    } catch (e) {
      console.warn('Supabase seedFrequentAddressesToCloud warning:', e);
    }
  },

  async deleteFrequentAddressFromCloud(addressId: string) {
    const client = getSupabase();
    if (!client) return;
    try {
      const { error } = await client.from('frequent_addresses').delete().eq('id', addressId);
      if (error) console.warn('Supabase deleteFrequentAddressFromCloud error:', error.message);
    } catch (e) {
      console.warn('Supabase deleteFrequentAddressFromCloud warning:', e);
    }
  },

  async insertBalanceLogInCloud(log: DriverBalanceLog) {
    const client = getSupabase();
    if (!client) return;
    try {
      const { error } = await client.from('balance_logs').upsert(this.mapBalanceLogToRow(log), { onConflict: 'id' });
      if (error) console.warn('Supabase insertBalanceLogInCloud error:', error.message);
    } catch (e) {
      console.warn('Supabase insertBalanceLogInCloud warning:', e);
    }
  },

  async upsertEmergencyAlertInCloud(alert: EmergencyAlert) {
    const client = getSupabase();
    if (!client) return;
    try {
      const { error } = await client.from('emergency_alerts').upsert(this.mapEmergencyAlertToRow(alert), { onConflict: 'id' });
      if (error) console.warn('Supabase upsertEmergencyAlertInCloud error:', error.message);
    } catch (e) {
      console.warn('Supabase upsertEmergencyAlertInCloud warning:', e);
    }
  },

  async insertMessageInCloud(message: InternalMessage) {
    const client = getSupabase();
    if (!client) return;
    try {
      const { error } = await client.from('internal_messages').upsert(this.mapMessageToRow(message), { onConflict: 'id' });
      if (error) console.warn('Supabase insertMessageInCloud error:', error.message);
    } catch (e) {
      console.warn('Supabase insertMessageInCloud warning:', e);
    }
  },

  async markMessageAsReadInCloud(messageId: string) {
    const client = getSupabase();
    if (!client) return;
    try {
      const { error } = await client
        .from('internal_messages')
        .update({ is_read: true })
        .eq('id', messageId);
      if (error) console.warn('Supabase markMessageAsReadInCloud error:', error.message);
    } catch (e) {
      console.warn('Supabase markMessageAsReadInCloud warning:', e);
    }
  },

  async insertSecurityReportInCloud(report: SecurityReport) {
    const client = getSupabase();
    if (!client) return;
    try {
      const { error } = await client.from('security_reports').upsert(this.mapSecurityReportToRow(report), { onConflict: 'id' });
      if (error) console.warn('Supabase insertSecurityReportInCloud error:', error.message);
    } catch (e) {
      console.warn('Supabase insertSecurityReportInCloud warning:', e);
    }
  },
};
