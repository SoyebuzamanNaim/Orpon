"use client";

import { useEffect, useRef, useState } from "react";
import type { Map as LeafletMap, CircleMarker } from "leaflet";
import { Button, Notice } from "@/components/ui";
import "leaflet/dist/leaflet.css";

export type ResourceMapItem = {
  id: string;
  title: string;
  publicPin: { latitude: number; longitude: number };
};
export type ResourceBounds = {
  minLatitude: number;
  maxLatitude: number;
  minLongitude: number;
  maxLongitude: number;
};

export default function ResourceMap({
  items,
  selectedId,
  onSelect,
  onBounds,
}: {
  items: ResourceMapItem[];
  selectedId?: string;
  onSelect: (id: string) => void;
  onBounds?: (bounds: ResourceBounds) => void;
}) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<LeafletMap | null>(null);
  const markers = useRef<Map<string, CircleMarker>>(new Map());
  const select = useRef(onSelect);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    select.current = onSelect;
  }, [onSelect]);
  useEffect(() => {
    let disposed = false;
    const currentMarkers = markers.current;
    void import("leaflet")
      .then((L) => {
        if (disposed || !container.current) return;
        const instance = L.map(container.current, {
          scrollWheelZoom: false,
        }).setView([23.81, 90.41], 11);
        map.current = instance;
        const tiles = L.tileLayer(
          "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
          {
            maxZoom: 16,
            attribution:
              '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
          },
        );
        tiles.on("tileerror", () => {
          if (!disposed) setFailed(true);
        });
        tiles.addTo(instance);
        const bounds: [number, number][] = [];
        items.slice(0, 100).forEach((item) => {
          // Public contract pins are already rounded to 0.01 degrees.
          const point: [number, number] = [
            item.publicPin.latitude,
            item.publicPin.longitude,
          ];
          const name = document.createElement("span");
          name.textContent = item.title;
          const marker = L.circleMarker(point, {
            radius: 9,
            color: "#174c38",
            fillColor: "#174c38",
            fillOpacity: 0.7,
            weight: 2,
          })
            .addTo(instance)
            .bindTooltip(name);
          marker.on("click", () => select.current(item.id));
          markers.current.set(item.id, marker);
          bounds.push(point);
        });
        if (bounds.length)
          instance.fitBounds(bounds, { padding: [28, 28], maxZoom: 13 });
      })
      .catch(() => {
        if (!disposed) setFailed(true);
      });
    return () => {
      disposed = true;
      map.current?.remove();
      map.current = null;
      currentMarkers.clear();
    };
  }, [items]);
  useEffect(() => {
    markers.current.forEach((marker, id) =>
      marker.setStyle({
        radius: id === selectedId ? 13 : 9,
        fillOpacity: id === selectedId ? 1 : 0.7,
      }),
    );
    const selected = selectedId ? markers.current.get(selectedId) : undefined;
    if (selected) {
      map.current?.panTo(selected.getLatLng());
      selected.openTooltip();
    }
  }, [selectedId]);
  function searchArea() {
    const bounds = map.current?.getBounds();
    if (bounds && onBounds)
      onBounds({
        minLatitude: Math.max(-90, bounds.getSouth()),
        maxLatitude: Math.min(90, bounds.getNorth()),
        minLongitude: Math.max(-180, bounds.getWest()),
        maxLongitude: Math.min(180, bounds.getEast()),
      });
  }
  return (
    <div className="stack">
      <div
        ref={container}
        className="rescue-map"
        role="region"
        aria-label="Approximate resource locations. Use the list for all details."
      />
      {failed && (
        <Notice>
          Map tiles are unavailable. Use the listings and area filter to
          continue.
        </Notice>
      )}
      <p className="field-hint">
        Approximate public pins only. Map distance is not a route or travel-time
        estimate.
      </p>
      {onBounds && (
        <Button variant="secondary" onClick={searchArea}>
          Search this map area
        </Button>
      )}
    </div>
  );
}
