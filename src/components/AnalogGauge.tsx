import React from 'react';

interface AnalogGaugeProps {
  title: string;
  pid: string;
  value: number;
  unit: string;
  min: number;
  max: number;
  color: string;
  redlineFrom?: number;
  warnAbove?: number;
  warnBelow?: number;
  critAbove?: number;
  critBelow?: number;
  decimals?: number;
  tickLabels: string[];
  displayDivisor?: number;
  sessionMin?: number;
  sessionMax?: number;
}

const START_DEG = 140;
const SWEEP_DEG = 260;
const CX = 100;
const CY = 96;
const R_ARC = 76;
const R_OUTER = 82;
const R_TICK_OUT = 68;
const R_TICK_MAJOR = 57;
const R_TICK_MINOR = 62;
const R_LABEL = 45;

function polarToCartesian(cx: number, cy: number, radius: number, angleDeg: number) {
  const rad = (angleDeg * Math.PI) / 180;
  return {
    x: cx + radius * Math.cos(rad),
    y: cy + radius * Math.sin(rad),
  };
}

function describeArc(cx: number, cy: number, radius: number, startAngle: number, endAngle: number): string {
  const sweep = endAngle - startAngle;
  if (sweep <= 0.1) return '';
  const start = polarToCartesian(cx, cy, radius, startAngle);
  const end = polarToCartesian(cx, cy, radius, endAngle);
  const largeArcFlag = sweep > 180 ? 1 : 0;
  return (
    'M ' +
    start.x.toFixed(2) +
    ' ' +
    start.y.toFixed(2) +
    ' A ' +
    radius +
    ' ' +
    radius +
    ' 0 ' +
    largeArcFlag +
    ' 1 ' +
    end.x.toFixed(2) +
    ' ' +
    end.y.toFixed(2)
  );
}

