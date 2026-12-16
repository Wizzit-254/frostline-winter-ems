import { computeBlackIceRisk, computeFrostbiteMinutes, computeWindChillC } from '../utils/winterMath.js';

export const PRESET_WATCHPOINTS = [
  { name: 'Minneapolis, US', lat: 44.9778, lon: -93.265, region: 'Upper Midwest' },
  { name: 'Reykjavik, IS', lat: 64.1466, lon: -21.9426, region: 'North Atlantic' },
  { name: 'Sapporo, JP', lat: 43.0618, lon: 141.3545, region: 'Hokkaido' },
  { name: 'Buffalo, US', lat: 42.8864, lon: -78.8784, region: 'Lake-Effect Belt' },
  { name: 'Tromso, NO', lat: 69.6492, lon: 18.9553, region: 'Arctic Circle' },
];

export const DRILL_SCENARIOS = {
  blizzard: {
    locationName: 'Minneapolis, US (Whiteout Drill)',
    lat: 44.9778,
    lon: -93.265,
    tempC: -21.5,
    windKmh: 58,
    gustsKmh: 84,
    snowfallCm: 4.8,
    precipMm: 3.1,
    pressureHpa: 989,
    source: 'DRILL_SIMULATION',
    hourly: [
      { time: '00:00', tempC: -18, snowfallCm: 2.1, gustsKmh: 62 },
      { time: '03:00', tempC: -20, snowfallCm: 3.8, gustsKmh: 76 },
      { time: '06:00', tempC: -22, snowfallCm: 4.8, gustsKmh: 84 },
      { time: '09:00', tempC: -24, snowfallCm: 3.2, gustsKmh: 79 },
      { time: '12:00', tempC: -21, snowfallCm: 1.9, gustsKmh: 64 },
      { time: '15:00', tempC: -19, snowfallCm: 1.1, gustsKmh: 48 },
      { time: '18:00', tempC: -23, snowfallCm: 0.6, gustsKmh: 38 },
      { time: '21:00', tempC: -26, snowfallCm: 0.2, gustsKmh: 31 },
    ],
    alerts: [
      {
        id: 'drill-blizz-1',
        event: 'Blizzard & Extreme Cold Drill',
        severity: 'Extreme',
        headline: 'Simulated whiteout drill: visibility < 0.2km, power-line icing risk.',
        source: 'DRILL_SIMULATION',
      },
    ],
  },
  icestorm: {
    locationName: 'Buffalo, US (Freezing Rain Drill)',
    lat: 42.8864,
    lon: -78.8784,
    tempC: -1.4,
    windKmh: 34,
    gustsKmh: 55,
    snowfallCm: 0.4,
    precipMm: 5.2,
    pressureHpa: 996,
    source: 'DRILL_SIMULATION',
    hourly: [
      { time: '00:00', tempC: 0.8, snowfallCm: 0.0, gustsKmh: 38 },
      { time: '03:00', tempC: -0.6, snowfallCm: 0.2, gustsKmh: 46 },
      { time: '06:00', tempC: -1.4, snowfallCm: 0.4, gustsKmh: 55 },
      { time: '09:00', tempC: -2.1, snowfallCm: 0.6, gustsKmh: 52 },
      { time: '12:00', tempC: -1.8, snowfallCm: 0.3, gustsKmh: 44 },
      { time: '15:00', tempC: -2.5, snowfallCm: 0.2, gustsKmh: 41 },
      { time: '18:00', tempC: -4.0, snowfallCm: 0.1, gustsKmh: 33 },
      { time: '21:00', tempC: -5.4, snowfallCm: 0.0, gustsKmh: 28 },
    ],
    alerts: [
      {
        id: 'drill-ice-1',
        event: 'Ice Storm & Grid Glaze Drill',
        severity: 'Severe',
        headline: 'Simulated freezing rain near -1.4C causing rapid black-ice road glaze.',
        source: 'DRILL_SIMULATION',
      },
    ],
  },
};

export function enrichTelemetry(raw) {
  const windChillC = computeWindChillC(raw.tempC, raw.windKmh);
  const frostbite = computeFrostbiteMinutes(windChillC);
  const blackIce = computeBlackIceRisk({
    tempC: raw.tempC,
    precipMm: raw.precipMm,
    snowfallCm: raw.snowfallCm,
    windKmh: raw.windKmh,
  });

  return {
    ...raw,
    windChillC,
    frostbite,
    blackIce,
  };
}

export async function searchLocations(query) {
  const trimmed = (query || '').trim();
  if (trimmed.length < 2) return [];
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(trimmed)}&count=6&language=en&format=json`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Geocoding failed (${res.status})`);
  const data = await res.json();
  return (data.results || []).map((item) => ({
    name: `${item.name}${item.country_code ? `, ${item.country_code}` : ''}`,
    lat: item.latitude,
    lon: item.longitude,
    region: item.admin1 || item.country || 'Watchpoint',
  }));
}

export async function fetchNwsAlerts(lat, lon) {
  // NWS API only covers US coordinates; skip silently for non-US coords or network blocks
  try {
    const url = `https://api.weather.gov/alerts/active?point=${lat.toFixed(4)},${lon.toFixed(4)}`;
    const res = await fetch(url, { headers: { Accept: 'application/geo+json' } });
    if (!res.ok) return [];
    const data = await res.json();
    return (data.features || []).slice(0, 4).map((f) => ({
      id: f.id,
      event: f.properties?.event || 'Weather Alert',
      severity: f.properties?.severity || 'Moderate',
      headline: f.properties?.headline || f.properties?.description?.slice(0, 140) || 'Active NWS advisory.',
      source: 'LIVE_NWS_API',
    }));
  } catch {
    return [];
  }
}

export async function fetchLiveWinterTelemetry({ name, lat, lon }) {
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
    `&current=temperature_2m,apparent_temperature,precipitation,snowfall,wind_speed_10m,wind_gusts_10m,surface_pressure` +
    `&hourly=temperature_2m,snowfall,wind_gusts_10m&forecast_days=1&timezone=auto`;

  const [weatherRes, alerts] = await Promise.all([fetch(url), fetchNwsAlerts(lat, lon)]);
  if (!weatherRes.ok) {
    throw new Error(`Open-Meteo returned ${weatherRes.status}`);
  }
  const json = await weatherRes.json();
  const c = json.current || {};
  const hourlyTimes = json.hourly?.time || [];
  const hourlyTemps = json.hourly?.temperature_2m || [];
  const hourlySnow = json.hourly?.snowfall || [];
  const hourlyGusts = json.hourly?.wind_gusts_10m || [];

  const hourly = [];
  for (let i = 0; i < hourlyTimes.length; i += 3) {
    hourly.push({
      time: hourlyTimes[i]?.slice(11, 16) || `${i}:00`,
      tempC: hourlyTemps[i] ?? 0,
      snowfallCm: hourlySnow[i] ?? 0,
      gustsKmh: hourlyGusts[i] ?? 0,
    });
  }

  return enrichTelemetry({
    locationName: name,
    lat,
    lon,
    tempC: c.temperature_2m ?? 0,
    windKmh: c.wind_speed_10m ?? 0,
    gustsKmh: c.wind_gusts_10m ?? c.wind_speed_10m ?? 0,
    snowfallCm: c.snowfall ?? 0,
    precipMm: c.precipitation ?? 0,
    pressureHpa: Math.round(c.surface_pressure ?? 1013),
    source: 'LIVE_OPEN_METEO',
    fetchedAt: new Date().toISOString(),
    hourly,
    alerts,
  });
}
