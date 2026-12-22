import { useCallback, useEffect, useRef, useState } from 'react';
import { ConnectTab } from './components/ConnectTab';
import { DashboardTab } from './components/DashboardTab';
import { DtcTab } from './components/DtcTab';
import { FloatingMusicBar } from './components/FloatingMusicBar';
import { MapTab } from './components/MapTab';
import { MusicTab } from './components/MusicTab';
import { ReportsTab } from './components/ReportsTab';
import { SensorsTab } from './components/SensorsTab';
import {
  DEFAULT_TELEMETRY,
  DEFAULT_THRESHOLDS,
  DEMO_TRACKS,
  DTC_DATABASE,
} from './data/obdData';
import {
  connectWebBluetooth,
  connectWebSerial,
  ObdConnectionHandle,
  stepSimulation,
} from './services/obdService';
import {
  AUDIO_EXT_REGEX,
  clearLibraryTracks,
  loadSavedFolderHandle,
  loadTracksFromLibrary,
  pickAndScanMusicFolder,
  removeTrackFromLibrary,
  rescanSavedMusicFolder,
  saveTrackToLibrary,
} from './services/musicLibrary';
import { AliAghiliSynth } from './services/ambientMusic';
import { getVoiceStatus, playAlertChime, speakPersian, stopSpeaking } from './services/voiceService';
import {
  ActiveDtc,
  AlertLogEntry,
  AlertThresholds,
  ConnectionMode,
  DrivingMode,
  RefreshPreset,
  TabId,
  TelemetryData,
  TrackItem,
  TripRecord,
} from './types';

const STORAGE_TRIPS_KEY = 'cardiag_trips_v1';
const STORAGE_THRESHOLDS_KEY = 'cardiag_thresholds_v1';
const STORAGE_REFRESH_KEY = 'cardiag_refresh_v1';

const NAV_TABS: { id: TabId; label: string }[] = [
  { id: 'dashboard', label: 'داشبورد' },
  { id: 'map', label: 'نقشه و مسیر' },
  { id: 'dtc', label: 'کدهای خطا' },
  { id: 'sensors', label: 'سنسورها' },
  { id: 'reports', label: 'گزارش و صدا' },
  { id: 'music', label: 'پخش موسیقی' },
];

