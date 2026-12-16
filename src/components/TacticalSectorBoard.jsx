import { useState } from 'react';
import { CheckCircle2, Download, Flame, MapPin, Plus, ShieldAlert, ZapOff } from 'lucide-react';
import { formatIncidentBrief } from '../utils/winterMath.js';

const TYPE_META = {
  WARMING_CENTER: { label: 'Warming Center', color: '#34d399', icon: Flame },
  ROAD_ICE: { label: 'Black Ice / Closure', color: '#38bdf8', icon: ShieldAlert },
  POWER_LINE: { label: 'Power Outage / Wire', color: '#f59e0b', icon: ZapOff },
  STRANDED: { label: 'Stranded Motorist', color: '#ef4444', icon: MapPin },
};

export default function TacticalSectorBoard({ locationName, telemetry, incidents, onAddIncident, onToggleStatus }) {
  const [filter, setFilter] = useState('ALL');
  const [selectedId, setSelectedId] = useState(incidents[0]?.id || null);
  const [title, setTitle] = useState('');
  const [type, setType] = useState('ROAD_ICE');
  const [severity, setSeverity] = useState('HIGH');
  const [gridRef, setGridRef] = useState('C-4');
  const [notes, setNotes] = useState('');
  const [exportStatus, setExportStatus] = useState('');

  const visible = incidents.filter((item) => (filter === 'ALL' ? true : item.type === filter));
  const selected = incidents.find((i) => i.id === selectedId) || visible[0] || null;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!title.trim()) return;
    const newItem = {
      id: `loc-${Date.now()}`,
      type,
      severity,
      title: title.trim(),
      gridRef: gridRef.trim() || 'B-2',
      notes: notes.trim() || 'Reported from Frostline sector console.',
      x: 16 + Math.round(Math.random() * 68),
      y: 16 + Math.round(Math.random() * 68),
      status: 'ACTIVE',
      origin: 'USER_REPORT',
      createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    onAddIncident(newItem);
    setSelectedId(newItem.id);
    setTitle('');
    setNotes('');
  };

  const handleExportBrief = () => {
    const json = formatIncidentBrief({ locationName, telemetry, incidents });
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `frostline-brief-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setExportStatus('Brief JSON downloaded');
    setTimeout(() => setExportStatus(''), 2500);
  };

  return (
    <section className="glass-panel board-panel" aria-label="Tactical Sector & Warming Center Board">
      <div className="panel-header">
        <div>
          <span className="eyebrow">SECTOR DISPATCH // LOCAL STORAGE PERSISTENT</span>
          <h2>Winter Hazard &amp; Warming-Center Grid</h2>
        </div>
        <button type="button" className="btn-outline" onClick={handleExportBrief}>
          <Download size={14} /> {exportStatus || 'Export Responder Brief'}
        </button>
      </div>

      <div className="filter-pills" role="tablist" aria-label="Filter incident type">
        {['ALL', 'WARMING_CENTER', 'ROAD_ICE', 'POWER_LINE', 'STRANDED'].map((key) => (
          <button
            key={key}
            type="button"
            className={`pill-btn ${filter === key ? 'active' : ''}`}
            onClick={() => setFilter(key)}
          >
            {key === 'ALL' ? `All (${incidents.length})` : TYPE_META[key].label}
          </button>
        ))}
      </div>

      <div className="board-split">
        <div className="tactical-grid-map" role="region" aria-label="Interactive Sector Coordinates">
          <div className="grid-crosshair" aria-hidden="true" />
          <div className="grid-axis-x" aria-hidden="true">
            <span>A</span><span>B</span><span>C</span><span>D</span><span>E</span>
          </div>
          {visible.map((pin) => {
            const meta = TYPE_META[pin.type] || TYPE_META.ROAD_ICE;
            const Icon = meta.icon;
            const isSelected = selected?.id === pin.id;
            return (
              <button
                key={pin.id}
                type="button"
                className={`map-pin ${isSelected ? 'selected' : ''} ${pin.status === 'CLEARED' ? 'cleared' : ''}`}
                style={{ left: `${pin.x}%`, top: `${pin.y}%`, '--pin-color': meta.color }}
                onClick={() => setSelectedId(pin.id)}
                title={`${pin.title} (${pin.gridRef})`}
              >
                <Icon size={13} />
                <span>{pin.gridRef}</span>
              </button>
            );
          })}
          {selected && (
            <div className="map-inspector">
              <div className="inspector-top">
                <span className={`badge ${selected.origin === 'DRILL_SAMPLE' ? 'badge-drill' : 'badge-user'}`}>
                  {selected.origin === 'DRILL_SAMPLE' ? 'DRILL SAMPLE' : 'LOCAL REPORT'}
                </span>
                <span className="inspector-grid">GRID {selected.gridRef}</span>
              </div>
              <strong>{selected.title}</strong>
              <p>{selected.notes}</p>
              <button type="button" className="btn-tiny" onClick={() => onToggleStatus(selected.id)}>
                <CheckCircle2 size={13} />
                {selected.status === 'CLEARED' ? 'Re-open Incident' : 'Mark Cleared / Verified'}
              </button>
            </div>
          )}
        </div>

        <form className="incident-form" onSubmit={handleSubmit}>
          <h3>Log Local Hazard or Shelter</h3>
          <label>
            Incident / Shelter Title
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Oak St overpass black ice / Civic Library shelter"
              required
            />
          </label>
          <div className="form-row-2">
            <label>
              Category
              <select value={type} onChange={(e) => setType(e.target.value)}>
                <option value="ROAD_ICE">Black Ice / Closure</option>
                <option value="WARMING_CENTER">Warming Center</option>
                <option value="POWER_LINE">Power Outage / Wire</option>
                <option value="STRANDED">Stranded Motorist</option>
              </select>
            </label>
            <label>
              Grid Ref
              <input
                type="text"
                value={gridRef}
                onChange={(e) => setGridRef(e.target.value)}
                maxLength={8}
                placeholder="C-4"
              />
            </label>
          </div>
          <label>
            Severity
            <select value={severity} onChange={(e) => setSeverity(e.target.value)}>
              <option value="HIGH">High / Immediate</option>
              <option value="CRITICAL">Critical / Life Safety</option>
              <option value="LOW">Info / Shelter Open</option>
            </select>
          </label>
          <label>
            Field Notes
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Access route, capacity, hazards nearby..."
            />
          </label>
          <button type="submit" className="btn-primary">
            <Plus size={15} /> Pin to Sector Board
          </button>
        </form>
      </div>
    </section>
  );
}
