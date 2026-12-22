import React from 'react';
import {
  Maximize2,
  Minimize2,
  Pause,
  Play,
  ScanLine,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { MODE_LABELS } from '../data/obdData';
import {
  ActiveDtc,
  AlertThresholds,
  DrivingMode,
  TelemetryData,
} from '../types';
import { AnalogGauge } from './AnalogGauge';
import { DigitalGauge } from './DigitalGauge';

interface DashboardTabProps {
  telemetry: TelemetryData;
  sessionMins: Partial<Record<keyof TelemetryData, number>>;
  sessionMaxs: Partial<Record<keyof TelemetryData, number>>;
  mode: DrivingMode;
  onModeChange: (m: DrivingMode) => void;
  isRecording: boolean;
  recordingSec: number;
  recordingDistanceKm: number;
  onToggleRecord: () => void;
  isPaused: boolean;
  onTogglePause: () => void;
  onQuickScan: () => void;
  voiceEnabled: boolean;
  onToggleVoice: () => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  faultTestActive: boolean;
  onToggleFaultTest: () => void;
  activeDtcs: ActiveDtc[];
  thresholds: AlertThresholds;
  onOpenDtcTab: () => void;
}

function formatDuration(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return (m < 10 ? '0' : '') + m + ':' + (rem < 10 ? '0' : '') + rem;
}

export const DashboardTab: React.FC<DashboardTabProps> = ({
  telemetry,
  sessionMins,
  sessionMaxs,
  mode,
  onModeChange,
  isRecording,
  recordingSec,
  recordingDistanceKm,
  onToggleRecord,
  isPaused,
  onTogglePause,
  onQuickScan,
  voiceEnabled,
  onToggleVoice,
  isFullscreen,
  onToggleFullscreen,
  faultTestActive,
  onToggleFaultTest,
  activeDtcs,
  thresholds,
  onOpenDtcTab,
}) => {
  const runtimeMin = Math.floor(telemetry.runtimeSec / 60);

  return (
    <div>
      {activeDtcs.length > 0 && (
        <div className="alert-banner" role="alert">
          <span className="alert-banner-text">
            {activeDtcs.length} کد خطای فعال شناسایی شد: {activeDtcs[0].code} — {activeDtcs[0].title}
          </span>
          <button type="button" className="alert-banner-btn" onClick={onOpenDtcTab}>
            مشاهده و بررسی خطا
          </button>
        </div>
      )}

      {/* Control Toolbar (matching screenshot structure) */}
      <div className="toolbar-panel">
        <div className="toolbar-row">
          <div className="toolbar-group">
            <button
              type="button"
              className={'ctrl-btn' + (isRecording ? ' recording' : '')}
              onClick={onToggleRecord}
            >
              <span className={'rec-dot' + (isRecording ? ' active' : '')} />
              <span>{isRecording ? 'در حال ضبط ' + formatDuration(recordingSec) : 'ضبط سفر'}</span>
            </button>

            <button
              type="button"
              className={'ctrl-btn' + (isPaused ? ' paused' : '')}
              onClick={onTogglePause}
            >
              <span className="btn-icon">
                {isPaused ? <Play size={15} /> : <Pause size={15} />}
              </span>
              <span>{isPaused ? 'ادامه' : 'مکث'}</span>
            </button>

            <button type="button" className="ctrl-btn" onClick={onQuickScan}>
              <span className="btn-icon" style={{ color: '#f97316' }}>
                <ScanLine size={15} />
              </span>
              <span>اسکن خطا</span>
            </button>

            <button
              type="button"
              className={'ctrl-btn' + (voiceEnabled ? ' voice-on' : '')}
              onClick={onToggleVoice}
            >
              <span className="btn-icon">
                {voiceEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
              </span>
              <span>{voiceEnabled ? 'گوینده فعال' : 'گوینده خاموش'}</span>
            </button>

            <button
              type="button"
              className="ctrl-btn icon-only"
              onClick={onToggleFullscreen}
              title={isFullscreen ? 'خروج از تمام‌صفحه' : 'تمام‌صفحه'}
              aria-label={isFullscreen ? 'خروج از تمام‌صفحه' : 'تمام‌صفحه'}
            >
              {isFullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
            </button>
          </div>
        </div>

        <div className="toolbar-row">
          <div className="toolbar-group">
            <div className="mode-strip" role="tablist" aria-label="حالت رانندگی">
              {MODE_LABELS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={mode === item.id}
                  className={'mode-btn' + (mode === item.id ? ' active' : '')}
                  onClick={() => onModeChange(item.id)}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              className={'ctrl-btn fault-test' + (faultTestActive ? ' active' : '')}
              onClick={onToggleFaultTest}
            >
              تست خطای P0301
            </button>
          </div>

          <div className="section-hint">
            حالت نمایش افقی · سازگار با ضبط خودرو
          </div>
        </div>
      </div>

      {/* Primary 4 Analog Gauges (exact match to screenshot row!) */}
      <div className="gauge-grid">
        <div className="gauge-cell">
          <AnalogGauge
            title="دور موتور"
            pid="010C"
            value={telemetry.rpm}
            unit="RPM"
            min={0}
            max={7000}
            color="#ff6a00"
            redlineFrom={5800}
            warnAbove={thresholds.maxRpm - 500}
            critAbove={thresholds.maxRpm}
            tickLabels={['0', '1', '2', '3', '4', '5', '6', '7']}
            sessionMin={sessionMins.rpm}
            sessionMax={sessionMaxs.rpm}
          />
        </div>

        <div className="gauge-cell">
          <AnalogGauge
            title="سرعت خودرو"
            pid="010D"
            value={telemetry.speed}
            unit="km/h"
            min={0}
            max={220}
            color="#10b981"
            redlineFrom={160}
            warnAbove={thresholds.maxSpeed - 10}
            critAbove={thresholds.maxSpeed}
            tickLabels={['0', '40', '80', '120', '160', '200']}
            sessionMin={sessionMins.speed}
            sessionMax={sessionMaxs.speed}
          />
        </div>

        <div className="gauge-cell">
          <AnalogGauge
            title="دمای آب موتور"
            pid="0105"
            value={telemetry.coolantTemp}
            unit="°C"
            min={30}
            max={130}
            color="#38bdf8"
            redlineFrom={108}
            warnAbove={thresholds.maxCoolant - 4}
            critAbove={thresholds.maxCoolant}
            tickLabels={['30', '60', '90', '120']}
            sessionMin={sessionMins.coolantTemp}
            sessionMax={sessionMaxs.coolantTemp}
          />
        </div>

        <div className="gauge-cell">
          <AnalogGauge
            title="ولتاژ باتری / دینام"
            pid="0142"
            value={telemetry.batteryVoltage}
            unit="V"
            min={10}
            max={16}
            color="#facc15"
            redlineFrom={15.2}
            warnBelow={thresholds.minVoltage + 0.4}
            critBelow={thresholds.minVoltage}
            decimals={1}
            tickLabels={['10', '12', '14', '16']}
            sessionMin={sessionMins.batteryVoltage}
            sessionMax={sessionMaxs.batteryVoltage}
          />
        </div>
      </div>

      {/* Secondary 4 Analog Gauges (completing the 8 analog dials!) */}
      <div className="section-label-row">
        <h2 className="section-label">آمپرهای تکمیلی موتور (۴ آمپر آنالوگ دوم)</h2>
        <span className="section-hint">برای مشاهده روی ضبط اسکرول آرام داشته باشید</span>
      </div>

      <div className="gauge-grid">
        <div className="gauge-cell">
          <AnalogGauge
            title="فشار مانیفولد (MAP)"
            pid="010B"
            value={telemetry.mapPressure}
            unit="kPa"
            min={10}
            max={120}
            color="#818cf8"
            redlineFrom={102}
            tickLabels={['10', '35', '60', '85', '120']}
            sessionMin={sessionMins.mapPressure}
            sessionMax={sessionMaxs.mapPressure}
          />
        </div>

        <div className="gauge-cell">
          <AnalogGauge
            title="دریچه گاز (TPS)"
            pid="0111"
            value={telemetry.throttle}
            unit="%"
            min={0}
            max={100}
            color="#2dd4bf"
            redlineFrom={88}
            tickLabels={['0', '25', '50', '75', '100']}
            sessionMin={sessionMins.throttle}
            sessionMax={sessionMaxs.throttle}
          />
        </div>

        <div className="gauge-cell">
          <AnalogGauge
            title="بار موتور (Load)"
            pid="0104"
            value={telemetry.engineLoad}
            unit="%"
            min={0}
            max={100}
            color="#fb923c"
            redlineFrom={85}
            tickLabels={['0', '25', '50', '75', '100']}
            sessionMin={sessionMins.engineLoad}
            sessionMax={sessionMaxs.engineLoad}
          />
        </div>

        <div className="gauge-cell">
          <AnalogGauge
            title="دمای هوای ورودی"
            pid="010F"
            value={telemetry.intakeTemp}
            unit="°C"
            min={0}
            max={80}
            color="#60a5fa"
            redlineFrom={62}
            tickLabels={['0', '20', '40', '60', '80']}
            sessionMin={sessionMins.intakeTemp}
            sessionMax={sessionMaxs.intakeTemp}
          />
        </div>
      </div>

      {/* 4 Digital Gauges Row */}
      <div className="section-label-row">
        <h2 className="section-label">نمایشگرهای دیجیتال (۴ درجه دیجیتال)</h2>
        <span className="section-hint">مقادیر لحظه‌ای و محاسبه‌شده</span>
      </div>

      <div className="gauge-grid">
        <div className="digital-cell">
          <DigitalGauge
            title="مصرف لحظه‌ای سوخت"
            pid="CALC"
            value={telemetry.fuelRate.toFixed(1)}
            unit={telemetry.speed > 6 ? 'L/100km' : 'L/h'}
            percent={(telemetry.fuelRate / 22) * 100}
            accent="#f97316"
            footLeft="میانگین اقتصادی"
            footRight="6.5 – 8.5"
          />
        </div>

        <div className="digital-cell">
          <DigitalGauge
            title="مقدار سوخت باک"
            pid="012F"
            value={String(Math.round(telemetry.fuelLevel))}
            unit="%"
            percent={telemetry.fuelLevel}
            accent={telemetry.fuelLevel < 18 ? '#ef4444' : '#10b981'}
            footLeft={telemetry.fuelLevel < 18 ? 'هشدار کمبود سوخت' : 'سطح سوخت مناسب'}
            footRight={Math.round(telemetry.fuelLevel * 0.5) + ' L'}
          />
        </div>

        <div className="digital-cell">
          <DigitalGauge
            title="آوانس جرقه"
            pid="010E"
            value={telemetry.timingAdvance.toFixed(1)}
            unit="°"
            percent={((telemetry.timingAdvance + 10) / 55) * 100}
            accent="#38bdf8"
            footLeft="زمان‌بندی احتراق"
            footRight="010E"
          />
        </div>

        <div className="digital-cell">
          <DigitalGauge
            title={isRecording ? 'مسافت سفر در حال ضبط' : 'مدت روشن بودن موتور'}
            pid="011F"
            value={isRecording ? recordingDistanceKm.toFixed(2) : String(runtimeMin)}
            unit={isRecording ? 'km' : 'دقیقه'}
            percent={isRecording ? Math.min(100, recordingDistanceKm * 4) : Math.min(100, (runtimeMin / 120) * 100)}
            accent="#facc15"
            footLeft={isRecording ? 'زمان: ' + formatDuration(recordingSec) : 'جریان هوا MAF'}
            footRight={telemetry.maf.toFixed(1) + ' g/s'}
          />
        </div>
      </div>
    </div>
  );
};
