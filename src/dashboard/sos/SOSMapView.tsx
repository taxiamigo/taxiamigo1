import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { Siren, Navigation, Layers, Plus, Minus, AlertTriangle, ShieldCheck } from 'lucide-react';
import { EmergencyAlert, Driver } from '../../types';
import { MAP_TILE_PROVIDERS, calculateDistanceKm } from '../../services/osmGeocoding';

interface SOSMapViewProps {
  selectedAlert: EmergencyAlert | null;
  drivers: Driver[];
  onDispatchNearestDriver?: (driver: Driver) => void;
}

export const SOSMapView: React.FC<SOSMapViewProps> = ({
  selectedAlert,
  drivers,
  onDispatchNearestDriver,
}) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const alertLayerRef = useRef<L.LayerGroup | null>(null);
  const nearbyDriversLayerRef = useRef<L.LayerGroup | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);

  const [tileMode, setTileMode] = useState<'dark' | 'osm' | 'hot'>('dark');

  // Find nearest available drivers to the alert
  const nearbyDrivers = selectedAlert
    ? drivers
        .filter(d => d.id !== selectedAlert.driver_id && d.current_status === 'libre')
        .map(d => ({
          ...d,
          distance: calculateDistanceKm(selectedAlert.lat, selectedAlert.lng, d.current_lat, d.current_lng),
        }))
        .sort((a, b) => a.distance - b.distance)
    : [];

  // Initialize Map
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const initialCenter: L.LatLngExpression = selectedAlert
      ? [selectedAlert.lat, selectedAlert.lng]
      : [19.5438, -96.9102];

    const map = L.map(mapContainerRef.current, {
      center: initialCenter,
      zoom: 15,
      zoomControl: false,
    });

    const provider = MAP_TILE_PROVIDERS[tileMode];
    const tileLayer = L.tileLayer(provider.url, {
      attribution: provider.attribution,
      maxZoom: provider.maxZoom,
      subdomains: provider.subdomains,
    }).addTo(map);

    tileLayerRef.current = tileLayer;

    if (tileMode === 'dark') {
      map.getPanes().tilePane.classList.add('dark-osm-tiles');
    }

    const alertLayer = L.layerGroup().addTo(map);
    const nearbyDriversLayer = L.layerGroup().addTo(map);

    alertLayerRef.current = alertLayer;
    nearbyDriversLayerRef.current = nearbyDriversLayer;
    mapInstanceRef.current = map;

    setTimeout(() => {
      map.invalidateSize();
    }, 200);

    return () => {
      map.remove();
      mapInstanceRef.current = null;
    };
  }, []);

  // Update Tile Layer
  useEffect(() => {
    if (!mapInstanceRef.current || !tileLayerRef.current) return;
    const provider = MAP_TILE_PROVIDERS[tileMode];
    tileLayerRef.current.setUrl(provider.url);

    const tilePane = mapInstanceRef.current.getPanes().tilePane;
    if (tileMode === 'dark') {
      tilePane.classList.add('dark-osm-tiles');
    } else {
      tilePane.classList.remove('dark-osm-tiles');
    }
  }, [tileMode]);

  // Update Emergency Pin, Radius Circle, and Nearby Fleet
  useEffect(() => {
    if (!mapInstanceRef.current || !alertLayerRef.current || !nearbyDriversLayerRef.current) return;

    const alertLayer = alertLayerRef.current;
    const nearbyLayer = nearbyDriversLayerRef.current;

    alertLayer.clearLayers();
    nearbyLayer.clearLayers();

    if (!selectedAlert) return;

    // Fly to emergency location
    mapInstanceRef.current.flyTo([selectedAlert.lat, selectedAlert.lng], 15, { duration: 1 });

    // Red Danger Zone Circle (500m radius)
    L.circle([selectedAlert.lat, selectedAlert.lng], {
      radius: 500,
      color: '#EF4444',
      fillColor: '#EF4444',
      fillOpacity: 0.18,
      weight: 2,
      dashArray: '5, 5',
    }).addTo(alertLayer);

    // Custom Siren html icon
    const sirenHtml = `
      <div class="relative group" style="transform: translate(-50%, -50%);">
        <div class="absolute -inset-4 rounded-full bg-red-600/40 animate-ping pointer-events-none"></div>
        <div class="relative flex items-center justify-center w-12 h-12 rounded-full bg-red-600 border-3 border-white shadow-2xl animate-pulse">
          <span class="text-xl">🚨</span>
        </div>
        <div class="absolute -top-7 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded bg-red-700 border border-white text-white font-mono font-black text-[10px] whitespace-nowrap shadow-xl">
          ECO-${selectedAlert.eco_number} SOS
        </div>
      </div>
    `;

    const sirenIcon = L.divIcon({
      className: 'sos-siren-marker',
      html: sirenHtml,
      iconSize: [48, 48],
      iconAnchor: [24, 24],
    });

    L.marker([selectedAlert.lat, selectedAlert.lng], { icon: sirenIcon })
      .bindPopup(`
        <div class="p-1 text-xs font-sans text-slate-950 min-w-[200px]">
          <b class="text-red-600 text-sm block">🚨 ALERTA SOS ACTIVA</b>
          <div class="font-bold mt-1">Conductor: ${selectedAlert.driver_name}</div>
          <div>Unidad: Eco-${selectedAlert.eco_number} • ${selectedAlert.vehicle_info}</div>
          <div class="text-[11px] text-slate-600 mt-1">Ubicación: ${selectedAlert.location_address}</div>
          <div class="text-[10px] text-slate-500 mt-1 font-mono">Hora: ${new Date(selectedAlert.timestamp).toLocaleTimeString()}</div>
        </div>
      `)
      .addTo(alertLayer);

    // Add nearby available drivers with dashed lines
    nearbyDrivers.slice(0, 4).forEach(driver => {
      const driverHtml = `
        <div class="relative group cursor-pointer" style="transform: translate(-50%, -50%);">
          <div class="flex items-center justify-center w-8 h-8 rounded-full bg-slate-900 border-2 border-emerald-400 shadow-xl">
            <span class="text-[9px] font-black text-amber-400 font-mono">${driver.eco_number}</span>
          </div>
          <div class="absolute -bottom-4 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded bg-slate-950 border border-emerald-500 text-emerald-400 text-[9px] font-mono whitespace-nowrap">
            ${driver.distance} km
          </div>
        </div>
      `;

      const nearbyIcon = L.divIcon({
        className: 'nearby-driver-sos',
        html: driverHtml,
        iconSize: [32, 32],
        iconAnchor: [16, 16],
      });

      // Line connecting nearby driver to SOS point
      L.polyline(
        [
          [selectedAlert.lat, selectedAlert.lng],
          [driver.current_lat, driver.current_lng],
        ],
        {
          color: '#10B981',
          weight: 2,
          dashArray: '4, 4',
          opacity: 0.6,
        }
      ).addTo(nearbyLayer);

      const marker = L.marker([driver.current_lat, driver.current_lng], { icon: nearbyIcon })
        .bindPopup(`
          <div class="text-xs p-1 text-slate-950">
            <b>Unidad Libre de Apoyo: Eco-${driver.eco_number}</b><br/>
            ${driver.full_name}<br/>
            Distancia al siniestro: <b>${driver.distance} km</b>
          </div>
        `)
        .addTo(nearbyLayer);
    });
  }, [selectedAlert, drivers]);

  return (
    <div className="relative w-full h-[320px] sm:h-[400px] bg-slate-950 rounded-2xl border border-red-500/50 overflow-hidden shadow-2xl">
      {/* Top Floating Alert Banner */}
      <div className="absolute top-3 left-3 z-20 flex items-center gap-2 pointer-events-none">
        <div className="bg-red-950/90 backdrop-blur-md px-3 py-1.5 rounded-xl border border-red-500 text-xs font-black text-red-300 shadow-xl flex items-center gap-2">
          <Siren className="w-4 h-4 text-red-400 animate-bounce" />
          <span>OpenStreetMap Radar de Auxilio</span>
        </div>
      </div>

      {/* Map Control Buttons */}
      <div className="absolute top-3 right-3 z-20 flex flex-col gap-1.5">
        <button
          onClick={() => setTileMode(tileMode === 'dark' ? 'osm' : tileMode === 'osm' ? 'hot' : 'dark')}
          className="p-2 rounded-xl bg-slate-900/90 text-amber-400 hover:bg-slate-800 border border-slate-800 shadow-md"
          title="Cambiar capa OSM"
        >
          <Layers className="w-4 h-4" />
        </button>
        <button
          onClick={() => mapInstanceRef.current?.zoomIn()}
          className="p-2 rounded-xl bg-slate-900/90 text-slate-200 hover:bg-slate-800 border border-slate-800 shadow-md"
        >
          <Plus className="w-4 h-4" />
        </button>
        <button
          onClick={() => mapInstanceRef.current?.zoomOut()}
          className="p-2 rounded-xl bg-slate-900/90 text-slate-200 hover:bg-slate-800 border border-slate-800 shadow-md"
        >
          <Minus className="w-4 h-4" />
        </button>
      </div>

      {/* Real Map Canvas */}
      <div ref={mapContainerRef} className="w-full h-full min-h-[320px] z-10" />

      {/* Nearest Driver Dispatch Bar */}
      {nearbyDrivers.length > 0 && (
        <div className="absolute bottom-3 inset-x-3 z-20 bg-slate-900/95 backdrop-blur-md rounded-xl p-2.5 border border-emerald-500/50 flex flex-wrap items-center justify-between gap-2 shadow-2xl">
          <div className="flex items-center gap-2 text-xs">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping" />
            <span className="text-slate-300">
              Unidad de auxilio más cercana: <b className="text-amber-400">Eco-{nearbyDrivers[0].eco_number}</b> ({nearbyDrivers[0].full_name})
            </span>
            <span className="text-emerald-400 font-mono font-bold">~{nearbyDrivers[0].distance} km</span>
          </div>

          {onDispatchNearestDriver && (
            <button
              onClick={() => onDispatchNearestDriver(nearbyDrivers[0])}
              className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs rounded-lg shadow transition flex items-center gap-1.5 active:scale-95"
            >
              <Navigation className="w-3.5 h-3.5" />
              <span>Despachar Eco-{nearbyDrivers[0].eco_number} al Siniestro</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
};
