import { DrivingMode, TelemetryData } from '../types';

function clamp(val: number, min: number, max: number): number {
  if (val < min) return min;
  if (val > max) return max;
  return val;
}

function approach(current: number, target: number, factor: number): number {
  return current + (target - current) * factor;
}

/**
 * Generates realistic next telemetry sample based on the selected driving mode.
 */
export function stepSimulation(
  prev: TelemetryData,
  mode: DrivingMode,
  phase: number,
  dtSec: number,
  faultActive: boolean
): TelemetryData {
  let targetRpm = 850;
  let targetSpeed = 0;
  let targetThrottle = 6;
  let targetLoad = 21;
  let targetMap = 32;
  let targetCoolant = 90;
  let targetVoltage = 14.0;
  let targetTiming = 11;
  let targetIntake = 32;

  if (mode === 'idle') {
    targetRpm = 830 + Math.sin(phase * 1.4) * 35 + (faultActive ? Math.sin(phase * 9) * 140 : 0);
    targetSpeed = 0;
    targetThrottle = 4 + Math.sin(phase * 0.8) * 1.5;
    targetLoad = 22 + Math.sin(phase * 1.1) * 3;
    targetMap = 33 + Math.sin(phase * 1.2) * 2;
    targetCoolant = 91 + Math.sin(phase * 0.12) * 2.5;
    targetVoltage = 13.9 + Math.sin(phase * 0.3) * 0.15;
    targetTiming = 10.5 + Math.sin(phase * 0.6) * 1.5;
    targetIntake = 36 + Math.sin(phase * 0.1) * 2;
  } else if (mode === 'city') {
    const wave = Math.sin(phase * 0.38);
    targetSpeed = clamp(56 + wave * 24 + Math.sin(phase * 0.9) * 8, 22, 85);
    targetRpm = clamp(2400 + (targetSpeed - 30) * 26 + Math.sin(phase * 1.1) * 280, 1400, 4200);
    targetThrottle = clamp(24 + wave * 12 + Math.sin(phase * 1.2) * 6, 8, 62);
    targetLoad = clamp(38 + wave * 14, 24, 72);
    targetMap = clamp(48 + wave * 16, 30, 82);
    targetCoolant = 92 + Math.sin(phase * 0.18) * 3;
    targetVoltage = 14.2 + Math.sin(phase * 0.4) * 0.18;
    targetTiming = 14.5 + Math.sin(phase * 0.7) * 4;
    targetIntake = 34 + Math.sin(phase * 0.14) * 2;
  } else if (mode === 'highway') {
    targetSpeed = 108 + Math.sin(phase * 0.25) * 11;
    targetRpm = 2950 + (targetSpeed - 100) * 24 + Math.sin(phase * 0.5) * 60;
    targetThrottle = 32 + Math.sin(phase * 0.3) * 6;
    targetLoad = 48 + Math.sin(phase * 0.35) * 8;
    targetMap = 62 + Math.sin(phase * 0.3) * 8;
    targetCoolant = 90 + Math.sin(phase * 0.15) * 2;
    targetVoltage = 14.1 + Math.sin(phase * 0.25) * 0.12;
    targetTiming = 23 + Math.sin(phase * 0.4) * 3;
    targetIntake = 28 + Math.sin(phase * 0.12) * 1.8;
  } else {
    // sport / acceleration
    const surge = Math.sin(phase * 0.65);
    targetSpeed = clamp(98 + surge * 44, 48, 152);
    targetRpm = clamp(4600 + surge * 1400, 3100, 6200);
    targetThrottle = clamp(72 + surge * 22, 42, 98);
    targetLoad = clamp(76 + surge * 18, 52, 96);
    targetMap = clamp(88 + surge * 14, 65, 106);
    targetCoolant = 98 + Math.sin(phase * 0.2) * 4;
    targetVoltage = 14.3 + Math.sin(phase * 0.5) * 0.2;
    targetTiming = 28 + surge * 5;
    targetIntake = 31 + Math.sin(phase * 0.2) * 3;
  }

  if (faultActive) {
    targetRpm = clamp(targetRpm + Math.sin(phase * 11) * 180, 650, 6500);
    targetLoad = clamp(targetLoad + 8, 10, 99);
  }

  const smoothing = clamp(dtSec * 2.8, 0.08, 0.45);
  const rpm = Math.round(approach(prev.rpm, targetRpm, smoothing));
  const speed = Math.round(approach(prev.speed, targetSpeed, smoothing));
  const throttle = Math.round(approach(prev.throttle, targetThrottle, smoothing));
  const engineLoad = Math.round(approach(prev.engineLoad, targetLoad, smoothing));
  const mapPressure = Math.round(approach(prev.mapPressure, targetMap, smoothing));
  const coolantTemp = Math.round(approach(prev.coolantTemp, targetCoolant, smoothing * 0.4));
  const batteryVoltage = Math.round(approach(prev.batteryVoltage, targetVoltage, smoothing * 0.5) * 10) / 10;
  const timingAdvance = Math.round(approach(prev.timingAdvance, targetTiming, smoothing) * 10) / 10;
  const intakeTemp = Math.round(approach(prev.intakeTemp, targetIntake, smoothing * 0.35));
  const maf = Math.round(clamp((rpm * mapPressure) / 6800, 1.8, 110) * 10) / 10;
  const fuelRateLph = maf * 0.26;
  const fuelRate =
    speed > 6
      ? Math.round(clamp((fuelRateLph / speed) * 100, 3.2, 24.5) * 10) / 10
      : Math.round(clamp(fuelRateLph, 0.6, 2.9) * 10) / 10;
  const o2Voltage = Math.round(clamp(0.45 + Math.sin(phase * 3.8) * 0.36, 0.08, 0.92) * 100) / 100;
  const fuelLevel = Math.max(8, Math.round((prev.fuelLevel - (fuelRateLph * dtSec) / 1800) * 10) / 10);
  const oilTemp = Math.round(approach(prev.oilTemp, coolantTemp + (mode === 'sport' ? 11 : 4), smoothing * 0.2));

  return {
    rpm,
    speed,
    coolantTemp,
    batteryVoltage,
    mapPressure,
    throttle,
    engineLoad,
    intakeTemp,
    fuelRate,
    fuelLevel,
    timingAdvance,
    maf,
    o2Voltage,
    runtimeSec: prev.runtimeSec + dtSec,
    distanceWithMil: faultActive ? prev.distanceWithMil + (speed * dtSec) / 3600 : 0,
    baroPressure: prev.baroPressure,
    ambientTemp: prev.ambientTemp,
    oilTemp,
  };
}

