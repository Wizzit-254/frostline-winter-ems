import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeWindChillC,
  computeFrostbiteMinutes,
  computeBlackIceRisk,
  computeBlackoutReadiness,
  formatIncidentBrief,
} from '../src/utils/winterMath.js';

test('computeWindChillC uses NWS formula below 10C and skips above 10C', () => {
  assert.equal(computeWindChillC(15, 30), 15);
  assert.equal(computeWindChillC(-10, 3), -10);
  const wc = computeWindChillC(-15, 40);
  assert.ok(wc < -24 && wc > -28, `expected ~-26.2C, got ${wc}`);
});

test('computeFrostbiteMinutes escalates severity accurately', () => {
  assert.equal(computeFrostbiteMinutes(-5).minutes, null);
  assert.equal(computeFrostbiteMinutes(-20).minutes, 30);
  assert.equal(computeFrostbiteMinutes(-32).minutes, 15);
  assert.equal(computeFrostbiteMinutes(-42).minutes, 8);
  assert.equal(computeFrostbiteMinutes(-50).minutes, 2);
});

test('computeBlackIceRisk flags freeze-thaw wet roads as high risk', () => {
  const ice = computeBlackIceRisk({ tempC: -1, precipMm: 2.5, snowfallCm: 0.5, windKmh: 25 });
  assert.ok(ice.score >= 75);
  assert.equal(ice.level, 'CRITICAL');

  const dryWarm = computeBlackIceRisk({ tempC: 12, precipMm: 0, snowfallCm: 0, windKmh: 5 });
  assert.equal(dryWarm.level, 'LOW');
});

test('computeBlackoutReadiness calculates 72h water, calories, and cooling drop', () => {
  const plan = computeBlackoutReadiness({
    householdSize: 3,
    indoorStartC: 20,
    outdoorC: -18,
    insulationGrade: 'drafty',
    batteryWh: 600,
  });
  assert.equal(plan.waterLiters72h, 35); // ceil(3 * 3.8 * 3) = 35
  assert.equal(plan.calories72h, 19800);
  assert.equal(plan.thermalBlankets, 6);
  assert.ok(plan.hoursTo10C !== null && plan.hoursTo10C <= 12);
  assert.equal(plan.riskFlag, 'RAPID_COOLING');
});

test('formatIncidentBrief excludes CLEARED incidents', () => {
  const json = formatIncidentBrief({
    locationName: 'Minneapolis, US',
    telemetry: { tempC: -12, windChillC: -20, windKmh: 28, snowfallCm: 1.2, blackIce: { score: 45, level: 'WATCH' }, source: 'LIVE_OPEN_METEO' },
    incidents: [
      { id: '1', type: 'ROAD_ICE', severity: 'HIGH', title: 'Bridge glaze', gridRef: 'B4', notes: 'I-94 ramp', origin: 'LOCAL', status: 'ACTIVE' },
      { id: '2', type: 'POWER_LINE', severity: 'MED', title: 'Cleared branch', gridRef: 'A1', notes: 'Done', origin: 'LOCAL', status: 'CLEARED' },
    ],
  });
  const parsed = JSON.parse(json);
  assert.equal(parsed.activeIncidentCount, 1);
  assert.equal(parsed.activeIncidents[0].id, '1');
});
