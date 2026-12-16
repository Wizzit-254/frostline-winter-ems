import { useEffect, useRef, useState } from 'react';
import { HeartPulse, Radio, Volume2, VolumeX } from 'lucide-react';

const TRIAGE_ITEMS = [
  {
    id: 'mild-hypo',
    title: 'Mild Hypothermia (32–35°C)',
    signs: 'Vigorous shivering, slurred speech, clumsy fingers, cold pale skin.',
    doSteps: 'Move to shelter, swap wet layers for dry wool/fleece, warm core (chest/neck) slowly, warm sweet drinks if alert.',
    dontSteps: 'Do NOT give alcohol/caffeine or rub frozen limbs aggressively.',
  },
  {
    id: 'severe-hypo',
    title: 'Severe Hypothermia (<32°C)',
    signs: 'Shivering stops, confusion/drowsiness, slow shallow breathing, stiff muscles.',
    doSteps: 'Call emergency services immediately. Keep person horizontal & gentle; insulate from ground; handle with extreme care.',
    dontSteps: 'Do NOT put in a hot bath or force fluids if semi-conscious (afterdrop risk).',
  },
  {
    id: 'frostbite',
    title: 'Frostbite (Fingers, Toes, Ears, Nose)',
    signs: 'Numbness, waxy white or grayish-yellow skin, hard/frozen tissue feel.',
    doSteps: 'Protect from refreezing. Only thaw in warm water (37–39°C) once you are sure it will NOT refreeze.',
    dontSteps: 'Do NOT use direct stove/fire heat or rub with snow.',
  },
];

// Standard Morse SOS timings in ms: dot=160, dash=480, gap=160
const SOS_PATTERN = [160, 160, 160, 160, 160, 320, 480, 160, 480, 160, 480, 320, 160, 160, 160, 160, 160, 900];

export default function EmergencyBeacon({ whiteoutMode, onToggleWhiteout }) {
  const [beaconOn, setBeaconOn] = useState(false);
  const [activeTriage, setActiveTriage] = useState(TRIAGE_ITEMS[0].id);
  const timerRef = useRef(null);
  const audioCtxRef = useRef(null);

  useEffect(() => {
    if (!beaconOn) {
      if (timerRef.current) clearTimeout(timerRef.current);
      if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
        audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
      return;
    }

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    audioCtxRef.current = ctx;

    let step = 0;
    let cancelled = false;

    const playNext = () => {
      if (cancelled) return;
      const durationMs = SOS_PATTERN[step % SOS_PATTERN.length];
      const isTone = step % 2 === 0;

      if (isTone) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.value = 2800; // high-carry whistle pitch
        gain.gain.setValueAtTime(0.001, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.18, ctx.currentTime + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + durationMs / 1000);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + durationMs / 1000 + 0.02);
      }

      step += 1;
      timerRef.current = setTimeout(playNext, durationMs);
    };

    playNext();

    return () => {
      cancelled = true;
      if (timerRef.current) clearTimeout(timerRef.current);
      if (ctx.state !== 'closed') ctx.close().catch(() => {});
    };
  }, [beaconOn]);

  const currentGuide = TRIAGE_ITEMS.find((t) => t.id === activeTriage) || TRIAGE_ITEMS[0];

  return (
    <section className="glass-panel beacon-panel" aria-label="SOS Acoustic Beacon and Cold-Injury Triage">
      <div className="panel-header">
        <div>
          <span className="eyebrow">STRANDED &amp; OFFLINE SURVIVAL</span>
          <h2>SOS Beacon &amp; Cold-Injury Triage</h2>
        </div>
      </div>

      <div className="beacon-controls">
        <button
          type="button"
          className={`btn-sos ${beaconOn ? 'active' : ''}`}
          onClick={() => setBeaconOn((prev) => !prev)}
        >
          {beaconOn ? <VolumeX size={17} /> : <Volume2 size={17} />}
          {beaconOn ? 'Stop 2.8kHz SOS Whistle' : 'Sound 2.8kHz SOS Beacon'}
        </button>

        <button
          type="button"
          className={`btn-outline ${whiteoutMode ? 'active-contrast' : ''}`}
          onClick={onToggleWhiteout}
        >
          <Radio size={15} />
          {whiteoutMode ? 'Exit High-Vis Strobe Mode' : 'High-Vis Whiteout Contrast'}
        </button>
      </div>

      <div className="triage-tabs" role="tablist" aria-label="Cold injury protocols">
        {TRIAGE_ITEMS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`pill-btn ${activeTriage === item.id ? 'active' : ''}`}
            onClick={() => setActiveTriage(item.id)}
          >
            <HeartPulse size={13} /> {item.title.split(' (')[0]}
          </button>
        ))}
      </div>

      <div className="triage-card">
        <h3>{currentGuide.title}</h3>
        <p className="triage-signs">
          <strong>Watch for:</strong> {currentGuide.signs}
        </p>
        <div className="triage-split">
          <div className="triage-do">
            <span>DO</span>
            <p>{currentGuide.doSteps}</p>
          </div>
          <div className="triage-dont">
            <span>DO NOT</span>
            <p>{currentGuide.dontSteps}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
