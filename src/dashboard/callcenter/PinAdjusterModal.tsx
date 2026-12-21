import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { X, MapPin, Check, Search, Crosshair, Navigation } from 'lucide-react';
import { MAP_TILE_PROVIDERS, searchAddressOSM, reverseGeocodeOSM } from '../../services/osmGeocoding';

interface PinAdjusterModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  initialAddress?: string;
  initialCoords: { lat: number; lng: number };
  onConfirm: (coords: { lat: number; lng: number }, resolvedAddress?: string) => void;
}

export const PinAdjusterModal: React.FC<PinAdjusterModalProps> = ({
  isOpen,
  onClose,
  title = 'Ajustar Pin GPS en Mapa',
  initialAddress = '',
  initialCoords,
  onConfirm,
}) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);

  const [coords, setCoords] = useState<{ lat: number; lng: number }>(initialCoords);
  const [searchText, setSearchText] = useState<string>(initialAddress);
  const [resolvedAddress, setResolvedAddress] = useState<string>(initialAddress);
  const [isLocating, setIsLocating] = useState<boolean>(false);
  const [updateAddressText, setUpdateAddressText] = useState<boolean>(false);

  useEffect(() => {
    if (isOpen) {
      setCoords(initialCoords);
      setSearchText(initialAddress);
      setResolvedAddress(initialAddress);
      setUpdateAddressText(false);
    }
  }, [isOpen, initialCoords, initialAddress]);

  const fetchStreetForCoords = async (lat: number, lng: number) => {
    setIsLocating(true);
    try {
      const addr = await reverseGeocodeOSM(lat, lng);
      if (addr) setResolvedAddress(addr);
    } catch {
      // Keep previous address if reverse geocoding is unavailable
    } finally {
      setIsLocating(false);
    }
  };

  useEffect(() => {
    if (!isOpen || !mapContainerRef.current) return;

    const startLat = Number.isFinite(initialCoords.lat) ? initialCoords.lat : 19.5438;
    const startLng = Number.isFinite(initialCoords.lng) ? initialCoords.lng : -96.9102;

    const map = L.map(mapContainerRef.current, {
      center: [startLat, startLng],
      zoom: 16,
      zoomControl: true,
    });

    const provider = MAP_TILE_PROVIDERS.osm;
    L.tileLayer(provider.url, {
      attribution: provider.attribution,
      maxZoom: provider.maxZoom,
      subdomains: provider.subdomains,
    }).addTo(map);

    const pinIcon = L.divIcon({
      className: 'gps-pin-adjuster-icon',
      html: `
        <div style="width:38px; height:48px; display:flex; flex-direction:column; align-items:center; justify-content:flex-end; cursor:grab; pointer-events:auto;">
          <div style="background:#f59e0b; color:#0f172a; border:3px solid #ffffff; border-radius:9999px; width:36px; height:36px; display:flex; align-items:center; justify-content:center; box-shadow:0 6px 18px rgba(0,0,0,0.45); font-weight:900; font-size:16px; line-height:1;">
            📍
          </div>
          <div style="width:4px; height:10px; background:#0f172a; border-radius:2px; margin-top:-1px;"></div>
          <div style="width:8px; height:4px; background:rgba(15,23,42,0.45); border-radius:9999px; margin-top:-1px;"></div>
        </div>
      `,
      iconSize: [38, 48],
      iconAnchor: [19, 48],
    });

    const marker = L.marker([startLat, startLng], {
      icon: pinIcon,
      draggable: true,
    }).addTo(map);

    marker.on('dragend', () => {
      const pos = marker.getLatLng();
      const nextCoords = { lat: Number(pos.lat.toFixed(6)), lng: Number(pos.lng.toFixed(6)) };
      setCoords(nextCoords);
      fetchStreetForCoords(nextCoords.lat, nextCoords.lng);
    });

    map.on('click', (e: L.LeafletMouseEvent) => {
      const nextCoords = { lat: Number(e.latlng.lat.toFixed(6)), lng: Number(e.latlng.lng.toFixed(6)) };
      marker.setLatLng([nextCoords.lat, nextCoords.lng]);
      setCoords(nextCoords);
      fetchStreetForCoords(nextCoords.lat, nextCoords.lng);
    });

    mapRef.current = map;
    markerRef.current = marker;

    setTimeout(() => {
      map.invalidateSize();
    }, 180);

    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, [isOpen, initialCoords.lat, initialCoords.lng]);

  const handleQuickSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchText.trim() || searchText.trim().length < 3) return;
    setIsLocating(true);
    try {
      const results = await searchAddressOSM(searchText.trim());
      if (results.length > 0) {
        const first = results[0];
        const nextCoords = {
          lat: Number(parseFloat(first.lat).toFixed(6)),
          lng: Number(parseFloat(first.lon).toFixed(6)),
        };
        setCoords(nextCoords);
        setResolvedAddress(first.display_name);
        if (mapRef.current && markerRef.current) {
          markerRef.current.setLatLng([nextCoords.lat, nextCoords.lng]);
          mapRef.current.flyTo([nextCoords.lat, nextCoords.lng], 17, { duration: 0.8 });
        }
      }
    } finally {
      setIsLocating(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-in fade-in duration-150">
      <div className="w-full max-w-2xl bg-slate-900 rounded-2xl border border-slate-700 shadow-2xl overflow-hidden text-left flex flex-col max-h-[90vh]">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center shrink-0">
              <Crosshair className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white">{title}</h3>
              <p className="text-xs text-slate-400">
                Arrastra el pin o haz clic en el punto exacto de la calle para corregir la ubicación GPS
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition cursor-pointer"
            aria-label="Cerrar ajustador de pin GPS"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Quick Search Bar */}
        <form onSubmit={handleQuickSearch} className="px-5 py-3 bg-slate-950/70 border-b border-slate-800 flex items-center gap-2">
          <div className="relative flex-1">
            <input
              type="text"
              value={searchText}
              onChange={e => setSearchText(e.target.value)}
              placeholder="Buscar calle, colonia o punto de referencia para acercar el mapa..."
              className="w-full bg-slate-900 border border-slate-700 rounded-xl pl-3 pr-9 py-2 text-xs text-white focus:outline-none focus:border-amber-400"
            />
            <Search className="w-4 h-4 text-slate-400 absolute right-3 top-2.5 pointer-events-none" />
          </div>
          <button
            type="submit"
            disabled={isLocating}
            className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-400 text-xs font-bold border border-slate-700 transition whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isLocating ? 'Buscando...' : 'Centrar Mapa'}
          </button>
        </form>

        {/* Interactive Leaflet Map */}
        <div className="relative h-[340px] w-full bg-slate-950">
          <div ref={mapContainerRef} className="h-full w-full z-10" />
          <div className="absolute bottom-3 left-3 z-[400] bg-slate-950/90 backdrop-blur-sm border border-slate-700 rounded-xl px-3 py-1.5 text-[11px] font-mono tabular-nums text-amber-300 shadow-lg flex items-center gap-2">
            <Navigation className="w-3.5 h-3.5 text-emerald-400" />
            <span>
              Lat: {coords.lat.toFixed(6)} · Lng: {coords.lng.toFixed(6)}
            </span>
          </div>
        </div>

        {/* Selected Location Summary & Actions */}
        <div className="p-4 bg-slate-900 border-t border-slate-800 space-y-3">
          <div className="flex items-start gap-2 text-xs text-slate-300 bg-slate-950/80 border border-slate-800 rounded-xl p-3">
            <MapPin className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div className="overflow-hidden flex-1">
              <div className="text-[11px] text-slate-400 mb-0.5">Referencia detectada en el pin:</div>
              <div className="font-semibold text-white truncate">
                {isLocating ? 'Obteniendo calle exacta...' : resolvedAddress || 'Ubicación personalizada en mapa'}
              </div>
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={updateAddressText}
              onChange={e => setUpdateAddressText(e.target.checked)}
              className="w-4 h-4 rounded bg-slate-950 border-slate-700 text-amber-400"
            />
            <span>Reemplazar también el texto de la dirección con la calle detectada en el mapa</span>
          </label>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs transition whitespace-nowrap cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={() => {
                onConfirm(coords, updateAddressText ? resolvedAddress : undefined);
                onClose();
              }}
              className="px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs transition flex items-center gap-1.5 shadow-lg whitespace-nowrap cursor-pointer"
            >
              <Check className="w-4 h-4 stroke-[3]" />
              <span>Confirmar Ubicación Exacta</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
