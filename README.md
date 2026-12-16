# Frostline — Winter Emergency Command & Survival Atlas

Built for **Hackstead: Winterfest** (Theme: *Winter Emergency Services*).

## What it does
Frostline helps individuals, families, and local responders prepare for and react to winter storms and blackouts:
- **Live Storm & Wind-Chill Telemetry:** Pulls real-time temperature, wind gusts, snowfall, and surface pressure from Open-Meteo (plus active NWS alerts for US coordinates), then computes NWS wind chill, frostbite exposure windows, and black-ice road risk.
- **Tactical Sector & Warming-Center Board:** Lets users pin local black-ice hazards, downed power lines, stranded motorists, or warming centers onto a persistent `localStorage` grid, mark them cleared, and export an Incident JSON brief.
- **72-Hour Blackout Readiness Planner:** Models indoor temperature decay over 24 hours based on home insulation grade and outdoor temperature, plus water, calorie, thermal blanket, and battery runtime targets.
- **Offline SOS Acoustic Beacon & Triage:** Uses Web Audio API to emit a 2.8kHz Morse SOS whistle (`... --- ...`), high-contrast whiteout strobe mode, and quick DO / DO NOT triage cards for hypothermia and frostbite.

## Tech Stack & Credits
- React 19 + Vite 6 + Lucide React (`lucide-react`)
- Live atmospheric data: Open-Meteo Forecast & Geocoding APIs + National Weather Service (NWS) Alerts API
- Fonts: Google Fonts (`Syne`, `Inter`, `JetBrains Mono`)

## Local Setup & Tests
```bash
npm install
npm test
npm run dev
npm run build
```
