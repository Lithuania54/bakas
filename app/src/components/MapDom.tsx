'use dom';
// The price map. A DOM component: on iOS/Android it runs in a web view, on web it renders inline, so one
// maplibre implementation serves every platform. Pins are drawn per station on a canvas in the app's own
// condensed face (logo + price), generated on demand when maplibre asks for a missing image.
// Logos are bundled into the web view itself, so they never cross the native bridge as props.
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { useEffect, useRef } from 'react';

import { LOGO_BY_COMPANY } from '@/data/logos';

export type MapPin = { id: string; lat: number; lon: number; k: number; label: string; disc: boolean; top: boolean; co: string; ini: string };
type Frame = { key: string; a: [number, number]; b: [number, number]; top: number; bottom: number } | null;

const PAL = (dark: boolean) => ({
  n: dark ? { bg: '#1A1A1C', bd: '#34343A', fg: '#F3F1EC', dot: '#FFC21A', mono: '#262629', monoInk: '#C9C5BC' }
          : { bg: '#FFFFFF', bd: '#D9D4CA', fg: '#121212', dot: '#FFC21A', mono: '#ECE9E2', monoInk: '#45433E' },
  t: dark ? { bg: '#F3F1EC', bd: '', fg: '#121212', dot: '#C98E00', mono: '#E3DFD6', monoInk: '#45433E' }
          : { bg: '#121212', bd: '', fg: '#FFC21A', dot: '#FFFFFF', mono: '#2A2A2D', monoInk: '#E8E5DE' },
  s: { bg: '#FFC21A', bd: '#121212', fg: '#191300', dot: '#121212', mono: '#FFE7A3', monoInk: '#191300' },
});

