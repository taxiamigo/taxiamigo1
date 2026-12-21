import React, { useState, useEffect } from 'react';
import { X, UserPlus, UserCheck, Car, Shield, Calendar, Phone, MapPin, CreditCard, KeyRound, Mail, Building2 } from 'lucide-react';
import { Driver, Vehicle, Branch } from '../../../types';

interface DriverModalProps {
  isOpen: boolean;
  onClose: () => void;
  driverToEdit: Driver | null;
  vehicles: Vehicle[];
  branches?: Branch[];
  defaultBranchId?: string;
  onSave: (data: Partial<Driver>) => void;
}

export const DriverModal: React.FC<DriverModalProps> = ({
  isOpen,
  onClose,
  driverToEdit,
  vehicles,
  branches = [],
  defaultBranchId = 'suc-xalapa',
  onSave,
}) => {
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [pin, setPin] = useState('1234');
  const [ecoNumber, setEcoNumber] = useState('');
  const [licenseNumber, setLicenseNumber] = useState('');
  const [licenseExpiry, setLicenseExpiry] = useState('2028-12-31');
  const [address, setAddress] = useState('');
  const [selectedVehicleId, setSelectedVehicleId] = useState<string>('none');
  const [balanceDays, setBalanceDays] = useState<number>(15);
  const [branchId, setBranchId] = useState<string>(defaultBranchId);

  useEffect(() => {
    if (driverToEdit) {
      setFullName(driverToEdit.full_name);
      setPhone(driverToEdit.phone);
      setEmail(driverToEdit.email || '');
      setPin(driverToEdit.pin || '1234');
      setEcoNumber(driverToEdit.eco_number);
      setLicenseNumber(driverToEdit.license_number);
      setLicenseExpiry(driverToEdit.license_expiry || '2028-12-31');
      setAddress(driverToEdit.address || '');
      setSelectedVehicleId(driverToEdit.vehicle_id || 'none');
      setBalanceDays(driverToEdit.balance_days);
      setBranchId(driverToEdit.branch_id || defaultBranchId);
    } else {
      setFullName('');
      setPhone('228 ');
      setEmail('');
      setPin('1234');
      setEcoNumber('');
      setLicenseNumber(`LIC-TX-${Math.floor(10000 + Math.random() * 89999)}`);
      setLicenseExpiry('2028-12-31');
      setAddress('');
      setSelectedVehicleId('none');
      setBalanceDays(15);
      setBranchId(defaultBranchId === 'all' ? 'suc-xalapa' : defaultBranchId);
    }
  }, [driverToEdit, isOpen, defaultBranchId]);

  // When a vehicle is selected in dropdown, auto-fill eco number
  const handleVehicleSelect = (vId: string) => {
    setSelectedVehicleId(vId);
    if (vId !== 'none') {
      const v = vehicles.find(veh => veh.id === vId);
      if (v) {
        setEcoNumber(v.eco_number);
      }
    }
  };

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) {
      alert('Por favor ingrese el nombre completo del conductor.');
      return;
    }

    onSave({
      full_name: fullName.trim(),
      phone: phone.trim(),
      email: email.trim() || undefined,
      pin: pin.trim() || '1234',
      eco_number: ecoNumber.trim() || '01',
      license_number: licenseNumber.trim(),
      license_expiry: licenseExpiry,
      address: address.trim(),
      vehicle_id: selectedVehicleId,
      balance_days: Number(balanceDays),
      branch_id: branchId || 'suc-xalapa',
    });

    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-in fade-in duration-200">
      <div className="w-full max-w-lg bg-slate-900 rounded-3xl border border-amber-400/40 p-6 shadow-2xl text-slate-100 relative max-h-[90vh] overflow-y-auto">
        
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-400 text-slate-950 flex items-center justify-center font-black">
              {driverToEdit ? <UserCheck className="w-5 h-5" /> : <UserPlus className="w-5 h-5" />}
            </div>
            <div>
              <h3 className="text-base font-black text-white">
                {driverToEdit ? 'Editar Conductor' : 'Dar de Alta Nuevo Conductor'}
              </h3>
              <p className="text-xs text-slate-400">
                {driverToEdit ? `Modificando datos de Eco-${driverToEdit.eco_number}` : 'Registro de nuevo chofer en el sistema de despacho'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl bg-slate-800 text-slate-400 hover:text-white transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4 pt-4">
          
          {/* Nombre y Teléfono */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-slate-300 block mb-1">Nombre Completo *</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={e => setFullName(e.target.value)}
                placeholder="Ej. Roberto Gómez Morales"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-600 focus:border-amber-400 focus:outline-none"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-slate-300 block mb-1 flex items-center gap-1">
                <Phone className="w-3.5 h-3.5 text-amber-400" />
                <span>Teléfono Celular *</span>
              </label>
              <input
                type="text"
                required
                value={phone}
                onChange={e => setPhone(e.target.value)}
                placeholder="Ej. 55 3829 4410"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs font-mono text-white placeholder-slate-600 focus:border-amber-400 focus:outline-none"
              />
            </div>
          </div>

          {/* Sucursal / Plaza */}
          {branches.length > 0 && (
            <div>
              <label className="text-xs font-bold text-slate-300 block mb-1 flex items-center gap-1">
                <Building2 className="w-3.5 h-3.5 text-amber-400" />
                <span>Sucursal / Plaza Operativa *</span>
              </label>
              <select
                value={branchId}
                onChange={e => setBranchId(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-amber-300 font-bold focus:border-amber-400 focus:outline-none"
              >
                {branches.map(b => (
                  <option key={b.id} value={b.id}>
                    {b.name} ({b.code})
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Accesos de Seguridad para PWA (PIN y Correo) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-amber-400/5 p-3.5 rounded-2xl border border-amber-400/20">
            <div>
              <label className="text-xs font-bold text-amber-400 block mb-1 flex items-center gap-1">
                <KeyRound className="w-3.5 h-3.5" />
                <span>PIN / Clave de Acceso PWA *</span>
              </label>
              <input
                type="text"
                required
                value={pin}
                onChange={e => setPin(e.target.value)}
                placeholder="Ej. 1234"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs font-mono font-bold text-amber-400 placeholder-slate-600 focus:border-amber-400 focus:outline-none"
              />
              <span className="text-[10px] text-slate-400 mt-1 block">Clave con la que el chofer ingresa en su celular</span>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-300 block mb-1 flex items-center gap-1">
                <Mail className="w-3.5 h-3.5 text-slate-400" />
                <span>Correo Electrónico (Opcional)</span>
              </label>
              <input
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="chofer@taxiamigo.com"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-600 focus:border-amber-400 focus:outline-none"
              />
              <span className="text-[10px] text-slate-400 mt-1 block">Para envío de recibos y cuenta digital</span>
            </div>
          </div>

          {/* Vinculación con Vehículo de la Flota */}
          <div className="bg-slate-950/80 p-4 rounded-2xl border border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-black text-amber-400 flex items-center gap-1.5">
                <Car className="w-4 h-4" />
                <span>Vincular con Vehículo de la Flota</span>
              </label>
              <span className="text-[10px] text-slate-400">Ligado directo a unidad</span>
            </div>

            <select
              value={selectedVehicleId}
              onChange={e => handleVehicleSelect(e.target.value)}
              className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2.5 text-xs text-slate-200 focus:border-amber-400 focus:outline-none"
            >
              <option value="none">-- Sin Vehículo Asignado Temporalmente --</option>
              {vehicles.map(v => {
                const isAssigned = v.assigned_driver_id && v.assigned_driver_id !== driverToEdit?.id;
                return (
                  <option key={v.id} value={v.id}>
                    Eco-{v.eco_number} • {v.brand} {v.model} ({v.year}) - Placas {v.plates}
                    {isAssigned ? ` [Actualmente en uso por: ${v.assigned_driver_name}]` : ' [Disponible]'}
                  </option>
                );
              })}
            </select>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <div>
                <label className="text-[11px] font-bold text-slate-400 block mb-1">Número Económico (Eco)</label>
                <input
                  type="text"
                  value={ecoNumber}
                  onChange={e => setEcoNumber(e.target.value)}
                  placeholder="Ej. 14"
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs font-mono font-bold text-amber-400 placeholder-slate-600 focus:border-amber-400 focus:outline-none"
                />
              </div>

              <div>
                <label className="text-[11px] font-bold text-slate-400 block mb-1 flex items-center gap-1">
                  <CreditCard className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Saldo Inicial (Días)</span>
                </label>
                <input
                  type="number"
                  min="0"
                  max="365"
                  value={balanceDays}
                  onChange={e => setBalanceDays(Number(e.target.value))}
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs font-mono font-bold text-emerald-400 focus:border-amber-400 focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Licencia y Vencimiento */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-slate-300 block mb-1 flex items-center gap-1">
                <Shield className="w-3.5 h-3.5 text-blue-400" />
                <span>Número de Licencia de Conducir</span>
              </label>
              <input
                type="text"
                value={licenseNumber}
                onChange={e => setLicenseNumber(e.target.value)}
                placeholder="Ej. LIC-TX-98402"
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs font-mono text-white placeholder-slate-600 focus:border-amber-400 focus:outline-none"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-slate-300 block mb-1 flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-slate-400" />
                <span>Vencimiento de Licencia</span>
              </label>
              <input
                type="date"
                value={licenseExpiry}
                onChange={e => setLicenseExpiry(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs font-mono text-white focus:border-amber-400 focus:outline-none"
              />
            </div>
          </div>

          {/* Domicilio */}
          <div>
            <label className="text-xs font-bold text-slate-300 block mb-1 flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 text-amber-400" />
              <span>Domicilio Particular</span>
            </label>
            <input
              type="text"
              value={address}
              onChange={e => setAddress(e.target.value)}
              placeholder="Ej. Av. Lázaro Cárdenas #410, Col. Centro, Xalapa, Ver."
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-600 focus:border-amber-400 focus:outline-none"
            />
          </div>

          {/* Actions */}
          <div className="grid grid-cols-2 gap-3 pt-4 border-t border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs transition"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs shadow-lg transition flex items-center justify-center gap-1.5"
            >
              <UserCheck className="w-4 h-4" />
              <span>{driverToEdit ? 'Guardar Cambios' : 'Registrar Conductor'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
