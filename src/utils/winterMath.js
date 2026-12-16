/**
 * Winter emergency telemetry math: wind chill, frostbite exposure window,
 * black-ice surface risk, and household cold-soak survival estimates.
 */

export function computeWindChillC(tempC, windKmh) {
  if (typeof tempC !== 'number' || typeof windKmh !== 'number' || Number.isNaN(tempC) || Number.isNaN(windKmh)) {
    return null;
  }
  // Standard NWS / Environment Canada wind chill formula only applies at <= 10C and > 4.8 km/h
  if (tempC > 10 || windKmh <= 4.8) {
    return Math.round(tempC * 10) / 10;
  }
  const vPow = Math.pow(windKmh, 0.16);
  const wc = 13.12 + 0.6215 * tempC - 11.37 * vPow + 0.3965 * tempC * vPow;
  return Math.round(wc * 10) / 10;
}

export function computeFrostbiteMinutes(windChillC) {
  if (windChillC === null || windChillC > -17) {
    return {
      minutes: null,
      label: 'LOW EXPOSURE RISK',
      note: 'Standard cold-weather layering recommended; no immediate frostbite window.',
    };
  }
  if (windChillC <= -48) {
    return {
      minutes: 2,
      label: '< 2 MIN EXTREME',
      note: 'Exposed skin freezes in under 2 minutes. Avoid outdoor travel.',
    };
  }
  if (windChillC <= -39) {
    return {
      minutes: 8,
      label: '5–10 MIN CRITICAL',
      note: 'High risk of rapid frostbite on cheeks, nose, and fingers.',
    };
  }
  if (windChillC <= -27) {
    return {
      minutes: 15,
      label: '10–15 MIN SEVERE',
      note: 'Cover all exposed skin; limit responder rotations outdoors.',
    };
  }
  return {
    minutes: 30,
    label: '~30 MIN WATCH',
    note: 'Frostbite possible within 30 minutes of direct wind exposure.',
  };
}

export function computeBlackIceRisk({ tempC, precipMm = 0, snowfallCm = 0, windKmh = 0 }) {
  let score = 0;

  // Freeze-thaw band (-6C to +2C) is worst for invisible black ice
  if (tempC >= -6 && tempC <= 2) {
    score += 42;
  } else if (tempC < -6 && tempC >= -18) {
    score += 26;
  } else if (tempC < -18) {
    score += 18;
  } else if (tempC > 2 && tempC <= 5) {
    score += 12;
  }

  if (precipMm > 0) {
    score += Math.min(30, Math.round(precipMm * 14));
  }
  if (snowfallCm > 0) {
    score += Math.min(28, Math.round(snowfallCm * 12));
  }
  if (windKmh >= 35) {
    score += 14; // blowing/drifting snow glaze
  } else if (windKmh >= 20) {
    score += 7;
  }

  score = Math.max(0, Math.min(100, score));

  let level = 'LOW';
  if (score >= 75) level = 'CRITICAL';
  else if (score >= 52) level = 'SEVERE';
  else if (score >= 28) level = 'WATCH';

  return { score, level };
}

export function computeBlackoutReadiness({
  householdSize = 2,
  indoorStartC = 19,
  outdoorC = -15,
  insulationGrade = 'standard',
  batteryWh = 500,
}) {
  const people = Math.max(1, Math.min(12, Number(householdSize) || 1));
  // Hourly cooling factor (rough Newton cooling constant per insulation tier)
  const kMap = {
    drafty: 0.085,
    standard: 0.048,
    tight: 0.024,
  };
  const k = kMap[insulationGrade] ?? kMap.standard;

  const curve = [];
  let hoursTo10C = null;
  for (let h = 0; h <= 24; h += 2) {
    const temp = outdoorC + (indoorStartC - outdoorC) * Math.exp(-k * h);
    const rounded = Math.round(temp * 10) / 10;
    curve.push({ hour: h, tempC: rounded });
    if (hoursTo10C === null && rounded <= 10) {
      hoursTo10C = h;
    }
  }

  // 72-hour minimums: 3.8L water/person/day, 2200 kcal/person/day, 150W-equivalent phone/radio/lamp draw
  const waterLiters72h = Math.ceil(people * 3.8 * 3);
  const calories72h = people * 2200 * 3;
  const thermalBlankets = people * 2;
  const criticalDrawWatts = 18 + people * 4; // comms + LEDs + medical/phone trickle
  const batteryHours = Math.round((Math.max(0, batteryWh) * 0.85) / criticalDrawWatts);

  return {
    curve,
    hoursTo10C,
    waterLiters72h,
    calories72h,
    thermalBlankets,
    batteryHours,
    riskFlag: hoursTo10C !== null && hoursTo10C <= 12 ? 'RAPID_COOLING' : 'MANAGEABLE',
  };
}

export function formatIncidentBrief({ locationName, telemetry, incidents }) {
  const active = incidents.filter((item) => item.status !== 'CLEARED');
  return JSON.stringify(
    {
      generatedAt: new Date().toISOString(),
      sector: locationName,
      telemetrySource: telemetry?.source || 'UNKNOWN',
      conditions: telemetry
        ? {
            tempC: telemetry.tempC,
            windChillC: telemetry.windChillC,
            windKmh: telemetry.windKmh,
            snowfallCm: telemetry.snowfallCm,
            blackIceRisk: telemetry.blackIce,
          }
        : null,
      activeIncidentCount: active.length,
      activeIncidents: active.map((i) => ({
        id: i.id,
        type: i.type,
        severity: i.severity,
        title: i.title,
        sectorGrid: i.gridRef,
        notes: i.notes,
        reportedBy: i.origin,
      })),
    },
    null,
    2,
  );
}
