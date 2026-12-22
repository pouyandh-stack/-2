import React, { useMemo, useState } from 'react';
import { ScanLine, Search, Trash2 } from 'lucide-react';
import { DTC_DATABASE } from '../data/obdData';
import { ActiveDtc } from '../types';

interface DtcTabProps {
  activeDtcs: ActiveDtc[];
  isScanning: boolean;
  scanProgress: number;
  lastScanTime: string | null;
  faultTestActive: boolean;
  onStartScan: () => void;
  onToggleFaultTest: () => void;
  onClearDtcs: () => void;
  onInjectCode: (code: string) => void;
}

export const DtcTab: React.FC<DtcTabProps> = ({
  activeDtcs,
  isScanning,
  scanProgress,
  lastScanTime,
  faultTestActive,
  onStartScan,
  onToggleFaultTest,
  onClearDtcs,
  onInjectCode,
}) => {
  const [query, setQuery] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);

  const filteredDb = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return DTC_DATABASE;
    return DTC_DATABASE.filter(
      (d) =>
        d.code.toLowerCase().indexOf(q) !== -1 ||
        d.title.toLowerCase().indexOf(q) !== -1 ||
        d.description.toLowerCase().indexOf(q) !== -1
    );
  }, [query]);

  const handleClearClick = () => {
    if (!confirmClear) {
      setConfirmClear(true);
      window.setTimeout(() => setConfirmClear(false), 4000);
      return;
    }
    setConfirmClear(false);
    onClearDtcs();
  };

  return (
    <div>
      <div className="panel">
        <div className="panel-header">
          <div>
            <h2 className="panel-title">اسکن و عیب‌یابی کدهای خطا (DTC)</h2>
            <p className="panel-sub">
              {lastScanTime
                ? 'آخرین اسکن انجام‌شده: ' + lastScanTime
                : 'برای خواندن حافظه خطای ECU دکمه اسکن را بزنید.'}
            </p>
          </div>

          <div className="toolbar-group">
            <button
              type="button"
              className="ctrl-btn primary"
              onClick={onStartScan}
              disabled={isScanning}
            >
              <span className="btn-icon"><ScanLine size={15} /></span>
              <span>{isScanning ? 'در حال اسکن ' + scanProgress + '%' : 'اسکن کامل ECU'}</span>
            </button>

            <button
              type="button"
              className={'ctrl-btn fault-test' + (faultTestActive ? ' active' : '')}
              onClick={onToggleFaultTest}
            >
              تست خطای P0301
            </button>

            {activeDtcs.length > 0 && (
              <button
                type="button"
                className={'ctrl-btn' + (confirmClear ? ' danger' : '')}
                onClick={handleClearClick}
              >
                <span className="btn-icon"><Trash2 size={15} /></span>
                <span>{confirmClear ? 'تایید پاکسازی خطاها' : 'پاک کردن خطاها'}</span>
              </button>
            )}
          </div>
        </div>

        {isScanning && (
          <div style={{ marginBottom: '12px' }}>
            <div className="bar-track" style={{ height: '10px' }}>
              <div
                className="bar-fill"
                style={{ width: scanProgress + '%', backgroundColor: '#f97316' }}
              />
            </div>
            <p className="panel-sub" style={{ marginTop: '6px' }}>
              در حال بررسی ماژول‌های موتور، جرقه‌زنی، سوخت و سنسورهای اکسیژن...
            </p>
          </div>
        )}

        {activeDtcs.length === 0 ? (
          <div className="empty-state">
            <div className="status-ok" style={{ fontSize: '16px', fontWeight: 700, marginBottom: '6px' }}>
              هیچ کد خطای فعالی ثبت نشده است
            </div>
            <p style={{ margin: 0 }}>
              وضعیت حافظه ECU پاک و عادی است. برای آزمایش نمایش هشدار می‌توانید «تست خطای P0301» را بزنید.
            </p>
          </div>
        ) : (
          <div>
            {activeDtcs.map((dtc) => (
              <div key={dtc.code} className={'dtc-item ' + dtc.severity}>
                <div className="dtc-head">
                  <div>
                    <span className="dtc-code">{dtc.code}</span>
                    <span style={{ fontWeight: 700, color: '#f8fafc' }}>{dtc.title}</span>
                  </div>
                  <span className={dtc.severity === 'crit' ? 'status-label status-crit' : 'status-label status-warn'}>
                    {dtc.severity === 'crit' ? 'بحرانی' : 'هشدار'} · {dtc.detectedAt}
                  </span>
                </div>
                <p className="dtc-desc">{dtc.description}</p>
                <p className="dtc-advice">پیشنهاد: {dtc.advice}</p>
                <div style={{ fontSize: '12px', color: '#94a3b8', marginTop: '6px' }}>
                  دلایل رایج: {dtc.causes.join(' · ')}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Searchable Persian DTC Reference Library */}
      <div className="panel">
        <div className="panel-header">
          <div>
            <h3 className="panel-title">بانک ترجمه فارسی کدهای خطای OBD2</h3>
            <p className="panel-sub">جستجو بر اساس کد خطا (مثلاً P0301) یا نام قطعه</p>
          </div>
          <div style={{ width: '260px', maxWidth: '100%', position: 'relative' }}>
            <input
              type="text"
              className="text-input"
              placeholder="جستجوی کد خطا..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="جستجوی کد خطا"
            />
          </div>
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>کد</th>
                <th>عنوان خطا</th>
                <th>شدت</th>
                <th>راهنما</th>
                <th>آزمایش</th>
              </tr>
            </thead>
            <tbody>
              {filteredDb.length === 0 ? (
                <tr>
                  <td colSpan={5} style={{ textAlign: 'center', padding: '18px', color: '#94a3b8' }}>
                    <Search size={14} style={{ verticalAlign: 'middle', marginLeft: '6px' }} />
                    کد خطایی با این عبارت پیدا نشد.
                  </td>
                </tr>
              ) : (
                filteredDb.map((d) => (
                  <tr key={d.code}>
                    <td className="tabular" style={{ fontWeight: 700, color: '#ffffff' }}>{d.code}</td>
                    <td>{d.title}</td>
                    <td>
                      <span className={d.severity === 'crit' ? 'status-label status-crit' : 'status-label status-warn'}>
                        {d.severity === 'crit' ? 'بحرانی' : 'هشدار'}
                      </span>
                    </td>
                    <td style={{ color: '#94a3b8', fontSize: '12px' }}>{d.advice}</td>
                    <td>
                      <button
                        type="button"
                        className="ctrl-btn"
                        style={{ minHeight: '30px', padding: '3px 10px', margin: 0, fontSize: '12px' }}
                        onClick={() => onInjectCode(d.code)}
                      >
                        تست
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