export default function MapDom({
  pins, me, selectedId, frame, dark, onPick,
}: {
  pins: MapPin[];
  me: { lat: number; lon: number };
  selectedId: string | null;
  frame: Frame;
  dark: boolean;
  onPick: (id: string) => Promise<void> | void;
  dom?: import('expo/dom').DOMProps;
}) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<maplibregl.Map | null>(null);
  const meMarker = useRef<maplibregl.Marker | null>(null);
  const ready = useRef(false);
  const images = useRef<Record<string, HTMLImageElement>>({});
  const latest = useRef({ pins, selectedId, onPick });
  latest.current = { pins, selectedId, onPick };

  // ---------------------------------------------------------------- create once
  useEffect(() => {
    if (!box.current) return;
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = 'https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,400..900&display=swap';
    document.head.appendChild(link);
    document.body.style.margin = '0';

    const m = new maplibregl.Map({
      container: box.current,
      style: `https://tiles.openfreemap.org/styles/${dark ? 'dark' : 'positron'}`,
      center: [me.lon, me.lat], zoom: 12.4, attributionControl: false, pitchWithRotate: false, dragRotate: false,
    });
    m.touchZoomRotate.disableRotation();
    map.current = m;
    const el = document.createElement('div');
    el.style.cssText = 'width:16px;height:16px;border-radius:50%;background:#121212;border:3px solid #FFC21A;box-shadow:0 0 0 6px rgba(255,194,26,.3)';
    meMarker.current = new maplibregl.Marker({ element: el }).setLngLat([me.lon, me.lat]).addTo(m);

    const P = PAL(dark);
    function draw(v: 'n' | 't' | 's', co: string, ini: string, label: string, disc: boolean) {
      const R = 2, H = 24, PD = 3, L = 18, GAP = 5, FS = 14.5, C = P[v];
      const c = document.createElement('canvas'), g = c.getContext('2d')!;
      const fnt = `800 condensed ${FS * R}px Archivo, "Arial Narrow", sans-serif`;
      g.font = fnt;
      const tw = g.measureText(label).width / R, W = Math.ceil(PD + L + GAP + tw + (disc ? 8 : 0) + 8);
      c.width = (W + 2) * R; c.height = (H + 4) * R;
      g.save(); g.shadowColor = 'rgba(0,0,0,.2)'; g.shadowBlur = 3 * R; g.shadowOffsetY = R;
      g.fillStyle = C.bg; g.beginPath(); g.roundRect(R, R, W * R, H * R, 8 * R); g.fill(); g.restore();
      if (C.bd) { g.strokeStyle = C.bd; g.lineWidth = R; g.beginPath(); g.roundRect(1.5 * R, 1.5 * R, (W - 1) * R, (H - 1) * R, 7.5 * R); g.stroke(); }
      const lx = (1 + PD) * R, ly = (1 + (H - L) / 2) * R, ls = L * R, im = images.current[co];
      g.save(); g.beginPath(); g.roundRect(lx, ly, ls, ls, 5 * R); g.clip();
      if (im) { g.fillStyle = '#fff'; g.fillRect(lx, ly, ls, ls); const k = Math.max(ls / im.width, ls / im.height); g.drawImage(im, lx + (ls - im.width * k) / 2, ly + (ls - im.height * k) / 2, im.width * k, im.height * k); }
      else { g.fillStyle = C.mono; g.fillRect(lx, ly, ls, ls); g.fillStyle = C.monoInk; g.font = `800 ${7.5 * R}px Archivo, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ini, lx + ls / 2, ly + ls / 2 + 0.5 * R); }
      g.restore();
      g.font = fnt; g.fillStyle = C.fg; g.textAlign = 'left'; g.textBaseline = 'middle';
      const tx = (1 + PD + L + GAP) * R, ty = (1 + H / 2 + 0.5) * R;
      g.fillText(label, tx, ty);
      if (disc) { g.fillStyle = C.dot; g.beginPath(); g.arc(tx + tw * R + 5 * R, ty - 0.5 * R, 2.6 * R, 0, Math.PI * 2); g.fill(); }
      return { width: c.width, height: c.height, data: new Uint8Array(g.getImageData(0, 0, c.width, c.height).data.buffer) };
    }
    m.on('styleimagemissing', (e: { id: string }) => {
      if (!e.id.startsWith('p|') || m.hasImage(e.id)) return;
      const [, v, co, ini, label, d] = e.id.split('|');
      m.addImage(e.id, draw(v as 'n' | 't' | 's', co, ini, label, d === '1'), { pixelRatio: 2 });
    });

    m.on('load', async () => {
      await Promise.all(Object.entries(LOGO_BY_COMPANY).map(([co, uri]) => new Promise<void>((res) => {
        const i = new Image(); i.onload = () => { images.current[co] = i; res(); }; i.onerror = () => res(); i.src = uri;
      })));
      try { await document.fonts.load('800 condensed 29px Archivo'); } catch {}
      m.addSource('st', { type: 'geojson', data: toGeo(latest.current.pins) });
      m.addLayer({ id: 'dots', type: 'circle', source: 'st', maxzoom: 10.5, paint: {
        'circle-radius': 3.5, 'circle-color': ['case', ['get', 'top'], dark ? '#F3F1EC' : '#121212', '#9C978C'], 'circle-stroke-width': 1, 'circle-stroke-color': '#fff' } });
      const icon = (v: string): maplibregl.ExpressionSpecification => ['concat', `p|${v}|`, ['get', 'key']];
      m.addLayer({ id: 'pins', type: 'symbol', source: 'st', minzoom: 10.5, filter: ['!', ['get', 'top']], layout: { 'icon-image': icon('n'), 'symbol-sort-key': ['get', 'k'], 'icon-padding': 1 } });
      m.addLayer({ id: 'top', type: 'symbol', source: 'st', minzoom: 9, filter: ['get', 'top'], layout: { 'icon-image': icon('t'), 'icon-allow-overlap': true, 'symbol-sort-key': ['get', 'k'] } });
      m.addLayer({ id: 'sel', type: 'symbol', source: 'st', filter: ['==', ['get', 'id'], latest.current.selectedId ?? ''], layout: { 'icon-image': icon('s'), 'icon-allow-overlap': true } });
      for (const l of ['pins', 'top', 'dots', 'sel']) {
        m.on('click', l, (ev: maplibregl.MapLayerMouseEvent) => { const id = ev.features?.[0]?.properties?.id; if (id) latest.current.onPick(String(id)); });
        m.on('mouseenter', l, () => { m.getCanvas().style.cursor = 'pointer'; });
        m.on('mouseleave', l, () => { m.getCanvas().style.cursor = ''; });
      }
      ready.current = true;
      if (frame) fit(frame);
    });
    return () => { m.remove(); map.current = null; ready.current = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---------------------------------------------------------------- updates
  useEffect(() => {
    const src = map.current?.getSource('st') as maplibregl.GeoJSONSource | undefined;
    if (ready.current && src) src.setData(toGeo(pins));
  }, [pins]);
  useEffect(() => {
    if (ready.current && map.current?.getLayer('sel')) map.current.setFilter('sel', ['==', ['get', 'id'], selectedId ?? '']);
  }, [selectedId]);
  useEffect(() => { meMarker.current?.setLngLat([me.lon, me.lat]); }, [me.lat, me.lon]);
  function fit(f: NonNullable<Frame>) {
    map.current?.fitBounds(new maplibregl.LngLatBounds(f.a, f.a).extend(f.b), { padding: { top: f.top, bottom: f.bottom, left: 60, right: 60 }, maxZoom: 14.5, duration: 700 });
  }
  useEffect(() => { if (frame && ready.current) fit(frame); }, [frame?.key]); // eslint-disable-line react-hooks/exhaustive-deps

  return <div ref={box} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', background: dark ? '#0F0F10' : '#F3F1EC' }} />;
}

function toGeo(pins: MapPin[]): import('geojson').FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: pins.map((p) => ({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [p.lon, p.lat] },
      properties: { id: p.id, k: p.k, top: p.top, key: `${p.co}|${p.ini}|${p.label}|${p.disc ? 1 : 0}` },
    })),
  };
}
