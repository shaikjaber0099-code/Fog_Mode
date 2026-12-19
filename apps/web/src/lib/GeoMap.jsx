import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

const KEY = import.meta.env?.VITE_MAPTILER_KEY;
const mt = (s, ext = 'png') =>
  `https://api.maptiler.com/maps/${s}/{z}/{x}/{y}.${ext}?key=${KEY}`;

const BASE = {
  streets: KEY
    ? { url: mt('streets-v2'), o: { tileSize: 512, zoomOffset: -1 } }
    : { url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', o: {} },
  dark: KEY
    ? { url: mt('dataviz-dark'), o: { tileSize: 512, zoomOffset: -1 } }
    : { url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', o: { dark: true } },
  satellite: {
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    o: {},
  },
};

const RAIL = 'https://{s}.tiles.openrailwaymap.org/standard/{z}/{x}/{y}.png';

export default function GeoMap({
  route = [],
  upcomingRoute = [],
  markers = [],
  trainPos = null,
  theme = 'light',
  base = 'streets',
  railway = true,
  routeColor = '#d93025',
  height = 420,
  recenterTick = 0,
}) {
  const el = useRef(null);
  const map = useRef(null);
  const layers = useRef({});
  const hasFitBounds = useRef(false);

  // Initialize Leaflet map once + ResizeObserver for route/panel transitions
  useEffect(() => {
    if (!el.current) return;
    map.current = L.map(el.current, { zoomControl: false }).setView([16.52, 80.62], 6);
    L.control.zoom({ position: 'bottomright' }).addTo(map.current);

    const ro = new ResizeObserver(() => {
      map.current?.invalidateSize();
    });
    ro.observe(el.current);

    return () => {
      ro.disconnect();
      map.current?.remove();
      map.current = null;
      hasFitBounds.current = false;
    };
  }, []);

  // Base tiles + Railway overlay + 300ms crossfade on theme/base change
  useEffect(() => {
    const m = map.current;
    if (!m || !el.current) return;

    const pick =
      base === 'satellite' ? BASE.satellite : theme === 'dark' ? BASE.dark : BASE.streets;

    const container = el.current;
    const prevBase = layers.current.base;
    const prevRail = layers.current.rail;

    const nextBase = L.tileLayer(pick.url, {
      maxZoom: 19,
      opacity: 0,
      attribution: '&copy; OpenStreetMap, MapTiler, Esri',
      ...pick.o,
    }).addTo(m);

    nextBase.on('tileerror', () => console.warn('Map tile failed'));

    // Crossfade tiles over 300ms
    container.classList.toggle('map-invert', Boolean(pick.o.dark));
    requestAnimationFrame(() => {
      nextBase.setOpacity(1);
    });

    const cleanupTimer = window.setTimeout(() => {
      if (prevBase && prevBase !== nextBase) prevBase.remove();
    }, 320);

    layers.current.base = nextBase;

    if (prevRail) prevRail.remove();
    if (railway) {
      layers.current.rail = L.tileLayer(RAIL, {
        subdomains: 'abc',
        maxZoom: 19,
        opacity: 0.82,
        attribution: '&copy; OpenRailwayMap',
      }).addTo(m);
    } else {
      layers.current.rail = null;
    }

    return () => {
      window.clearTimeout(cleanupTimer);
    };
  }, [theme, base, railway]);

  // Route polyline (with stroke-dashoffset draw on initial load), station markers, pulse ring, live train marker
  useEffect(() => {
    const m = map.current;
    if (!m) return;

    layers.current.shapes?.remove();
    const g = L.layerGroup().addTo(m);

    if (upcomingRoute.length > 1) {
      L.polyline(upcomingRoute, {
        color: '#7A8499',
        weight: 3,
        dashArray: '6 8',
        opacity: 0.78,
        className: 'fm-route-draw-bg',
      }).addTo(g);
    }

    if (route.length > 1) {
      const line = L.polyline(route, {
        color: routeColor,
        weight: 5,
        opacity: 0.95,
        className: hasFitBounds.current ? '' : 'fm-route-draw',
      }).addTo(g);

      if (!hasFitBounds.current) {
        const fitTarget =
          upcomingRoute.length > 1
            ? L.polyline([...route, ...upcomingRoute])
            : line;
        m.fitBounds(fitTarget.getBounds(), { padding: [48, 48] });
        hasFitBounds.current = true;
      }
    }

    markers.forEach((k) => {
      if (k.pulse) {
        const color = k.pulseColor || routeColor;
        const pulseIcon = L.divIcon({
          className: 'geo-pulse-wrapper',
          iconSize: [28, 28],
          iconAnchor: [14, 14],
          html: `
            <span class="geo-pulse-ring" style="--pulse-c:${color};"></span>
            <span class="geo-pulse-core" style="border-color:${color};"></span>
          `,
        });
        L.marker(k.pos, { icon: pulseIcon })
          .bindTooltip(k.label, { permanent: true, direction: 'right', offset: [12, 0] })
          .addTo(g);
      } else {
        L.circleMarker(k.pos, {
          radius: 7,
          color: routeColor,
          weight: 2.5,
          fillOpacity: 1,
          fillColor: '#fff',
        })
          .bindTooltip(k.label, { permanent: true, direction: 'right', offset: [8, 0] })
          .addTo(g);
      }
    });

    if (trainPos) {
      const trainIcon = L.divIcon({
        className: '',
        html: `<div class="fm-train-dot" style="background:${routeColor};"></div>`,
        iconSize: [16, 16],
        iconAnchor: [8, 8],
      });
      L.marker(trainPos, { icon: trainIcon })
        .bindTooltip('S-101 · SIMULATED', { direction: 'top', offset: [0, -10] })
        .addTo(g);
    }

    layers.current.shapes = g;
  }, [route, upcomingRoute, markers, trainPos, routeColor]);

  // Recentre on train (or interchange) when triggered
  useEffect(() => {
    if (recenterTick > 0 && map.current) {
      const target = trainPos || markers[1]?.pos || markers[0]?.pos;
      if (target) {
        map.current.flyTo(target, Math.max(map.current.getZoom(), 8), { duration: 0.6 });
      }
    }
  }, [recenterTick, trainPos, markers]);

  return (
    <div
      ref={el}
      className="geo-map-root"
      style={{ height: typeof height === 'number' ? `${height}px` : height, minHeight: 420, width: '100%', borderRadius: 16 }}
    />
  );
}