function nowTimeLabel(): string {
  const d = new Date();
  const hh = d.getHours();
  const mm = d.getMinutes();
  const ss = d.getSeconds();
  return (
    (hh < 10 ? '0' : '') +
    hh +
    ':' +
    (mm < 10 ? '0' : '') +
    mm +
    ':' +
    (ss < 10 ? '0' : '') +
    ss
  );
}

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>('dashboard');
  const [mode, setMode] = useState<DrivingMode>('city');
  const [isPaused, setIsPaused] = useState(false);
  const [telemetry, setTelemetry] = useState<TelemetryData>(DEFAULT_TELEMETRY);
  const [sessionMins, setSessionMins] = useState<Partial<Record<keyof TelemetryData, number>>>({
    rpm: DEFAULT_TELEMETRY.rpm,
    speed: DEFAULT_TELEMETRY.speed,
    coolantTemp: DEFAULT_TELEMETRY.coolantTemp,
    batteryVoltage: DEFAULT_TELEMETRY.batteryVoltage,
    mapPressure: DEFAULT_TELEMETRY.mapPressure,
    throttle: DEFAULT_TELEMETRY.throttle,
    engineLoad: DEFAULT_TELEMETRY.engineLoad,
    intakeTemp: DEFAULT_TELEMETRY.intakeTemp,
  });
  const [sessionMaxs, setSessionMaxs] = useState<Partial<Record<keyof TelemetryData, number>>>({
    rpm: DEFAULT_TELEMETRY.rpm,
    speed: DEFAULT_TELEMETRY.speed,
    coolantTemp: DEFAULT_TELEMETRY.coolantTemp,
    batteryVoltage: DEFAULT_TELEMETRY.batteryVoltage,
    mapPressure: DEFAULT_TELEMETRY.mapPressure,
    throttle: DEFAULT_TELEMETRY.throttle,
    engineLoad: DEFAULT_TELEMETRY.engineLoad,
    intakeTemp: DEFAULT_TELEMETRY.intakeTemp,
  });

  // Connection state
  const [connectionMode, setConnectionMode] = useState<ConnectionMode>('sim');
  const [deviceName, setDeviceName] = useState('شبیه‌ساز داخلی');
  const [statusMessage, setStatusMessage] = useState('حالت شبیه‌سازی داخلی فعال است');
  const [isConnecting, setIsConnecting] = useState(false);
  const obdHandleRef = useRef<ObdConnectionHandle | null>(null);

  const [refreshPreset, setRefreshPreset] = useState<RefreshPreset>(() =>
    loadJson<RefreshPreset>(STORAGE_REFRESH_KEY, 'balanced')
  );

  // Voice & thresholds
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [thresholds, setThresholds] = useState<AlertThresholds>(() =>
    loadJson<AlertThresholds>(STORAGE_THRESHOLDS_KEY, DEFAULT_THRESHOLDS)
  );
  const [alertLog, setAlertLog] = useState<AlertLogEntry[]>([]);
  const lastAlertTsRef = useRef<Record<string, number>>({});

  // DTC scanner state
  const [activeDtcs, setActiveDtcs] = useState<ActiveDtc[]>([]);
  const [isScanning, setIsScanning] = useState(false);
  const [scanProgress, setScanProgress] = useState(0);
  const [lastScanTime, setLastScanTime] = useState<string | null>(null);
  const [faultTestActive, setFaultTestActive] = useState(false);

  // Trip recording state
  const [trips, setTrips] = useState<TripRecord[]>(() => loadJson<TripRecord[]>(STORAGE_TRIPS_KEY, []));
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSec, setRecordingSec] = useState(0);
  const [recordingDistanceKm, setRecordingDistanceKm] = useState(0);
  const recStatsRef = useRef({
    startedAt: '',
    durationSec: 0,
    distanceKm: 0,
    speedSum: 0,
    samples: 0,
    maxSpeed: 0,
    maxRpm: 0,
    maxCoolant: 0,
    fuelLiters: 0,
  });

  // Fullscreen & toast
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  // Music player state (lives in App so playback continues seamlessly across ALL tabs)
  const [tracks, setTracks] = useState<TrackItem[]>(DEMO_TRACKS);
  const [currentTrackIndex, setCurrentTrackIndex] = useState(0);
  const [isMusicPlaying, setIsMusicPlaying] = useState(false);
  const [musicProgressSec, setMusicProgressSec] = useState(0);
  const [musicDurationSec, setMusicDurationSec] = useState(DEMO_TRACKS[0].durationSec);
  const [volume, setVolume] = useState(0.75);
  const [shuffle, setShuffle] = useState(false);
  const [repeatMode, setRepeatMode] = useState<'all' | 'one'>('all');
  const [hasSavedFolder, setHasSavedFolder] = useState(false);
  const [isScanningFolder, setIsScanningFolder] = useState(false);
  const [audioLevels, setAudioLevels] = useState<number[]>([
    0.3, 0.5, 0.4, 0.7, 0.55, 0.4, 0.8, 0.45, 0.6, 0.35,
  ]);

  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const mediaSourceCreatedRef = useRef(false);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const synthRef = useRef<AliAghiliSynth>(new AliAghiliSynth());
  const phaseRef = useRef(0);
  const telemetryRef = useRef<TelemetryData>(DEFAULT_TELEMETRY);
  telemetryRef.current = telemetry;

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3500);
  }, []);

  const pushAlert = useCallback(
    (key: string, message: string, severity: 'warn' | 'crit') => {
      const now = Date.now();
      const prev = lastAlertTsRef.current[key] || 0;
      if (now - prev < 15000) return;
      lastAlertTsRef.current[key] = now;
      setAlertLog((list) => [
        { id: String(now) + key, time: nowTimeLabel(), message, severity },
        ...list.slice(0, 29),
      ]);
      if (voiceEnabled) {
        speakPersian(message, { severity, withChime: true });
      }
    },
    [voiceEnabled]
  );

  // Persist settings and trips
  useEffect(() => {
    let alive = true;
    loadTracksFromLibrary().then((saved) => {
      if (!alive || saved.length === 0) return;
      setTracks(saved);
      setCurrentTrackIndex(0);
      setMusicDurationSec(saved[0].durationSec);
    });
    loadSavedFolderHandle().then((h) => {
      if (alive && h) setHasSavedFolder(true);
    });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_TRIPS_KEY, JSON.stringify(trips));
    } catch {
      // ignore storage quota errors
    }
  }, [trips]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_THRESHOLDS_KEY, JSON.stringify(thresholds));
    } catch {
      // ignore
    }
  }, [thresholds]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_REFRESH_KEY, JSON.stringify(refreshPreset));
    } catch {
      // ignore
    }
  }, [refreshPreset]);

  // Cleanly track session min/max and thresholds outside of setTelemetry updaters
  const checkTelemetrySample = useCallback(
    (next: TelemetryData) => {
      const keys: (keyof TelemetryData)[] = [
        'rpm',
        'speed',
        'coolantTemp',
        'batteryVoltage',
        'mapPressure',
        'throttle',
        'engineLoad',
        'intakeTemp',
        'fuelRate',
        'fuelLevel',
        'timingAdvance',
        'maf',
        'o2Voltage',
        'oilTemp',
        'ambientTemp',
        'baroPressure',
        'runtimeSec',
      ];
      setSessionMins((prev) => {
        let changed = false;
        const out: Partial<Record<keyof TelemetryData, number>> = { ...prev };
        for (let i = 0; i < keys.length; i++) {
          const k = keys[i];
          const cur = out[k];
          if (typeof cur !== 'number' || next[k] < cur) {
            out[k] = next[k];
            changed = true;
          }
        }
        return changed ? out : prev;
      });
      setSessionMaxs((prev) => {
        let changed = false;
        const out: Partial<Record<keyof TelemetryData, number>> = { ...prev };
        for (let i = 0; i < keys.length; i++) {
          const k = keys[i];
          const cur = out[k];
          if (typeof cur !== 'number' || next[k] > cur) {
            out[k] = next[k];
            changed = true;
          }
        }
        return changed ? out : prev;
      });

      if (next.coolantTemp >= thresholds.maxCoolant) {
        pushAlert('coolant', 'هشدار: دمای آب موتور بالا رفته است', 'crit');
      }
      if (next.batteryVoltage <= thresholds.minVoltage) {
        pushAlert('volt', 'هشدار: ولتاژ باتری پایین است', 'crit');
      }
      if (next.speed >= thresholds.maxSpeed) {
        pushAlert('speed', 'هشدار سرعت غیرمجاز', 'warn');
      }
      if (next.rpm >= thresholds.maxRpm) {
        pushAlert('rpm', 'هشدار: دور موتور بیش از حد مجاز است', 'warn');
      }
    },
    [thresholds, pushAlert]
  );

  // Simulation tick loop (pure updates — no nested setState inside updater!)
  const intervalMs = refreshPreset === 'fast' ? 150 : refreshPreset === 'balanced' ? 300 : 550;

  useEffect(() => {
    if (connectionMode !== 'sim' || isPaused) return;
    const dtSec = intervalMs / 1000;
    const timer = window.setInterval(() => {
      phaseRef.current += dtSec;
      const next = stepSimulation(
        telemetryRef.current,
        mode,
        phaseRef.current,
        dtSec,
        faultTestActive
      );
      telemetryRef.current = next;
      setTelemetry(next);
      checkTelemetrySample(next);

      if (isRecording) {
        const distInc = (next.speed * dtSec) / 3600;
        const fuelInc = ((next.maf * 0.26) * dtSec) / 3600;
        recStatsRef.current.durationSec += dtSec;
        recStatsRef.current.distanceKm += distInc;
        recStatsRef.current.speedSum += next.speed;
        recStatsRef.current.samples += 1;
        recStatsRef.current.maxSpeed = Math.max(recStatsRef.current.maxSpeed, next.speed);
        recStatsRef.current.maxRpm = Math.max(recStatsRef.current.maxRpm, next.rpm);
        recStatsRef.current.maxCoolant = Math.max(recStatsRef.current.maxCoolant, next.coolantTemp);
        recStatsRef.current.fuelLiters += fuelInc;
        setRecordingSec(recStatsRef.current.durationSec);
        setRecordingDistanceKm(recStatsRef.current.distanceKm);
      }
    }, intervalMs);

    return () => window.clearInterval(timer);
  }, [connectionMode, isPaused, mode, intervalMs, faultTestActive, isRecording, checkTelemetrySample]);

  // Fullscreen listener
  useEffect(() => {
    const onFs = () => {
      const doc = document as any;
      setIsFullscreen(Boolean(doc.fullscreenElement || doc.webkitFullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFs);
    document.addEventListener('webkitfullscreenchange', onFs);
    return () => {
      document.removeEventListener('fullscreenchange', onFs);
      document.removeEventListener('webkitfullscreenchange', onFs);
    };
  }, []);

  // Ensure AudioContext + AnalyserNode helper
  const ensureAudioGraph = useCallback(() => {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return null;
      if (!audioCtxRef.current) {
        audioCtxRef.current = new AudioCtx();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      if (!analyserRef.current) {
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 32;
        analyser.smoothingTimeConstant = 0.72;
        analyser.connect(ctx.destination);
        analyserRef.current = analyser;
      }
      return { ctx, analyser: analyserRef.current };
    } catch {
      return null;
    }
  }, []);

  const stopSynth = useCallback(() => {
    synthRef.current.stop();
  }, []);

  const startSynth = useCallback(() => {
    stopSynth();
    const graph = ensureAudioGraph();
    if (!graph) return;
    synthRef.current.start(graph.ctx, graph.analyser, volume);
  }, [ensureAudioGraph, stopSynth, volume]);

  // Sample real Web Audio frequency levels (falls back smoothly inside FloatingMusicBar when unavailable)
  useEffect(() => {
    if (!isMusicPlaying) {
      return;
    }
    const data = new Uint8Array(16);
    let tick = 0;
    const timer = window.setInterval(() => {
      tick += 0.72;
      const analyser = analyserRef.current;
      let hasSignal = false;
      const next: number[] = [];
      if (analyser) {
        try {
          analyser.getByteFrequencyData(data);
          for (let i = 0; i < 10; i++) {
            const val = data[i % data.length] / 255;
            if (val > 0.04) hasSignal = true;
            const boost = Math.pow(val, 0.85) * 1.35 + (Math.random() - 0.5) * 0.16;
            next.push(Math.max(0.12, Math.min(1, boost)));
          }
        } catch {
          hasSignal = false;
        }
      }
      if (!hasSignal) {
        next.length = 0;
        for (let i = 0; i < 10; i++) {
          const w =
            0.5 +
            Math.sin(tick * (1.7 + (i % 3) * 0.45) + i * 1.1) * 0.36 +
            Math.cos(tick * 2.3 + i * 1.7) * 0.22 +
            (Math.random() - 0.5) * 0.22;
          next.push(Math.max(0.12, Math.min(1, w)));
        }
      }
      setAudioLevels(next);
    }, 55);

    return () => window.clearInterval(timer);
  }, [isMusicPlaying]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (obdHandleRef.current) obdHandleRef.current.disconnect();
      stopSynth();
      stopSpeaking();
    };
  }, [stopSynth]);

  // Sync audio volume
  useEffect(() => {
    if (audioElRef.current) {
      audioElRef.current.volume = volume;
    }
    synthRef.current.setVolume(volume);
  }, [volume]);

  const currentTrack = tracks[currentTrackIndex] || tracks[0];

  const advanceTrack = useCallback(
    (dir: 1 | -1) => {
      setMusicProgressSec(0);
      setTracks((list) => {
        if (list.length === 0) return list;
        if (repeatMode === 'one' && dir === 1) {
          if (audioElRef.current && list[currentTrackIndex] && list[currentTrackIndex].source === 'local') {
            try {
              audioElRef.current.currentTime = 0;
              audioElRef.current.play().catch(() => {});
            } catch {
              // ignore
            }
          }
          return list;
        }
        if (shuffle && list.length > 1) {
          let nextIdx = Math.floor(Math.random() * list.length);
          if (nextIdx === currentTrackIndex) nextIdx = (nextIdx + 1) % list.length;
          setCurrentTrackIndex(nextIdx);
        } else {
          setCurrentTrackIndex((idx) => (idx + dir + list.length) % list.length);
        }
        return list;
      });
    },
    [repeatMode, shuffle, currentTrackIndex]
  );

  // Progress timer for built-in demo soundtrack
  useEffect(() => {
    if (!isMusicPlaying || !currentTrack || currentTrack.source !== 'demo') return;
    const t = window.setInterval(() => {
      setMusicProgressSec((p) => {
        if (p + 1 >= currentTrack.durationSec) {
          advanceTrack(1);
          return 0;
        }
        return p + 1;
      });
    }, 1000);
    return () => window.clearInterval(t);
  }, [isMusicPlaying, currentTrack, advanceTrack]);

  // Play / stop audio source when track or play state changes
  useEffect(() => {
    if (!currentTrack) return;
    setMusicDurationSec(currentTrack.durationSec);
    if (!isMusicPlaying) {
      stopSynth();
      if (audioElRef.current) audioElRef.current.pause();
      return;
    }
    if (currentTrack.source === 'local' && currentTrack.url) {
      stopSynth();
      const el = audioElRef.current;
      if (el) {
        const graph = ensureAudioGraph();
        if (graph && !mediaSourceCreatedRef.current) {
          try {
            const srcNode = graph.ctx.createMediaElementSource(el);
            srcNode.connect(graph.analyser);
            mediaSourceCreatedRef.current = true;
          } catch {
            // fallback: still plays directly via HTMLAudioElement!
          }
        }
        if (el.getAttribute('data-track-id') !== currentTrack.id) {
          el.src = currentTrack.url;
          el.setAttribute('data-track-id', currentTrack.id);
        }
        el.volume = volume;
        el.play().catch(() => {
          showToast('برای شروع پخش این فایل، دکمه پخش را لمس کنید.');
        });
      }
    } else {
      if (audioElRef.current) audioElRef.current.pause();
      startSynth();
    }
  }, [isMusicPlaying, currentTrackIndex, currentTrack, startSynth, stopSynth, ensureAudioGraph, volume, showToast]);

  // Handlers
  const handleToggleRecord = () => {
    if (!isRecording) {
      recStatsRef.current = {
        startedAt: nowTimeLabel(),
        durationSec: 0,
        distanceKm: 0,
        speedSum: 0,
        samples: 0,
        maxSpeed: telemetry.speed,
        maxRpm: telemetry.rpm,
        maxCoolant: telemetry.coolantTemp,
        fuelLiters: 0,
      };
      setRecordingSec(0);
      setRecordingDistanceKm(0);
      setIsRecording(true);
      showToast('ضبط سفر آغاز شد.');
    } else {
      const r = recStatsRef.current;
      const newTrip: TripRecord = {
        id: 'trip-' + Date.now(),
        startedAt: r.startedAt || nowTimeLabel(),
        durationSec: Math.max(1, r.durationSec),
        mode,
        distanceKm: r.distanceKm,
        avgSpeed: r.samples > 0 ? r.speedSum / r.samples : telemetry.speed,
        maxSpeed: r.maxSpeed,
        maxRpm: r.maxRpm,
        maxCoolant: r.maxCoolant,
        fuelUsedLiters: r.fuelLiters,
      };
      setTrips((prev) => [newTrip, ...prev.slice(0, 49)]);
      setIsRecording(false);
      showToast('گزارش سفر ذخیره شد.');
    }
  };

  const handleToggleFullscreen = () => {
    const doc = document as any;
    const el = document.documentElement as any;
    if (doc.fullscreenElement || doc.webkitFullscreenElement) {
      if (doc.exitFullscreen) doc.exitFullscreen();
      else if (doc.webkitExitFullscreen) doc.webkitExitFullscreen();
    } else {
      if (el.requestFullscreen) el.requestFullscreen().catch(() => {});
      else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
      else showToast('مرورگر این دستگاه از تمام‌صفحه پشتیبانی نمی‌کند.');
    }
  };

  const injectDtcCode = useCallback(
    (code: string) => {
      const def = DTC_DATABASE.find((d) => d.code === code);
      if (!def) return;
      setActiveDtcs((prev) => {
        if (prev.some((x) => x.code === code)) return prev;
        return [{ ...def, detectedAt: nowTimeLabel() }, ...prev];
      });
      pushAlert('dtc-' + code, 'کد خطای ' + code + ': ' + def.title, def.severity);
      showToast('کد خطای ' + code + ' ثبت شد.');
    },
    [pushAlert, showToast]
  );

  const handleToggleFaultTest = () => {
    if (faultTestActive) {
      setFaultTestActive(false);
      setActiveDtcs((prev) => prev.filter((d) => d.code !== 'P0301'));
      showToast('تست خطای P0301 غیرفعال شد.');
    } else {
      setFaultTestActive(true);
      injectDtcCode('P0301');
    }
  };

  const handleStartScan = () => {
    if (isScanning) return;
    setIsScanning(true);
    setScanProgress(10);
    let p = 10;
    const timer = window.setInterval(() => {
      p += 18;
      if (p >= 100) {
        window.clearInterval(timer);
        setScanProgress(100);
        setIsScanning(false);
        setLastScanTime(nowTimeLabel());
        playAlertChime(faultTestActive || activeDtcs.length > 0 ? 'warn' : 'info');
        if (faultTestActive) {
          injectDtcCode('P0301');
          showToast('اسکن پایان یافت: ۱ خطا پیدا شد.');
        } else {
          showToast(
            activeDtcs.length > 0
              ? 'اسکن پایان یافت: ' + activeDtcs.length + ' خطای فعال'
              : 'اسکن کامل شد: سیستم عادی است.'
          );
        }
      } else {
        setScanProgress(p);
      }
    }, 240);
  };

  const handleQuickScan = () => {
    setActiveTab('dtc');
    handleStartScan();
  };

  const handleClearDtcs = () => {
    setActiveDtcs([]);
    setFaultTestActive(false);
    playAlertChime('info');
    showToast('تمام کدهای خطا پاک شدند.');
  };

  const handleToggleVoice = () => {
    const next = !voiceEnabled;
    setVoiceEnabled(next);
    if (!next) {
      stopSpeaking();
      showToast('گوینده صوتی خاموش شد.');
    } else {
      const res = speakPersian('گوینده صوتی کاردیاگ فعال شد.', { force: true, severity: 'info', withChime: true });
      showToast(res.reason);
    }
  };

  const handleTestVoice = () => {
    const status = getVoiceStatus();
    const res = speakPersian('تست صدا و گوینده کاردیاگ. تمام سیستم‌ها در وضعیت عادی هستند.', {
      force: true,
      severity: 'info',
      withChime: true,
    });
    if (!status.supported) {
      showToast('صدای زنگ هشدار پخش شد (این مرورگر TTS ندارد).');
    } else if (!res.hasPersianVoice) {
      showToast('صدای هشدار + گوینده پیش‌فرض پخش شد (صدای فارسی روی این دستگاه نصب نیست).');
    } else {
      showToast('در حال پخش زنگ هشدار و پیام صوتی فارسی...');
    }
  };

  // OBD Connection handlers
  const disconnectObd = useCallback(() => {
    if (obdHandleRef.current) {
      obdHandleRef.current.disconnect();
      obdHandleRef.current = null;
    }
    setConnectionMode('sim');
    setDeviceName('شبیه‌ساز داخلی');
    setStatusMessage('حالت شبیه‌سازی داخلی فعال است');
  }, []);

  const handleIncomingObdPatch = useCallback(
    (patch: Partial<TelemetryData>) => {
      const next: TelemetryData = { ...telemetryRef.current, ...patch };
      telemetryRef.current = next;
      setTelemetry(next);
      checkTelemetrySample(next);
    },
    [checkTelemetrySample]
  );

  const handleConnectBluetooth = async () => {
    if (obdHandleRef.current) obdHandleRef.current.disconnect();
    setIsConnecting(true);
    try {
      const handle = await connectWebBluetooth(
        handleIncomingObdPatch,
        (msg) => setStatusMessage(msg),
        () => {
          obdHandleRef.current = null;
          setConnectionMode('sim');
          setDeviceName('شبیه‌ساز داخلی');
          setStatusMessage('اتصال بلوتوث قطع شد؛ بازگشت به شبیه‌سازی');
          showToast('اتصال بلوتوث قطع شد.');
        }
      );
      obdHandleRef.current = handle;
      setConnectionMode('ble');
      setDeviceName(handle.deviceName);
      showToast('متصل به ' + handle.deviceName);
    } catch (err: any) {
      const msg = err && err.message ? err.message : 'خطا در اتصال بلوتوث';
      setStatusMessage(msg);
      showToast(msg);
    } finally {
      setIsConnecting(false);
    }
  };

  const handleConnectSerial = async () => {
    if (obdHandleRef.current) obdHandleRef.current.disconnect();
    setIsConnecting(true);
    try {
      const handle = await connectWebSerial(
        handleIncomingObdPatch,
        (msg) => setStatusMessage(msg),
        () => {
          obdHandleRef.current = null;
          setConnectionMode('sim');
          setDeviceName('شبیه‌ساز داخلی');
          setStatusMessage('اتصال USB قطع شد.');
        }
      );
      obdHandleRef.current = handle;
      setConnectionMode('serial');
      setDeviceName(handle.deviceName);
      showToast('اتصال USB برقرار شد.');
    } catch (err: any) {
      const msg = err && err.message ? err.message : 'خطا در اتصال USB';
      setStatusMessage(msg);
      showToast(msg);
    } finally {
      setIsConnecting(false);
    }
  };

  // Music multi-file & folder import (unlimited count, tolerant of missing MIME types, persisted in IndexedDB!)
  const handleAddFiles = (files: FileList | File[]) => {
    const added: { track: TrackItem; file: File }[] = [];
    const existingNames: Record<string, boolean> = {};
    for (let i = 0; i < tracks.length; i++) {
      existingNames[tracks[i].title.toLowerCase()] = true;
    }

    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      const isAudioMime = f.type && f.type.toLowerCase().indexOf('audio/') === 0;
      const isAudioExt = AUDIO_EXT_REGEX.test(f.name || '');
      if (!isAudioMime && !isAudioExt) continue;
      const cleanTitle = f.name.replace(/\.[^/.]+$/, '');
      if (existingNames[cleanTitle.toLowerCase()]) continue;
      existingNames[cleanTitle.toLowerCase()] = true;

      const url = URL.createObjectURL(f);
      added.push({
        track: {
          id: 'local-' + Date.now() + '-' + i,
          title: cleanTitle,
          artist: 'حافظه دستگاه / USB',
          durationSec: 240,
          source: 'local',
          url,
        },
        file: f,
      });
    }

    if (added.length > 0) {
      const newTrackItems = added.map((x) => x.track);
      setTracks((prev) => {
        const localsOnly = prev.filter((t) => t.source === 'local');
        const nextIdx = localsOnly.length;
        setCurrentTrackIndex(nextIdx);
        setMusicProgressSec(0);
        setIsMusicPlaying(true);
        return localsOnly.concat(newTrackItems);
      });
      showToast(added.length + ' آهنگ اضافه، ذخیره و پخش شد.');
      // Persist into IndexedDB in background so songs stay loaded after restart
      for (let i = 0; i < added.length; i++) {
        saveTrackToLibrary(added[i].track, added[i].file);
      }
    } else {
      showToast('فایل صوتی جدیدی پیدا نشد (ممکن است تکراری یا غیرصوتی باشد).');
    }
  };

  const handleScanFolder = async () => {
    setIsScanningFolder(true);
    try {
      const res = await pickAndScanMusicFolder();
      if (!res) {
        showToast('مرورگر از اسکن مستقیم پوشه پشتیبانی نمی‌کند.');
        return;
      }
      setHasSavedFolder(true);
      if (res.files.length === 0) {
        showToast('در پوشه «' + res.folderName + '» فایل صوتی پیدا نشد.');
      } else {
        handleAddFiles(res.files);
      }
    } catch {
      showToast('انتخاب پوشه لغو شد.');
    } finally {
      setIsScanningFolder(false);
    }
  };

  const handleRescanFolder = async () => {
    setIsScanningFolder(true);
    try {
      const res = await rescanSavedMusicFolder();
      if (!res) {
        showToast('برای بازاسکن دوباره پوشه موسیقی را انتخاب کنید.');
        return;
      }
      if (res.files.length === 0) {
        showToast('آهنگ جدیدی در پوشه «' + res.folderName + '» یافت نشد.');
      } else {
        handleAddFiles(res.files);
      }
    } finally {
      setIsScanningFolder(false);
    }
  };

  const handleRemoveTrack = (idx: number) => {
    setTracks((prev) => {
      const target = prev[idx];
      if (!target || target.source !== 'local') return prev;
      if (target.url) {
        try {
          URL.revokeObjectURL(target.url);
        } catch {
          // ignore
        }
      }
      removeTrackFromLibrary(target.id);
      const next = prev.filter((_, i) => i !== idx);
      if (next.length === 0) {
        setCurrentTrackIndex(0);
        setMusicProgressSec(0);
        setIsMusicPlaying(false);
        return DEMO_TRACKS;
      }
      if (idx < currentTrackIndex) {
        setCurrentTrackIndex((c) => Math.max(0, c - 1));
      } else if (idx === currentTrackIndex) {
        setCurrentTrackIndex(0);
        setMusicProgressSec(0);
        setIsMusicPlaying(false);
      }
      return next;
    });
  };

  const handleClearLocalTracks = () => {
    setTracks((prev) => {
      for (let i = 0; i < prev.length; i++) {
        if (prev[i].source === 'local' && prev[i].url) {
          try {
            URL.revokeObjectURL(prev[i].url as string);
          } catch {
            // ignore
          }
        }
      }
      return DEMO_TRACKS;
    });
    clearLibraryTracks();
    setCurrentTrackIndex(0);
    setMusicProgressSec(0);
    setIsMusicPlaying(false);
    showToast('تمام آهنگ‌های اضافه‌شده پاک شدند.');
  };

  const handleSeek = (sec: number) => {
    setMusicProgressSec(sec);
    if (audioElRef.current && currentTrack && currentTrack.source === 'local') {
      try {
        audioElRef.current.currentTime = sec;
      } catch {
        // ignore
      }
    }
  };

  return (
    <div className="app-shell">
      {/* Hidden audio element for local MP3 playback */}
      <audio
        ref={audioElRef}
        onTimeUpdate={() => {
          if (audioElRef.current && currentTrack && currentTrack.source === 'local') {
            setMusicProgressSec(audioElRef.current.currentTime || 0);
          }
        }}
        onLoadedMetadata={() => {
          const el = audioElRef.current;
          if (el && !isNaN(el.duration) && el.duration > 0) {
            const realDur = el.duration;
            setMusicDurationSec(realDur);
            setTracks((prev) =>
              prev.map((tr, i) => (i === currentTrackIndex ? { ...tr, durationSec: realDur } : tr))
            );
          }
        }}
        onEnded={() => advanceTrack(1)}
      />

      {/* Single-Row Head-Unit Header (no duplicate title/icon!) */}
      <header className="topbar">
        <div className="brand-title">
          کاردیاگ<span className="brand-title-accent">OBD</span>
        </div>

        <nav className="nav-scroll" aria-label="منوی اصلی">
          {NAV_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              className={'nav-tab' + (activeTab === t.id ? ' active' : '')}
              onClick={() => setActiveTab(t.id)}
            >
              {t.label}
              {t.id === 'dtc' && activeDtcs.length > 0 ? ' (' + activeDtcs.length + ')' : ''}
            </button>
          ))}
        </nav>

        <div className="nav-connect-wrap">
          <button
            type="button"
            className={'nav-tab' + (activeTab === 'connect' ? ' active' : '')}
            onClick={() => setActiveTab('connect')}
          >
            <span className={'conn-dot ' + (connectionMode === 'sim' ? 'sim' : 'live')} />
            <span>اتصال</span>
          </button>
        </div>
      </header>

      <main className="main-content">
        {activeTab === 'dashboard' && (
          <DashboardTab
            telemetry={telemetry}
            sessionMins={sessionMins}
            sessionMaxs={sessionMaxs}
            mode={mode}
            onModeChange={(m) => {
              setMode(m);
              if (isPaused) setIsPaused(false);
            }}
            isRecording={isRecording}
            recordingSec={recordingSec}
            recordingDistanceKm={recordingDistanceKm}
            onToggleRecord={handleToggleRecord}
            isPaused={isPaused}
            onTogglePause={() => setIsPaused((p) => !p)}
            onQuickScan={handleQuickScan}
            voiceEnabled={voiceEnabled}
            onToggleVoice={handleToggleVoice}
            isFullscreen={isFullscreen}
            onToggleFullscreen={handleToggleFullscreen}
            faultTestActive={faultTestActive}
            onToggleFaultTest={handleToggleFaultTest}
            activeDtcs={activeDtcs}
            thresholds={thresholds}
            onOpenDtcTab={() => setActiveTab('dtc')}
          />
        )}

        {activeTab === 'map' && <MapTab telemetry={telemetry} isPaused={isPaused} />}

        {activeTab === 'dtc' && (
          <DtcTab
            activeDtcs={activeDtcs}
            isScanning={isScanning}
            scanProgress={scanProgress}
            lastScanTime={lastScanTime}
            faultTestActive={faultTestActive}
            onStartScan={handleStartScan}
            onToggleFaultTest={handleToggleFaultTest}
            onClearDtcs={handleClearDtcs}
            onInjectCode={injectDtcCode}
          />
        )}

        {activeTab === 'sensors' && (
          <SensorsTab
            telemetry={telemetry}
            sessionMins={sessionMins}
            sessionMaxs={sessionMaxs}
          />
        )}

        {activeTab === 'reports' && (
          <ReportsTab
            trips={trips}
            onDeleteTrip={(id) => setTrips((prev) => prev.filter((t) => t.id !== id))}
            onClearTrips={() => setTrips([])}
            thresholds={thresholds}
            onThresholdChange={(patch) => setThresholds((prev) => ({ ...prev, ...patch }))}
            voiceEnabled={voiceEnabled}
            onToggleVoice={handleToggleVoice}
            onTestVoice={handleTestVoice}
            alertLog={alertLog}
            onClearAlerts={() => setAlertLog([])}
          />
        )}

        {activeTab === 'music' && (
          <MusicTab
            tracks={tracks}
            currentIndex={currentTrackIndex}
            isPlaying={isMusicPlaying}
            progressSec={musicProgressSec}
            durationSec={musicDurationSec}
            volume={volume}
            shuffle={shuffle}
            repeatMode={repeatMode}
            audioLevels={audioLevels}
            onTogglePlay={() => setIsMusicPlaying((p) => !p)}
            onPrev={() => {
              advanceTrack(-1);
              setIsMusicPlaying(true);
            }}
            onNext={() => {
              advanceTrack(1);
              setIsMusicPlaying(true);
            }}
            onSelectTrack={(idx) => {
              setCurrentTrackIndex(idx);
              setMusicProgressSec(0);
              setIsMusicPlaying(true);
            }}
            onRemoveTrack={handleRemoveTrack}
            onClearLocalTracks={handleClearLocalTracks}
            onSeek={handleSeek}
            onVolumeChange={setVolume}
            onToggleShuffle={() => setShuffle((s) => !s)}
            onToggleRepeat={() => setRepeatMode((r) => (r === 'all' ? 'one' : 'all'))}
            hasSavedFolder={hasSavedFolder}
            isScanningFolder={isScanningFolder}
            onAddFiles={handleAddFiles}
            onScanFolder={handleScanFolder}
            onRescanFolder={handleRescanFolder}
          />
        )}

        {activeTab === 'connect' && (
          <ConnectTab
            connectionMode={connectionMode}
            deviceName={deviceName}
            statusMessage={statusMessage}
            isConnecting={isConnecting}
            refreshPreset={refreshPreset}
            onRefreshPresetChange={(preset) => {
              setRefreshPreset(preset);
              showToast('سرعت به‌روزرسانی تغییر کرد.');
            }}
            onUseSimulation={() => {
              disconnectObd();
              showToast('حالت شبیه‌سازی داخلی فعال شد.');
            }}
            onConnectBluetooth={handleConnectBluetooth}
            onConnectSerial={handleConnectSerial}
            onDisconnect={disconnectObd}
          />
        )}
      </main>

      {/* Persistent Draggable Floating Track Name (علی عقیلی) + Live Equalizer (رقص نور) */}
      <FloatingMusicBar
        currentTrack={currentTrack}
        isPlaying={isMusicPlaying}
        audioLevels={audioLevels}
        onTogglePlay={() => setIsMusicPlaying((p) => !p)}
        onNext={() => {
          advanceTrack(1);
          setIsMusicPlaying(true);
        }}
        onOpenMusicTab={() => setActiveTab('music')}
      />

      {toast && (
        <div className="toast-msg" role="status" aria-live="polite">
          {toast}
        </div>
      )}
    </div>
  );
}