/**
 * Parse standard ELM327 hex response (e.g. "410C1AF8") into telemetry patch.
 */
export function parseElm327Response(raw: string): Partial<TelemetryData> | null {
  const cleaned = raw.replace(/[\s>\r\n]/g, '').toUpperCase();
  const idx = cleaned.indexOf('41');
  if (idx === -1 || cleaned.length < idx + 6) return null;

  const pid = cleaned.substring(idx + 2, idx + 4);
  const aHex = cleaned.substring(idx + 4, idx + 6);
  const a = parseInt(aHex, 16);
  if (isNaN(a)) return null;

  const bHex = cleaned.length >= idx + 8 ? cleaned.substring(idx + 6, idx + 8) : '00';
  const b = parseInt(bHex, 16);

  switch (pid) {
    case '0C':
      return { rpm: Math.round(((a * 256) + (isNaN(b) ? 0 : b)) / 4) };
    case '0D':
      return { speed: a };
    case '05':
      return { coolantTemp: a - 40 };
    case '0B':
      return { mapPressure: a };
    case '04':
      return { engineLoad: Math.round((a * 100) / 255) };
    case '11':
      return { throttle: Math.round((a * 100) / 255) };
    case '0F':
      return { intakeTemp: a - 40 };
    case '0E':
      return { timingAdvance: Math.round((a / 2 - 64) * 10) / 10 };
    case '2F':
      return { fuelLevel: Math.round((a * 100) / 255) };
    case '42':
      return { batteryVoltage: Math.round((((a * 256) + (isNaN(b) ? 0 : b)) / 1000) * 10) / 10 };
    case '10':
      return { maf: Math.round((((a * 256) + (isNaN(b) ? 0 : b)) / 100) * 10) / 10 };
    default:
      return null;
  }
}

