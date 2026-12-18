import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  ArrowLeft,
  Search,
  Shuffle,
  Trash2,
  X,
  Plus,
  Swords,
  Shield,
  Sparkles,
  Lock,
  AlertTriangle,
  RefreshCw,
  Check,
  Users,
} from 'lucide-react';
import './TeamBuilder.css';

const API_URL = 'http://localhost:5000/api/pokemon';
const STORAGE_KEY = 'pba_kanto_team_builder_v1';
const ANIMATED_SPRITE_BASE =
  'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/versions/generation-v/black-white/animated';

const MAX_TEAM_SIZE = 6;
const STAT_MAX_SCALE = 255;

const TYPE_STYLES = {
  Normal: { bg: '#94a3b8', text: '#090b1a' },
  Fire: { bg: '#ef4444', text: '#ffffff' },
  Water: { bg: '#3b82f6', text: '#ffffff' },
  Electric: { bg: '#facc15', text: '#090b1a' },
  Grass: { bg: '#22c55e', text: '#090b1a' },
  Ice: { bg: '#67e8f9', text: '#090b1a' },
  Fighting: { bg: '#dc2626', text: '#ffffff' },
  Poison: { bg: '#a855f7', text: '#ffffff' },
  Ground: { bg: '#d97706', text: '#090b1a' },
  Flying: { bg: '#818cf8', text: '#090b1a' },
  Psychic: { bg: '#ec4899', text: '#ffffff' },
  Bug: { bg: '#84cc16', text: '#090b1a' },
  Rock: { bg: '#a16207', text: '#ffffff' },
  Ghost: { bg: '#7e22ce', text: '#ffffff' },
  Dragon: { bg: '#4f46e5', text: '#ffffff' },
  Dark: { bg: '#334155', text: '#ffffff' },
  Steel: { bg: '#64748b', text: '#ffffff' },
  Fairy: { bg: '#f472b6', text: '#090b1a' },
};

const STAT_ROWS = [
  { key: 'hp', label: 'HP', color: '#4ade80' },
  { key: 'atk', label: 'ATK', color: '#f87171' },
  { key: 'def', label: 'DEF', color: '#fbbf24' },
  { key: 'spa', label: 'SP.ATK', color: '#c084fc' },
  { key: 'spd', label: 'SP.DEF', color: '#38bdf8' },
  { key: 'spe', label: 'SPD', color: '#fb7185' },
];

function formatDexId(id) {
  return `#${String(id).padStart(3, '0')}`;
}

function getBaseStatTotal(stats) {
  if (!stats) return 0;
  return (
    (Number(stats.hp) || 0) +
    (Number(stats.atk) || 0) +
    (Number(stats.def) || 0) +
    (Number(stats.spa) || 0) +
    (Number(stats.spd) || 0) +
    (Number(stats.spe) || 0)
  );
}

function readSavedState(initialMode) {
  const normalizedInitialMode = initialMode === 'doubles' ? 'doubles' : 'singles';
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        format: normalizedInitialMode,
        p1Ids: [],
        p2Ids: [],
      };
    }
    const parsed = JSON.parse(raw);
    const savedFormat =
      parsed.format === 'singles' || parsed.format === 'doubles'
        ? parsed.format
        : normalizedInitialMode;

    return {
      format: savedFormat,
      p1Ids: Array.isArray(parsed.p1Ids) ? parsed.p1Ids.slice(0, MAX_TEAM_SIZE) : [],
      p2Ids: Array.isArray(parsed.p2Ids) ? parsed.p2Ids.slice(0, MAX_TEAM_SIZE) : [],
    };
  } catch {
    return {
      format: normalizedInitialMode,
      p1Ids: [],
      p2Ids: [],
    };
  }
}

function writeSavedState(format, p1Ids, p2Ids) {
  try {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        format,
        p1Ids,
        p2Ids,
      })
    );
  } catch {
    // Ignore storage quota or privacy-mode errors
  }
}

