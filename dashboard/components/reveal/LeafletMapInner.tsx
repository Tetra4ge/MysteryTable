"use client";

import { useEffect } from "react";
import L from "leaflet";
import { Circle, CircleMarker, MapContainer, Marker, Popup, TileLayer, Tooltip, useMap } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import type { BlurredZone, RevealedVenue } from "@/types/squad";

export interface MysteryMapProps {
  campusCoords: { lat: number; lng: number };
  blurredZone: BlurredZone;
  revealedVenue?: RevealedVenue;
}

// A drawn pin avoids Leaflet's image assets, which bundlers fail to resolve.
const VENUE_PIN = L.divIcon({
  className: "",
  html: '<span style="display:block;width:18px;height:18px;border-radius:9999px;background:#FC8019;border:3px solid #fff;box-shadow:0 0 0 6px rgba(252,128,25,.35)"></span>',
  iconSize: [18, 18],
  iconAnchor: [9, 9],
});

function FlyTo({ lat, lng }: { lat: number; lng: number }) {
  const map = useMap();
  useEffect(() => {
    map.flyTo([lat, lng], 15, { duration: 1.1 });
  }, [map, lat, lng]);
  return null;
}

export default function LeafletMapInner({ campusCoords, blurredZone, revealedVenue }: MysteryMapProps) {
  const zoneCenter: [number, number] = [blurredZone.anchor_lat, blurredZone.anchor_lng];

  return (
    <MapContainer center={zoneCenter} zoom={14} scrollWheelZoom={false} className="h-56 w-full">
      <TileLayer
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution="&copy; OpenStreetMap contributors"
        // OSM has no dark style, so invert its tiles to sit on the carbon theme.
        className="[filter:invert(1)_hue-rotate(180deg)_brightness(0.9)_saturate(0.4)]"
      />
      <CircleMarker
        center={[campusCoords.lat, campusCoords.lng]}
        radius={6}
        pathOptions={{ color: "#fff", fillColor: "#87CEEB", fillOpacity: 1 }}
      >
        <Tooltip>Campus Hub</Tooltip>
      </CircleMarker>

      {revealedVenue ? (
        <>
          <FlyTo lat={revealedVenue.lat} lng={revealedVenue.lng} />
          <Marker position={[revealedVenue.lat, revealedVenue.lng]} icon={VENUE_PIN}>
            <Popup>
              <strong>{revealedVenue.name}</strong>
              <br />
              {revealedVenue.address}
            </Popup>
          </Marker>
        </>
      ) : (
        <Circle
          center={zoneCenter}
          radius={blurredZone.radius_meters}
          pathOptions={{ color: "#FC8019", fillColor: "#FC8019", fillOpacity: 0.16, dashArray: "6 6" }}
        />
      )}
    </MapContainer>
  );
}