export interface ObdConnectionHandle {
  deviceName: string;
  disconnect: () => void;
}

/**
 * Check what hardware APIs the current browser / WebView supports.
 */
export function detectCapabilities() {
  const nav = navigator as any;
  const ua = navigator.userAgent || '';
  const isAc8227 = /ac8227/i.test(ua);
  const chromeMatch = ua.match(/Chrome\/(\d+)/i);
  const chromeVersion = chromeMatch ? parseInt(chromeMatch[1], 10) : null;
  const androidMatch = ua.match(/Android\s([\d.]+)/i);
  const androidVersion = androidMatch ? androidMatch[1] : null;

  return {
    hasWebBluetooth: typeof nav.bluetooth !== 'undefined' && typeof nav.bluetooth.requestDevice === 'function',
    hasWebSerial: typeof nav.serial !== 'undefined' && typeof nav.serial.requestPort === 'function',
    hasGeolocation: typeof navigator.geolocation !== 'undefined',
    hasSpeech: typeof window !== 'undefined' && typeof window.speechSynthesis !== 'undefined',
    chromeVersion,
    androidVersion,
    isAc8227,
    screenWidth: typeof window !== 'undefined' ? window.innerWidth : 0,
    screenHeight: typeof window !== 'undefined' ? window.innerHeight : 0,
    devicePixelRatio: typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1,
  };
}

/**
 * Attempts a real Web Bluetooth BLE connection to an ELM327 adapter.
 * Uses standard BLE UART/OBD service UUIDs and polls primary PIDs.
 */
export async function connectWebBluetooth(
  onData: (patch: Partial<TelemetryData>) => void,
  onStatus: (msg: string) => void,
  onDisconnect: () => void
): Promise<ObdConnectionHandle> {
  const nav = navigator as any;
  if (!nav.bluetooth || typeof nav.bluetooth.requestDevice !== 'function') {
    throw new Error(
      'مرورگر/WebView این دستگاه از Web Bluetooth پشتیبانی نمی‌کند. روی ضبط AC8227L می‌توانید از حالت شبیه‌سازی یا آپدیت Chrome استفاده کنید.'
    );
  }

  const OBD_SERVICES = [
    '0000fff0-0000-1000-8000-00805f9b34fb',
    '0000ffe0-0000-1000-8000-00805f9b34fb',
    '000018f0-0000-1000-8000-00805f9b34fb',
    'e7810a71-73ae-499d-8c15-faa9aef0c3f2',
  ];

  onStatus('در حال جستجوی دیاگ بلوتوثی...');
  const device = await nav.bluetooth.requestDevice({
    acceptAllDevices: true,
    optionalServices: OBD_SERVICES,
  });

  onStatus('در حال اتصال به ' + (device.name || 'ELM327') + '...');
  const server = await device.gatt.connect();

  let writeChar: any = null;
  let notifyChar: any = null;

  for (let i = 0; i < OBD_SERVICES.length; i++) {
    try {
      const service = await server.getPrimaryService(OBD_SERVICES[i]);
      const chars = await service.getCharacteristics();
      for (let j = 0; j < chars.length; j++) {
        const c = chars[j];
        if (!writeChar && (c.properties.write || c.properties.writeWithoutResponse)) {
          writeChar = c;
        }
        if (!notifyChar && (c.properties.notify || c.properties.indicate)) {
          notifyChar = c;
        }
      }
      if (writeChar && notifyChar) break;
    } catch {
      // try next common ELM327 BLE service UUID
    }
  }

  if (!writeChar) {
    device.gatt.disconnect();
    throw new Error('سرویس ارسال دستور ELM327 روی این دستگاه پیدا نشد.');
  }

  let closed = false;
  let buffer = '';
  const pids = ['010C', '010D', '0105', '0142', '010B', '0111', '0104', '010F'];
  let pidIdx = 0;

  const decoder = new TextDecoder('utf-8');
  const encoder = new TextEncoder();

  if (notifyChar) {
    await notifyChar.startNotifications();
    notifyChar.addEventListener('characteristicvaluechanged', (ev: any) => {
      const chunk = decoder.decode(ev.target.value);
      buffer += chunk;
      if (buffer.indexOf('>') !== -1) {
        const patch = parseElm327Response(buffer);
        if (patch) onData(patch);
        buffer = '';
      }
    });
  }

  const sendCmd = async (cmd: string) => {
    if (closed || !writeChar) return;
    const data = encoder.encode(cmd + '\r');
    if (writeChar.properties.writeWithoutResponse) {
      await writeChar.writeValueWithoutResponse(data);
    } else {
      await writeChar.writeValue(data);
    }
  };

  onStatus('راه‌اندازی اولیه ELM327...');
  try {
    await sendCmd('ATZ');
    await sendCmd('ATE0');
    await sendCmd('ATL0');
    await sendCmd('ATS0');
    await sendCmd('ATSP0');
  } catch {
    // ignore transient init response timeout
  }

  const pollTimer = window.setInterval(() => {
    if (closed) return;
    const cmd = pids[pidIdx % pids.length];
    pidIdx += 1;
    sendCmd(cmd).catch(() => {
      // ignore transient write error while polling
    });
  }, 260);

  const handleDisconnect = () => {
    if (closed) return;
    closed = true;
    window.clearInterval(pollTimer);
    onDisconnect();
  };

  device.addEventListener('gattserverdisconnected', handleDisconnect);
  onStatus('متصل به ' + (device.name || 'ELM327'));

  return {
    deviceName: device.name || 'ELM327 BLE',
    disconnect: () => {
      closed = true;
      window.clearInterval(pollTimer);
      try {
        if (device.gatt && device.gatt.connected) {
          device.gatt.disconnect();
        }
      } catch {
        // ignore
      }
    },
  };
}