function PokeballFallback({ size = 36, label = 'Poké Ball' }) {
  return (
    <span className="tb-pokeball-fallback" aria-label={label} title={label}>
      <svg viewBox="0 0 32 32" width={size} height={size}>
        <circle cx="16" cy="16" r="14" fill="#dc2626" stroke="#090b1a" strokeWidth="3" />
        <path d="M2 16 A14 14 0 0 0 30 16 Z" fill="#f8fafc" stroke="#090b1a" strokeWidth="3" />
        <rect x="2" y="14.5" width="28" height="3" fill="#090b1a" />
        <circle cx="16" cy="16" r="4.8" fill="#f8fafc" stroke="#090b1a" strokeWidth="3" />
      </svg>
    </span>
  );
}

const StaticRosterSprite = React.memo(function StaticRosterSprite({ pokemon }) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [pokemon.id, pokemon.sprite]);

  if (failed || !pokemon.sprite) {
    return <PokeballFallback size={40} label={pokemon.name} />;
  }

  return (
    <img
      src={pokemon.sprite}
      alt={pokemon.name}
      className="tb-roster-sprite"
      loading="lazy"
      draggable="false"
      onError={() => setFailed(true)}
    />
  );
});

const SlotSprite = React.memo(function SlotSprite({ pokemon }) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [pokemon.id, pokemon.sprite]);

  if (failed || !pokemon.sprite) {
    return <PokeballFallback size={28} label={pokemon.name} />;
  }

  return (
    <img
      src={pokemon.sprite}
      alt={pokemon.name}
      className="tb-slot-sprite"
      draggable="false"
      onError={() => setFailed(true)}
    />
  );
});

function AnimatedDetailSprite({ pokemon }) {
  // 0 = animated Gen V GIF, 1 = API static sprite, 2 = Poké Ball fallback
  const [stage, setStage] = useState(0);

  useEffect(() => {
    setStage(0);
  }, [pokemon.id]);

  const handleError = () => {
    setStage((prev) => Math.min(prev + 1, 2));
  };

  if (stage >= 2) {
    return <PokeballFallback size={84} label={pokemon.name} />;
  }

  const animatedUrl = `${ANIMATED_SPRITE_BASE}/${pokemon.id}.gif`;
  const src = stage === 0 ? animatedUrl : pokemon.sprite;

  if (!src) {
    return <PokeballFallback size={84} label={pokemon.name} />;
  }

  return (
    <img
      key={`${pokemon.id}-${stage}`}
      src={src}
      alt={pokemon.name}
      className={`tb-detail-sprite ${stage === 0 ? 'is-animated' : 'is-static'}`}
      draggable="false"
      onError={handleError}
    />
  );
}

function TypeBadge({ type, compact = false }) {
  const style = TYPE_STYLES[type] || { bg: '#475569', text: '#ffffff' };
  return (
    <span
      className={`tb-type-badge ${compact ? 'is-compact' : ''}`}
      style={{ '--type-bg': style.bg, '--type-color': style.text }}
    >
      {type}
    </span>
  );
}

export default function TeamBuilder({
  onBack,
  onStartBattle,
  initialMode = 'singles',
}) {
  const initialPersisted = useMemo(() => readSavedState(initialMode), [initialMode]);

  const [roster, setRoster] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [fetchAttempt, setFetchAttempt] = useState(0);

  const [activePlayer, setActivePlayer] = useState(1); // 1 | 2
  const [p1Ids, setP1Ids] = useState(initialPersisted.p1Ids);
  const [p2Ids, setP2Ids] = useState(initialPersisted.p2Ids);
  const [battleFormat, setBattleFormat] = useState(initialPersisted.format);

  const [selectedPokemonId, setSelectedPokemonId] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedType, setSelectedType] = useState('ALL');
  const [sortBy, setSortBy] = useState('id'); // 'id' | 'name' | 'bst'
  const [statusNotice, setStatusNotice] = useState('');
const [customizing, setCustomizing] = useState(null);

