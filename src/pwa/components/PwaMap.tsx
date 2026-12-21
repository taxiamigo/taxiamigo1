import React, { useState, useEffect, useRef } from 'react';
import L from 'leaflet';
import { 
  Navigation, 
  Compass, 
  Plus, 
  Minus, 
  MapPin, 
  Layers, 
  Radio, 
  Maximize2,
  LocateFixed,
  Route,
  AlertCircle,
  Sparkles
} from 'lucide-react';
import { useTaxi } from '../../context/TaxiContext';
import { MAP_TILE_PROVIDERS, fetchDrivingRouteOSM, RouteInfo } from '../../services/osmGeocoding';

export const PwaMap: React.FC = () => {
  const { 
    currentDriver, 
    activeTrip, 
    userLocation, 
    locationPermission, 
    requestUserLocation, 
    locationError 
  } = useTaxi();

  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const driverMarkerRef = useRef<L.Marker | null>(null);
  const accuracyCircleRef = useRef<L.Circle | null>(null);
  const routePolylineRef = useRef<L.Polyline | null>(null);
  const tripMarkersRef = useRef<L.LayerGroup | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);

  const hasCenteredInitialRef = useRef<boolean>(false);
  const lastFittedTripKeyRef = useRef<string | null>(null);

  const [tileMode, setTileMode] = useState<'dark' | 'osm' | 'hot'>('dark');
  const [routeInfo, setRouteInfo] = useState<RouteInfo | null>(null);
  const [currentLat, setCurrentLat] = useState<number>(userLocation?.lat || currentDriver?.current_lat || 19.5438);
  const [currentLng, setCurrentLng] = useState<number>(userLocation?.lng || currentDriver?.current_lng || -96.9102);
  const [isFollowing, setIsFollowing] = useState<boolean>(true);

  // Status color helper (Green = Libre, Red = Ocupado, Amber = En camino, Purple = A bordo)
  const getStatusVisual = () => {
    switch (currentDriver?.current_status) {
      case 'libre':
        return { ring: '#10B981', bg: '#059669', text: '#FFFFFF', pulse: 'bg-emerald-500/35' };
      case 'encamino':
      case 'asignado':
        return { ring: '#F59E0B', bg: '#D97706', text: '#0F172A', pulse: 'bg-amber-400/30' };
      case 'abordar':
        return { ring: '#A855F7', bg: '#7E22CE', text: '#FFFFFF', pulse: 'bg-purple-500/30' };
      default:
        return { ring: '#EF4444', bg: '#DC2626', text: '#FFFFFF', pulse: '' };
    }
  };

  const buildDriverIcon = () => {
    const vis = getStatusVisual();
    const driverIconHtml = `
      <div class="relative group" style="width:44px; height:44px; display:flex; align-items:center; justify-content:center;">
        ${vis.pulse ? `<div class="absolute -inset-2 rounded-full ${vis.pulse} animate-ping pointer-events-none"></div>` : ''}
        <div class="relative flex items-center justify-center w-11 h-11 rounded-full border-2 border-white shadow-2xl" style="background-color: ${vis.bg}; box-shadow: 0 0 0 3px ${vis.ring}66;">
          <span class="text-[11px] font-black font-mono tracking-tight" style="color: ${vis.text};">
            ${currentDriver?.eco_number || '14'}
          </span>
        </div>
        <div class="absolute -top-2 left-1/2 -translate-x-1/2 w-0 h-0 border-l-[5px] border-l-transparent border-r-[5px] border-r-transparent border-b-[8px]" style="border-b-color: ${vis.ring};"></div>
      </div>
    `;

    return L.divIcon({
      className: 'driver-pwa-marker',
      html: driverIconHtml,
      iconSize: [44, 44],
      iconAnchor: [22, 22],
    });
  };

  // Initialize Leaflet Map
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const initialLat = userLocation?.lat || currentDriver?.current_lat || 19.5438;
    const initialLng = userLocation?.lng || currentDriver?.current_lng || -96.9102;

    const map = L.map(mapContainerRef.current, {
      center: [initialLat, initialLng],
      zoom: 16,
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

    const tripMarkers = L.layerGroup().addTo(map);
    tripMarkersRef.current = tripMarkers;

    const driverMarker = L.marker([initialLat, initialLng], { icon: buildDriverIcon() }).addTo(map);
    driverMarkerRef.current = driverMarker;

    mapInstanceRef.current = map;

    // Handle user drag: turn off auto follow
    map.on('dragstart', () => {
      setIsFollowing(false);
    });

    setTimeout(() => {
      map.invalidateSize();
    }, 200);

    return () => {
      map.remove();
      mapInstanceRef.current = null;
    };
  }, []);

  // Dynamically update unit marker color/label when status changes (LIBRE green vs OCUPADO red)
  useEffect(() => {
    if (driverMarkerRef.current) {
      driverMarkerRef.current.setIcon(buildDriverIcon());
    }
  }, [currentDriver?.current_status, currentDriver?.eco_number]);

  // Update map smoothly when real userLocation or driver position updates (no artificial jitter)
  useEffect(() => {
    const nextLat = userLocation?.lat ?? currentDriver?.current_lat;
    const nextLng = userLocation?.lng ?? currentDriver?.current_lng;
    if (nextLat === undefined || nextLng === undefined) return;

    setCurrentLat(nextLat);
    setCurrentLng(nextLng);

    if (!mapInstanceRef.current) return;

    if (driverMarkerRef.current) {
      driverMarkerRef.current.setLatLng([nextLat, nextLng]);
    }

    if (accuracyCircleRef.current) {
      mapInstanceRef.current.removeLayer(accuracyCircleRef.current);
      accuracyCircleRef.current = null;
    }

    if (userLocation?.accuracy && userLocation.accuracy < 2000) {
      const circle = L.circle([nextLat, nextLng], {
        radius: Math.max(15, userLocation.accuracy),
        color: '#10B981',
        fillColor: '#10B981',
        fillOpacity: 0.12,
        weight: 1,
        dashArray: '4, 4',
      }).addTo(mapInstanceRef.current);
      accuracyCircleRef.current = circle;
    }

    if (!hasCenteredInitialRef.current && userLocation) {
      hasCenteredInitialRef.current = true;
      mapInstanceRef.current.flyTo([nextLat, nextLng], 16, { duration: 1.0 });
    } else if (isFollowing) {
      mapInstanceRef.current.panTo([nextLat, nextLng], { animate: true, duration: 0.5 });
    }
  }, [userLocation, currentDriver?.current_lat, currentDriver?.current_lng, isFollowing]);

  // Update Tile Layer when tileMode changes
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

  // Update Route Polyline & Destination/Pickup Markers when Active Trip or position changes
  useEffect(() => {
    if (!mapInstanceRef.current || !tripMarkersRef.current) return;

    const tripMarkers = tripMarkersRef.current;
    tripMarkers.clearLayers();

    if (routePolylineRef.current) {
      mapInstanceRef.current.removeLayer(routePolylineRef.current);
      routePolylineRef.current = null;
    }

    if (!activeTrip) {
      lastFittedTripKeyRef.current = null;
      setRouteInfo(null);
      return;
    }

    // Determine target coordinate (pickup if 'en_camino', destination if 'a_bordo')
    const isHeadingToPickup = activeTrip.status === 'en_camino';
    const targetCoords = isHeadingToPickup
      ? activeTrip.origin_coords
      : activeTrip.destination_coords || { lat: currentLat + 0.008, lng: currentLng + 0.008 };

    // Add Target Pin on OpenStreetMap without CSS translate drift
    const targetHtml = `
      <div class="flex flex-col items-center justify-end pointer-events-none" style="width:140px; height:66px;">
        <div class="px-2 py-1 rounded-lg bg-slate-900 border border-amber-400 text-[10px] font-black text-amber-400 whitespace-nowrap shadow-xl mb-1 text-center font-mono">
          ${isHeadingToPickup ? 'RECOGER AQUÍ' : 'DESTINO'}
        </div>
        <div class="w-8 h-8 rounded-full ${isHeadingToPickup ? 'bg-amber-500' : 'bg-emerald-500'} border-2 border-white flex items-center justify-center shadow-2xl animate-bounce">
          <span class="text-xs text-slate-950 font-black">${isHeadingToPickup ? '🚕' : '🏁'}</span>
        </div>
      </div>
    `;

    const targetIcon = L.divIcon({
      className: 'trip-target-pin',
      html: targetHtml,
      iconSize: [140, 66],
      iconAnchor: [70, 66],
    });

    L.marker([targetCoords.lat, targetCoords.lng], { icon: targetIcon }).addTo(tripMarkers);

    let cancelled = false;
    const tripKey = `${activeTrip.id}:${activeTrip.status}`;

    // Fetch real route path with OSRM
    fetchDrivingRouteOSM(currentLat, currentLng, targetCoords.lat, targetCoords.lng).then(info => {
      if (cancelled || !mapInstanceRef.current) return;
      setRouteInfo(info);

      if (routePolylineRef.current) {
        mapInstanceRef.current.removeLayer(routePolylineRef.current);
      }

      const polyline = L.polyline(info.coordinates, {
        color: isHeadingToPickup ? '#F59E0B' : '#10B981',
        weight: 5,
        opacity: 0.9,
        lineJoin: 'round',
      }).addTo(mapInstanceRef.current);

      routePolylineRef.current = polyline;

      // Fit bounds only once when entering a trip phase so manual zoom/pan is preserved
      if (lastFittedTripKeyRef.current !== tripKey) {
        lastFittedTripKeyRef.current = tripKey;
        const bounds = L.latLngBounds([
          [currentLat, currentLng],
          [targetCoords.lat, targetCoords.lng],
        ]);
        mapInstanceRef.current.fitBounds(bounds, { padding: [50, 50], maxZoom: 16 });
      }
    });

    return () => {
      cancelled = true;
    };
  }, [activeTrip?.id, activeTrip?.status, activeTrip?.origin_coords?.lat, activeTrip?.origin_coords?.lng, activeTrip?.destination_coords?.lat, activeTrip?.destination_coords?.lng, currentLat, currentLng]);

  const handleRecenter = async () => {
    setIsFollowing(true);
    let targetLat = currentLat;
    let targetLng = currentLng;
    if (!userLocation) {
      const fix = await requestUserLocation();
      if (fix) {
        targetLat = fix.lat;
        targetLng = fix.lng;
      }
    }
    if (mapInstanceRef.current) {
      mapInstanceRef.current.flyTo([targetLat, targetLng], 16, { duration: 0.8 });
    }
  };

  const handleZoomIn = () => mapInstanceRef.current?.zoomIn();
  const handleZoomOut = () => mapInstanceRef.current?.zoomOut();

  return (
    <div className="relative w-full h-full min-h-[380px] bg-slate-950 overflow-hidden select-none">
      {/* Real Leaflet OpenStreetMap Container */}
      <div ref={mapContainerRef} className="w-full h-full min-h-[380px] z-10" />

      {/* Floating GPS & Navigation HUD Overlay */}
      <div className="absolute top-3 left-3 flex flex-col gap-2 z-20 pointer-events-none max-w-[260px]">
        {/* Real GPS Geolocation Status */}
        {locationPermission === 'granted' && userLocation ? (
          <div className="flex items-center gap-1.5 bg-slate-900/90 backdrop-blur-md px-2.5 py-1.5 rounded-xl border border-emerald-500/50 text-[10px] font-bold text-slate-200 shadow-xl">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
            <span className="truncate">GPS Real Activo (±{Math.round(userLocation.accuracy || 5)}m)</span>
          </div>
        ) : (
          <button
            onClick={() => requestUserLocation()}
            className="pointer-events-auto flex items-center gap-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-black px-3 py-1.5 rounded-xl text-[11px] shadow-2xl transition active:scale-95 animate-bounce"
          >
            <LocateFixed className="w-3.5 h-3.5" />
            <span>📍 Activar Mi Posición GPS</span>
          </button>
        )}

        {activeTrip && routeInfo && (
          <div className="bg-slate-900/95 backdrop-blur-md p-3 rounded-2xl border border-amber-500/50 text-left shadow-2xl">
            <div className="flex items-center gap-1.5 text-[10px] font-black text-amber-400 uppercase tracking-wider">
              <Route className="w-3.5 h-3.5" />
              <span>{activeTrip.status === 'en_camino' ? 'Rumbo al Origen' : 'En Trayecto'}</span>
            </div>
            <div className="text-xs font-black text-white truncate mt-0.5">
              {activeTrip.status === 'en_camino' ? activeTrip.origin_address : activeTrip.destination_address || 'Destino acordado'}
            </div>
            <div className="flex items-center justify-between text-[11px] text-slate-300 font-mono mt-1 pt-1 border-t border-slate-800">
              <span>Distancia: <b>{routeInfo.distanceKm} km</b></span>
              <span className="text-amber-400 font-bold">ETA: ~{routeInfo.durationMinutes} min</span>
            </div>
          </div>
        )}
      </div>

      {/* Map Control Buttons (Touch Friendly) */}
      <div className="absolute top-3 right-3 flex flex-col gap-2 z-20">
        <button
          onClick={handleRecenter}
          className={`min-w-[44px] min-h-[44px] p-2.5 rounded-xl border border-slate-800 shadow-lg flex items-center justify-center active:scale-90 transition ${
            locationPermission === 'granted' ? 'bg-amber-400 text-slate-950 font-bold' : 'bg-slate-900/90 text-amber-400 hover:bg-slate-800'
          }`}
          title="Centrar en mi ubicación GPS real"
          aria-label="Centrar mapa"
        >
          <LocateFixed className="w-5 h-5" />
        </button>

        <button
          onClick={() => setTileMode(tileMode === 'dark' ? 'osm' : tileMode === 'osm' ? 'hot' : 'dark')}
          className="min-w-[44px] min-h-[44px] p-2.5 bg-slate-900/90 hover:bg-slate-800 text-slate-200 rounded-xl border border-slate-800 shadow-lg flex items-center justify-center active:scale-90 transition"
          title="Cambiar capa OSM (Oscuro/Estándar/Color)"
        >
          <Layers className="w-5 h-5 text-amber-400" />
        </button>

        <button
          onClick={handleZoomIn}
          className="min-w-[44px] min-h-[44px] p-2.5 bg-slate-900/90 hover:bg-slate-800 text-slate-200 rounded-xl border border-slate-800 shadow-lg flex items-center justify-center active:scale-90 transition"
          title="Acercar"
          aria-label="Acercar mapa"
        >
          <Plus className="w-5 h-5" />
        </button>
        <button
          onClick={handleZoomOut}
          className="min-w-[44px] min-h-[44px] p-2.5 bg-slate-900/90 hover:bg-slate-800 text-slate-200 rounded-xl border border-slate-800 shadow-lg flex items-center justify-center active:scale-90 transition"
          title="Alejar"
          aria-label="Alejar mapa"
        >
          <Minus className="w-5 h-5" />
        </button>
      </div>

      {/* Bottom Safe Zone Gradient */}
      <div className="absolute bottom-0 inset-x-0 h-10 bg-gradient-to-t from-slate-950 to-transparent pointer-events-none z-20" />
    </div>
  );
};
