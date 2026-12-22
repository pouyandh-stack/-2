import React, { useMemo, useState } from 'react';
import { SENSOR_DEFS } from '../data/obdData';
import { TelemetryData } from '../types';

interface SensorsTabProps {
  telemetry: TelemetryData;
  sessionMins: Partial<Record<keyof TelemetryData, number>>;
  sessionMaxs: Partial<Record<keyof TelemetryData, number>>;
}

type CategoryFilter = 'all' | 'engine' | 'fuel' | 'electrical';

export const SensorsTab: React.FC<SensorsTabProps> = ({
  telemetry,
  sessionMins,
  sessionMaxs,
}) => {
  const [cat, setCat] = useState<CategoryFilter>('all');
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return SENSOR_DEFS.filter((s) => {
      if (cat !== 'all' && s.category !== cat) return false;
      if (!q) return true;
      return (
        s.title.toLowerCase().indexOf(q) !== -1 ||
        s.pid.toLowerCase().indexOf(q) !== -1
      );
    });
  }, [cat, search]);

  return (
    <div className="panel">
      <div className="panel-header">
        <div>
          <h2 className="panel-title">لیست کامل سنسورهای زنده (PID)</h2>
          <p className="panel-sub">{SENSOR_DEFS.length} پارامتر زنده با ثبت حداقل و حداکثر در این نشست</p>
        </div>

        <div className="toolbar-group">
          <div className="mode-strip">
            <button type="button" className={'mode-btn' + (cat === 'all' ? ' active' : '')} onClick={() => setCat('all')}>
              همه
            </button>
            <button type="button" className={'mode-btn' + (cat === 'engine' ? ' active' : '')} onClick={() => setCat('engine')}>
              موتور
            </button>
            <button type="button" className={'mode-btn' + (cat === 'fuel' ? ' active' : '')} onClick={() => setCat('fuel')}>
              سوخت و هوا
            </button>
            <button type="button" className={'mode-btn' + (cat === 'electrical' ? ' active' : '')} onClick={() => setCat('electrical')}>
              برق و دما
            </button>
          </div>
          <div style={{ width: '190px', margin: '4px' }}>
            <input
              type="text"
              className="text-input"
              placeholder="فیلتر سنسور یا PID..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>
      </div>

      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>PID</th>
              <th>نام سنسور</th>
              <th>مقدار فعلی</th>
              <th>نمای بصری</th>
              <th>حداقل</th>
              <th>حداکثر</th>
              <th>وضعیت</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((s) => {
              const val = telemetry[s.key];
              const pct = Math.max(0, Math.min(100, ((val - s.min) / (s.max - s.min)) * 100));
              const isOut = val < s.normalMin || val > s.normalMax;
              const sMin = sessionMins[s.key];
              const sMax = sessionMaxs[s.key];
              const fmt = (n?: number) =>
                typeof n === 'number' ? (s.decimals > 0 ? n.toFixed(s.decimals) : String(Math.round(n))) : '-';

              return (
                <tr key={s.key}>
                  <td className="tabular" style={{ color: '#94a3b8' }}>{s.pid}</td>
                  <td style={{ fontWeight: 600 }}>{s.title}</td>
                  <td className="tabular" dir="ltr" style={{ textAlign: 'right', fontWeight: 700, color: isOut ? '#fbbf24' : '#ffffff' }}>
                    {fmt(val)} <span style={{ fontSize: '11px', color: '#94a3b8' }}>{s.unit}</span>
                  </td>
                  <td style={{ width: '150px' }}>
                    <div className="bar-track">
                      <div
                        className="bar-fill"
                        style={{
                          width: pct.toFixed(1) + '%',
                          backgroundColor: isOut ? '#f59e0b' : '#f97316',
                        }}
                      />
                    </div>
                  </td>
                  <td className="tabular" style={{ color: '#94a3b8' }}>{fmt(sMin)}</td>
                  <td className="tabular" style={{ color: '#94a3b8' }}>{fmt(sMax)}</td>
                  <td>
                    <span className={isOut ? 'status-label status-warn' : 'status-label status-ok'}>
                      {isOut ? 'خارج محدوده' : 'عادی'}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
