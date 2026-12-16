import { useState } from 'react';
import { BatteryCharging, Droplets, Home, ShieldCheck } from 'lucide-react';
import { computeBlackoutReadiness } from '../utils/winterMath.js';

export default function ReadinessCalculator({ outdoorTempC = -15 }) {
  const [householdSize, setHouseholdSize] = useState(3);
  const [insulationGrade, setInsulationGrade] = useState('standard');
  const [batteryWh, setBatteryWh] = useState(500);
  const [indoorStartC, setIndoorStartC] = useState(19);

  const plan = computeBlackoutReadiness({
    householdSize,
    indoorStartC,
    outdoorC: outdoorTempC,
    insulationGrade,
    batteryWh,
  });

  const minC = Math.min(outdoorTempC, ...plan.curve.map((c) => c.tempC), 0);
  const maxC = Math.max(indoorStartC, 22);
  const span = Math.max(10, maxC - minC);

  const curvePts = plan.curve
    .map((pt, i) => {
      const x = (i / (plan.curve.length - 1)) * 280;
      const y = 70 - ((pt.tempC - minC) / span) * 56;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <section className="glass-panel readiness-panel" aria-label="72-Hour Blackout Readiness Calculator">
      <div className="panel-header">
        <div>
          <span className="eyebrow">COLD-SOAK &amp; POWER LOSS PLANNER</span>
          <h2>72-Hour Blizzard Readiness</h2>
        </div>
        <span className={`badge ${plan.riskFlag === 'RAPID_COOLING' ? 'badge-warn' : 'badge-ok'}`}>
          {plan.hoursTo10C !== null ? `Drops to 10°C in ~${plan.hoursTo10C}h` : 'Holds >10°C past 24h'}
        </span>
      </div>

      <div className="readiness-grid">
        <div className="sliders-col">
          <label className="range-field">
            <span>
              Household Size: <strong>{householdSize} people</strong>
            </span>
            <input
              type="range"
              min="1"
              max="8"
              value={householdSize}
              onChange={(e) => setHouseholdSize(Number(e.target.value))}
            />
          </label>

          <label className="range-field">
            <span>
              Backup Battery: <strong>{batteryWh} Wh</strong>
            </span>
            <input
              type="range"
              min="100"
              max="2000"
              step="100"
              value={batteryWh}
              onChange={(e) => setBatteryWh(Number(e.target.value))}
            />
          </label>

          <label className="range-field">
            <span>
              Starting Indoor Temp: <strong>{indoorStartC}°C</strong>
            </span>
            <input
              type="range"
              min="12"
              max="24"
              value={indoorStartC}
              onChange={(e) => setIndoorStartC(Number(e.target.value))}
            />
          </label>

          <div className="insulation-tabs" role="group" aria-label="Home insulation grade">
            {[
              { id: 'drafty', label: 'Drafty / Older' },
              { id: 'standard', label: 'Standard' },
              { id: 'tight', label: 'Well-Insulated' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                className={`pill-btn ${insulationGrade === opt.id ? 'active' : ''}`}
                onClick={() => setInsulationGrade(opt.id)}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="outputs-col">
          <div className="supply-cards">
            <div className="supply-card">
              <Droplets size={16} />
              <strong>{plan.waterLiters72h} L</strong>
              <span>Potable Water (72h)</span>
            </div>
            <div className="supply-card">
              <BatteryCharging size={16} />
              <strong>~{plan.batteryHours} hrs</strong>
              <span>Comms &amp; LED Runtime</span>
            </div>
            <div className="supply-card">
              <Home size={16} />
              <strong>{plan.thermalBlankets}</strong>
              <span>Thermal / Wool Blankets</span>
            </div>
            <div className="supply-card">
              <ShieldCheck size={16} />
              <strong>{(plan.calories72h / 1000).toFixed(1)}k</strong>
              <span>No-Cook kcal (72h)</span>
            </div>
          </div>

          <div className="spark-box">
            <div className="spark-head">
              <span>24H INDOOR THERMAL DECAY (OUTDOOR {outdoorTempC}°C)</span>
              <span>{plan.curve[plan.curve.length - 1].tempC}°C @ 24h</span>
            </div>
            <svg viewBox="0 0 280 78" className="spark-svg" aria-hidden="true">
              <polyline fill="none" stroke="#EE431B" strokeWidth="2.8" points={curvePts} />
            </svg>
          </div>

          <div className="co-warning">
            <strong>Carbon Monoxide Rule:</strong> Never run portable generators, camp stoves, or grills inside garages
            or within 6m of windows. Keep snow clear of furnace &amp; dryer exhaust vents.
          </div>
        </div>
      </div>
    </section>
  );
}
