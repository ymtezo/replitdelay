import { useEffect, useState } from "react";
import { MapContainer, TileLayer, Marker, Popup, useMap } from "react-leaflet";
import L from "leaflet";
import { useDelaysData } from "@/hooks/use-delays";
import { AlertTriangle, Clock, MapPin, Info, Flame } from "lucide-react";
import { Badge } from "@/components/ui/badge";

// Determine severity color and size
const getSeverityStyle = (minutes?: number | null) => {
  if (!minutes) return { color: '#f97316', size: 30, shadow: 'rgba(249, 115, 22, 0.4)' }; // Orange/Medium
  if (minutes >= 30) return { color: '#ef4444', size: 40, shadow: 'rgba(239, 68, 68, 0.5)' }; // Red/High
  if (minutes >= 10) return { color: '#f97316', size: 30, shadow: 'rgba(249, 115, 22, 0.4)' }; // Orange/Medium
  return { color: '#eab308', size: 24, shadow: 'rgba(234, 179, 8, 0.3)' }; // Yellow/Low
};

// Create custom Flame SVG icon to avoid DOM string rendering issues
const createFlameIcon = (minutes?: number | null) => {
  const style = getSeverityStyle(minutes);
  
  const html = `
    <div class="relative flex items-center justify-center w-full h-full">
      <div class="absolute inset-0 rounded-full animate-ping opacity-60" style="background-color: ${style.color}; animation-duration: 2s;"></div>
      <div class="relative z-10 rounded-full flex items-center justify-center text-white" 
           style="background-color: ${style.color}; box-shadow: 0 0 15px ${style.shadow}; width: 100%; height: 100%; border: 2px solid rgba(255,255,255,0.2);">
        <svg xmlns="http://www.w3.org/2000/svg" width="${style.size * 0.55}" height="${style.size * 0.55}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
          <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>
        </svg>
      </div>
    </div>
  `;

  return L.divIcon({
    html,
    className: 'custom-flame-marker',
    iconSize: [style.size, style.size],
    iconAnchor: [style.size / 2, style.size / 2],
    popupAnchor: [0, -style.size / 2],
  });
};

// Component to handle map bounds adjusting when data changes
function MapBoundsUpdater({ data }: { data: any[] }) {
  const map = useMap();
  useEffect(() => {
    if (data && data.length > 0) {
      const validPoints = data.filter(d => d.lat && d.lng);
      if (validPoints.length > 0) {
        const bounds = L.latLngBounds(validPoints.map(d => [d.lat, d.lng]));
        map.fitBounds(bounds, { padding: [50, 50], maxZoom: 12 });
      }
    }
  }, [data, map]);
  return null;
}

export function DelayMap() {
  const { data: delays, isLoading } = useDelaysData();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) return null;

  // Filter delays that have coordinates
  const markers = delays?.filter(d => d.lat && d.lng) || [];

  return (
    <div className="relative w-full h-full bg-slate-900">
      {isLoading && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-background/50 backdrop-blur-sm">
          <div className="flex flex-col items-center gap-4">
            <div className="h-12 w-12 rounded-full border-4 border-primary border-t-transparent animate-spin"></div>
            <p className="text-primary font-medium">マップデータを読み込み中...</p>
          </div>
        </div>
      )}
      
      <MapContainer
        center={[35.6895, 139.6917]}
        zoom={10}
        style={{ width: "100%", height: "100%", zIndex: 10 }}
        zoomControl={false}
      >
        {/* CartoDB Dark Matter tiles for a professional dark look */}
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a> &copy; <a href="https://carto.com/attributions">CARTO</a>'
          url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
        />
        
        <MapBoundsUpdater data={markers} />

        {markers.map((delay) => (
          <Marker
            key={delay.id}
            position={[delay.lat!, delay.lng!]}
            icon={createFlameIcon(delay.delayMinutes)}
          >
            <Popup className="custom-popup" maxWidth={320}>
              <div className="p-1 min-w-[240px]">
                <div className="flex items-center justify-between mb-3 border-b border-border/50 pb-2">
                  <Badge variant={delay.delayMinutes && delay.delayMinutes >= 30 ? "destructive" : "default"}>
                    {delay.status}
                  </Badge>
                  <span className="text-xs text-muted-foreground flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    {new Date(delay.fetchedAt).toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
                
                <h3 className="font-bold text-lg leading-tight mb-1">{delay.lineName}</h3>
                <p className="text-sm text-muted-foreground mb-4">{delay.companyName}</p>

                <div className="space-y-2 text-sm">
                  {delay.stationName && (
                    <div className="flex items-start gap-2">
                      <MapPin className="w-4 h-4 text-primary mt-0.5 shrink-0" />
                      <span><span className="text-muted-foreground mr-1">発生駅:</span> {delay.stationName}</span>
                    </div>
                  )}
                  {delay.cause && (
                    <div className="flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 text-orange-500 mt-0.5 shrink-0" />
                      <span><span className="text-muted-foreground mr-1">原因:</span> {delay.cause}</span>
                    </div>
                  )}
                  {delay.delayMinutes !== null && delay.delayMinutes !== undefined && (
                    <div className="flex items-start gap-2">
                      <Clock className="w-4 h-4 text-red-400 mt-0.5 shrink-0" />
                      <span><span className="text-muted-foreground mr-1">遅延時間:</span> <span className="font-bold text-red-400">約{delay.delayMinutes}分</span></span>
                    </div>
                  )}
                  {delay.description && (
                    <div className="flex items-start gap-2 bg-muted/50 p-2 rounded-md mt-2">
                      <Info className="w-4 h-4 text-blue-400 mt-0.5 shrink-0" />
                      <span className="text-xs leading-relaxed">{delay.description}</span>
                    </div>
                  )}
                </div>
              </div>
            </Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  );
}
