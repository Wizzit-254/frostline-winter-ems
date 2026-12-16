import { useEffect, useState } from 'react';
import { LocateFixed, RadioTower, Search, Snowflake, Zap } from 'lucide-react';
import BlizzardCanvas from './components/BlizzardCanvas.jsx';
import IsothermRadar from './components/IsothermRadar.jsx';
import TacticalSectorBoard from './components/TacticalSectorBoard.jsx';
import ReadinessCalculator from './components/ReadinessCalculator.jsx';
import EmergencyBeacon from './components/EmergencyBeacon.jsx';
import {
  DRILL_SCENARIOS,
  PRESET_WATCHPOINTS,
  enrichTelemetry,
  fetchLiveWinterTelemetry,
  searchLocations,
} from './services/weatherApi.js';

const STORAGE_KEY = 'frostline_incidents_v1';

const DEFAULT_DRILL_INCIDENTS = [
  {
    id: 'sample-1',
    type: 'WARMING_CENTER',
    severity: 'LOW',
    title: 'Northside Civic Hall Warming Hub',
    gridRef: 'B-2',
    notes: 'Backup generator online, cots & hot drinks available (sample drill entry).',
    x: 28,
    y: 30,
    status: 'ACTIVE',
    origin: 'DRILL_SAMPLE',
  },
  {
    id: 'sample-2',
    type: 'ROAD_ICE',
    severity: 'HIGH',
    title: 'River Bridge Overpass Black Ice',
    gridRef: 'D-3',
    notes: 'Heavy glaze reported near eastbound exit ramp; plows en route (sample drill).',
    x: 68,
    y: 44,
    status: 'ACTIVE',
    origin: 'DRILL_SAMPLE',
  },
  {
    id: 'sample-3',
    type: 'POWER_LINE',
    severity: 'CRITICAL',
    title: 'Feeder 4 Transformer Icing',
    gridRef: 'C-5',
    notes: 'Downed line across Pine Ave; avoid 15m perimeter (sample drill entry).',
    x: 52,
    y: 74,
    status: 'ACTIVE',
    origin: 'DRILL_SAMPLE',
  },
];

