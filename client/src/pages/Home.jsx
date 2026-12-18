import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Swords,
  Globe,
  Layers,
  Shuffle,
  Settings,
  Volume2,
  VolumeX,
  ChevronRight,
  Users,
  Cpu,
  Wifi,
} from 'lucide-react';
import './Home.css';

// Base sprite URLs from the official PokeAPI sprites repository
const ANIMATED_BASE =
  'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/versions/generation-v/black-white/animated';
const STATIC_BASE =
  'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon';

// Curated Kanto icons staged in our twilight arena diorama
const HERO_POKEMON = [
  {
    id: 6,
    name: 'Charizard',
    className: 'mon-charizard',
    facing: 'right',
    layer: 3,
    delay: '0s',
  },
  {
    id: 9,
    name: 'Blastoise',
    className: 'mon-blastoise',
    facing: 'left',
    layer: 3,
    delay: '-1.2s',
  },
  {
    id: 3,
    name: 'Venusaur',
    className: 'mon-venusaur',
    facing: 'right',
    layer: 2,
    delay: '-2.1s',
  },
  {
    id: 94,
    name: 'Gengar',
    className: 'mon-gengar',
    facing: 'left',
    layer: 2,
    delay: '-0.7s',
  },
  {
    id: 25,
    name: 'Pikachu',
    className: 'mon-pikachu',
    facing: 'right',
    layer: 4,
    delay: '-0.4s',
  },
  {
    id: 150,
    name: 'Mewtwo',
    className: 'mon-mewtwo',
    facing: 'left',
    layer: 1,
    delay: '-1.6s',
  },
];

const MENU_ITEMS = [
  {
    id: 'local',
    label: 'LOCAL BATTLE',
    tag: '1V1 • 2V2',
    desc: 'Pass-and-play or split keyboard showdown on the same machine.',
    icon: Swords,
    accent: '#ff4d4d',
  },
  {
    id: 'online',
    label: 'ONLINE BATTLE',
    tag: 'ROOM CODE',
    desc: 'Create or join a private arena room and challenge trainers anywhere.',
    icon: Globe,
    accent: '#38bdf8',
  },
  {
    id: 'teambuilder',
    label: 'TEAM BUILDER',
    tag: '151 KANTO',
    desc: 'Craft custom squads from all 151 Gen I Pokémon with tailored movesets.',
    icon: Layers,
    accent: '#4ade80',
  },
  {
    id: 'random',
    label: 'RANDOM BATTLE',
    tag: 'INSTANT',
    desc: 'Jump straight into the stadium with balanced, randomized Kanto teams.',
    icon: Shuffle,
    accent: '#fbbf24',
  },
  {
    id: 'settings',
    label: 'SETTINGS',
    tag: 'SYSTEM',
    desc: 'Configure audio, controls, battle speed, and display preferences.',
    icon: Settings,
    accent: '#c084fc',
  },
];

// Deterministic floating particles (embers & stadium spores)
const PARTICLES = Array.from({ length: 24 }, (_, i) => ({
  id: i,
  left: `${(i * 4.3 + (i % 5) * 3) % 100}%`,
  size: `${2 + (i % 3) * 2}px`,
  duration: `${8 + (i % 7) * 2.5}s`,
  delay: `-${(i * 1.7) % 14}s`,
  type: i % 3 === 0 ? 'ember' : 'spore',
}));

/**
 * Lightweight Web Audio synthesizer for crisp GBA-style menu SFX.
 * Zero external audio assets required.
 */
function useMenuAudio(enabled) {
  const ctxRef = useRef(null);

  const playTone = useCallback(
    (freq, endFreq, duration, type = 'square', gainPeak = 0.04) => {
      if (!enabled) return;
      try {
        if (!ctxRef.current) {
          const AudioCtx = window.AudioContext || window.webkitAudioContext;
          if (!AudioCtx) return;
          ctxRef.current = new AudioCtx();
        }
        const ctx = ctxRef.current;
        if (ctx.state === 'suspended') {
          ctx.resume();
        }
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, ctx.currentTime);
        if (endFreq) {
          osc.frequency.exponentialRampToValueAtTime(
            endFreq,
            ctx.currentTime + duration
          );
        }
        gain.gain.setValueAtTime(gainPeak, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + duration);
      } catch {
        // Ignore audio errors if blocked by browser autoplay policy
      }
    },
    [enabled]
  );

  const playMove = useCallback(() => playTone(520, 680, 0.055, 'square', 0.025), [playTone]);
  const playConfirm = useCallback(() => {
    playTone(587.33, 880, 0.09, 'square', 0.035);
    setTimeout(() => playTone(1174.66, 1174.66, 0.14, 'triangle', 0.04), 60);
  }, [playTone]);

  return { playMove, playConfirm };
}

