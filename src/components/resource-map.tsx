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
  const selectedItem = useRef(selectedId);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    select.current = onSelect;
  }, [onSelect]);
  useEffect(() => {
    selectedItem.current = selectedId;
  }, [selectedId]);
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
        const groups = new Map<string, ResourceMapItem[]>();
        items.slice(0, 100).forEach((item) => {
          const key = `${item.publicPin.latitude},${item.publicPin.longitude}`;
          const group = groups.get(key) ?? [];
          group.push(item);
          groups.set(key, group);
        });
        groups.forEach((group) => {
          const item = group[0];
          // Public contract pins are already rounded to 0.01 degrees.
          const point: [number, number] = [
            item.publicPin.latitude,
            item.publicPin.longitude,
          ];
          const name = document.createElement("span");
          name.textContent = group.length === 1 ? item.title : `${group.length} offers at this approximate location`;
          const active = group.some((entry) => entry.id === selectedItem.current);
          const marker = L.circleMarker(point, {
            radius: active ? 13 : 9,
            color: "#174c38",
            fillColor: "#174c38",
            fillOpacity: active ? 1 : 0.7,
            weight: 2,
          })
            .addTo(instance)
            .bindTooltip(name);
          if (group.length === 1) {
            marker.on("click", () => select.current(item.id));
          } else {
            const popup = document.createElement("div");
            const heading = document.createElement("strong");
            heading.textContent = `${group.length} offers at this approximate location`;
            popup.appendChild(heading);
            group.forEach((entry) => {
              const button = document.createElement("button");
              button.type = "button";
              button.textContent = entry.title;
              button.style.display = "block";
              button.addEventListener("click", () => select.current(entry.id));
              popup.appendChild(button);
            });
            marker.bindPopup(popup);
          }
          group.forEach((entry) => markers.current.set(entry.id, marker));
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
    const selected = selectedId ? markers.current.get(selectedId) : undefined;
    new Set(markers.current.values()).forEach((marker) =>
      marker.setStyle({
        radius: marker === selected ? 13 : 9,
        fillOpacity: marker === selected ? 1 : 0.7,
      }),
    );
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
        estimate. Counts show offers on this page, not people or item quantities.
      </p>
      {onBounds && (
        <Button variant="secondary" onClick={searchArea}>
          Search this map area
        </Button>
      )}
    </div>
  );
}
