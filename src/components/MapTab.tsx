import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Crosshair, ExternalLink, MapPin, Navigation, RefreshCw, Trash2 } from 'lucide-react';
import { GpsPoint, TelemetryData } from '../types';

interface MapTabProps {
  telemetry: TelemetryData;
  isPaused: boolean;
}

const TILE_SIZE = 256;
// Only used if the user explicitly clicks "مسیر آزمایشی"
const DEMO_CENTER = { lat: 35.6997, lng: 51.338 };

function latLngToWorld(lat: number, lng: number, zoom: number) {
  const scale = TILE_SIZE * Math.pow(2, zoom);
  const sinLat = Math.sin((lat * Math.PI) / 180);
  const clampedSin = Math.max(-0.9999, Math.min(0.9999, sinLat));
  const x = ((lng + 180) / 360) * scale;
  const y = (0.5 - Math.log((1 + clampedSin) / (1 - clampedSin)) / (4 * Math.PI)) * scale;
  return { x, y };
}

export const MapTab: React.FC<MapTabProps> = ({ telemetry, isPaused }) => {
  const boxRef = useRef<HTMLDivElement | null>(null);
  const [boxSize, setBoxSize] = useState({ w: 680, h: 410 });
  const [zoom, setZoom] = useState(16);
  const [mapEngine, setMapEngine] = useState<'embed' | 'route'>('embed');
  const [gpsSource, setGpsSource] = useState<'real' | 'sim'>('real');
  const [gpsState, setGpsState] = useState<'loading' | 'locked' | 'error'>('loading');
  const [gpsStatus, setGpsStatus] = useState('در حال دریافت موقعیت دقیق GPS شما...');
  const [accuracy, setAccuracy] = useState<number | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  const [pos, setPos] = useState<GpsPoint | null>(null);
  const [trail, setTrail] = useState<GpsPoint[]>([]);
  const [followCar, setFollowCar] = useState(true);
  const [viewCenter, setViewCenter] = useState<{ lat: number; lng: number } | null>(null);
  const [failedTiles, setFailedTiles] = useState<Record<string, boolean>>({});
  const dragRef = useRef<{ active: boolean; x: number; y: number; lat: number; lng: number }>({
    active: false,
    x: 0,
    y: 0,
    lat: 0,
    lng: 0,
  });

  useEffect(() => {
    const updateSize = () => {
      if (boxRef.current) {
        setBoxSize({
          w: boxRef.current.clientWidth || 680,
          h: boxRef.current.clientHeight || 410,
        });
      }
    };
    updateSize();
    window.addEventListener('resize', updateSize);
    return () => window.removeEventListener('resize', updateSize);
  }, []);

  const applyNewPoint = useCallback(
    (lat: number, lng: number, speedKmh: number, heading: number, acc: number | null) => {
      const nextPt: GpsPoint = {
        lat,
        lng,
        speedKmh,
        heading,
        timestamp: Date.now(),
      };
      setPos(nextPt);
      setAccuracy(acc);
      setGpsState('locked');
      setTrail((prev) => {
        const next = prev.concat([nextPt]);
        return next.length > 200 ? next.slice(next.length - 200) : next;
      });
      setViewCenter((prev) => {
        if (!prev || followCar) return { lat, lng };
        return prev;
      });
    },
    [followCar]
  );

  // Real browser geolocation (DEFAULT mode — no fake Tehran pin!)
  useEffect(() => {
    if (gpsSource !== 'real') return;
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsState('error');
      setGpsStatus('مرورگر این دستگاه از GPS پشتیبانی نمی‌کند.');
      return;
    }

    let cancelled = false;
    setGpsState('loading');
    setGpsStatus('در حال دریافت موقعیت دقیق GPS شما...');

    const onSuccess = (p: GeolocationPosition) => {
      if (cancelled) return;
      const spd =
        typeof p.coords.speed === 'number' && !isNaN(p.coords.speed)
          ? Math.round(p.coords.speed * 3.6)
          : telemetry.speed;
      const hdg =
        typeof p.coords.heading === 'number' && !isNaN(p.coords.heading)
          ? Math.round(p.coords.heading)
          : 0;
      const acc = typeof p.coords.accuracy === 'number' ? Math.round(p.coords.accuracy) : null;
      applyNewPoint(p.coords.latitude, p.coords.longitude, spd, hdg, acc);
      setGpsStatus(acc !== null ? 'موقعیت دقیق GPS فعال (دقت ±' + acc + ' متر)' : 'موقعیت دقیق GPS فعال');
    };

    const onError = (err: GeolocationPositionError) => {
      if (cancelled) return;
      setGpsState('error');
      if (err.code === 1) {
        setGpsStatus('اجازه دسترسی به موقعیت مکانی (GPS) داده نشده است. لطفاً دسترسی مکان را در مرورگر/ضبط فعال کنید.');
      } else if (err.code === 2) {
        setGpsStatus('سیگنال GPS در دسترس نیست. لطفاً GPS دستگاه را روشن کنید.');
      } else {
        setGpsStatus('زمان دریافت موقعیت GPS به پایان رسید. دوباره تلاش کنید.');
      }
    };

    navigator.geolocation.getCurrentPosition(onSuccess, onError, {
      enableHighAccuracy: true,
      maximumAge: 0,
      timeout: 12000,
    });

    const watchId = navigator.geolocation.watchPosition(onSuccess, onError, {
      enableHighAccuracy: true,
      maximumAge: 2000,
      timeout: 15000,
    });

    return () => {
      cancelled = true;
      navigator.geolocation.clearWatch(watchId);
    };
  }, [gpsSource, retryCount]);

  // Simulated GPS ONLY when user explicitly taps "مسیر آزمایشی"
  useEffect(() => {
    if (gpsSource !== 'sim' || isPaused) return;
    if (!pos) {
      applyNewPoint(DEMO_CENTER.lat, DEMO_CENTER.lng, telemetry.speed, 78, null);
      setGpsStatus('مسیر آزمایشی (نمونه) فعال است');
    }
    const timer = window.setInterval(() => {
      setPos((prev) => {
        const base = prev || {
          lat: DEMO_CENTER.lat,
          lng: DEMO_CENTER.lng,
          speedKmh: telemetry.speed,
          heading: 78,
          timestamp: Date.now(),
        };
        const speedMps = Math.max(2, telemetry.speed / 3.6);
        const turn = Math.sin(Date.now() / 8000) * 6;
        const heading = (base.heading + turn + 360) % 360;
        const rad = (heading * Math.PI) / 180;
        const nextLat = base.lat + (Math.cos(rad) * speedMps) / 111320;
        const nextLng =
          base.lng + (Math.sin(rad) * speedMps) / (111320 * Math.cos((base.lat * Math.PI) / 180));
        const nextPt: GpsPoint = {
          lat: nextLat,
          lng: nextLng,
          speedKmh: telemetry.speed,
          heading: Math.round(heading),
          timestamp: Date.now(),
        };
        setTrail((tPrev) => {
          const arr = tPrev.concat([nextPt]);
          return arr.length > 150 ? arr.slice(arr.length - 150) : arr;
        });
        if (followCar) {
          setViewCenter({ lat: nextLat, lng: nextLng });
        }
        return nextPt;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [gpsSource, isPaused, telemetry.speed, followCar]);

  const activeCenter = viewCenter || pos;
  const centerWorld = activeCenter ? latLngToWorld(activeCenter.lat, activeCenter.lng, zoom) : null;
  const topLeftWorldX = centerWorld ? centerWorld.x - boxSize.w / 2 : 0;
  const topLeftWorldY = centerWorld ? centerWorld.y - boxSize.h / 2 : 0;

  const tiles = useMemo(() => {
    if (!centerWorld || mapEngine !== 'route') return [];
    const startX = Math.floor(topLeftWorldX / TILE_SIZE);
    const endX = Math.floor((topLeftWorldX + boxSize.w) / TILE_SIZE);
    const startY = Math.floor(topLeftWorldY / TILE_SIZE);
    const endY = Math.floor((topLeftWorldY + boxSize.h) / TILE_SIZE);
    const maxTile = Math.pow(2, zoom);
    const list: { key: string; url: string; left: number; top: number }[] = [];

    for (let tx = startX; tx <= endX; tx++) {
      for (let ty = startY; ty <= endY; ty++) {
        if (ty < 0 || ty >= maxTile) continue;
        const wrappedX = ((tx % maxTile) + maxTile) % maxTile;
        const key = zoom + '/' + wrappedX + '/' + ty;
        list.push({
          key,
          url: 'https://tile.openstreetmap.org/' + zoom + '/' + wrappedX + '/' + ty + '.png',
          left: tx * TILE_SIZE - topLeftWorldX,
          top: ty * TILE_SIZE - topLeftWorldY,
        });
      }
    }
    return list;
  }, [centerWorld, mapEngine, topLeftWorldX, topLeftWorldY, boxSize.w, boxSize.h, zoom]);

  const carWorld = pos ? latLngToWorld(pos.lat, pos.lng, zoom) : null;
  const carX = carWorld ? carWorld.x - topLeftWorldX : boxSize.w / 2;
  const carY = carWorld ? carWorld.y - topLeftWorldY : boxSize.h / 2;

  const trailPolyline = useMemo(() => {
    if (!centerWorld) return '';
    return trail
      .map((pt) => {
        const w = latLngToWorld(pt.lat, pt.lng, zoom);
        return (w.x - topLeftWorldX).toFixed(1) + ',' + (w.y - topLeftWorldY).toFixed(1);
      })
      .join(' ');
  }, [trail, zoom, centerWorld, topLeftWorldX, topLeftWorldY]);

  const handlePointerDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (mapEngine !== 'route' || !activeCenter) return;
    setFollowCar(false);
    dragRef.current = {
      active: true,
      x: e.clientX,
      y: e.clientY,
      lat: activeCenter.lat,
      lng: activeCenter.lng,
    };
  };

  const handlePointerMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!dragRef.current.active || mapEngine !== 'route') return;
    const dx = e.clientX - dragRef.current.x;
    const dy = e.clientY - dragRef.current.y;
    const scale = TILE_SIZE * Math.pow(2, zoom);
    const dLng = (-dx / scale) * 360;
    const startWorld = latLngToWorld(dragRef.current.lat, dragRef.current.lng, zoom);
    const newWorldY = startWorld.y - dy;
    const n = Math.PI - (2 * Math.PI * newWorldY) / scale;
    const newLat = (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
    setViewCenter({
      lat: Math.max(-80, Math.min(80, newLat)),
      lng: dragRef.current.lng + dLng,
    });
  };

  const handlePointerUp = () => {
    dragRef.current.active = false;
  };

  const recenter = () => {
    if (pos) {
      setFollowCar(true);
      setViewCenter({ lat: pos.lat, lng: pos.lng });
    }
  };

  const startRealGps = () => {
    setPos(null);
    setTrail([]);
    setViewCenter(null);
    setFollowCar(true);
    setGpsSource('real');
    setRetryCount((c) => c + 1);
  };

  const embedUrl = pos
    ? 'https://maps.google.com/maps?q=' +
      pos.lat.toFixed(6) +
      ',' +
      pos.lng.toFixed(6) +
      '&z=' +
      zoom +
      '&hl=fa&output=embed'
    : '';

  const externalGoogleUrl = pos
    ? 'https://www.google.com/maps?q=' + pos.lat.toFixed(6) + ',' + pos.lng.toFixed(6)
    : '';
  const externalNeshanUrl = pos
    ? 'https://neshan.org/maps/@' + pos.lat.toFixed(5) + ',' + pos.lng.toFixed(5) + ',' + zoom + 'z'
    : '';

  return (
    <div className="split-row">
      <div className="split-col-8">
        <div className="panel" style={{ padding: '10px' }}>
          <div className="panel-header" style={{ marginBottom: '8px', padding: '0 4px' }}>
            <div>
              <h2 className="panel-title">نقشه و موقعیت دقیق (داخل برنامه)</h2>
              <p className="panel-sub">{gpsStatus}</p>
            </div>
            <div className="toolbar-group">
              <div className="mode-strip" style={{ margin: '2px' }}>
                <button
                  type="button"
                  className={'mode-btn' + (mapEngine === 'embed' ? ' active' : '')}
                  onClick={() => setMapEngine('embed')}
                >
                  نقشه دقیق
                </button>
                <button
                  type="button"
                  className={'mode-btn' + (mapEngine === 'route' ? ' active' : '')}
                  onClick={() => setMapEngine('route')}
                >
                  رد مسیر / آفلاین
                </button>
              </div>

              <div className="mode-strip" style={{ margin: '2px' }}>
                <button
                  type="button"
                  className={'mode-btn' + (gpsSource === 'real' ? ' active' : '')}
                  onClick={startRealGps}
                >
                  GPS واقعی
                </button>
                <button
                  type="button"
                  className={'mode-btn' + (gpsSource === 'sim' ? ' active' : '')}
                  onClick={() => {
                    setTrail([]);
                    setPos(null);
                    setViewCenter(null);
                    setGpsSource('sim');
                    setGpsState('locked');
                    setGpsStatus('مسیر آزمایشی (نمونه) فعال است');
                  }}
                >
                  مسیر آزمایشی
                </button>
              </div>
            </div>
          </div>

          <div
            ref={boxRef}
            className="map-box"
            onMouseDown={handlePointerDown}
            onMouseMove={handlePointerMove}
            onMouseUp={handlePointerUp}
            onMouseLeave={handlePointerUp}
          >
            {/* Waiting or GPS error overlay (honest, never shows fake Tehran coordinates!) */}
            {!pos && (
              <div className="map-empty-overlay">
                <MapPin size={34} color={gpsState === 'error' ? '#f87171' : '#f97316'} />
                <div style={{ fontSize: '15px', fontWeight: 700, color: '#ffffff', margin: '10px 0 6px 0' }}>
                  {gpsState === 'error' ? 'موقعیت مکانی دریافت نشد' : 'در حال پیدا کردن نقطه مکانی دقیق شما...'}
                </div>
                <p style={{ fontSize: '12.5px', color: '#cbd5e1', maxWidth: '420px', margin: '0 0 14px 0', lineHeight: 1.65 }}>
                  {gpsStatus}
                </p>
                <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center' }}>
                  <button
                    type="button"
                    className="ctrl-btn primary"
                    onClick={startRealGps}
                  >
                    <span className="btn-icon"><RefreshCw size={14} /></span>
                    <span>تلاش مجدد GPS</span>
                  </button>
                  <button
                    type="button"
                    className="ctrl-btn"
                    onClick={() => {
                      setGpsSource('sim');
                      setGpsState('locked');
                      setGpsStatus('مسیر آزمایشی (نمونه) فعال است');
                    }}
                  >
                    نمایش آزمایشی روی نقشه
                  </button>
                </div>
              </div>
            )}

            {/* Mode 1: Real in-app Google Maps embed centered on EXACT user GPS coordinates */}
            {pos && mapEngine === 'embed' && (
              <iframe
                key={zoom + '-' + (Math.round(pos.lat * 2000) / 2000) + '-' + (Math.round(pos.lng * 2000) / 2000)}
                title="نقشه دقیق موقعیت خودرو"
                className="map-iframe"
                src={embedUrl}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                allowFullScreen
              />
            )}

            {/* Mode 2: Interactive dark OSM route trail + offline schematic grid */}
            {pos && mapEngine === 'route' && (
              <>
                <svg className="map-route-svg" aria-hidden="true">
                  <defs>
                    <pattern id="roadGrid" width="48" height="48" patternUnits="userSpaceOnUse">
                      <path d="M 48 0 L 0 0 0 48" fill="none" stroke="#182536" strokeWidth="1" />
                    </pattern>
                  </defs>
                  <rect width="100%" height="100%" fill="url(#roadGrid)" />
                </svg>

                <div className="map-tile-layer">
                  {tiles.map((t) =>
                    failedTiles[t.key] ? null : (
                      <img
                        key={t.key}
                        src={t.url}
                        alt=""
                        className="map-tile"
                        referrerPolicy="no-referrer"
                        style={{ left: t.left + 'px', top: t.top + 'px' }}
                        onError={() => {
                          setFailedTiles((prev) => {
                            const next: Record<string, boolean> = {};
                            for (const k in prev) next[k] = prev[k];
                            next[t.key] = true;
                            return next;
                          });
                        }}
                      />
                    )
                  )}
                </div>

                <svg className="map-route-svg" aria-label="موقعیت خودرو">
                  {trail.length > 1 && (
                    <polyline
                      points={trailPolyline}
                      fill="none"
                      stroke="#f97316"
                      strokeWidth="4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      opacity="0.95"
                    />
                  )}
                  <g transform={'translate(' + carX.toFixed(1) + ',' + carY.toFixed(1) + ')'}>
                    <circle r="15" fill="rgba(249, 115, 22, 0.25)" stroke="#f97316" strokeWidth="1.5" />
                    <g transform={'rotate(' + pos.heading + ')'}>
                      <polygon points="0,-10 7,8 0,4 -7,8" fill="#f97316" stroke="#070c12" strokeWidth="1.5" />
                    </g>
                  </g>
                </svg>
              </>
            )}

            {/* Live HUD Overlay */}
            {pos && (
              <div className="map-overlay-top">
                <div className="map-hud-chip tabular">
                  {pos.speedKmh} km/h{accuracy !== null ? ' · ±' + accuracy + 'm' : ''}
                </div>
                <div className="map-hud-chip tabular" dir="ltr">
                  {pos.lat.toFixed(6)}, {pos.lng.toFixed(6)}
                </div>
              </div>
            )}

            {/* Zoom & Recenter */}
            {pos && (
              <div className="map-controls">
                <button
                  type="button"
                  className="map-ctrl-btn"
                  onClick={() => setZoom((z) => Math.min(18, z + 1))}
                  aria-label="بزرگ‌نمایی"
                >
                  +
                </button>
                <button
                  type="button"
                  className="map-ctrl-btn"
                  onClick={() => setZoom((z) => Math.max(5, z - 1))}
                  aria-label="کوچک‌نمایی"
                >
                  −
                </button>
                {mapEngine === 'route' && (
                  <button
                    type="button"
                    className="map-ctrl-btn"
                    onClick={recenter}
                    aria-label="تمرکز روی خودرو"
                    style={{ borderColor: followCar ? '#f97316' : '#334155', color: followCar ? '#f97316' : '#f8fafc' }}
                  >
                    <Crosshair size={18} />
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="split-col-4">
        <div className="panel">
          <h3 className="panel-title" style={{ marginBottom: '10px' }}>اطلاعات موقعیت و کنترل نقشه</h3>
          <div className="kv-row">
            <span className="kv-label">وضعیت GPS</span>
            <span className={gpsState === 'locked' ? 'status-ok' : gpsState === 'error' ? 'status-crit' : 'status-warn'}>
              {gpsSource === 'sim' ? 'آزمایشی' : gpsState === 'locked' ? 'قفل‌شده و دقیق' : gpsState === 'error' ? 'خطا' : 'در حال جستجو'}
            </span>
          </div>
          <div className="kv-row">
            <span className="kv-label">عرض جغرافیایی</span>
            <span className="kv-val tabular" dir="ltr">{pos ? pos.lat.toFixed(6) : '—'}</span>
          </div>
          <div className="kv-row">
            <span className="kv-label">طول جغرافیایی</span>
            <span className="kv-val tabular" dir="ltr">{pos ? pos.lng.toFixed(6) : '—'}</span>
          </div>
          <div className="kv-row">
            <span className="kv-label">دقت GPS</span>
            <span className="kv-val tabular">{accuracy !== null ? '±' + accuracy + ' متر' : '—'}</span>
          </div>
          <div className="kv-row">
            <span className="kv-label">سرعت</span>
            <span className="kv-val tabular">{pos ? pos.speedKmh : telemetry.speed} km/h</span>
          </div>
          <div className="kv-row">
            <span className="kv-label">نقاط رد مسیر</span>
            <span className="kv-val tabular">{trail.length}</span>
          </div>

          <div style={{ marginTop: '14px' }}>
            <button
              type="button"
              className="ctrl-btn primary"
              style={{ width: '100%', margin: '0 0 8px 0' }}
              onClick={startRealGps}
            >
              <span className="btn-icon"><RefreshCw size={15} /></span>
              <span>به‌روزرسانی موقعیت دقیق</span>
            </button>

            <button
              type="button"
              className="ctrl-btn"
              style={{ width: '100%', margin: '0 0 8px 0' }}
              onClick={() => setTrail(pos ? [pos] : [])}
            >
              <span className="btn-icon"><Trash2 size={15} /></span>
              <span>پاک کردن رد مسیر</span>
            </button>

            {pos && (
              <div style={{ marginTop: '10px', paddingTop: '10px', borderTop: '1px solid #1e293b' }}>
                <div style={{ fontSize: '12px', color: '#94a3b8', marginBottom: '6px' }}>
                  باز کردن اختیاری در برنامه مسیریاب گوشی/ضبط:
                </div>
                <a
                  href={externalGoogleUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ctrl-btn"
                  style={{ width: '100%', margin: '0 0 6px 0', fontSize: '12px' }}
                >
                  <span className="btn-icon"><Navigation size={14} /></span>
                  <span>مسیریاب Google Maps</span>
                </a>
                <a
                  href={externalNeshanUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ctrl-btn"
                  style={{ width: '100%', margin: 0, fontSize: '12px' }}
                >
                  <span className="btn-icon"><ExternalLink size={14} /></span>
                  <span>مسیریاب نشان</span>
                </a>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