export default function App() {
  const [telemetry, setTelemetry] = useState(() => enrichTelemetry(DRILL_SCENARIOS.blizzard));
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [whiteoutMode, setWhiteoutMode] = useState(false);

  const [incidents, setIncidents] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return DEFAULT_DRILL_INCIDENTS;
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(incidents));
    } catch {
      // ignore storage quota errors
    }
  }, [incidents]);

  const loadWatchpoint = async (wp) => {
    setLoading(true);
    setErrorMsg('');
    try {
      const data = await fetchLiveWinterTelemetry(wp);
      setTelemetry(data);
    } catch (err) {
      setErrorMsg(`Live API unreachable (${err.message}). Showing local drill telemetry instead.`);
      setTelemetry(enrichTelemetry(DRILL_SCENARIOS.blizzard));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadWatchpoint(PRESET_WATCHPOINTS[0]);
  }, []);

  const handleSearch = async (e) => {
    e.preventDefault();
    if (searchQuery.trim().length < 2) return;
    setErrorMsg('');
    try {
      const matches = await searchLocations(searchQuery);
      setSearchResults(matches);
      if (matches.length === 0) {
        setErrorMsg(`No matching cities found for "${searchQuery}".`);
      }
    } catch (err) {
      setErrorMsg(`City lookup failed: ${err.message}`);
    }
  };

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) {
      setErrorMsg('Browser geolocation is unavailable here.');
      return;
    }
    setLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        loadWatchpoint({
          name: 'My Current Sector',
          lat: pos.coords.latitude,
          lon: pos.coords.longitude,
        });
      },
      () => {
        setLoading(false);
        setErrorMsg('Location permission denied — pick a watchpoint or search any city.');
      },
      { timeout: 8000 },
    );
  };

  const handleLoadDrill = (key) => {
    setErrorMsg('');
    setSearchResults([]);
    setTelemetry(enrichTelemetry(DRILL_SCENARIOS[key]));
  };

  const handleAddIncident = (item) => {
    setIncidents((prev) => [item, ...prev]);
  };

  const handleToggleStatus = (id) => {
    setIncidents((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, status: item.status === 'CLEARED' ? 'ACTIVE' : 'CLEARED' } : item,
      ),
    );
  };

  return (
    <div className={`app-shell ${whiteoutMode ? 'whiteout-mode' : ''}`}>
      <BlizzardCanvas
        windKmh={telemetry?.windKmh ?? 25}
        snowfallCm={telemetry?.snowfallCm ?? 1}
        whiteoutMode={whiteoutMode}
      />

      <header className="topbar">
        <div className="brand">
          <span className="brand-mark">
            <Snowflake size={18} />
          </span>
          <div>
            <strong>FROSTLINE</strong>
            <span>WINTER EMERGENCY COMMAND</span>
          </div>
        </div>

        <nav className="watchpoints" aria-label="Preset winter watchpoints">
          {PRESET_WATCHPOINTS.map((wp) => (
            <button
              key={wp.name}
              type="button"
              className={`wp-btn ${telemetry?.locationName === wp.name ? 'active' : ''}`}
              onClick={() => {
                setSearchResults([]);
                loadWatchpoint(wp);
              }}
            >
              {wp.name.split(',')[0]}
            </button>
          ))}
          <button
            type="button"
            className={`wp-btn drill-btn ${telemetry?.locationName?.includes('Whiteout Drill') ? 'active' : ''}`}
            onClick={() => handleLoadDrill('blizzard')}
          >
            <Zap size={12} /> Blizzard Drill
          </button>
          <button
            type="button"
            className={`wp-btn drill-btn ${telemetry?.locationName?.includes('Freezing Rain Drill') ? 'active' : ''}`}
            onClick={() => handleLoadDrill('icestorm')}
          >
            <RadioTower size={12} /> Ice Storm Drill
          </button>
        </nav>
      </header>

      <main className="main-container">
        <section className="hero-band">
          <div className="hero-copy">
            <span className="eyebrow">OPEN-METEO LIVE + NWS ALERTS + OFFLINE SURVIVAL</span>
            <h1>
              Read the storm.
              <br />
              <span>Keep people warm.</span>
            </h1>
            <p>
              Real-time wind-chill &amp; frostbite timers, black-ice risk scoring, community warming-center dispatch, and
              a 2.8kHz acoustic SOS beacon built for winter emergencies.
            </p>
          </div>

          <div className="hero-search glass-panel">
            <form onSubmit={handleSearch} className="search-row">
              <Search size={16} className="search-ico" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search any city (e.g. Anchorage, Oslo, Nairobi)..."
                aria-label="Search city for live winter telemetry"
              />
              <button type="submit" className="btn-primary">
                Scan
              </button>
              <button type="button" className="btn-outline" onClick={handleUseMyLocation} title="Use browser GPS">
                <LocateFixed size={15} />
              </button>
            </form>

            {loading && <div className="status-line">Syncing live atmospheric telemetry...</div>}
            {errorMsg && <div className="error-line">{errorMsg}</div>}

            {searchResults.length > 0 && (
              <div className="search-results" role="list">
                {searchResults.map((loc) => (
                  <button
                    key={`${loc.name}-${loc.lat}`}
                    type="button"
                    className="result-chip"
                    onClick={() => {
                      setSearchResults([]);
                      loadWatchpoint(loc);
                    }}
                  >
                    <strong>{loc.name}</strong>
                    <span>{loc.region}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </section>

        <div className="bento-grid">
          <div className="col-span-7">
            <IsothermRadar telemetry={telemetry} />
          </div>
          <div className="col-span-5">
            <EmergencyBeacon
              whiteoutMode={whiteoutMode}
              onToggleWhiteout={() => setWhiteoutMode((prev) => !prev)}
            />
          </div>
          <div className="col-span-7">
            <TacticalSectorBoard
              locationName={telemetry?.locationName || 'Unknown Sector'}
              telemetry={telemetry}
              incidents={incidents}
              onAddIncident={handleAddIncident}
              onToggleStatus={handleToggleStatus}
            />
          </div>
          <div className="col-span-5">
            <ReadinessCalculator outdoorTempC={telemetry?.tempC ?? -15} />
          </div>
        </div>
      </main>

      <footer className="site-footer">
        <span>FROSTLINE · Built for Hackstead: Winterfest (Winter Emergency Services)</span>
        <span>Live weather via Open-Meteo &amp; NWS · Drill entries &amp; local pins labeled clearly</span>
      </footer>
    </div>
  );
}
