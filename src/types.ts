export type TabId =
  | 'dashboard'
  | 'map'
  | 'dtc'
  | 'sensors'
  | 'reports'
  | 'music'
  | 'connect';

export type DrivingMode = 'idle' | 'city' | 'highway' | 'sport';

export type ConnectionMode = 'sim' | 'ble' | 'serial';

export type RefreshPreset = 'fast' | 'balanced' | 'lite';

export interface TelemetryData {
  rpm: number;             // 010C
  speed: number;           // 010D km/h
  coolantTemp: number;     // 0105 °C
  batteryVoltage: number;  // 0142 V
  mapPressure: number;     // 010B kPa
  throttle: number;        // 0111 %
  engineLoad: number;      // 0104 %
  intakeTemp: number;      // 010F °C
  fuelRate: number;        // L/100km (calculated)
  fuelLevel: number;       // 012F %
  timingAdvance: number;   // 010E °
  maf: number;             // 0110 g/s
  o2Voltage: number;       // 0114 V
  runtimeSec: number;      // 011F s
  distanceWithMil: number; // 0121 km
  baroPressure: number;    // 0133 kPa
  ambientTemp: number;     // 0146 °C
  oilTemp: number;         // 015C °C
}

export interface DtcDefinition {
  code: string;
  title: string;
  severity: 'crit' | 'warn';
  description: string;
  advice: string;
  causes: string[];
}

export interface ActiveDtc extends DtcDefinition {
  detectedAt: string;
}

export interface TripRecord {
  id: string;
  startedAt: string;
  durationSec: number;
  mode: DrivingMode;
  distanceKm: number;
  avgSpeed: number;
  maxSpeed: number;
  maxRpm: number;
  maxCoolant: number;
  fuelUsedLiters: number;
}

export interface AlertThresholds {
  maxCoolant: number;
  minVoltage: number;
  maxSpeed: number;
  maxRpm: number;
}

export interface AlertLogEntry {
  id: string;
  time: string;
  message: string;
  severity: 'warn' | 'crit';
}

export interface TrackItem {
  id: string;
  title: string;
  artist: string;
  durationSec: number;
  source: 'demo' | 'local';
  url?: string;
  baseFreq?: number;
}

export interface SensorDef {
  key: keyof TelemetryData;
  pid: string;
  title: string;
  unit: string;
  min: number;
  max: number;
  normalMin: number;
  normalMax: number;
  decimals: number;
  category: 'engine' | 'fuel' | 'electrical';
}

export interface GpsPoint {
  lat: number;
  lng: number;
  speedKmh: number;
  heading: number;
  timestamp: number;
}
