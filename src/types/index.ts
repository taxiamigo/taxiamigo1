export type UserRole = 'driver' | 'operator' | 'admin' | 'superadmin';

export interface Branch {
  id: string;
  name: string; // e.g. "Xalapa", "Veracruz", "Puebla"
  state: string;
  code: string; // e.g. "XAL", "VER", "PUE"
  address: string;
  phone: string;
  center_lat: number;
  center_lng: number;
  is_active: boolean;
}

export type DriverOperationalStatus = 
  | 'libre'        // Verde: Available / Free
  | 'asignado'     // Amarillo/Naranja: Assigned / Accepted
  | 'encamino'     // Naranja intenso: Heading to origin
  | 'abordar'      // Morado/Azul: Passenger onboard / In trip
  | 'fuera';       // Gris/Rojo: Off duty / Busy

export type ServiceStatus = 
  | 'solicitado'   // Pending dispatch
  | 'asignado'     // Sent to driver, countdown running
  | 'en_camino'    // Driver accepted, on the way
  | 'a_bordo'      // Passenger inside vehicle
  | 'completado'   // Finished successfully
  | 'cancelado'    // Cancelled
  | 'agendado';    // Scheduled for future date/time

export interface Profile {
  id: string;
  user_id: string;
  full_name: string;
  email: string;
  role: UserRole;
  phone: string;
  avatar_url?: string;
  is_active: boolean;
  created_at: string;
}

export interface Driver {
  id: string;
  profile_id: string;
  full_name: string;
  phone: string;
  email?: string;
  pin?: string;
  eco_number: string; // e.g. "01", "14", "27"
  branch_id?: string; // e.g. "branch-xalapa", "branch-veracruz", "branch-puebla"
  license_number: string;
  license_expiry: string;
  address: string;
  balance_days: number; // Saldo de días restantes
  balance_expiry_date: string;
  current_status: DriverOperationalStatus;
  current_lat: number;
  current_lng: number;
  heading?: number;
  vehicle_id?: string;
  vehicle_info?: string; // e.g. "Nissan Versa 2022 • ABC-1234"
  rating: number;
  total_trips: number;
  today_earnings: number;
  is_locked: boolean; // Locked when balance == 0 or manually
  created_at: string;
}

export interface Vehicle {
  id: string;
  eco_number: string;
  brand: string;
  model: string;
  year: number;
  plates: string;
  has_ac: boolean;
  insurance_company: string;
  insurance_policy: string;
  insurance_expiry: string;
  branch_id?: string;
  status: 'active' | 'maintenance' | 'inactive';
  assigned_driver_id?: string;
  assigned_driver_name?: string;
}

export interface Operator {
  id: string;
  profile_id: string;
  full_name: string;
  birth_date: string;
  phone: string;
  shift: 'Matutino' | 'Vespertino' | 'Nocturno' | 'Personalizado';
  shift_custom_hours?: string; // e.g. "08:00 - 18:00"
  branch_id?: string;
  notes?: string;
  is_active: boolean;
  total_dispatches: number;
}

export interface Service {
  id: string;
  folio: string; // e.g. "SRV-8941"
  client_name: string;
  client_phone: string;
  origin_address: string;
  origin_between_streets: string;
  origin_coords: { lat: number; lng: number };
  destination_address?: string;
  destination_coords?: { lat: number; lng: number };
  zone: string;
  branch_id?: string;
  status: ServiceStatus;
  driver_id?: string;
  driver_name?: string;
  driver_eco?: string;
  vehicle_plates?: string;
  operator_id?: string;
  operator_name?: string;
  fare_estimated: number;
  fare_final?: number;
  scheduled_time?: string; // If agendado
  is_scheduled?: boolean;
  claimed_by_driver_id?: string; // Apartado por conductor
  notes?: string;
  payment_method: 'Efectivo' | 'Transferencia' | 'Tarjeta';
  route_breadcrumbs?: Array<{ lat: number; lng: number; time?: string }>;
  created_at: string;
  assigned_at?: string;
  picked_up_at?: string;
  completed_at?: string;
  cancelled_reason?: string;
}

export interface FrequentAddress {
  id: string;
  client_phone: string;
  client_name: string;
  label: string; // e.g. "Casa", "Trabajo", "Consultorio"
  address: string;
  between_streets: string;
  reference?: string;
  coords: { lat: number; lng: number };
  times_used: number;
}

export interface InternalMessage {
  id: string;
  sender_type: 'central' | 'driver';
  sender_id: string;
  sender_name: string;
  recipient_type: 'all' | 'driver';
  recipient_id?: string;
  recipient_name?: string;
  subject: string;
  message: string;
  is_urgent: boolean;
  is_read: boolean;
  created_at: string;
}

export interface DriverBalanceLog {
  id: string;
  driver_id: string;
  driver_eco: string;
  driver_name: string;
  days_added: number;
  previous_balance: number;
  new_balance: number;
  reason: string;
  amount_paid?: number;
  registered_by: string;
  created_at: string;
}

export interface EmergencyAlert {
  id: string;
  branch_id?: string;
  driver_id: string;
  driver_name: string;
  eco_number: string;
  driver_phone: string;
  vehicle_info: string;
  vehicle_plates?: string;
  lat: number;
  lng: number;
  location_address: string;
  timestamp: string;
  status: 'active' | 'attending' | 'resolved';
  resolved_by?: string;
  resolution_notes?: string;
  notes?: string;
  message?: string;
  battery_level?: number;
}

export type SOSAlert = EmergencyAlert;

export interface SecurityReport {
  id: string;
  branch_id?: string;
  driver_id: string;
  driver_name: string;
  eco_number: string;
  image_url: string;
  timestamp: string;
  odometer_km?: string;
  fuel_level?: string;
  cleanliness: 'Excelente' | 'Bueno' | 'Regular';
  observations: string;
  status: 'approved' | 'pending_review';
}

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  eco_number?: string;
  branch_id?: string;
  driver_id?: string;
  operator_id?: string;
  token?: string;
}