const [pokemonConfigs, setPokemonConfigs] = useState(() => {
  try {
    return JSON.parse(
      localStorage.getItem('pokemon-configs') || '{}'
    ) || {};
  } catch {
    return {};
  }
});
useEffect(() => {
  localStorage.setItem(
    'pokemon-configs',
    JSON.stringify(pokemonConfigs)
  );
}, [pokemonConfigs]);
  const noticeTimerRef = useRef(null);

  const showNotice = useCallback((msg) => {
    setStatusNotice(msg);
    if (noticeTimerRef.current) {
      window.clearTimeout(noticeTimerRef.current);
    }
    noticeTimerRef.current = window.setTimeout(() => {
      setStatusNotice('');
    }, 2400);
  }, []);

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current) {
        window.clearTimeout(noticeTimerRef.current);
      }
    };
  }, []);

  // Fetch all 151 Kanto Pokémon from existing backend
  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    setLoading(true);
    setErrorMsg('');

    fetch(API_URL, { signal: controller.signal })
      .then((res) => {
        if (!res.ok) {
          throw new Error(`Failed to load roster (HTTP ${res.status})`);
        }
        return res.json();
      })
      .then((data) => {
        if (!active) return;
        const list = Array.isArray(data) ? data : [];
        setRoster(list);
        if (list.length > 0) {
          setSelectedPokemonId((prev) => {
            if (prev && list.some((m) => m.id === prev)) return prev;
            const charizard = list.find((m) => m.id === 6);
            return charizard ? charizard.id : list[0].id;
          });
        }
        setLoading(false);
      })
      .catch((err) => {
        if (!active || err.name === 'AbortError') return;
        setErrorMsg(
          'Unable to reach Kanto Pokémon server at localhost:5000. Ensure the backend is running and try again.'
        );
        setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [fetchAttempt]);

  // Persist format and team IDs to localStorage
  useEffect(() => {
    writeSavedState(battleFormat, p1Ids, p2Ids);
  }, [battleFormat, p1Ids, p2Ids]);

  // Fast lookup map by Pokémon ID
  const pokemonById = useMemo(() => {
    const map = new Map();
    for (const mon of roster) {
      map.set(mon.id, mon);
    }
    return map;
  }, [roster]);

  // Resolve full Pokémon objects for Player 1 & Player 2 (pruning any stale IDs if needed)
  const player1Team = useMemo(
    () => p1Ids.map((id) => pokemonById.get(id)).filter(Boolean),
    [p1Ids, pokemonById]
  );

  const player2Team = useMemo(
    () => p2Ids.map((id) => pokemonById.get(id)).filter(Boolean),
    [p2Ids, pokemonById]
  );

  const activeTeamIds = activePlayer === 1 ? p1Ids : p2Ids;
  const activeTeamSet = useMemo(() => new Set(activeTeamIds), [activeTeamIds]);

  // Available types derived dynamically from backend Pokémon data
  const availableTypes = useMemo(() => {
    const typeSet = new Set();
    for (const mon of roster) {
      if (Array.isArray(mon.types)) {
        for (const t of mon.types) {
          typeSet.add(t);
        }
      }
    }
    return ['ALL', ...Array.from(typeSet).sort()];
  }, [roster]);

  // Filtered and sorted roster
  const filteredRoster = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const numericQuery = q.replace(/^#/, '');

    const filtered = roster.filter((mon) => {
      if (selectedType !== 'ALL') {
        if (!Array.isArray(mon.types) || !mon.types.includes(selectedType)) {
          return false;
        }
      }
      if (!q) return true;

      const matchesName = String(mon.name || '').toLowerCase().includes(q);
      const matchesId =
        String(mon.id) === numericQuery ||
        formatDexId(mon.id).toLowerCase().includes(q);

      return matchesName || matchesId;
    });

    const sorted = [...filtered];
    if (sortBy === 'name') {
      sorted.sort((a, b) => String(a.name).localeCompare(String(b.name)));
    } else if (sortBy === 'bst') {
      sorted.sort((a, b) => getBaseStatTotal(b.stats) - getBaseStatTotal(a.stats));
    } else {
      sorted.sort((a, b) => a.id - b.id);
    }
    return sorted;
  }, [roster, searchQuery, selectedType, sortBy]);

  const inspectedPokemon = useMemo(() => {
    if (selectedPokemonId && pokemonById.has(selectedPokemonId)) {
      return pokemonById.get(selectedPokemonId);
    }
    return filteredRoster[0] || roster[0] || null;
  }, [selectedPokemonId, pokemonById, filteredRoster, roster]);

  const inspectedBst = useMemo(
    () => getBaseStatTotal(inspectedPokemon?.stats),
    [inspectedPokemon]
  );

  const setActiveTeamIds = useCallback(
    (updater) => {
      if (activePlayer === 1) {
        setP1Ids(updater);
      } else {
        setP2Ids(updater);
      }
    },
    [activePlayer]
  );

  const handleAddPokemon = useCallback(
    (pokemon) => {
      if (!pokemon) return;
      const currentIds = activePlayer === 1 ? p1Ids : p2Ids;

      if (currentIds.includes(pokemon.id)) {
        showNotice(`${pokemon.name} is already on Player ${activePlayer}'s team.`);
        return;
      }
      if (currentIds.length >= MAX_TEAM_SIZE) {
        showNotice(`Player ${activePlayer}'s team is full (6/6 max).`);
        return;
      }

      setActiveTeamIds([...currentIds, pokemon.id]);
      showNotice(`Added ${pokemon.name} to Player ${activePlayer}.`);
    },
    [activePlayer, p1Ids, p2Ids, setActiveTeamIds, showNotice]
  );

  const handleRemoveAtIndex = useCallback(
    (indexToRemove) => {
      const currentIds = activePlayer === 1 ? p1Ids : p2Ids;
      const removedId = currentIds[indexToRemove];
      const removedName = pokemonById.get(removedId)?.name || 'Pokémon';
      const nextIds = currentIds.filter((_, idx) => idx !== indexToRemove);
      setActiveTeamIds(nextIds);
      showNotice(`Removed ${removedName} from Player ${activePlayer}.`);
    },
    [activePlayer, p1Ids, p2Ids, pokemonById, setActiveTeamIds, showNotice]
  );

  const handleClearTeam = useCallback(() => {
    setActiveTeamIds([]);
    showNotice(`Cleared Player ${activePlayer}'s team.`);
  }, [activePlayer, setActiveTeamIds, showNotice]);

  const handleRandomTeam = useCallback(() => {
    if (roster.length === 0) return;
    const pool = [...roster];
    for (let i = pool.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    const count = Math.min(MAX_TEAM_SIZE, pool.length);
    const picked = pool.slice(0, count).map((mon) => mon.id);
    setActiveTeamIds(picked);
    showNotice(`Generated random ${count}-Pokémon squad for Player ${activePlayer}.`);
  }, [roster, activePlayer, setActiveTeamIds, showNotice]);

  // Format validation rules:
  // Singles: both players must have 1..6 Pokémon
  // Doubles: both players must have 2..6 Pokémon
  const validation = useMemo(() => {
    const minRequired = battleFormat === 'doubles' ? 2 : 1;
    const p1Count = player1Team.length;
    const p2Count = player2Team.length;

    const p1Ok = p1Count >= minRequired && p1Count <= MAX_TEAM_SIZE;
    const p2Ok = p2Count >= minRequired && p2Count <= MAX_TEAM_SIZE;

    if (p1Ok && p2Ok) {
      return {
        ready: true,
        message: `${battleFormat === 'doubles' ? 'Doubles (2v2)' : 'Singles (1v1)'} ready — P1 (${p1Count}) vs P2 (${p2Count}).`,
      };
    }

    const issues = [];
    if (!p1Ok) {
      issues.push(
        `Player 1 needs ${minRequired}${minRequired === 2 ? '–6' : '–6'} Pokémon (${p1Count}/${MAX_TEAM_SIZE})`
      );
    }
    if (!p2Ok) {
      issues.push(
        `Player 2 needs ${minRequired}${minRequired === 2 ? '–6' : '–6'} Pokémon (${p2Count}/${MAX_TEAM_SIZE})`
      );
    }

    return {
      ready: false,
      message: `${battleFormat === 'doubles' ? 'Doubles' : 'Singles'} incomplete: ${issues.join(' • ')}.`,
    };
  }, [battleFormat, player1Team.length, player2Team.length]);

  const handleStartBattleClick = useCallback(() => {
    if (!validation.ready) {
      showNotice(validation.message);
      return;
    }

    const payload = {
      format: battleFormat,
      player1Team,
      player2Team,
    };

    if (typeof onStartBattle === 'function') {
      onStartBattle(payload);
    } else {
      console.log('[TeamBuilder] Start Battle payload:', payload);
      showNotice('Battle configuration logged to console.');
    }
  }, [validation, battleFormat, player1Team, player2Team, onStartBattle, showNotice]);

  const handleBackClick = useCallback(() => {
    if (typeof onBack === 'function') {
      onBack();
    } else {
      console.log('[TeamBuilder] Back to Home triggered.');
    }
  }, [onBack]);

  const inspectedAlreadyInTeam = inspectedPokemon
    ? activeTeamSet.has(inspectedPokemon.id)
    : false;
  const activeTeamFull = activeTeamIds.length >= MAX_TEAM_SIZE;
  const canAddInspected =
    Boolean(inspectedPokemon) && !inspectedAlreadyInTeam && !activeTeamFull;

  return (
    <section
      className={`tb-arena player-theme-${activePlayer}`}
      aria-label="Pokémon Team Builder and Selection Arena"
    >
      {/* Background layers matching Kanto twilight stadium identity */}
      <div className="tb-bg-layer" aria-hidden="true">
        <div className="tb-bg-glow" />
        <div className="tb-bg-grid" />
      </div>
      <div className="tb-scanlines" aria-hidden="true" />

      {/* Top Header Bar */}
      <header className="tb-topbar">
        <div className="tb-topbar-left">
          <span className="tb-gen-pill">GEN I • KANTO</span>
          <h1 className="tb-heading">TEAM BUILDER &amp; SELECTION ARENA</h1>
        </div>

        <div className="tb-topbar-right">
          {statusNotice && (
            <div className="tb-toast" role="status" aria-live="polite">
              {statusNotice}
            </div>
          )}
          <div className="tb-active-indicator">
            <span className="tb-active-dot" />
            EDITING PLAYER {activePlayer}
          </div>
        </div>
      </header>

      {/* Main Three-Column Character Selection Layout */}
      <div className="tb-main-grid">
        {/* ==================== LEFT PANEL: TRAINER TEAMS ==================== */}
        <aside className="tb-panel tb-team-panel" aria-label="Trainer Teams">
          <div className="tb-panel-header">
            <div className="tb-panel-title-row">
              <Users size={16} className="tb-gold-icon" />
              <h2>TRAINER SQUADS</h2>
            </div>
            <span className="tb-counter-badge">
              {activeTeamIds.length}/{MAX_TEAM_SIZE}
            </span>
          </div>

          {/* Player 1 & Player 2 Tabs */}
          <div className="tb-player-tabs" role="tablist" aria-label="Select Player Team">
            <button
              type="button"
              role="tab"
              aria-selected={activePlayer === 1}
              className={`tb-player-tab p1 ${activePlayer === 1 ? 'is-selected' : ''}`}
              onClick={() => setActivePlayer(1)}
            >
              <span className="tb-tab-main">PLAYER 1</span>
              <span className="tb-tab-count">{player1Team.length}/6</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activePlayer === 2}
              className={`tb-player-tab p2 ${activePlayer === 2 ? 'is-selected' : ''}`}
              onClick={() => setActivePlayer(2)}
            >
              <span className="tb-tab-main">PLAYER 2</span>
              <span className="tb-tab-count">{player2Team.length}/6</span>
            </button>
          </div>

          {/* 6 Pokémon Slots for Active Player */}
          <div className="tb-slots-list">
            {Array.from({ length: MAX_TEAM_SIZE }, (_, slotIdx) => {
              const member =
                activePlayer === 1 ? player1Team[slotIdx] : player2Team[slotIdx];
              const isRequiredSlot =
                battleFormat === 'doubles' ? slotIdx < 2 : slotIdx < 1;

              if (member) {
                const isInspected = inspectedPokemon?.id === member.id;
                return (
                  <div
                    key={`slot-${activePlayer}-${slotIdx}-${member.id}`}
                    className={`tb-team-slot is-filled ${isInspected ? 'is-inspected' : ''}`}
                  >
                    <button
                      type="button"
                      className="tb-slot-inspect-btn"
                      onClick={() => setSelectedPokemonId(member.id)}
                      title={`Inspect ${member.name}`}
                    >
                      <span className="tb-slot-num">0{slotIdx + 1}</span>
                      <SlotSprite pokemon={member} />
                      <div className="tb-slot-meta">
                        <span className="tb-slot-name">{member.name}</span>
                        <div className="tb-slot-types">
                          {(member.types || []).map((t) => (
                            <TypeBadge key={t} type={t} compact />
                          ))}
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      className="tb-slot-remove-btn"
                      onClick={() => handleRemoveAtIndex(slotIdx)}
                      aria-label={`Remove ${member.name} from Player ${activePlayer}`}
                      title={`Remove ${member.name}`}
                    >
                      <X size={15} />
                    </button>
                  </div>
                );
              }

              return (
                <div
                  key={`slot-${activePlayer}-${slotIdx}-empty`}
                  className={`tb-team-slot is-empty ${isRequiredSlot ? 'is-required' : ''}`}
                >
                  <span className="tb-slot-num">0{slotIdx + 1}</span>
                  <span className="tb-slot-empty-label">
                    {isRequiredSlot
                      ? battleFormat === 'doubles'
                        ? 'REQUIRED (DOUBLES)'
                        : 'REQUIRED (SINGLES)'
                      : 'OPEN SLOT'}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Team Actions: Random & Clear */}
          <div className="tb-team-actions">
            <button
              type="button"
              className="tb-action-btn is-random"
              onClick={handleRandomTeam}
              disabled={loading || roster.length === 0}
            >
              <Shuffle size={15} />
              <span>RANDOM TEAM</span>
            </button>

            <button
              type="button"
              className="tb-action-btn is-clear"
              onClick={handleClearTeam}
              disabled={activeTeamIds.length === 0}
            >
              <Trash2 size={15} />
              <span>CLEAR TEAM</span>
            </button>
          </div>
        </aside>

        {/* ==================== CENTER PANEL: POKÉMON ROSTER ==================== */}
        <section className="tb-panel tb-roster-panel" aria-label="Kanto Pokémon Roster">
          <div className="tb-panel-header">
            <div className="tb-panel-title-row">
              <Sparkles size={16} className="tb-gold-icon" />
              <h2>KANTO POKÉDEX</h2>
            </div>
            <span className="tb-roster-count">
              {loading
                ? 'SYNCING...'
                : `${filteredRoster.length} / ${roster.length} SHOWN`}
            </span>
          </div>

          {/* Search, Type Filter & Sort Controls */}
          <div className="tb-filter-bar">
            <label className="tb-search-box">
              <Search size={15} className="tb-search-icon" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search name or #001–#151..."
                aria-label="Search Pokémon by name or Pokédex number"
              />
              {searchQuery && (
                <button
                  type="button"
                  className="tb-clear-search"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                >
                  <X size={14} />
                </button>
              )}
            </label>

            <div className="tb-filter-selects">
              <label className="tb-select-group">
                <span>TYPE</span>
                <select
                  value={selectedType}
                  onChange={(e) => setSelectedType(e.target.value)}
                  aria-label="Filter by Pokémon type"
                >
                  {availableTypes.map((t) => (
                    <option key={t} value={t}>
                      {t === 'ALL' ? 'ALL TYPES' : t.toUpperCase()}
                    </option>
                  ))}
                </select>
              </label>

              <label className="tb-select-group">
                <span>SORT</span>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  aria-label="Sort Pokémon roster"
                >
                  <option value="id">DEX #</option>
                  <option value="name">NAME (A–Z)</option>
                  <option value="bst">BASE STATS</option>
                </select>
              </label>
            </div>
          </div>

          {/* Roster States: Loading / Error + Retry / Scrollable Grid */}
          {loading ? (
            <div className="tb-state-box" role="status">
              <div className="tb-spinner" aria-hidden="true" />
              <p className="tb-state-title">LOADING KANTO ROSTER...</p>
              <span className="tb-state-sub">Fetching 151 Pokémon from battle server</span>
            </div>
          ) : errorMsg ? (
            <div className="tb-state-box is-error" role="alert">
              <AlertTriangle size={28} className="tb-error-icon" />
              <p className="tb-state-title">ROSTER CONNECTION FAILED</p>
              <span className="tb-state-sub">{errorMsg}</span>
              <button
                type="button"
                className="tb-retry-btn"
                onClick={() => setFetchAttempt((n) => n + 1)}
              >
                <RefreshCw size={15} />
                <span>RETRY CONNECTION</span>
              </button>
            </div>
          ) : filteredRoster.length === 0 ? (
            <div className="tb-state-box">
              <p className="tb-state-title">NO MATCHING POKÉMON</p>
              <span className="tb-state-sub">
                Try clearing your search filter or selecting another type.
              </span>
              <button
                type="button"
                className="tb-retry-btn"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedType('ALL');
                }}
              >
                <span>RESET FILTERS</span>
              </button>
            </div>
          ) : (
            <div className="tb-roster-scroll">
              <div className="tb-roster-grid">
                {filteredRoster.map((mon) => {
                  const isSelectedOnTeam = activeTeamSet.has(mon.id);
                  const isInspected = inspectedPokemon?.id === mon.id;
                  const isLockedByCap = !isSelectedOnTeam && activeTeamFull;

                  return (
                    <button
                      key={mon.id}
                      type="button"
                      className={[
                        'tb-mon-card',
                        isInspected ? 'is-inspected' : '',
                        isSelectedOnTeam ? 'is-on-team' : '',
                        isLockedByCap ? 'is-capped' : '',
                      ]
                        .filter(Boolean)
                        .join(' ')}
                      onClick={() => setSelectedPokemonId(mon.id)}
                      aria-pressed={isInspected}
                    >
                      <div className="tb-mon-card-top">
                        <span className="tb-mon-dex">{formatDexId(mon.id)}</span>
                        {isSelectedOnTeam && (
                          <span
                            className="tb-mon-team-flag"
                            title={`In Player ${activePlayer}'s team`}
                          >
                            <Check size={11} strokeWidth={3} /> P{activePlayer}
                          </span>
                        )}
                      </div>

                      <div className="tb-mon-sprite-frame">
                        <StaticRosterSprite pokemon={mon} />
                      </div>

                      <div className="tb-mon-name">{mon.name}</div>

                      <div className="tb-mon-types">
                        {(mon.types || []).map((t) => (
                          <TypeBadge key={t} type={t} compact />
                        ))}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        {/* ==================== RIGHT PANEL: POKÉMON DETAILS ==================== */}
        <aside className="tb-panel tb-detail-panel" aria-label="Selected Pokémon Details">
          <div className="tb-panel-header">
            <div className="tb-panel-title-row">
              <Shield size={16} className="tb-gold-icon" />
              <h2>DATA SCANNER</h2>
            </div>
            {inspectedPokemon && (
              <span className="tb-detail-dex">{formatDexId(inspectedPokemon.id)}</span>
            )}
          </div>

          {!inspectedPokemon ? (
            <div className="tb-detail-empty">
              <p>Select a Pokémon from the roster to inspect stats and details.</p>
            </div>
          ) : (
            <div className="tb-detail-body" key={inspectedPokemon.id}>
              {/* Stage + Name + Types */}
              <div className="tb-detail-showcase">
                <div className="tb-detail-stage">
                  <div className="tb-stage-ring" aria-hidden="true" />
                  <AnimatedDetailSprite pokemon={inspectedPokemon} />
                </div>

                <div className="tb-detail-identity">
                  <h3 className="tb-detail-name">{inspectedPokemon.name}</h3>
                  <div className="tb-detail-types">
                    {(inspectedPokemon.types || []).map((t) => (
                      <TypeBadge key={t} type={t} />
                    ))}
                  </div>
                </div>
              </div>

              {/* Abilities + Physical Specs */}
              <div className="tb-detail-specs">
                <div className="tb-spec-block">
                  <span className="tb-spec-label">ABILITIES</span>
                  <div className="tb-abilities-list">
                    {Array.isArray(inspectedPokemon.abilities) &&
                    inspectedPokemon.abilities.length > 0 ? (
                      inspectedPokemon.abilities.map((ab) => (
                        <span key={ab} className="tb-ability-chip">
                          {ab}
                        </span>
                      ))
                    ) : (
                      <span className="tb-ability-chip">—</span>
                    )}
                  </div>
                </div>

                <div className="tb-measure-row">
                  <div className="tb-measure-box">
                    <span className="tb-spec-label">HEIGHT</span>
                    <strong className="tb-measure-val">
                      {inspectedPokemon.height != null ? `${inspectedPokemon.height} m` : '—'}
                    </strong>
                  </div>
                  <div className="tb-measure-box">
                    <span className="tb-spec-label">WEIGHT</span>
                    <strong className="tb-measure-val">
                      {inspectedPokemon.weight != null ? `${inspectedPokemon.weight} kg` : '—'}
                    </strong>
                  </div>
                </div>
              </div>

              {/* Six Base Stat Bars + Base Stat Total */}
              <div className="tb-stats-section">
                <div className="tb-stats-header">
                  <span>BASE STATS</span>
                  <span className="tb-bst-readout">TOTAL: {inspectedBst}</span>
                </div>

                <div className="tb-stat-bars">
                  {STAT_ROWS.map((row) => {
                    const value = Number(inspectedPokemon.stats?.[row.key]) || 0;
                    const pct = Math.min(100, Math.max(4, (value / STAT_MAX_SCALE) * 100));

                    return (
                      <div key={row.key} className="tb-stat-row">
                        <span className="tb-stat-label">{row.label}</span>
                        <span className="tb-stat-num">{value}</span>
                        <div className="tb-stat-track" aria-hidden="true">
                          <div
                            className="tb-stat-fill"
                            style={{
                              '--stat-pct': `${pct}%`,
                              '--stat-color': row.color,
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Primary Add Action + Disabled Coming-Soon Customize */}
              <div className="tb-detail-cta-group">
                <button
                  type="button"
                  className="tb-add-btn"
                  onClick={() => handleAddPokemon(inspectedPokemon)}
                  disabled={!canAddInspected}
                >
                  <Plus size={17} strokeWidth={2.6} />
                  <span>
                    {inspectedAlreadyInTeam
                      ? `IN PLAYER ${activePlayer} TEAM`
                      : activeTeamFull
                        ? `PLAYER ${activePlayer} FULL (6/6)`
                        : `ADD TO PLAYER ${activePlayer}`}
                  </span>
                </button>

                <button
  type="button"
  className="tb-customize-btn"
  disabled={!inspectedAlreadyInTeam}
  onClick={() => {
    setCustomizing({
      pokemon: inspectedPokemon,
      player: activePlayer
    });
  }}
>
  <Sparkles size={14} />
  <span>CUSTOMIZE POKÉMON</span>
</button>
              </div>
            </div>
          )}
        </aside>
      </div>

      {/* ==================== BOTTOM BATTLE CONTROLS BAR ==================== */}
      <footer className="tb-bottombar" aria-label="Battle Format and Launch Controls">
        <button
          type="button"
          className="tb-back-btn"
          onClick={handleBackClick}
        >
          <ArrowLeft size={16} />
          <span>BACK TO HOME</span>
        </button>

        <div className="tb-center-controls">
          <div className="tb-format-switch" role="group" aria-label="Battle Format">
            <button
              type="button"
              className={`tb-format-btn ${battleFormat === 'singles' ? 'is-active' : ''}`}
              onClick={() => setBattleFormat('singles')}
              aria-pressed={battleFormat === 'singles'}
            >
              <span>SINGLES (1V1)</span>
              <small>1–6 / TEAM</small>
            </button>

            <button
              type="button"
              className={`tb-format-btn ${battleFormat === 'doubles' ? 'is-active' : ''}`}
              onClick={() => setBattleFormat('doubles')}
              aria-pressed={battleFormat === 'doubles'}
            >
              <span>DOUBLES (2V2)</span>
              <small>2–6 / TEAM</small>
            </button>
          </div>

          <div
            className={`tb-validation-msg ${validation.ready ? 'is-ready' : 'is-warning'}`}
            role="status"
            aria-live="polite"
          >
            {!validation.ready && <AlertTriangle size={14} />}
            <span>{validation.message}</span>
          </div>
        </div>

        <button
          type="button"
          className="tb-start-btn"
          onClick={handleStartBattleClick}
          disabled={!validation.ready}
        >
          <Swords size={18} />
          <span>START BATTLE</span>
        </button>
       </footer>

      {customizing && (
        <PokemonCustomizer
          key={`${customizing.player}-${customizing.pokemon.id}`}
          pokemon={customizing.pokemon}
          initialConfig={
            pokemonConfigs[
              `${customizing.player}-${customizing.pokemon.id}`
            ]
          }
          onClose={() => setCustomizing(null)}
          onSave={(config) => {
            const key =
              `${customizing.player}-${customizing.pokemon.id}`;

            setPokemonConfigs((prev) => ({
              ...prev,
              [key]: config
            }));

            showNotice(
              `${customizing.pokemon.name}'s build saved!`
            );

            setCustomizing(null);
          }}
        />
      )}

    </section>
  );
}