/**
 * Sprite component with 3-tier graceful fallback:
 * 1. Animated Gen V Pixel Sprite (GIF)
 * 2. Static Pixel Sprite (PNG)
 * 3. Stylized Pixel Poké Ball SVG fallback
 */
function PokemonSprite({ id, name, facing, className, delay }) {
  const [fallbackLevel, setFallbackLevel] = useState(0);

  const handleError = () => {
    setFallbackLevel((prev) => Math.min(prev + 1, 2));
  };

  const src =
    fallbackLevel === 0
      ? `${ANIMATED_BASE}/${id}.gif`
      : `${STATIC_BASE}/${id}.png`;

  return (
    <div
      className={`sprite-wrapper ${className} ${facing === 'left' ? 'face-left' : 'face-right'}`}
      style={{ '--float-delay': delay }}
      aria-label={name}
    >
      <div className="sprite-shadow" />
      {fallbackLevel < 2 ? (
        <img
          src={src}
          alt={name}
          className="pokemon-sprite"
          onError={handleError}
          draggable="false"
        />
      ) : (
        <div className="sprite-fallback" title={name}>
          <svg viewBox="0 0 32 32" width="48" height="48">
            <circle cx="16" cy="16" r="14" fill="#ef4444" stroke="#0b0d17" strokeWidth="3" />
            <path d="M2 16 A14 14 0 0 0 30 16 Z" fill="#f8fafc" stroke="#0b0d17" strokeWidth="3" />
            <rect x="2" y="14" width="28" height="4" fill="#0b0d17" />
            <circle cx="16" cy="16" r="5" fill="#f8fafc" stroke="#0b0d17" strokeWidth="3" />
          </svg>
        </div>
      )}
    </div>
  );
}

