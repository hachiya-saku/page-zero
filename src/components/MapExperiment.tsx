import { useEffect, useRef, useState } from 'react';
import { Map as LibreMap, Marker, NavigationControl, type GeoJSONSource } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import './map.css';
import { origin, points, study } from '../lib/fixtures';

const maxZoom = 16;

function Session() {
  const host = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LibreMap | null>(null);
  const [place, setPlace] = useState(0);
  const [photo, setPhoto] = useState('');
  const [leaves, setLeaves] = useState<string[]>([]);
  const [failure, setFailure] = useState('');
  const [zoom, setZoom] = useState(2);
  useEffect(() => {
    if (!host.current) return;
    let map: LibreMap;
    try {
      map = new LibreMap({
        container: host.current, center: origin, zoom: 2, maxZoom,
        renderWorldCopies: false, attributionControl: false,
        style: { version: 8, sources: {}, layers: [
          { id: 'paper', type: 'background', paint: { 'background-color': '#e3eae7' } },
        ] },
      });
    } catch (error) { setFailure(String(error)); return; }
    mapRef.current = map;
    let active = true;
    let selection = 0;
    const markers = new Map<string, Marker>();
    map.addControl(new NavigationControl({ showCompass: false }));
    const dot = document.createElement('button');
    dot.className = 'place-dot';
    dot.ariaLabel = '地点 A';
    dot.onclick = event => {
      event.stopPropagation();
      setPlace(n => n + 1);
    };
    const placeMarker = new Marker({ element: dot }).setLngLat([-18, 0]).addTo(map);

    async function expand(id: number, count: number, position: [number, number]) {
      const request = ++selection;
      const source = map.getSource<GeoJSONSource>('photos')!;
      const target = await source.getClusterExpansionZoom(id);
      if (!active || request !== selection) return;
      if (map.getZoom() < maxZoom) {
        map.jumpTo({ center: position, zoom: Math.min(maxZoom, Math.max(map.getZoom() + 1, target)) });
        setLeaves([]);
        return;
      }
      const items = await source.getClusterLeaves(id, count, 0);
      if (active && request === selection) setLeaves(items.map(item => String(item.properties?.id)).sort());
    }

    function syncMarkers() {
      if (!map.getSource('photos') || !map.isSourceLoaded('photos')) return;
      const visible = new Set<string>();
      for (const feature of map.querySourceFeatures('photos')) {
        if (feature.geometry.type !== 'Point') continue;
        const position = feature.geometry.coordinates as [number, number];
        if (!map.getBounds().contains(position)) continue;
        const { id, cluster_id, point_count } = feature.properties;
        const key = point_count ? 'cluster-' + cluster_id : id;
        visible.add(key);
        if (markers.has(key)) continue;
        const pin = document.createElement('button');
        pin.className = 'photo-pin';
        pin.dataset.count = String(point_count || 1);
        pin.ariaLabel = point_count ? '聚合 ' + point_count + ' 张' : '照片 ' + id;
        const img = document.createElement('img');
        img.src = study.src;
        img.alt = '';
        pin.append(img);
        if (point_count) {
          const number = document.createElement('span');
          number.textContent = String(point_count);
          pin.append(number);
        }
        pin.onclick = event => {
          event.stopPropagation();
          if (point_count) void expand(cluster_id, point_count, position).catch(error => {
            if (active) setFailure(String(error));
          });
          else { ++selection; setLeaves([]); setPhoto(id); }
        };
        markers.set(key, new Marker({ element: pin, anchor: 'bottom', offset: [0, -23] }).setLngLat(position).addTo(map));
      }
      for (const [key, marker] of markers) if (!visible.has(key)) { marker.remove(); markers.delete(key); }
    }
    map.on('load', () => {
      map.addSource('photos', { type: 'geojson', cluster: true, clusterRadius: 45,
        clusterMaxZoom: maxZoom, maxzoom: maxZoom + 1, data: { type: 'FeatureCollection', features: points } });
      map.addLayer({ id: 'photo-source', type: 'circle', source: 'photos', paint: { 'circle-opacity': 0 } });
      map.on('idle', syncMarkers);
    });
    map.on('zoomend', () => setZoom(map.getZoom()));
    return () => {
      active = false;
      map.off('idle', syncMarkers);
      for (const marker of markers.values()) marker.remove();
      placeMarker.remove();
      map.remove();
      mapRef.current = null;
    };
  }, []);
  return <>
    <div ref={host} className="map" aria-label="虚构坐标实验地图" />
    <p><button onClick={() => { setLeaves([]); mapRef.current?.jumpTo({ center: origin, zoom: 2 }); }}>全览</button>　缩放 <output>{zoom.toFixed(1)}</output></p>
    <p role="status">地点 A 点击 <b>{place}</b> 次 · 已选照片 <b>{photo || '无'}</b></p>
    {leaves.length > 0 && <ol aria-label="同坐标照片" className="leaf-list">{leaves.map(id =>
      <li key={id}><button onClick={() => setPhoto(id)}>{id}</button></li>)}</ol>}
    {failure && <p role="alert">{failure}</p>}
  </>;
}

export default function MapExperiment() {
  const [mounted, setMounted] = useState(true);
  return <>{mounted && <Session />}<button onClick={() => setMounted(value => !value)}>{mounted ? '卸载地图' : '载入地图'}</button></>;
}
