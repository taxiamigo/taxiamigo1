export const SUPABASE_SQL_SCHEMA = `-- ==============================================================================
-- TAXI AMIGO - MIGRACIÓN COMPLETA E IDEMPOTENTE PARA SUPABASE (BETA CERRADA)
-- Seguro para ejecutar en proyectos nuevos o ya existentes (sin errores 42710 / 42703)
-- ==============================================================================

-- 1. EXTENSIONES
create extension if not exists "uuid-ossp";

-- 2. TABLA DE SUCURSALES (MULTI-SUCURSAL)
create table if not exists public.branches (
  id text primary key,
  name text not null,
  state text not null,
  code text unique not null,
  address text,
  phone text,
  center_lat double precision not null,
  center_lng double precision not null,
  is_active boolean not null default true,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.branches add column if not exists name text;
alter table public.branches add column if not exists state text;
alter table public.branches add column if not exists code text;
alter table public.branches add column if not exists address text;
alter table public.branches add column if not exists phone text;
alter table public.branches add column if not exists center_lat double precision default 19.5438;
alter table public.branches add column if not exists center_lng double precision default -96.9102;
alter table public.branches add column if not exists is_active boolean not null default true;
alter table public.branches add column if not exists created_at timestamp with time zone default timezone('utc'::text, now());

alter table public.branches enable row level security;
drop policy if exists "Sucursales acceso completo" on public.branches;
create policy "Sucursales acceso completo" on public.branches for all using (true) with check (true);

insert into public.branches (id, name, state, code, address, phone, center_lat, center_lng, is_active)
values
  ('suc-xalapa', 'Sucursal Xalapa (Matriz)', 'Veracruz', 'XAL', 'Av. Manuel Ávila Camacho #120, Col. Centro, Xalapa, Ver.', '228 812 3456', 19.5438, -96.9102, true),
  ('suc-veracruz', 'Sucursal Veracruz Puerto', 'Veracruz', 'VER', 'Av. Salvador Díaz Mirón #850, Fracc. Moderno, Veracruz, Ver.', '229 932 7890', 19.1738, -96.1342, true),
  ('suc-puebla', 'Sucursal Puebla Angelópolis', 'Puebla', 'PUE', 'Blvd. Atlixcáyotl #1920, Reserva Territorial Atlixcáyotl, Puebla, Pue.', '222 225 4321', 19.0414, -98.2063, true)
on conflict (id) do nothing;

-- 3. TABLA DE PERFILES (VINCULADA A SUPABASE AUTH)
create table if not exists public.profiles (
  id uuid references auth.users on delete cascade primary key,
  email text unique not null,
  role text not null default 'driver',
  full_name text not null,
  phone text,
  eco_number text,
  branch_id text default 'suc-xalapa',
  avatar_url text,
  status text not null default 'activo',
  is_active boolean not null default true,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.profiles add column if not exists role text default 'driver';
alter table public.profiles add column if not exists full_name text;
alter table public.profiles add column if not exists phone text;
alter table public.profiles add column if not exists eco_number text;
alter table public.profiles add column if not exists branch_id text default 'suc-xalapa';
alter table public.profiles add column if not exists avatar_url text;
alter table public.profiles add column if not exists status text default 'activo';
alter table public.profiles add column if not exists is_active boolean not null default true;
alter table public.profiles add column if not exists created_at timestamp with time zone default timezone('utc'::text, now());
alter table public.profiles add column if not exists updated_at timestamp with time zone default timezone('utc'::text, now());

do $$
begin
  alter table public.profiles drop constraint if exists profiles_role_check;
  alter table public.profiles
    add constraint profiles_role_check
    check (role in ('superadmin', 'admin', 'operator', 'driver', 'passenger'));
exception when others then null;
end $$;

alter table public.profiles enable row level security;
drop policy if exists "Perfiles visibles para todos los autenticados" on public.profiles;
create policy "Perfiles visibles para todos los autenticados"
  on public.profiles for select using (auth.role() = 'authenticated');

drop policy if exists "Usuarios pueden actualizar su propio perfil" on public.profiles;
create policy "Usuarios pueden actualizar su propio perfil"
  on public.profiles for update using (auth.uid() = id);

-- Trigger automático al crear usuario en auth.users
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, email, role, full_name, phone, eco_number, branch_id)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'role', 'driver'),
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    coalesce(new.raw_user_meta_data->>'phone', ''),
    coalesce(new.raw_user_meta_data->>'eco_number', ''),
    coalesce(new.raw_user_meta_data->>'branch_id', 'suc-xalapa')
  )
  on conflict (id) do update
  set email = excluded.email,
      updated_at = timezone('utc'::text, now());
  return new;
end;
$$ language plpgsql security definer;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- 4. TABLA DE CONDUCTORES
create table if not exists public.drivers (
  id text primary key,
  profile_id text,
  eco_number text unique not null,
  branch_id text default 'suc-xalapa',
  full_name text not null,
  phone text not null,
  email text,
  pin text default '1234',
  license_number text default 'LIC-TX-00000',
  license_expiry text default '2028-12-31',
  address text default 'Base Central',
  balance_days integer default 15,
  balance_expiry_date text default '2028-12-31',
  current_status text not null default 'libre',
  current_lat double precision default 19.5438,
  current_lng double precision default -96.9102,
  heading double precision default 0,
  vehicle_id text,
  vehicle_info text default 'Taxi Amigo Oficial',
  rating double precision default 5.0,
  total_trips integer default 0,
  today_earnings numeric(10,2) default 0,
  is_locked boolean default false,
  last_gps_at timestamp with time zone,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.drivers add column if not exists profile_id text;
alter table public.drivers add column if not exists pin text default '1234';
alter table public.drivers add column if not exists email text;
alter table public.drivers add column if not exists branch_id text default 'suc-xalapa';
alter table public.drivers add column if not exists license_number text default 'LIC-TX-00000';
alter table public.drivers add column if not exists license_expiry text default '2028-12-31';
alter table public.drivers add column if not exists address text default 'Base Central';
alter table public.drivers add column if not exists balance_days integer default 15;
alter table public.drivers add column if not exists balance_expiry_date text default '2028-12-31';
alter table public.drivers add column if not exists current_status text default 'libre';
alter table public.drivers add column if not exists current_lat double precision default 19.5438;
alter table public.drivers add column if not exists current_lng double precision default -96.9102;
alter table public.drivers add column if not exists heading double precision default 0;
alter table public.drivers add column if not exists rating double precision default 5.0;
alter table public.drivers add column if not exists total_trips integer default 0;
alter table public.drivers add column if not exists today_earnings numeric(10,2) default 0;
alter table public.drivers add column if not exists is_locked boolean default false;
alter table public.drivers add column if not exists vehicle_info text;
alter table public.drivers add column if not exists vehicle_id text;
alter table public.drivers add column if not exists last_gps_at timestamp with time zone;
alter table public.drivers add column if not exists created_at timestamp with time zone default timezone('utc'::text, now());
alter table public.drivers add column if not exists updated_at timestamp with time zone default timezone('utc'::text, now());

alter table public.drivers enable row level security;
drop policy if exists "Conductores acceso completo autenticados" on public.drivers;
create policy "Conductores acceso completo autenticados" on public.drivers for all using (true) with check (true);

-- 5. TABLA DE VEHÍCULOS
create table if not exists public.vehicles (
  id text primary key,
  eco_number text unique not null,
  branch_id text default 'suc-xalapa',
  brand text not null,
  model text not null,
  year integer not null,
  plates text not null,
  has_ac boolean default true,
  insurance_company text default '',
  insurance_policy text default '',
  insurance_expiry text default '2028-12-31',
  assigned_driver_id text,
  assigned_driver_name text,
  current_driver_id text,
  status text not null default 'active',
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.vehicles add column if not exists branch_id text default 'suc-xalapa';
alter table public.vehicles add column if not exists has_ac boolean default true;
alter table public.vehicles add column if not exists insurance_company text default '';
alter table public.vehicles add column if not exists insurance_policy text default '';
alter table public.vehicles add column if not exists insurance_expiry text default '2028-12-31';
alter table public.vehicles add column if not exists assigned_driver_id text;
alter table public.vehicles add column if not exists assigned_driver_name text;
alter table public.vehicles add column if not exists current_driver_id text;
alter table public.vehicles add column if not exists status text default 'active';
alter table public.vehicles add column if not exists created_at timestamp with time zone default timezone('utc'::text, now());
alter table public.vehicles add column if not exists updated_at timestamp with time zone default timezone('utc'::text, now());

alter table public.vehicles enable row level security;
drop policy if exists "Vehiculos acceso completo" on public.vehicles;
create policy "Vehiculos acceso completo" on public.vehicles for all using (true) with check (true);

-- 6. TABLA DE OPERADORES DE CALL CENTER
create table if not exists public.operators (
  id text primary key,
  profile_id text,
  full_name text not null,
  birth_date text,
  phone text not null default '',
  shift text not null default 'Matutino',
  shift_custom_hours text,
  branch_id text default 'suc-xalapa',
  notes text,
  is_active boolean not null default true,
  total_dispatches integer not null default 0,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.operators add column if not exists profile_id text;
alter table public.operators add column if not exists birth_date text;
alter table public.operators add column if not exists phone text default '';
alter table public.operators add column if not exists shift text default 'Matutino';
alter table public.operators add column if not exists branch_id text default 'suc-xalapa';
alter table public.operators add column if not exists shift_custom_hours text;
alter table public.operators add column if not exists notes text;
alter table public.operators add column if not exists is_active boolean not null default true;
alter table public.operators add column if not exists total_dispatches integer not null default 0;
alter table public.operators add column if not exists created_at timestamp with time zone default timezone('utc'::text, now());
alter table public.operators add column if not exists updated_at timestamp with time zone default timezone('utc'::text, now());

alter table public.operators enable row level security;
drop policy if exists "Operadores acceso completo" on public.operators;
create policy "Operadores acceso completo" on public.operators for all using (true) with check (true);

-- 7. TABLA DE SERVICIOS / VIAJES
create table if not exists public.services (
  id text primary key,
  folio text unique not null,
  branch_id text default 'suc-xalapa',
  client_name text not null,
  client_phone text not null,
  origin_address text not null,
  origin_between_streets text,
  origin_lat double precision default 19.5438,
  origin_lng double precision default -96.9102,
  destination_address text,
  destination_lat double precision,
  destination_lng double precision,
  zone text default 'Centro',
  status text not null default 'solicitado',
  driver_id text,
  driver_name text,
  driver_eco text,
  vehicle_plates text,
  fare_estimated numeric(10,2) default 50,
  fare_final numeric(10,2),
  payment_method text default 'Efectivo',
  operator_id text,
  operator_name text,
  notes text,
  requires_ac boolean default false,
  is_scheduled boolean default false,
  scheduled_datetime timestamp with time zone,
  claimed_by_driver_id text,
  route_breadcrumbs jsonb,
  assigned_at timestamp with time zone,
  picked_up_at timestamp with time zone,
  completed_at timestamp with time zone,
  cancelled_reason text,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.services add column if not exists branch_id text default 'suc-xalapa';
alter table public.services add column if not exists origin_between_streets text;
alter table public.services add column if not exists origin_lat double precision default 19.5438;
alter table public.services add column if not exists origin_lng double precision default -96.9102;
alter table public.services add column if not exists destination_address text;
alter table public.services add column if not exists destination_lat double precision;
alter table public.services add column if not exists destination_lng double precision;
alter table public.services add column if not exists zone text default 'Centro';
alter table public.services add column if not exists status text default 'solicitado';
alter table public.services add column if not exists driver_id text;
alter table public.services add column if not exists driver_name text;
alter table public.services add column if not exists driver_eco text;
alter table public.services add column if not exists vehicle_plates text;
alter table public.services add column if not exists fare_estimated numeric(10,2) default 50;
alter table public.services add column if not exists fare_final numeric(10,2);
alter table public.services add column if not exists payment_method text default 'Efectivo';
alter table public.services add column if not exists operator_id text;
alter table public.services add column if not exists operator_name text;
alter table public.services add column if not exists notes text;
alter table public.services add column if not exists requires_ac boolean default false;
alter table public.services add column if not exists is_scheduled boolean default false;
alter table public.services add column if not exists scheduled_datetime timestamp with time zone;
alter table public.services add column if not exists claimed_by_driver_id text;
alter table public.services add column if not exists route_breadcrumbs jsonb;
alter table public.services add column if not exists assigned_at timestamp with time zone;
alter table public.services add column if not exists picked_up_at timestamp with time zone;
alter table public.services add column if not exists completed_at timestamp with time zone;
alter table public.services add column if not exists cancelled_reason text;
alter table public.services add column if not exists created_at timestamp with time zone default timezone('utc'::text, now());
alter table public.services add column if not exists updated_at timestamp with time zone default timezone('utc'::text, now());

alter table public.services enable row level security;
drop policy if exists "Servicios acceso completo" on public.services;
create policy "Servicios acceso completo" on public.services for all using (true) with check (true);

-- 8. TABLA DE DOMICILIOS FRECUENTES Y PINES GPS AJUSTADOS
create table if not exists public.frequent_addresses (
  id text primary key,
  branch_id text default 'suc-xalapa',
  client_phone text not null,
  client_name text not null,
  label text default 'Frecuente',
  address text not null,
  between_streets text default '',
  reference text,
  lat double precision not null,
  lng double precision not null,
  times_used integer not null default 1,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.frequent_addresses add column if not exists branch_id text default 'suc-xalapa';
alter table public.frequent_addresses add column if not exists client_phone text;
alter table public.frequent_addresses add column if not exists client_name text;
alter table public.frequent_addresses add column if not exists label text default 'Frecuente';
alter table public.frequent_addresses add column if not exists between_streets text default '';
alter table public.frequent_addresses add column if not exists reference text;
alter table public.frequent_addresses add column if not exists times_used integer not null default 1;
alter table public.frequent_addresses add column if not exists created_at timestamp with time zone default timezone('utc'::text, now());
alter table public.frequent_addresses add column if not exists updated_at timestamp with time zone default timezone('utc'::text, now());

alter table public.frequent_addresses enable row level security;
drop policy if exists "Domicilios frecuentes acceso completo" on public.frequent_addresses;
create policy "Domicilios frecuentes acceso completo" on public.frequent_addresses for all using (true) with check (true);

-- 9. TABLA DE HISTORIAL DE RECARGAS DE SALDO
create table if not exists public.balance_logs (
  id text primary key,
  driver_id text not null,
  driver_name text not null,
  driver_eco text not null,
  days_added integer not null,
  previous_balance integer default 0,
  new_balance integer default 15,
  reason text default 'Recarga de saldo',
  amount_paid numeric(10,2) default 0,
  registered_by text default 'Administrador',
  operator_id text,
  operator_name text default 'Central Taxi Amigo',
  payment_method text default 'Efectivo',
  notes text,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.balance_logs add column if not exists driver_id text;
alter table public.balance_logs add column if not exists driver_name text;
alter table public.balance_logs add column if not exists driver_eco text;
alter table public.balance_logs add column if not exists days_added integer default 0;
alter table public.balance_logs add column if not exists previous_balance integer default 0;
alter table public.balance_logs add column if not exists new_balance integer default 15;
alter table public.balance_logs add column if not exists reason text default 'Recarga de saldo';
alter table public.balance_logs add column if not exists amount_paid numeric(10,2) default 0;
alter table public.balance_logs add column if not exists registered_by text default 'Administrador';
alter table public.balance_logs add column if not exists operator_id text;
alter table public.balance_logs add column if not exists operator_name text default 'Central Taxi Amigo';
alter table public.balance_logs add column if not exists payment_method text default 'Efectivo';
alter table public.balance_logs add column if not exists notes text;
alter table public.balance_logs add column if not exists created_at timestamp with time zone default timezone('utc'::text, now());

alter table public.balance_logs enable row level security;
drop policy if exists "Balance logs acceso completo" on public.balance_logs;
create policy "Balance logs acceso completo" on public.balance_logs for all using (true) with check (true);

-- 10. TABLA DE ALERTAS SOS / EMERGENCIAS
create table if not exists public.emergency_alerts (
  id text primary key,
  branch_id text default 'suc-xalapa',
  driver_id text not null,
  driver_name text not null,
  eco_number text not null,
  driver_phone text,
  vehicle_info text,
  vehicle_plates text,
  lat double precision not null,
  lng double precision not null,
  location_address text,
  location_name text,
  timestamp timestamp with time zone default timezone('utc'::text, now()) not null,
  status text not null default 'active',
  resolved_by text,
  resolved_at timestamp with time zone,
  resolution_notes text,
  notes text,
  message text,
  battery_level integer
);

alter table public.emergency_alerts add column if not exists branch_id text default 'suc-xalapa';
alter table public.emergency_alerts add column if not exists driver_id text;
alter table public.emergency_alerts add column if not exists driver_name text;
alter table public.emergency_alerts add column if not exists eco_number text;
alter table public.emergency_alerts add column if not exists driver_phone text;
alter table public.emergency_alerts add column if not exists vehicle_info text;
alter table public.emergency_alerts add column if not exists vehicle_plates text;
alter table public.emergency_alerts add column if not exists location_address text;
alter table public.emergency_alerts add column if not exists location_name text;
alter table public.emergency_alerts add column if not exists timestamp timestamp with time zone default timezone('utc'::text, now());
alter table public.emergency_alerts add column if not exists status text default 'active';
alter table public.emergency_alerts add column if not exists resolved_by text;
alter table public.emergency_alerts add column if not exists resolved_at timestamp with time zone;
alter table public.emergency_alerts add column if not exists resolution_notes text;
alter table public.emergency_alerts add column if not exists notes text;
alter table public.emergency_alerts add column if not exists message text;
alter table public.emergency_alerts add column if not exists battery_level integer;

alter table public.emergency_alerts enable row level security;
drop policy if exists "Emergencias acceso completo" on public.emergency_alerts;
create policy "Emergencias acceso completo" on public.emergency_alerts for all using (true) with check (true);

-- 11. TABLA DE MENSAJES DE RADIO / BUZÓN
create table if not exists public.internal_messages (
  id text primary key,
  branch_id text default 'suc-xalapa',
  sender_type text default 'central',
  sender_id text default 'central',
  sender_name text not null,
  recipient text not null default 'all',
  recipient_type text default 'all',
  recipient_id text,
  recipient_name text,
  subject text not null,
  body text not null,
  is_urgent boolean default false,
  is_read boolean default false,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.internal_messages add column if not exists branch_id text default 'suc-xalapa';
alter table public.internal_messages add column if not exists sender_type text default 'central';
alter table public.internal_messages add column if not exists sender_id text default 'central';
alter table public.internal_messages add column if not exists recipient text default 'all';
alter table public.internal_messages add column if not exists recipient_type text default 'all';
alter table public.internal_messages add column if not exists recipient_id text;
alter table public.internal_messages add column if not exists recipient_name text;
alter table public.internal_messages add column if not exists is_urgent boolean default false;
alter table public.internal_messages add column if not exists is_read boolean default false;
alter table public.internal_messages add column if not exists created_at timestamp with time zone default timezone('utc'::text, now());

alter table public.internal_messages enable row level security;
drop policy if exists "Mensajes acceso completo" on public.internal_messages;
create policy "Mensajes acceso completo" on public.internal_messages for all using (true) with check (true);

-- 12. TABLA DE REPORTES FOTOGRÁFICOS DE SEGURIDAD / UNIDAD
create table if not exists public.security_reports (
  id text primary key,
  branch_id text default 'suc-xalapa',
  driver_id text not null,
  driver_name text not null,
  eco_number text not null,
  image_url text not null,
  timestamp timestamp with time zone default timezone('utc'::text, now()) not null,
  odometer_km text,
  fuel_level text,
  cleanliness text default 'Bueno',
  observations text default '',
  status text not null default 'pending_review',
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.security_reports add column if not exists branch_id text default 'suc-xalapa';
alter table public.security_reports add column if not exists driver_id text;
alter table public.security_reports add column if not exists driver_name text;
alter table public.security_reports add column if not exists eco_number text;
alter table public.security_reports add column if not exists image_url text;
alter table public.security_reports add column if not exists timestamp timestamp with time zone default timezone('utc'::text, now());
alter table public.security_reports add column if not exists odometer_km text;
alter table public.security_reports add column if not exists fuel_level text;
alter table public.security_reports add column if not exists cleanliness text default 'Bueno';
alter table public.security_reports add column if not exists observations text default '';
alter table public.security_reports add column if not exists status text default 'pending_review';
alter table public.security_reports add column if not exists created_at timestamp with time zone default timezone('utc'::text, now());

alter table public.security_reports enable row level security;
drop policy if exists "Reportes seguridad acceso completo" on public.security_reports;
create policy "Reportes seguridad acceso completo" on public.security_reports for all using (true) with check (true);

-- 13. ÍNDICES DE RENDIMIENTO
create index if not exists idx_drivers_branch on public.drivers (branch_id);
create index if not exists idx_drivers_status on public.drivers (current_status);
create index if not exists idx_vehicles_branch on public.vehicles (branch_id);
create index if not exists idx_operators_branch on public.operators (branch_id);
create index if not exists idx_services_branch_created on public.services (branch_id, created_at desc);
create index if not exists idx_services_status on public.services (status);
create index if not exists idx_services_driver on public.services (driver_id);
create index if not exists idx_frequent_addresses_phone on public.frequent_addresses (client_phone);
create index if not exists idx_balance_logs_driver on public.balance_logs (driver_id, created_at desc);
create index if not exists idx_emergency_alerts_status on public.emergency_alerts (status, timestamp desc);
create index if not exists idx_internal_messages_created on public.internal_messages (created_at desc);
create index if not exists idx_security_reports_driver on public.security_reports (driver_id, created_at desc);

-- 14. SUSCRIPCIÓN IDEMPOTENTE A SUPABASE REALTIME (Evita error 42710)
do $$
begin
  begin alter publication supabase_realtime add table public.branches; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.drivers; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.vehicles; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.operators; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.services; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.frequent_addresses; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.balance_logs; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.emergency_alerts; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.internal_messages; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.security_reports; exception when duplicate_object then null; end;
end $$;
`;