/**
 * Attempts a real Web Serial connection for USB ELM327 cables on supported browsers.
 */
export async function connectWebSerial(
  onData: (patch: Partial<TelemetryData>) => void,
  onStatus: (msg: string) => void,
  onDisconnect: () => void
): Promise<ObdConnectionHandle> {
  const nav = navigator as any;
  if (!nav.serial || typeof nav.serial.requestPort !== 'function') {
    throw new Error('این مرورگر از Web Serial (کابل USB) پشتیبانی نمی‌کند.');
  }

  onStatus('در حال انتخاب پورت USB...');
  const port = await nav.serial.requestPort();
  await port.open({ baudRate: 38400 });

  let closed = false;
  const writer = port.writable.getWriter();
  const reader = port.readable.getReader();
  const encoder = new TextEncoder();
  const decoder = new TextDecoder('utf-8');
  const pids = ['010C', '010D', '0105', '0142', '010B', '0111', '0104', '010F'];
  let pidIdx = 0;

  let buffer = '';
  const readLoop = async () => {
    try {
      while (!closed) {
        const result = await reader.read();
        if (result.done) break;
        if (result.value) {
          buffer += decoder.decode(result.value);
          if (buffer.indexOf('>') !== -1) {
            const patch = parseElm327Response(buffer);
            if (patch) onData(patch);
            buffer = '';
          }
        }
      }
    } catch {
      // closed
    }
  };
  readLoop();

  const sendCmd = async (cmd: string) => {
    if (closed) return;
    await writer.write(encoder.encode(cmd + '\r'));
  };

  await sendCmd('ATZ');
  await sendCmd('ATE0');
  await sendCmd('ATSP0');

  const pollTimer = window.setInterval(() => {
    if (closed) return;
    sendCmd(pids[pidIdx % pids.length]).catch(() => {});
    pidIdx += 1;
  }, 260);

  onStatus('متصل از طریق USB سریال');

  return {
    deviceName: 'ELM327 USB Serial',
    disconnect: () => {
      closed = true;
      window.clearInterval(pollTimer);
      try {
        reader.cancel();
        writer.releaseLock();
        port.close();
      } catch {
        // ignore
      }
      onDisconnect();
    },
  };
}
