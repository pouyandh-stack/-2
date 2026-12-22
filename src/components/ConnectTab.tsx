import React, { useMemo } from 'react';
import { Bluetooth, Cpu, Usb } from 'lucide-react';
import { detectCapabilities } from '../services/obdService';
import { ConnectionMode, RefreshPreset } from '../types';

interface ConnectTabProps {
  connectionMode: ConnectionMode;
  deviceName: string;
  statusMessage: string;
  isConnecting: boolean;
  refreshPreset: RefreshPreset;
  onRefreshPresetChange: (preset: RefreshPreset) => void;
  onUseSimulation: () => void;
  onConnectBluetooth: () => void;
  onConnectSerial: () => void;
  onDisconnect: () => void;
}

export const ConnectTab: React.FC<ConnectTabProps> = ({
  connectionMode,
  deviceName,
  statusMessage,
  isConnecting,
  refreshPreset,
  onRefreshPresetChange,
  onUseSimulation,
  onConnectBluetooth,
  onConnectSerial,
  onDisconnect,
}) => {
  const caps = useMemo(() => detectCapabilities(), []);

  return (
    <div>
      <div className="panel">
        <div className="panel-header">
          <div>
            <h2 className="panel-title">مدیریت اتصال دیاگ OBD2 (ELM327)</h2>
            <p className="panel-sub">وضعیت فعلی: {statusMessage}</p>
          </div>
          {connectionMode !== 'sim' && (
            <button type="button" className="ctrl-btn danger" onClick={onDisconnect}>
              قطع اتصال
            </button>
          )}
        </div>

        <div className="split-row">
          <div className="split-col-4">
            <div className={'conn-card' + (connectionMode === 'sim' ? ' active' : '')}>
              <div>
                <h3 className="conn-card-title">
                  <Cpu size={16} style={{ verticalAlign: 'middle', marginLeft: '6px', color: '#f97316' }} />
                  حالت شبیه‌سازی داخلی
                </h3>
                <p className="conn-card-text">
                  بدون نیاز به دیاگ فیزیکی، تمام ۸ آمپر آنالوگ و ۴ درجه دیجیتال را با حالت‌های درجا، شهری، بزرگراه و شتاب‌گیری تست کنید.
                </p>
              </div>
              <button
                type="button"
                className={'ctrl-btn' + (connectionMode === 'sim' ? ' primary' : '')}
                style={{ width: '100%', margin: 0 }}
                onClick={onUseSimulation}
              >
                {connectionMode === 'sim' ? 'فعال است' : 'فعال‌سازی شبیه‌سازی'}
              </button>
            </div>
          </div>

          <div className="split-col-4">
            <div className={'conn-card' + (connectionMode === 'ble' ? ' active' : '')}>
              <div>
                <h3 className="conn-card-title">
                  <Bluetooth size={16} style={{ verticalAlign: 'middle', marginLeft: '6px', color: '#38bdf8' }} />
                  بلوتوث ELM327 (BLE)
                </h3>
                <p className="conn-card-text">
                  اتصال مستقیم به دیاگ‌های بلوتوثی نسخه‌ی BLE از طریق Web Bluetooth و خواندن زنده PIDهای موتور.
                </p>
              </div>
              <button
                type="button"
                className="ctrl-btn"
                style={{ width: '100%', margin: 0, borderColor: caps.hasWebBluetooth ? '#38bdf8' : '#334155' }}
                disabled={isConnecting}
                onClick={onConnectBluetooth}
              >
                {connectionMode === 'ble'
                  ? 'متصل: ' + deviceName
                  : isConnecting
                  ? 'در حال اتصال...'
                  : caps.hasWebBluetooth
                  ? 'جستجو و اتصال بلوتوث'
                  : 'پشتیبانی نمی‌شود'}
              </button>
            </div>
          </div>

          <div className="split-col-4">
            <div className={'conn-card' + (connectionMode === 'serial' ? ' active' : '')}>
              <div>
                <h3 className="conn-card-title">
                  <Usb size={16} style={{ verticalAlign: 'middle', marginLeft: '6px', color: '#10b981' }} />
                  کابل USB سریال
                </h3>
                <p className="conn-card-text">
                  اتصال به دیاگ ELM327 کابلی (USB/OTG) در مرورگرهای پشتیبانی‌کننده از Web Serial.
                </p>
              </div>
              <button
                type="button"
                className="ctrl-btn"
                style={{ width: '100%', margin: 0, borderColor: caps.hasWebSerial ? '#10b981' : '#334155' }}
                disabled={isConnecting}
                onClick={onConnectSerial}
              >
                {connectionMode === 'serial'
                  ? 'متصل: ' + deviceName
                  : caps.hasWebSerial
                  ? 'انتخاب پورت USB'
                  : 'پشتیبانی نمی‌شود'}
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="split-row">
        <div className="split-col-6">
          <div className="panel">
            <h3 className="panel-title" style={{ marginBottom: '6px' }}>سرعت به‌روزرسانی آمپرها</h3>
            <p className="panel-sub" style={{ marginBottom: '12px' }}>
              برای ضبط‌های ۲ گیگ رم (مثل AC8227L)، حالت «متعادل» یا «سبک» روان‌تر اجرا می‌شود.
            </p>
            <div className="mode-strip" style={{ width: '100%', justifyContent: 'space-between', margin: 0 }}>
              <button
                type="button"
                className={'mode-btn' + (refreshPreset === 'fast' ? ' active' : '')}
                style={{ flex: 1 }}
                onClick={() => onRefreshPresetChange('fast')}
              >
                سریع (150ms)
              </button>
              <button
                type="button"
                className={'mode-btn' + (refreshPreset === 'balanced' ? ' active' : '')}
                style={{ flex: 1 }}
                onClick={() => onRefreshPresetChange('balanced')}
              >
                متعادل (300ms)
              </button>
              <button
                type="button"
                className={'mode-btn' + (refreshPreset === 'lite' ? ' active' : '')}
                style={{ flex: 1 }}
                onClick={() => onRefreshPresetChange('lite')}
              >
                سبک ضبط (550ms)
              </button>
            </div>
          </div>
        </div>

        <div className="split-col-6">
          <div className="panel">
            <h3 className="panel-title" style={{ marginBottom: '8px' }}>مشخصات نمایشگر و مرورگر این دستگاه</h3>
            <div className="kv-row">
              <span className="kv-label">ابعاد فعلی پنجره</span>
              <span className="kv-val tabular" dir="ltr">
                {caps.screenWidth} × {caps.screenHeight} (DPR {caps.devicePixelRatio.toFixed(1)})
              </span>
            </div>
            <div className="kv-row">
              <span className="kv-label">نسخه اندروید / Chrome</span>
              <span className="kv-val tabular" dir="ltr">
                Android {caps.androidVersion || '-'} / Chrome {caps.chromeVersion || '-'}
              </span>
            </div>
            <div className="kv-row">
              <span className="kv-label">پشتیبانی Web Bluetooth</span>
              <span className={caps.hasWebBluetooth ? 'status-ok' : 'status-warn'}>
                {caps.hasWebBluetooth ? 'دارد' : 'ندارد (نیاز به Chrome جدید یا اپ نیتیو)'}
              </span>
            </div>
            <div className="kv-row">
              <span className="kv-label">پشتیبانی GPS و گوینده صوتی</span>
              <span className="kv-val">
                {caps.hasGeolocation ? 'GPS فعال' : 'بدون GPS'} · {caps.hasSpeech ? 'TTS فعال' : 'بدون TTS'}
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="panel">
        <h3 className="panel-title" style={{ marginBottom: '6px' }}>چرا این نسخه روی ضبط AC8227L درست نمایش داده می‌شود؟</h3>
        <p className="panel-sub" style={{ lineHeight: 1.75 }}>
          در نسخه قبلی به‌خاطر استفاده از استایل‌های مدرن CSS (مثل رنگ‌های oklch و قوانین Tailwind نسخه جدید)، مرورگر قدیمی ضبط AC8227L ظاهر برنامه را از کار می‌انداخت و دکمه‌ها را خاکستری و آمپرها را زیر هم می‌چید. در این نسخه تمام استایل‌ها با CSS استاندارد و کلاسیک، بدون افکت‌های سنگین، و با چیدمان افقی اختصاصی نمایشگرهای ۱۰۲۴×۶۰۰ و ۱۲۸۰×۷۲۰ ساخته شده‌اند تا هم روی ضبط قدیمی و هم روی گوشی‌های جدید منظم و روان کار کند.
        </p>
      </div>
    </div>
  );
};