export const AnalogGauge: React.FC<AnalogGaugeProps> = ({
  title,
  pid,
  value,
  unit,
  min,
  max,
  color,
  redlineFrom,
  warnAbove,
  warnBelow,
  critAbove,
  critBelow,
  decimals = 0,
  tickLabels,
  sessionMin,
  sessionMax,
}) => {
  const range = Math.max(max - min, 0.001);
  const clamped = Math.max(min, Math.min(max, value));
  const pct = (clamped - min) / range;
  const activeEndDeg = START_DEG + pct * SWEEP_DEG;
  const needleRotation = -130 + pct * SWEEP_DEG;

  const isCrit =
    (typeof critAbove === 'number' && value >= critAbove) ||
    (typeof critBelow === 'number' && value <= critBelow);
  const isWarn =
    !isCrit &&
    ((typeof warnAbove === 'number' && value >= warnAbove) ||
      (typeof warnBelow === 'number' && value <= warnBelow));

  const cardClass = isCrit ? 'gauge-card crit' : isWarn ? 'gauge-card warn' : 'gauge-card';
  const strokeColor = isCrit ? '#ef4444' : color;

  const redlinePct = typeof redlineFrom === 'number' ? Math.max(0, Math.min(1, (redlineFrom - min) / range)) : null;
  const redlineStartDeg = redlinePct !== null ? START_DEG + redlinePct * SWEEP_DEG : null;

  const trackPath = describeArc(CX, CY, R_ARC, START_DEG, START_DEG + SWEEP_DEG);
  const valuePath = describeArc(CX, CY, R_ARC, START_DEG, Math.max(START_DEG + 1, activeEndDeg));
  const redlinePath =
    redlineStartDeg !== null ? describeArc(CX, CY, R_OUTER, redlineStartDeg, START_DEG + SWEEP_DEG) : '';

  const majorCount = tickLabels.length > 1 ? tickLabels.length - 1 : 4;
  const totalMinor = majorCount * 4;
  const ticks: React.ReactNode[] = [];

  for (let i = 0; i <= totalMinor; i++) {
    const isMajor = i % 4 === 0;
    const tPct = i / totalMinor;
    const deg = START_DEG + tPct * SWEEP_DEG;
    const p1 = polarToCartesian(CX, CY, R_TICK_OUT, deg);
    const p2 = polarToCartesian(CX, CY, isMajor ? R_TICK_MAJOR : R_TICK_MINOR, deg);
    const isRed = redlinePct !== null && tPct >= redlinePct;
    ticks.push(
      <line
        key={'t' + i}
        x1={p1.x.toFixed(1)}
        y1={p1.y.toFixed(1)}
        x2={p2.x.toFixed(1)}
        y2={p2.y.toFixed(1)}
        stroke={isRed ? '#ef4444' : isMajor ? '#94a3b8' : '#334155'}
        strokeWidth={isMajor ? 2 : 1}
        strokeLinecap="round"
      />
    );
  }

  const labels: React.ReactNode[] = [];
  for (let i = 0; i < tickLabels.length; i++) {
    const tPct = tickLabels.length > 1 ? i / (tickLabels.length - 1) : 0;
    const deg = START_DEG + tPct * SWEEP_DEG;
    const pos = polarToCartesian(CX, CY, R_LABEL, deg);
    const isRed = redlinePct !== null && tPct >= redlinePct;
    labels.push(
      <text
        key={'l' + i}
        x={pos.x.toFixed(1)}
        y={(pos.y + 3.5).toFixed(1)}
        textAnchor="middle"
        fill={isRed ? '#f87171' : '#cbd5e1'}
        fontSize="10.5"
        fontFamily="Consolas, Menlo, Arial, sans-serif"
      >
        {tickLabels[i]}
      </text>
    );
  }

  const formattedVal = decimals > 0 ? value.toFixed(decimals) : String(Math.round(value));

  return (
    <div className={cardClass}>
      <div className="gauge-header">
        <span className="gauge-title">{title}</span>
        <span className="gauge-pid">{pid}</span>
      </div>

      <div className="gauge-dial-wrap">
        <svg className="gauge-svg" viewBox="0 0 200 184" aria-label={title}>
          <circle cx={CX} cy={CY} r={R_ARC} fill="#0a111a" stroke="#182332" strokeWidth="1.5" />
          <path
            d={trackPath}
            fill="none"
            stroke="#1e293b"
            strokeWidth="7"
            strokeLinecap="round"
          />
          {redlinePath && (
            <path
              d={redlinePath}
              fill="none"
              stroke="#ef4444"
              strokeWidth="3.5"
              strokeLinecap="round"
              opacity="0.85"
            />
          )}
          {valuePath && (
            <path
              d={valuePath}
              fill="none"
              stroke={strokeColor}
              strokeWidth="7"
              strokeLinecap="round"
            />
          )}
          {ticks}
          {labels}
          {/* Needle rotated around explicit SVG center (100, 96) */}
          <g transform={'rotate(' + needleRotation.toFixed(1) + ' ' + CX + ' ' + CY + ')'}>
            <line
              x1={CX}
              y1={CY + 10}
              x2={CX}
              y2={CY - 58}
              stroke={isCrit ? '#ef4444' : '#ff6a00'}
              strokeWidth="3.5"
              strokeLinecap="round"
            />
          </g>
          <circle cx={CX} cy={CY} r="9" fill="#16202e" stroke={strokeColor} strokeWidth="3" />
          <circle cx={CX} cy={CY} r="3" fill="#0b121b" />
        </svg>

        <div className="gauge-readout">
          <div className="gauge-value" style={{ color: isCrit ? '#f87171' : '#ffffff' }}>
            {formattedVal}
          </div>
          <div className="gauge-unit">{unit}</div>
        </div>
      </div>

      {(typeof sessionMin === 'number' || typeof sessionMax === 'number') && (
        <div className="gauge-sub-meta">
          <span className="tabular">
            حداقل: {typeof sessionMin === 'number' ? (decimals > 0 ? sessionMin.toFixed(decimals) : Math.round(sessionMin)) : '-'}
          </span>
          <span className={isCrit ? 'status-crit' : isWarn ? 'status-warn' : 'status-ok'}>
            {isCrit ? 'هشدار' : isWarn ? 'توجه' : 'عادی'}
          </span>
          <span className="tabular">
            حداکثر: {typeof sessionMax === 'number' ? (decimals > 0 ? sessionMax.toFixed(decimals) : Math.round(sessionMax)) : '-'}
          </span>
        </div>
      )}
    </div>
  );
};