export default function Home({ onNavigate }) {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [isEntering, setIsEntering] = useState(false);
  const [parallax, setParallax] = useState({ x: 0, y: 0 });
  const [apiStatus, setApiStatus] = useState({ online: false, count: 151 });

  const { playMove, playConfirm } = useMenuAudio(soundEnabled);
  const activeItem = MENU_ITEMS[selectedIndex];

  // Optional non-blocking ping to your Express backend
  useEffect(() => {
    let cancelled = false;
    fetch('http://localhost:5000/api/pokemon')
      .then((res) => (res.ok ? res.json() : Promise.reject()))
      .then((data) => {
        if (cancelled) return;
        const count = Array.isArray(data) ? data.length : 151;
        setApiStatus({ online: true, count });
      })
      .catch(() => {
        if (!cancelled) setApiStatus({ online: false, count: 151 });
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Trigger menu selection
  const handleSelect = useCallback(
    (index) => {
      if (isEntering) return;
      const item = MENU_ITEMS[index];
      playConfirm();
      setSelectedIndex(index);
      setIsEntering(true);

      setTimeout(() => {
        setIsEntering(false);
        if (typeof onNavigate === 'function') {
          onNavigate(item.id);
        } else {
          // Placeholder hook until router/battle screens are connected
          console.log(`[Arena] Navigating to mode: ${item.id}`);
        }
      }, 320);
    },
    [isEntering, onNavigate, playConfirm]
  );

  // Full keyboard navigation (Arrows, W/S, Enter, Space, M)
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'ArrowDown' || e.key.toLowerCase() === 's') {
        e.preventDefault();
        setSelectedIndex((prev) => {
          const next = (prev + 1) % MENU_ITEMS.length;
          playMove();
          return next;
        });
      } else if (e.key === 'ArrowUp' || e.key.toLowerCase() === 'w') {
        e.preventDefault();
        setSelectedIndex((prev) => {
          const next = (prev - 1 + MENU_ITEMS.length) % MENU_ITEMS.length;
          playMove();
          return next;
        });
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        handleSelect(selectedIndex);
      } else if (e.key.toLowerCase() === 'm') {
        setSoundEnabled((prev) => !prev);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedIndex, handleSelect, playMove]);

  // Subtle mouse parallax tracking
  const handleMouseMove = (e) => {
    const x = (e.clientX / window.innerWidth - 0.5) * 2;
    const y = (e.clientY / window.innerHeight - 0.5) * 2;
    setParallax({ x, y });
  };

  return (
    <main
      className={`arena-home ${isEntering ? 'is-transitioning' : ''}`}
      onMouseMove={handleMouseMove}
      style={{
        '--px': parallax.x,
        '--py': parallax.y,
        '--active-accent': activeItem.accent,
      }}
    >
      {/* ==================== ATMOSPHERIC PIXEL ENVIRONMENT ==================== */}
      <div className="env-sky" aria-hidden="true">
        <div className="env-stars" />
        <div className="env-moon" />
        <div className="env-clouds">
          <div className="cloud cloud-1" />
          <div className="cloud cloud-2" />
          <div className="cloud cloud-3" />
        </div>
        <div className="env-mountains-far" />
        <div className="env-mountains-near" />
        <div className="stadium-light light-left" />
        <div className="stadium-light light-right" />
        <div className="arena-horizon-glow" />
        <div className="arena-platform">
          <div className="platform-grid" />
          <div className="platform-ring" />
          <div className="platform-pokeball-center" />
        </div>
      </div>

      {/* Floating ambient particles */}
      <div className="particles-layer" aria-hidden="true">
        {PARTICLES.map((p) => (
          <span
            key={p.id}
            className={`particle ${p.type}`}
            style={{
              left: p.left,
              width: p.size,
              height: p.size,
              animationDuration: p.duration,
              animationDelay: p.delay,
            }}
          />
        ))}
      </div>

      {/* Subtle retro CRT scanlines & vignette */}
      <div className="screen-scanlines" aria-hidden="true" />
      <div className="screen-vignette" aria-hidden="true" />

      {/* ==================== TOP STATUS HUD ==================== */}
      <header className="top-hud">
        <div className="hud-badge-group">
          <span className="gen-badge">
            <span className="gen-dot" />
            GEN I • KANTO
          </span>
          <span className="server-badge" title="Backend API status">
            {apiStatus.online ? <Wifi size={13} /> : <Cpu size={13} />}
            {apiStatus.online ? `${apiStatus.count} LIVE` : '151 ROSTER'}
          </span>
        </div>

        <button
          type="button"
          className="sound-toggle"
          onClick={() => setSoundEnabled((prev) => !prev)}
          aria-label={soundEnabled ? 'Mute sound effects' : 'Enable sound effects'}
          title="Toggle SFX (M)"
        >
          {soundEnabled ? <Volume2 size={18} /> : <VolumeX size={18} />}
          <span>{soundEnabled ? 'SFX ON' : 'MUTED'}</span>
        </button>
      </header>

      {/* ==================== HERO POKÉMON DIORAMA ==================== */}
      <section className="hero-stage" aria-label="Featured Kanto Pokémon">
        {HERO_POKEMON.map((mon) => (
          <PokemonSprite
            key={mon.id}
            id={mon.id}
            name={mon.name}
            facing={mon.facing}
            className={mon.className}
            delay={mon.delay}
          />
        ))}
      </section>

      {/* ==================== MAIN TITLE & GAME MENU ==================== */}
      <div className="ui-foreground">
        {/* Custom Game Logo Emblem */}
        <div className="title-emblem">
          <div className="title-eyebrow">
            <span className="eyebrow-line" />
            INDIGO CHAMPIONSHIP
            <span className="eyebrow-line" />
          </div>
          <h1 className="title-main" data-text="POKÉMON">
            POKÉMON
          </h1>
          <div className="title-sub-plate">
            <span className="title-sub">BATTLE ARENA</span>
            <span className="title-edition">KANTO EDITION</span>
          </div>
        </div>

        {/* Left-Anchored Video Game Command Menu */}
        <nav className="game-menu" aria-label="Main Menu">
          {MENU_ITEMS.map((item, idx) => {
            const Icon = item.icon;
            const isActive = idx === selectedIndex;

            return (
              <button
                key={item.id}
                type="button"
                className={`menu-btn ${isActive ? 'is-active' : ''}`}
                style={{ '--item-accent': item.accent }}
                onMouseEnter={() => {
                  if (selectedIndex !== idx) {
                    setSelectedIndex(idx);
                    playMove();
                  }
                }}
                onFocus={() => setSelectedIndex(idx)}
                onClick={() => handleSelect(idx)}
              >
                <span className="menu-pointer" aria-hidden="true">
                  <ChevronRight size={20} strokeWidth={3} />
                </span>
                <span className="menu-icon">
                  <Icon size={18} strokeWidth={2.2} />
                </span>
                <span className="menu-label">{item.label}</span>
                <span className="menu-tag">{item.tag}</span>
              </button>
            );
          })}
        </nav>

        {/* Bottom-Right Diegetic Mode Intel Box */}
        <aside className="mode-intel" key={activeItem.id} aria-live="polite">
          <div className="intel-header">
            <span className="intel-accent-bar" />
            <span className="intel-title">{activeItem.label}</span>
            <span className="intel-badge">
              <Users size={12} /> 1V1 / 2V2
            </span>
          </div>
          <p className="intel-desc">{activeItem.desc}</p>
        </aside>
      </div>

      {/* ==================== BOTTOM CONTROLS BAR ==================== */}
      <footer className="controls-bar">
        <div className="control-hints">
          <span className="hint">
            <kbd>↑</kbd>
            <kbd>↓</kbd> MOVE
          </span>
          <span className="hint">
            <kbd>ENTER</kbd> SELECT
          </span>
          <span className="hint">
            <kbd>M</kbd> SOUND
          </span>
        </div>
        <div className="build-tag">VER 1.0 • GEN I ARENA</div>
      </footer>
    </main>
  );
}