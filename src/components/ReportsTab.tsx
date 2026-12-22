import React from 'react';
import { Download, Trash2, Volume2 } from 'lucide-react';
import { MODE_LABELS } from '../data/obdData';
import { AlertLogEntry, AlertThresholds, TripRecord } from '../types';

interface ReportsTabProps {
  trips: TripRecord[];
  onDeleteTrip: (id: string) => void;
  onClearTrips: () => void;
  thresholds: AlertThresholds;
  onThresholdChange: (patch: Partial<AlertThresholds>) => void;
  voiceEnabled: boolean;
  onToggleVoice: () => void;
  onTestVoice: () => void;
  alertLog: AlertLogEntry[];
  onClearAlerts: () => void;
}

function getModeLabel(id: string): string {
  for (let i = 0; i < MODE_LABELS.length; i++) {
    if (MODE_LABELS[i].id === id) return MODE_LABELS[i].label;
  }
  return id;
}

function formatDuration(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return (m < 10 ? '0' : '') + m + ':' + (rem < 10 ? '0' : '') + rem;
}

export const ReportsTab: React.FC<ReportsTabProps> = ({
  trips,
  onDeleteTrip,
  onClearTrips,
  thresholds,
  onThresholdChange,
  voiceEnabled,
  onToggleVoice,
  onTestVoice,
  alertLog,
  onClearAlerts,
}) => {
  const totalKm = trips.reduce((acc, t) => acc + t.distanceKm, 0);
  const totalFuel = trips.reduce((acc, t) => acc + t.fuelUsedLiters, 0);
  const topSpeed = trips.reduce((acc, t) => Math.max(acc, t.maxSpeed), 0);

  const exportCsv = () => {
    const header = 'StartedAt,Mode,DurationSec,DistanceKm,AvgSpeed,MaxSpeed,MaxRPM,MaxCoolantC,FuelL\n';
    const rows = trips
      .map(
        (t) =>
          '"' +
          t.startedAt +
          '",' +
          t.mode +
          ',' +
          Math.round(t.durationSec) +
          ',' +
          t.distanceKm.toFixed(2) +
          ',' +
          Math.round(t.avgSpeed) +
          ',' +
          Math.round(t.maxSpeed) +
          ',' +
          Math.round(t.maxRpm) +
          ',' +
          Math.round(t.maxCoolant) +
          ',' +
          t.fuelUsedLiters.toFixed(2)
      )
      .join('\n');
    const blob = new Blob(['\uFEFF' + header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'cardiag-trips.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div>
      <div className="kpi-strip">
        <div className="kpi-cell">
          <div className="kpi-box">
            <div className="kpi-label">تعداد سفرهای ذخیره‌شده</div>
            <div className="kpi-num">{trips.length}</div>
          </div>
        </div>
        <div className="kpi-cell">
          <div className="kpi-box">
            <div className="kpi-label">مجموع مسافت (km)</div>
            <div className="kpi-num">{totalKm.toFixed(2)}</div>
          </div>
        </div>
        <div className="kpi-cell">
          <div className="kpi-box">
            <div className="kpi-label">سوخت مصرفی تخمینی (L)</div>
            <div className="kpi-num">{totalFuel.toFixed(2)}</div>
          </div>
        </div>
        <div className="kpi-cell">
          <div className="kpi-box">
            <div className="kpi-label">بیشترین سرعت (km/h)</div>
            <div className="kpi-num">{Math.round(topSpeed)}</div>
          </div>
        </div>
      </div>

      <div className="split-row">
        <div className="split-col-8">
          <div className="panel">
            <div className="panel-header">
              <div>
                <h2 className="panel-title">گزارش سفرهای ضبط‌شده</h2>
                <p className="panel-sub">ذخیره‌شده روی حافظه داخلی دستگاه</p>
              </div>
              <div className="toolbar-group">
                {trips.length > 0 && (
                  <>
                    <button type="button" className="ctrl-btn" onClick={exportCsv}>
                      <span className="btn-icon"><Download size={14} /></span>
                      <span>خروجی CSV</span>
                    </button>
                    <button type="button" className="ctrl-btn" onClick={onClearTrips}>
                      <span className="btn-icon"><Trash2 size={14} /></span>
                      <span>پاک کردن همه</span>
                    </button>
                  </>
                )}
              </div>
            </div>

            {trips.length === 0 ? (
              <div className="empty-state">
                هنوز سفری ضبط نشده است. از تب داشبورد دکمه «ضبط سفر» را فعال کنید و پس از پایان دوباره بزنید تا گزارش ذخیره شود.
              </div>
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>زمان شروع</th>
                      <th>حالت</th>
                      <th>مدت</th>
                      <th>مسافت</th>
                      <th>میانگین / حداکثر سرعت</th>
                      <th>بیشترین دما</th>
                      <th>حذف</th>
                    </tr>
                  </thead>
                  <tbody>
                    {trips.map((t) => (
                      <tr key={t.id}>
                        <td className="tabular">{t.startedAt}</td>
                        <td>{getModeLabel(t.mode)}</td>
                        <td className="tabular">{formatDuration(t.durationSec)}</td>
                        <td className="tabular">{t.distanceKm.toFixed(2)} km</td>
                        <td className="tabular">
                          {Math.round(t.avgSpeed)} / {Math.round(t.maxSpeed)}
                        </td>
                        <td className="tabular">{Math.round(t.maxCoolant)} °C</td>
                        <td>
                          <button
                            type="button"
                            className="ctrl-btn"
                            style={{ minHeight: '28px', padding: '2px 8px', margin: 0, fontSize: '11px' }}
                            onClick={() => onDeleteTrip(t.id)}
                          >
                            حذف
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="panel">
            <div className="panel-header">
              <h3 className="panel-title">تاریخچه هشدارهای سیستم</h3>
              {alertLog.length > 0 && (
                <button type="button" className="ctrl-btn" onClick={onClearAlerts} style={{ margin: 0 }}>
                  پاک کردن لیست
                </button>
              )}
            </div>
            {alertLog.length === 0 ? (
              <p className="panel-sub">در این نشست هنوز هشداری ثبت نشده است.</p>
            ) : (
              alertLog.slice(0, 12).map((a) => (
                <div key={a.id} className="kv-row">
                  <span className={a.severity === 'crit' ? 'status-crit' : 'status-warn'}>{a.message}</span>
                  <span className="tabular" style={{ color: '#94a3b8', fontSize: '12px' }}>{a.time}</span>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="split-col-4">
          <div className="panel">
            <h3 className="panel-title" style={{ marginBottom: '10px' }}>تنظیمات گوینده و آستانه هشدار</h3>

            <div style={{ display: 'flex', flexWrap: 'wrap', marginBottom: '12px' }}>
              <button
                type="button"
                className={'ctrl-btn' + (voiceEnabled ? ' voice-on' : '')}
                style={{ flex: 1, margin: '2px' }}
                onClick={onToggleVoice}
              >
                <span className="btn-icon"><Volume2 size={15} /></span>
                <span>{voiceEnabled ? 'گوینده فعال' : 'گوینده خاموش'}</span>
              </button>
              <button
                type="button"
                className="ctrl-btn primary"
                style={{ margin: '2px' }}
                onClick={onTestVoice}
              >
                تست صدا
              </button>
            </div>

            <div className="threshold-item">
              <div className="threshold-head">
                <span>حداکثر دمای آب موتور</span>
                <span className="tabular" style={{ color: '#38bdf8' }}>{thresholds.maxCoolant} °C</span>
              </div>
              <input
                type="range"
                className="range-input"
                min={90}
                max={115}
                step={1}
                value={thresholds.maxCoolant}
                onChange={(e) => onThresholdChange({ maxCoolant: Number(e.target.value) })}
              />
            </div>

            <div className="threshold-item">
              <div className="threshold-head">
                <span>حداقل ولتاژ باتری</span>
                <span className="tabular" style={{ color: '#facc15' }}>{thresholds.minVoltage.toFixed(1)} V</span>
              </div>
              <input
                type="range"
                className="range-input"
                min={10.5}
                max={13.0}
                step={0.1}
                value={thresholds.minVoltage}
                onChange={(e) => onThresholdChange({ minVoltage: Number(e.target.value) })}
              />
            </div>

            <div className="threshold-item">
              <div className="threshold-head">
                <span>حداکثر سرعت مجاز</span>
                <span className="tabular" style={{ color: '#10b981' }}>{thresholds.maxSpeed} km/h</span>
              </div>
              <input
                type="range"
                className="range-input"
                min={60}
                max={180}
                step={5}
                value={thresholds.maxSpeed}
                onChange={(e) => onThresholdChange({ maxSpeed: Number(e.target.value) })}
              />
            </div>

            <div className="threshold-item">
              <div className="threshold-head">
                <span>حداکثر دور موتور</span>
                <span className="tabular" style={{ color: '#f97316' }}>{thresholds.maxRpm} RPM</span>
              </div>
              <input
                type="range"
                className="range-input"
                min={3500}
                max={6800}
                step={100}
                value={thresholds.maxRpm}
                onChange={(e) => onThresholdChange({ maxRpm: Number(e.target.value) })}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
