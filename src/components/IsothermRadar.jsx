import { AlertTriangle, Compass, Snowflake, ThermometerSnowflake, Wind } from 'lucide-react';

/**
 * Custom SVG Isotherm & Wind-Chill Horizon dial + 24h thermal profile.
 */
export default function IsothermRadar({ telemetry }) {
  if (!telemetry) return null;

  const wc = telemetry.windChillC ?? telemetry.tempC;
  // Map wind chill from +5C (0%) to -50C (100%) around the 260-degree arc
  const clamped = Math.max(-50, Math.min(5, wc));
  const severityPct = Math.round(((5 - clamped) / 55) * 100);
  const arcLen = 282.7; // circumference * (260 / 360) for r=62
  const dashOffset = arcLen - (arcLen * severityPct) / 100;

  const accentColor =
    wc <= -35 ? '#ef4444' : wc <= -20 ? '#f59e0b' : wc <= -5 ? '#38bdf8' : '#34d399';

  const hourly = telemetry.hourly || [];
  const minT = hourly.length ? Math.min(...hourly.map((h) => h.tempC), -10) : -20;
  const maxT = hourly.length ? Math.max(...hourly.map((h) => h.tempC), 2) : 2;
  const spanT = Math.max(4, maxT - minT);

  const sparkPoints = hourly
    .map((pt, idx) => {
      const x = hourly.length > 1 ? (idx / (hourly.length - 1)) * 280 : 140;
      const y = 62 - ((pt.tempC - minT) / spanT) * 48;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <section className="glass-panel radar-panel" aria-label="Live Winter Threat Telemetry">
      <div className="panel-header">
        <div>
          <span className="eyebrow">
            <Compass size={13} /> SECTOR TELEMETRY //{' '}
            <strong className={telemetry.source === 'LIVE_OPEN_METEO' ? 'tag-live' : 'tag-drill'}>
              {telemetry.source === 'LIVE_OPEN_METEO' ? 'LIVE OPEN-METEO API' : 'DRILL SIMULATION'}
            </strong>
          </span>
          <h2 className="sector-title">{telemetry.locationName}</h2>
        </div>
        <div className="coords-pill">
          {telemetry.lat.toFixed(2)}°, {telemetry.lon.toFixed(2)}° · {telemetry.pressureHpa} hPa
        </div>
      </div>

      <div className="radar-grid">
        <div className="dial-wrap">
          <svg viewBox="0 0 160 140" className="isotherm-svg" role="img" aria-label={`Wind chill ${wc} degrees Celsius`}>
            <defs>
              <linearGradient id="frostArc" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#38bdf8" />
                <stop offset="60%" stopColor="#f59e0b" />
                <stop offset="100%" stopColor="#ef4444" />
              </linearGradient>
            </defs>
            <g transform="translate(80, 78) rotate(140)">
              <circle
                r="62"
                fill="none"
                stroke="rgba(148, 163, 184, 0.16)"
                strokeWidth="10"
                strokeDasharray={`${arcLen} 400`}
                strokeLinecap="round"
              />
              <circle
                r="62"
                fill="none"
                stroke="url(#frostArc)"
                strokeWidth="10"
                strokeDasharray={`${arcLen} 400`}
                strokeDashoffset={dashOffset}
                strokeLinecap="round"
                style={{ transition: 'stroke-dashoffset 600ms cubic-bezier(0.22, 1, 0.36, 1)' }}
              />
            </g>
            <text x="80" y="68" textAnchor="middle" className="dial-label">
              WIND CHILL
            </text>
            <text x="80" y="94" textAnchor="middle" className="dial-value" style={{ fill: accentColor }}>
              {wc}°C
            </text>
            <text x="80" y="114" textAnchor="middle" className="dial-sub">
              AIR {telemetry.tempC}°C
            </text>
          </svg>
        </div>

        <div className="metrics-stack">
          <div className="metric-card">
            <div className="metric-top">
              <ThermometerSnowflake size={15} />
              <span>FROSTBITE WINDOW</span>
            </div>
            <div className="metric-val" style={{ color: accentColor }}>
              {telemetry.frostbite.label}
            </div>
            <p className="metric-note">{telemetry.frostbite.note}</p>
          </div>

          <div className="metric-row-2">
            <div className="metric-mini">
              <span className="mini-k">
                <Wind size={13} /> WIND / GUSTS
              </span>
              <strong>
                {telemetry.windKmh} / {telemetry.gustsKmh} km/h
              </strong>
            </div>
            <div className="metric-mini">
              <span className="mini-k">
                <Snowflake size={13} /> SNOWFALL
              </span>
              <strong>{telemetry.snowfallCm} cm/h</strong>
            </div>
            <div className="metric-mini">
              <span className="mini-k">
                <AlertTriangle size={13} /> BLACK ICE
              </span>
              <strong>
                {telemetry.blackIce.level} ({telemetry.blackIce.score}/100)
              </strong>
            </div>
          </div>

          {hourly.length > 1 && (
            <div className="spark-box">
              <div className="spark-head">
                <span>24H TEMPERATURE CURVE</span>
                <span>
                  {minT}°C → {maxT}°C
                </span>
              </div>
              <svg viewBox="0 0 280 72" className="spark-svg" aria-hidden="true">
                <polyline fill="none" stroke="#38bdf8" strokeWidth="2.2" points={sparkPoints} />
              </svg>
              <div className="spark-times">
                {hourly.filter((_, i) => i % 2 === 0).map((h, i) => (
                  <span key={`${h.time}-${i}`}>{h.time}</span>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {telemetry.alerts?.length > 0 && (
        <div className="alerts-strip" role="region" aria-label="Active Weather Advisories">
          {telemetry.alerts.map((al) => (
            <div key={al.id} className="alert-chip">
              <AlertTriangle size={14} />
              <div>
                <strong>{al.event}</strong> — {al.headline}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
