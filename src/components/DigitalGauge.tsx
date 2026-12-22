import React from 'react';

interface DigitalGaugeProps {
  title: string;
  pid: string;
  value: string;
  unit: string;
  percent: number;
  accent: string;
  footLeft: string;
  footRight: string;
}

export const DigitalGauge: React.FC<DigitalGaugeProps> = ({
  title,
  pid,
  value,
  unit,
  percent,
  accent,
  footLeft,
  footRight,
}) => {
  const safePct = Math.max(0, Math.min(100, percent));

  return (
    <div className="digital-card">
      <div className="digital-top">
        <span className="digital-title">{title}</span>
        <span className="gauge-pid">{pid}</span>
      </div>
      <div className="digital-value-row">
        <span className="digital-value" style={{ color: accent }}>
          {value}
        </span>
        <span className="digital-unit">{unit}</span>
      </div>
      <div className="bar-track">
        <div
          className="bar-fill"
          style={{ width: safePct.toFixed(1) + '%', backgroundColor: accent }}
        />
      </div>
      <div className="digital-foot">
        <span>{footLeft}</span>
        <span className="tabular">{footRight}</span>
      </div>
    </div>
  );
};
