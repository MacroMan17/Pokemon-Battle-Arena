import PokemonCustomizer from './PokemonCustomizer';
import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  X,
  Save,
  Sparkles,
  Wand2,
  Search,
  ShieldAlert,
  RefreshCw,
  Check,
  Trash2,
  Sliders,
  Zap,
  Info,
} from 'lucide-react';
import './PokemonCustomizer.css';

const API_BASE = 'http://localhost:5000/api';
const ANIMATED_SPRITE_BASE =
  'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/versions/generation-v/black-white/animated';
const SHINY_ANIMATED_SPRITE_BASE =
  'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/versions/generation-v/black-white/animated/shiny';

const STAT_KEYS = ['hp', 'atk', 'def', 'spa', 'spd', 'spe'];
const STAT_META = [
  { key: 'hp', label: 'HP', color: '#4ade80' },
  { key: 'atk', label: 'ATK', color: '#f87171' },
  { key: 'def', label: 'DEF', color: '#fbbf24' },
  { key: 'spa', label: 'SP.ATK', color: '#c084fc' },
  { key: 'spd', label: 'SP.DEF', color: '#38bdf8' },
  { key: 'spe', label: 'SPD', color: '#fb7185' },
];

const MAX_EV_PER_STAT = 252;
const MAX_EV_TOTAL = 510;
const MAX_IV_PER_STAT = 31;
const DEFAULT_IV = 31;
const MAX_MOVES = 4;

const TYPE_COLORS = {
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

function createUniformStatMap(defaultVal) {
  return {
    hp: defaultVal,
    atk: defaultVal,
    def: defaultVal,
    spa: defaultVal,
    spd: defaultVal,
    spe: defaultVal,
  };
}

function clampInt(val, min, max, fallback) {
  const parsed = Number.parseInt(val, 10);
  if (Number.isNaN(parsed)) return fallback;
  return Math.min(max, Math.max(min, parsed));
}

function formatDexNumber(id) {
  return `#${String(id || 0).padStart(3, '0')}`;
}

function getBaseStatTotal(stats) {
  if (!stats) return 0;
  return STAT_KEYS.reduce((sum, k) => sum + (Number(stats[k]) || 0), 0);
}

function getNatureMultiplier(natureObj, statKey) {
  if (!natureObj || statKey === 'hp') return 1;
  if (natureObj.increases === statKey && natureObj.decreases !== statKey) {
    return 1.1;
  }
  if (natureObj.decreases === statKey && natureObj.increases !== statKey) {
    return 0.9;
  }
  return 1;
}

/**
 * Modern Pokémon stat calculation (Gen III+ formula).
 * Shedinja (id === 292 or species === 'Shedinja') always has 1 HP.
 */
function calculateActualStats({ pokemon, level, evs, ivs, natureObj }) {
  const base = pokemon?.stats || createUniformStatMap(50);
  const isShedinja =
    pokemon?.id === 292 || String(pokemon?.name || '').toLowerCase() === 'shedinja';

  const result = {};
  for (const key of STAT_KEYS) {
    const b = Number(base[key]) || 0;
    const iv = clampInt(ivs[key], 0, MAX_IV_PER_STAT, DEFAULT_IV);
    const ev = clampInt(evs[key], 0, MAX_EV_PER_STAT, 0);
    const evQuarter = Math.floor(ev / 4);

    if (key === 'hp') {
      if (isShedinja) {
        result.hp = 1;
      } else {
        result.hp = Math.floor(((2 * b + iv + evQuarter) * level) / 100) + level + 10;
      }
    } else {
      const raw = Math.floor(((2 * b + iv + evQuarter) * level) / 100) + 5;
      const mult = getNatureMultiplier(natureObj, key);
      result[key] = Math.floor(raw * mult);
    }
  }
  return result;
}

function buildInitialState(pokemon, initialConfig, natures) {
  const abilities = Array.isArray(pokemon?.abilities) ? pokemon.abilities : [];
  const defaultAbility = abilities[0] || '';

  const defaultNatureObj =
    natures.find((n) => String(n.name).toLowerCase() === 'hardy') ||
    natures[0] || {
      id: 'hardy',
      name: 'Hardy',
      increases: null,
      decreases: null,
    };

  if (!initialConfig || typeof initialConfig !== 'object') {
    return {
      level: 100,
      ability: defaultAbility,
      item: '',
      nature: defaultNatureObj.name,
      shiny: false,
      moves: [],
      evs: createUniformStatMap(0),
      ivs: createUniformStatMap(DEFAULT_IV),
      autoBuilt: false,
    };
  }

  const matchedAbility =
    abilities.includes(initialConfig.ability) && initialConfig.ability
      ? initialConfig.ability
      : defaultAbility;

  const matchedNature =
    natures.find(
      (n) =>
        String(n.name).toLowerCase() === String(initialConfig.nature || '').toLowerCase()
    )?.name ||
    initialConfig.nature ||
    defaultNatureObj.name;

  const rawMoves = Array.isArray(initialConfig.moves) ? initialConfig.moves : [];
  const dedupedMoves = [];
  const seenMoves = new Set();
  for (const m of rawMoves) {
    const moveName = typeof m === 'string' ? m.trim() : m?.name ? String(m.name).trim() : '';
    if (!moveName) continue;
    const key = moveName.toLowerCase();
    if (!seenMoves.has(key) && dedupedMoves.length < MAX_MOVES) {
      seenMoves.add(key);
      dedupedMoves.push(moveName);
    }
  }

  const nextEvs = createUniformStatMap(0);
  let evBudgetLeft = MAX_EV_TOTAL;
  for (const key of STAT_KEYS) {
    const clampedStat = clampInt(initialConfig.evs?.[key], 0, MAX_EV_PER_STAT, 0);
    const allowed = Math.min(clampedStat, evBudgetLeft);
    nextEvs[key] = allowed;
    evBudgetLeft -= allowed;
  }

  const nextIvs = createUniformStatMap(DEFAULT_IV);
  for (const key of STAT_KEYS) {
    nextIvs[key] = clampInt(initialConfig.ivs?.[key], 0, MAX_IV_PER_STAT, DEFAULT_IV);
  }

  return {
    level: clampInt(initialConfig.level, 1, 100, 100),
    ability: matchedAbility,
    item: typeof initialConfig.item === 'string' ? initialConfig.item : '',
    nature: matchedNature,
    shiny: Boolean(initialConfig.shiny),
    moves: dedupedMoves,
    evs: nextEvs,
    ivs: nextIvs,
    autoBuilt: false,
  };
}

function PokeballFallback({ size = 48, label = 'Poké Ball' }) {
  return (
    <span className="pc-pokeball-fallback" aria-label={label} title={label}>
      <svg viewBox="0 0 32 32" width={size} height={size}>
        <circle cx="16" cy="16" r="14" fill="#dc2626" stroke="#090b1a" strokeWidth="3" />
        <path d="M2 16 A14 14 0 0 0 30 16 Z" fill="#f8fafc" stroke="#090b1a" strokeWidth="3" />
        <rect x="2" y="14.5" width="28" height="3" fill="#090b1a" />
        <circle cx="16" cy="16" r="4.8" fill="#f8fafc" stroke="#090b1a" strokeWidth="3" />
      </svg>
    </span>
  );
}

function TypePill({ type }) {
  const palette = TYPE_COLORS[type] || { bg: '#475569', text: '#ffffff' };
  return (
    <span
      className="pc-type-pill"
      style={{ '--type-bg': palette.bg, '--type-fg': palette.text }}
    >
      {type}
    </span>
  );
}

function HeroAnimatedSprite({ pokemon, shiny }) {
  // 0: animated Gen V (shiny or normal), 1: API shinySprite or sprite, 2: static sprite, 3: Poké Ball SVG
  const [stage, setStage] = useState(0);

  useEffect(() => {
    setStage(0);
  }, [pokemon?.id, shiny]);

  const handleError = () => {
    setStage((prev) => Math.min(prev + 1, 3));
  };

  if (!pokemon || stage >= 3) {
    return <PokeballFallback size={96} label={pokemon?.name || 'Pokémon'} />;
  }

  let src = '';
  if (stage === 0) {
    src = shiny
      ? `${SHINY_ANIMATED_SPRITE_BASE}/${pokemon.id}.gif`
      : `${ANIMATED_SPRITE_BASE}/${pokemon.id}.gif`;
  } else if (stage === 1) {
    src = shiny ? pokemon.shinySprite || pokemon.sprite : pokemon.sprite;
  } else {
    src = pokemon.sprite;
  }

  if (!src) {
    return <PokeballFallback size={96} label={pokemon.name} />;
  }

  return (
    <img
      key={`${pokemon.id}-${shiny ? 's' : 'n'}-${stage}`}
      src={src}
      alt={`${pokemon.name}${shiny ? ' (Shiny)' : ''}`}
      className="pc-hero-sprite"
      draggable="false"
      onError={handleError}
    />
  );
}

export default function PokemonCustomizer({
  pokemon,
  initialConfig,
  onSave,
  onClose,
}) {
  const [movesCatalog, setMovesCatalog] = useState([]);
  const [itemsCatalog, setItemsCatalog] = useState([]);
  const [naturesCatalog, setNaturesCatalog] = useState([]);

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [reloadNonce, setReloadNonce] = useState(0);

  const [level, setLevel] = useState(100);
  const [ability, setAbility] = useState('');
  const [itemName, setItemName] = useState('');
  const [natureName, setNatureName] = useState('Hardy');
  const [shiny, setShiny] = useState(false);
  const [selectedMoves, setSelectedMoves] = useState([]);
  const [evs, setEvs] = useState(() => createUniformStatMap(0));
  const [ivs, setIvs] = useState(() => createUniformStatMap(DEFAULT_IV));
  const [isSuggestedBuild, setIsSuggestedBuild] = useState(false);

  // Active move slot targeted when clicking a move in the library (0..3)
  const [targetSlotIndex, setTargetSlotIndex] = useState(0);

  // Search & filter controls
  const [itemSearch, setItemSearch] = useState('');
  const [moveSearch, setMoveSearch] = useState('');
  const [moveTypeFilter, setMoveTypeFilter] = useState('ALL');
  const [moveCategoryFilter, setMoveCategoryFilter] = useState('ALL');

  const [formNotice, setFormNotice] = useState('');
  const noticeTimerRef = useRef(null);
  const initializedForIdRef = useRef(null);

  const notify = useCallback((msg) => {
    setFormNotice(msg);
    if (noticeTimerRef.current) {
      window.clearTimeout(noticeTimerRef.current);
    }
    noticeTimerRef.current = window.setTimeout(() => {
      setFormNotice('');
    }, 2600);
  }, []);

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current) {
        window.clearTimeout(noticeTimerRef.current);
      }
    };
  }, []);

  // Fetch moves for pokemon.id, items, and natures from backend
  useEffect(() => {
    if (!pokemon?.id) return;

    let active = true;
    const controller = new AbortController();

    setLoading(true);
    setErrorMsg('');

    Promise.all([
      fetch(`${API_BASE}/pokemon/${pokemon.id}/moves`, { signal: controller.signal }),
      fetch(`${API_BASE}/items`, { signal: controller.signal }),
      fetch(`${API_BASE}/natures`, { signal: controller.signal }),
    ])
      .then(async ([movesRes, itemsRes, naturesRes]) => {
        if (!movesRes.ok || !itemsRes.ok || !naturesRes.ok) {
          throw new Error('Failed to load customization data from backend.');
        }
        const [movesData, itemsData, naturesData] = await Promise.all([
          movesRes.json(),
          itemsRes.json(),
          naturesRes.json(),
        ]);

        if (!active) return;

        const safeMoves = Array.isArray(movesData) ? movesData : [];
        const safeItems = Array.isArray(itemsData) ? itemsData : [];
        const safeNatures = Array.isArray(naturesData) ? naturesData : [];

        setMovesCatalog(safeMoves);
        setItemsCatalog(safeItems);
        setNaturesCatalog(safeNatures);

        const initKey = `${pokemon.id}-${reloadNonce}`;
        if (initializedForIdRef.current !== initKey) {
          initializedForIdRef.current = initKey;
          const hydrated = buildInitialState(pokemon, initialConfig, safeNatures);
          setLevel(hydrated.level);
          setAbility(hydrated.ability);
          setItemName(hydrated.item);
          setNatureName(hydrated.nature);
          setShiny(hydrated.shiny);
          setSelectedMoves(hydrated.moves);
          setEvs(hydrated.evs);
          setIvs(hydrated.ivs);
          setIsSuggestedBuild(false);
          setTargetSlotIndex(0);
        }

        setLoading(false);
      })
      .catch((err) => {
        if (!active || err.name === 'AbortError') return;
        setErrorMsg(
          'Unable to fetch moves, items, or natures from localhost:5000. Verify the server is running and retry.'
        );
        setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [pokemon, initialConfig, reloadNonce]);

  // Escape key closes customizer without saving
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (typeof onClose === 'function') {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const activeNatureObj = useMemo(() => {
    return (
      naturesCatalog.find(
        (n) => String(n.name).toLowerCase() === String(natureName).toLowerCase()
      ) || {
        id: String(natureName || 'hardy').toLowerCase(),
        name: natureName || 'Hardy',
        increases: null,
        decreases: null,
      }
    );
  }, [naturesCatalog, natureName]);

  const selectedItemObj = useMemo(() => {
    if (!itemName) return null;
    return (
      itemsCatalog.find(
        (it) => String(it.name).toLowerCase() === String(itemName).toLowerCase()
      ) || null
    );
  }, [itemsCatalog, itemName]);

  const filteredItems = useMemo(() => {
    const q = itemSearch.trim().toLowerCase();
    if (!q) return itemsCatalog;
    return itemsCatalog.filter(
      (it) =>
        String(it.name || '').toLowerCase().includes(q) ||
        String(it.description || '').toLowerCase().includes(q)
    );
  }, [itemsCatalog, itemSearch]);

  const moveTypeOptions = useMemo(() => {
    const set = new Set();
    for (const m of movesCatalog) {
      if (m.type) set.add(m.type);
    }
    return ['ALL', ...Array.from(set).sort()];
  }, [movesCatalog]);

  const filteredMoves = useMemo(() => {
    const q = moveSearch.trim().toLowerCase();
    return movesCatalog.filter((m) => {
      if (moveTypeFilter !== 'ALL' && m.type !== moveTypeFilter) {
        return false;
      }
      if (
        moveCategoryFilter !== 'ALL' &&
        String(m.category || '').toLowerCase() !== moveCategoryFilter.toLowerCase()
      ) {
        return false;
      }
      if (!q) return true;
      return (
        String(m.name || '').toLowerCase().includes(q) ||
        String(m.type || '').toLowerCase().includes(q) ||
        String(m.description || '').toLowerCase().includes(q)
      );
    });
  }, [movesCatalog, moveSearch, moveTypeFilter, moveCategoryFilter]);

  const moveLookupByName = useMemo(() => {
    const map = new Map();
    for (const m of movesCatalog) {
      if (m.name) {
        map.set(String(m.name).toLowerCase(), m);
      }
    }
    return map;
  }, [movesCatalog]);

  const selectedMoveSet = useMemo(
    () => new Set(selectedMoves.map((m) => String(m).toLowerCase())),
    [selectedMoves]
  );

  const totalEvsUsed = useMemo(
    () => STAT_KEYS.reduce((acc, k) => acc + (Number(evs[k]) || 0), 0),
    [evs]
  );

  const remainingEvs = Math.max(0, MAX_EV_TOTAL - totalEvsUsed);

  const baseStatTotal = useMemo(
    () => getBaseStatTotal(pokemon?.stats),
    [pokemon?.stats]
  );

  const calculatedStats = useMemo(
    () =>
      calculateActualStats({
        pokemon,
        level,
        evs,
        ivs,
        natureObj: activeNatureObj,
      }),
    [pokemon, level, evs, ivs, activeNatureObj]
  );

  // EV & IV handlers
  const handleEvChange = useCallback(
    (statKey, rawValue) => {
      setEvs((prev) => {
        const desired = clampInt(rawValue, 0, MAX_EV_PER_STAT, 0);
        const otherSum = STAT_KEYS.reduce(
          (sum, k) => (k === statKey ? sum : sum + (Number(prev[k]) || 0)),
          0
        );
        const maxAllowedByBudget = Math.max(0, MAX_EV_TOTAL - otherSum);
        const finalVal = Math.min(desired, MAX_EV_PER_STAT, maxAllowedByBudget);

        if (desired > finalVal && desired > 0) {
          notify(`Capped ${statKey.toUpperCase()} EV at ${finalVal} (510 total max).`);
        }

        return {
          ...prev,
          [statKey]: finalVal,
        };
      });
      setIsSuggestedBuild(false);
    },
    [notify]
  );

  const handleIvChange = useCallback((statKey, rawValue) => {
    const nextVal = clampInt(rawValue, 0, MAX_IV_PER_STAT, DEFAULT_IV);
    setIvs((prev) => ({
      ...prev,
      [statKey]: nextVal,
    }));
    setIsSuggestedBuild(false);
  }, []);

  // Moveset handlers
  const handleSelectMoveFromLibrary = useCallback(
    (moveObj) => {
      if (!moveObj?.name) return;
      const lowerName = String(moveObj.name).toLowerCase();

      if (selectedMoveSet.has(lowerName)) {
        notify(`${moveObj.name} is already in your moveset.`);
        return;
      }

      setSelectedMoves((prev) => {
        const next = [...prev];
        if (next.length < MAX_MOVES) {
          if (targetSlotIndex < next.length) {
            next[targetSlotIndex] = moveObj.name;
          } else {
            next.push(moveObj.name);
          }
          setTargetSlotIndex(Math.min(MAX_MOVES - 1, next.length));
        } else {
          const slotToReplace = Math.min(MAX_MOVES - 1, Math.max(0, targetSlotIndex));
          next[slotToReplace] = moveObj.name;
        }
        return next;
      });
      setIsSuggestedBuild(false);
    },
    [selectedMoveSet, targetSlotIndex, notify]
  );

  const handleRemoveMoveAt = useCallback((idx) => {
    setSelectedMoves((prev) => prev.filter((_, i) => i !== idx));
    setTargetSlotIndex(0);
    setIsSuggestedBuild(false);
  }, []);

  // Auto Build: uses real Pokémon stats, types, backend moves, and backend items
  const handleAutoBuild = useCallback(() => {
    if (!pokemon) return;

    const baseAtk = Number(pokemon.stats?.atk) || 50;
    const baseSpa = Number(pokemon.stats?.spa) || 50;
    const baseSpe = Number(pokemon.stats?.spe) || 50;
    const baseHp = Number(pokemon.stats?.hp) || 50;
    const baseDef = Number(pokemon.stats?.def) || 50;
    const baseSpd = Number(pokemon.stats?.spd) || 50;

    const prefersSpecial = baseSpa > baseAtk;
    const isFast = baseSpe >= 85;
    const isBulky = baseHp + baseDef + baseSpd >= 265 && !isFast;
    const pokemonTypes = Array.isArray(pokemon.types) ? pokemon.types : [];

    // 1. Pick suitable Nature from backend natures
    let chosenNature = naturesCatalog[0]?.name || 'Hardy';
    if (naturesCatalog.length > 0) {
      const targetIncrease = prefersSpecial ? 'spa' : isBulky ? (baseDef >= baseSpd ? 'def' : 'spd') : 'atk';
      const targetDecrease = prefersSpecial ? 'atk' : isBulky ? (prefersSpecial ? 'atk' : 'spa') : 'spa';

      const exactMatch = naturesCatalog.find(
        (n) => n.increases === targetIncrease && n.decreases === targetDecrease
      );
      const incMatch = naturesCatalog.find((n) => n.increases === targetIncrease);
      chosenNature = exactMatch?.name || incMatch?.name || naturesCatalog[0].name;
    }

    // 2. Pick suitable EV spread (<= 252 per stat, <= 510 total)
    const nextEvs = createUniformStatMap(0);
    if (isBulky && !isFast) {
      nextEvs.hp = 252;
      if (prefersSpecial) {
        nextEvs.spa = 252;
        nextEvs.spd = 6;
      } else {
        nextEvs.atk = 252;
        nextEvs.def = 6;
      }
    } else if (prefersSpecial) {
      nextEvs.spa = 252;
      nextEvs.spe = 252;
      nextEvs.hp = 6;
    } else {
      nextEvs.atk = 252;
      nextEvs.spe = 252;
      nextEvs.hp = 6;
    }

    // 3. Score backend moves (STAB, attacking style, coverage, status utility)
    const scoredMoves = movesCatalog
      .filter((m) => m && m.name)
      .map((m) => {
        const cat = String(m.category || '').toLowerCase();
        const power = Number(m.power) || 0;
        const isStab = pokemonTypes.includes(m.type);
        const priority = Number(m.priority) || 0;

        let score = 0;
        if (cat === 'physical' || cat === 'special') {
          score += power;
          if (isStab) score += 45;
          if (
            (prefersSpecial && cat === 'special') ||
            (!prefersSpecial && cat === 'physical')
          ) {
            score += 35;
          } else {
            score -= 15;
          }
          if (priority > 0) score += 12;
        } else if (cat === 'status') {
          score += 38;
        }

        return { move: m, score };
      })
      .sort((a, b) => b.score - a.score);

    const pickedMoves = [];
    const pickedMoveKeys = new Set();
    const seenAttackTypes = new Set();

    // Prioritize top attacking moves (STAB + coverage)
    for (const entry of scoredMoves) {
      if (pickedMoves.length >= 3) break;
      const cat = String(entry.move.category || '').toLowerCase();
      if (cat !== 'physical' && cat !== 'special') continue;
      const key = String(entry.move.name).toLowerCase();
      if (pickedMoveKeys.has(key)) continue;

      const isStab = pokemonTypes.includes(entry.move.type);
      if (isStab || !seenAttackTypes.has(entry.move.type) || pickedMoves.length < 2) {
        pickedMoves.push(entry.move.name);
        pickedMoveKeys.add(key);
        seenAttackTypes.add(entry.move.type);
      }
    }

    // Fill remaining slot(s) with highest-scoring remaining move (status or coverage)
    for (const entry of scoredMoves) {
      if (pickedMoves.length >= MAX_MOVES) break;
      const key = String(entry.move.name).toLowerCase();
      if (!pickedMoveKeys.has(key)) {
        pickedMoves.push(entry.move.name);
        pickedMoveKeys.add(key);
      }
    }

    // 4. Pick suitable item from backend items if available
    let chosenItem = itemName;
    if (itemsCatalog.length > 0) {
      const scoredItems = itemsCatalog
        .map((it) => {
          const desc = String(it.description || '').toLowerCase();
          const name = String(it.name || '').toLowerCase();
          let s = 0;
          if (desc.includes('damage') || desc.includes('attack') || name.includes('orb')) {
            s += prefersSpecial ? (desc.includes('special') ? 25 : 12) : desc.includes('attack') ? 20 : 12;
          }
          if (isBulky && (desc.includes('hp') || desc.includes('defense') || name.includes('leftovers'))) {
            s += 22;
          }
          if (isFast && (desc.includes('speed') || name.includes('scarf') || name.includes('band'))) {
            s += 18;
          }
          return { item: it, score: s };
        })
        .sort((a, b) => b.score - a.score);

      chosenItem = scoredItems[0]?.item?.name || itemsCatalog[0].name;
    }

    setNatureName(chosenNature);
    setEvs(nextEvs);
    setSelectedMoves(pickedMoves);
    if (chosenItem) {
      setItemName(chosenItem);
    }
    setIsSuggestedBuild(true);
    notify('Generated suggested build from stats and backend data.');
  }, [pokemon, naturesCatalog, movesCatalog, itemsCatalog, itemName, notify]);

  const canSave = selectedMoves.length >= 1 && selectedMoves.length <= MAX_MOVES;

  const handleSaveConfig = useCallback(() => {
    if (!pokemon) return;
    if (selectedMoves.length < 1) {
      notify('Select at least 1 move before saving.');
      return;
    }

    const payload = {
      species: pokemon.name,
      level: clampInt(level, 1, 100, 100),
      ability: ability || (Array.isArray(pokemon.abilities) ? pokemon.abilities[0] || '' : ''),
      item: itemName || null,
      nature: natureName,
      shiny: Boolean(shiny),
      moves: selectedMoves.slice(0, MAX_MOVES),
      evs: {
        hp: clampInt(evs.hp, 0, MAX_EV_PER_STAT, 0),
        atk: clampInt(evs.atk, 0, MAX_EV_PER_STAT, 0),
        def: clampInt(evs.def, 0, MAX_EV_PER_STAT, 0),
        spa: clampInt(evs.spa, 0, MAX_EV_PER_STAT, 0),
        spd: clampInt(evs.spd, 0, MAX_EV_PER_STAT, 0),
        spe: clampInt(evs.spe, 0, MAX_EV_PER_STAT, 0),
      },
      ivs: {
        hp: clampInt(ivs.hp, 0, MAX_IV_PER_STAT, DEFAULT_IV),
        atk: clampInt(ivs.atk, 0, MAX_IV_PER_STAT, DEFAULT_IV),
        def: clampInt(ivs.def, 0, MAX_IV_PER_STAT, DEFAULT_IV),
        spa: clampInt(ivs.spa, 0, MAX_IV_PER_STAT, DEFAULT_IV),
        spd: clampInt(ivs.spd, 0, MAX_IV_PER_STAT, DEFAULT_IV),
        spe: clampInt(ivs.spe, 0, MAX_IV_PER_STAT, DEFAULT_IV),
      },
    };

    if (typeof onSave === 'function') {
      onSave(payload);
    } else {
      console.log('[PokemonCustomizer] Saved config:', payload);
    }
  }, [
    pokemon,
    selectedMoves,
    level,
    ability,
    itemName,
    natureName,
    shiny,
    evs,
    ivs,
    onSave,
    notify,
  ]);

  if (!pokemon) return null;

  return (
    <div
      className="pc-overlay"
      role="dialog"
      aria-modal="true"
      aria-label={`Customize ${pokemon.name}`}
    >
      <div className="pc-backdrop" onClick={onClose} aria-hidden="true" />
      <div className="pc-scanlines" aria-hidden="true" />

      <div className="pc-console">
        {/* ==================== HEADER BAR ==================== */}
        <header className="pc-header">
          <div className="pc-header-left">
            <span className="pc-badge-gold">BATTLE PREP • PHASE 5</span>
            <h1 className="pc-title">
              CUSTOMIZE {String(pokemon.name || '').toUpperCase()}
            </h1>
            <span className="pc-dex-tag">{formatDexNumber(pokemon.id)}</span>
          </div>

          <div className="pc-header-right">
            {formNotice && (
              <div className="pc-notice" role="status" aria-live="polite">
                {formNotice}
              </div>
            )}

            <button
              type="button"
              className="pc-autobuild-btn"
              onClick={handleAutoBuild}
              disabled={loading || movesCatalog.length === 0}
              title="Generate a suggested build from Pokémon stats and backend moves/items"
            >
              <Wand2 size={15} />
              <span>AUTO BUILD</span>
            </button>

            <button
              type="button"
              className="pc-close-btn"
              onClick={onClose}
              aria-label="Close customizer without saving"
            >
              <X size={18} />
            </button>
          </div>
        </header>

        {/* Suggested build disclaimer banner */}
        {isSuggestedBuild && (
          <div className="pc-disclaimer-banner" role="note">
            <Info size={15} className="pc-info-icon" />
            <span>
              <strong>Suggested Build:</strong> Generated automatically from base stats and backend
              moves/items as a starting setup. Learnable moves do not guarantee competitive or
              battle-format legality.
            </span>
          </div>
        )}

        {/* Loading / Error / Console Content */}
        {loading ? (
          <div className="pc-state-panel" role="status">
            <div className="pc-spinner" aria-hidden="true" />
            <p className="pc-state-heading">INITIALIZING BATTLE PREP CONSOLE...</p>
            <span className="pc-state-copy">
              Loading move pool, held items, and nature modifiers for {pokemon.name}
            </span>
          </div>
        ) : errorMsg ? (
          <div className="pc-state-panel is-error" role="alert">
            <ShieldAlert size={32} className="pc-error-icon" />
            <p className="pc-state-heading">CUSTOMIZATION DATA UNAVAILABLE</p>
            <span className="pc-state-copy">{errorMsg}</span>
            <button
              type="button"
              className="pc-retry-btn"
              onClick={() => setReloadNonce((n) => n + 1)}
            >
              <RefreshCw size={15} />
              <span>RETRY</span>
            </button>
          </div>
        ) : (
          <div className="pc-body-grid">
            {/* ==================== COL 1: OVERVIEW & LIVE STATS ==================== */}
            <section className="pc-col pc-overview-col" aria-label="Pokémon Overview and Stats">
              <div className="pc-section-head">
                <Sparkles size={15} className="pc-gold" />
                <h2>POKÉMON OVERVIEW</h2>
              </div>

              <div className="pc-hero-card">
                <div className="pc-hero-stage">
                  <div className="pc-hero-platform" aria-hidden="true" />
                  <HeroAnimatedSprite pokemon={pokemon} shiny={shiny} />
                </div>

                <div className="pc-hero-info">
                  <div className="pc-hero-name-row">
                    <span className="pc-hero-name">{pokemon.name}</span>
                    <span className="pc-hero-dex">{formatDexNumber(pokemon.id)}</span>
                  </div>

                  <div className="pc-types-row">
                    {(pokemon.types || []).map((t) => (
                      <TypePill key={t} type={t} />
                    ))}
                  </div>

                  <div className="pc-level-shiny-row">
                    <label className="pc-level-control">
                      <span>LV.</span>
                      <input
                        type="number"
                        min={1}
                        max={100}
                        value={level}
                        onChange={(e) => {
                          setLevel(clampInt(e.target.value, 1, 100, 100));
                          setIsSuggestedBuild(false);
                        }}
                        aria-label="Pokémon Level (1 to 100)"
                      />
                    </label>

                    <button
                      type="button"
                      className={`pc-shiny-toggle ${shiny ? 'is-shiny' : ''}`}
                      onClick={() => setShiny((s) => !s)}
                      aria-pressed={shiny}
                    >
                      <Sparkles size={13} />
                      <span>{shiny ? 'SHINY' : 'NORMAL'}</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Base Stats & BST + Calculated Actual Stats */}
              <div className="pc-stats-card">
                <div className="pc-stats-top">
                  <span>BASE STATS (BST: {baseStatTotal})</span>
                  <span className="pc-calc-tag">LV.{level} ACTUAL</span>
                </div>

                <div className="pc-stat-list">
                  {STAT_META.map((st) => {
                    const baseVal = Number(pokemon.stats?.[st.key]) || 0;
                    const calcVal = calculatedStats[st.key] ?? 0;
                    const pct = Math.min(100, Math.max(5, (baseVal / 255) * 100));
                    const natEffect =
                      st.key === 'hp'
                        ? null
                        : activeNatureObj.increases === st.key &&
                            activeNatureObj.decreases !== st.key
                          ? 'up'
                          : activeNatureObj.decreases === st.key &&
                              activeNatureObj.increases !== st.key
                            ? 'down'
                            : null;

                    return (
                      <div key={st.key} className="pc-stat-item">
                        <div className="pc-stat-label-group">
                          <span className="pc-stat-code">{st.label}</span>
                          {natEffect === 'up' && (
                            <span className="pc-nat-arrow is-up" title="Nature +10%">
                              ▲
                            </span>
                          )}
                          {natEffect === 'down' && (
                            <span className="pc-nat-arrow is-down" title="Nature -10%">
                              ▼
                            </span>
                          )}
                        </div>

                        <span className="pc-stat-base" title="Base Stat">
                          {baseVal}
                        </span>

                        <div className="pc-stat-bar-track" aria-hidden="true">
                          <div
                            className="pc-stat-bar-fill"
                            style={{
                              '--bar-pct': `${pct}%`,
                              '--bar-color': st.color,
                            }}
                          />
                        </div>

                        <span className="pc-stat-actual" title="Calculated Stat">
                          {calcVal}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* ==================== COL 2: CONFIG, EV/IV & MOVES ==================== */}
            <section
              className="pc-col pc-config-col"
              aria-label="Ability, Nature, Item, EVs, IVs and Moveset"
            >
              {/* Ability, Nature & Held Item */}
              <div className="pc-section-head">
                <Sliders size={15} className="pc-gold" />
                <h2>LOADOUT &amp; CONDITIONING</h2>
              </div>

              <div className="pc-loadout-grid">
                {/* Ability */}
                <label className="pc-field-box">
                  <span className="pc-field-label">ABILITY</span>
                  <select
                    value={ability}
                    onChange={(e) => {
                      setAbility(e.target.value);
                      setIsSuggestedBuild(false);
                    }}
                  >
                    {(pokemon.abilities || []).length === 0 ? (
                      <option value="">Default Ability</option>
                    ) : (
                      (pokemon.abilities || []).map((ab) => (
                        <option key={ab} value={ab}>
                          {ab}
                        </option>
                      ))
                    )}
                  </select>
                </label>

                {/* Nature */}
                <div className="pc-field-box">
                  <label className="pc-field-label" htmlFor="pc-nature-select">
                    NATURE (25)
                  </label>
                  <select
                    id="pc-nature-select"
                    value={natureName}
                    onChange={(e) => {
                      setNatureName(e.target.value);
                      setIsSuggestedBuild(false);
                    }}
                  >
                    {naturesCatalog.map((n) => (
                      <option key={n.id || n.name} value={n.name}>
                        {n.name}
                      </option>
                    ))}
                  </select>
                  <span className="pc-nature-effect">
                    {activeNatureObj.increases &&
                    activeNatureObj.decreases &&
                    activeNatureObj.increases !== activeNatureObj.decreases ? (
                      <>
                        <strong className="is-plus">
                          +{activeNatureObj.increases.toUpperCase()}
                        </strong>{' '}
                        /{' '}
                        <strong className="is-minus">
                          -{activeNatureObj.decreases.toUpperCase()}
                        </strong>
                      </>
                    ) : (
                      <span className="is-neutral">Neutral (no stat modifier)</span>
                    )}
                  </span>
                </div>

                {/* Searchable Held Item */}
                <div className="pc-field-box pc-item-box">
                  <div className="pc-item-head">
                    <label className="pc-field-label" htmlFor="pc-item-search">
                      HELD ITEM
                    </label>
                    {itemName && (
                      <button
                        type="button"
                        className="pc-clear-item-btn"
                        onClick={() => {
                          setItemName('');
                          setIsSuggestedBuild(false);
                        }}
                      >
                        NO ITEM
                      </button>
                    )}
                  </div>

                  <div className="pc-mini-search">
                    <Search size={13} />
                    <input
                      id="pc-item-search"
                      type="text"
                      value={itemSearch}
                      onChange={(e) => setItemSearch(e.target.value)}
                      placeholder="Filter held items..."
                    />
                  </div>

                  <select
                    aria-label="Select held item"
                    value={itemName}
                    onChange={(e) => {
                      setItemName(e.target.value);
                      setIsSuggestedBuild(false);
                    }}
                  >
                    <option value="">— No Held Item —</option>
                    {filteredItems.map((it) => (
                      <option key={it.id || it.name} value={it.name}>
                        {it.name}
                      </option>
                    ))}
                  </select>

                  <p className="pc-item-desc">
                    {itemName
                      ? selectedItemObj?.description ||
                        `Equipped: ${itemName}.`
                      : 'No held item equipped.'}
                  </p>
                </div>
              </div>

              {/* EV & IV Customization */}
              <div className="pc-eviv-card">
                <div className="pc-eviv-header">
                  <span>EV &amp; IV TRAINING</span>
                  <span
                    className={`pc-ev-budget ${remainingEvs === 0 ? 'is-full' : ''}`}
                  >
                    EV LEFT: {remainingEvs} / {MAX_EV_TOTAL}
                  </span>
                </div>

                <div className="pc-eviv-cols-head">
                  <span>STAT</span>
                  <span>EV (0–252)</span>
                  <span>IV (0–31)</span>
                </div>

                <div className="pc-eviv-rows">
                  {STAT_META.map((st) => {
                    const evVal = evs[st.key] ?? 0;
                    const ivVal = ivs[st.key] ?? DEFAULT_IV;
                    return (
                      <div key={st.key} className="pc-eviv-row">
                        <span className="pc-eviv-stat">{st.label}</span>

                        <div className="pc-ev-input-wrap">
                          <input
                            type="range"
                            min={0}
                            max={MAX_EV_PER_STAT}
                            step={4}
                            value={evVal}
                            onChange={(e) => handleEvChange(st.key, e.target.value)}
                            aria-label={`${st.label} EV slider`}
                          />
                          <input
                            type="number"
                            min={0}
                            max={MAX_EV_PER_STAT}
                            value={evVal}
                            onChange={(e) => handleEvChange(st.key, e.target.value)}
                            aria-label={`${st.label} EV value`}
                          />
                        </div>

                        <input
                          type="number"
                          className="pc-iv-input"
                          min={0}
                          max={MAX_IV_PER_STAT}
                          value={ivVal}
                          onChange={(e) => handleIvChange(st.key, e.target.value)}
                          aria-label={`${st.label} IV value`}
                        />
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Selected 4-Slot Moveset */}
              <div className="pc-moveset-card">
                <div className="pc-moveset-header">
                  <span>ACTIVE MOVESET ({selectedMoves.length}/4)</span>
                  <span className="pc-moveset-hint">
                    {selectedMoves.length === 0
                      ? '1 move minimum required'
                      : 'Click slot to target replacement'}
                  </span>
                </div>

                <div className="pc-slots-grid">
                  {Array.from({ length: MAX_MOVES }, (_, idx) => {
                    const mName = selectedMoves[idx];
                    const moveInfo = mName
                      ? moveLookupByName.get(String(mName).toLowerCase())
                      : null;
                    const isTargeted = targetSlotIndex === idx;

                    return (
                      <div
                        key={`move-slot-${idx}`}
                        className={`pc-move-slot ${mName ? 'is-filled' : 'is-empty'} ${
                          isTargeted ? 'is-targeted' : ''
                        }`}
                      >
                        <button
                          type="button"
                          className="pc-move-slot-select"
                          onClick={() => setTargetSlotIndex(idx)}
                          title="Target this slot when picking a move from the library"
                        >
                          <span className="pc-slot-index">M{idx + 1}</span>
                          {mName ? (
                            <span className="pc-slot-move-name">{mName}</span>
                          ) : (
                            <span className="pc-slot-move-empty">
                              {idx === 0 ? 'REQUIRED SLOT' : 'EMPTY SLOT'}
                            </span>
                          )}
                          {moveInfo?.type && <TypePill type={moveInfo.type} />}
                        </button>

                        {mName && (
                          <button
                            type="button"
                            className="pc-slot-clear-btn"
                            onClick={() => handleRemoveMoveAt(idx)}
                            aria-label={`Remove ${mName}`}
                            title={`Remove ${mName}`}
                          >
                            <Trash2 size={13} />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* ==================== COL 3: SEARCHABLE MOVE LIBRARY ==================== */}
            <section className="pc-col pc-library-col" aria-label="Move Library">
              <div className="pc-section-head">
                <Zap size={15} className="pc-gold" />
                <h2>MOVE LIBRARY</h2>
                <span className="pc-lib-count">{filteredMoves.length}</span>
              </div>

              <div className="pc-lib-filters">
                <label className="pc-mini-search pc-lib-search">
                  <Search size={14} />
                  <input
                    type="text"
                    value={moveSearch}
                    onChange={(e) => setMoveSearch(e.target.value)}
                    placeholder="Search moves or effects..."
                    aria-label="Search moves"
                  />
                  {moveSearch && (
                    <button
                      type="button"
                      className="pc-clear-btn"
                      onClick={() => setMoveSearch('')}
                      aria-label="Clear move search"
                    >
                      <X size={13} />
                    </button>
                  )}
                </label>

                <div className="pc-lib-filter-row">
                  <select
                    value={moveTypeFilter}
                    onChange={(e) => setMoveTypeFilter(e.target.value)}
                    aria-label="Filter moves by type"
                  >
                    {moveTypeOptions.map((t) => (
                      <option key={t} value={t}>
                        {t === 'ALL' ? 'ALL TYPES' : t.toUpperCase()}
                      </option>
                    ))}
                  </select>

                  <select
                    value={moveCategoryFilter}
                    onChange={(e) => setMoveCategoryFilter(e.target.value)}
                    aria-label="Filter moves by category"
                  >
                    <option value="ALL">ALL CATEGORIES</option>
                    <option value="Physical">PHYSICAL</option>
                    <option value="Special">SPECIAL</option>
                    <option value="Status">STATUS</option>
                  </select>
                </div>
              </div>

              <div className="pc-move-list" role="list">
                {filteredMoves.length === 0 ? (
                  <div className="pc-empty-moves">
                    <p>No moves match the current search or filters.</p>
                  </div>
                ) : (
                  filteredMoves.map((m) => {
                    const isAlreadyPicked = selectedMoveSet.has(
                      String(m.name || '').toLowerCase()
                    );
                    const cat = String(m.category || 'Status');
                    const isStatusMove = cat.toLowerCase() === 'status';
                    const bypassesAccuracy = m.accuracy === true;

                    return (
                      <div
                        key={m.id || m.name}
                        role="listitem"
                        className={`pc-move-card ${isAlreadyPicked ? 'is-picked' : ''}`}
                      >
                        <div className="pc-move-card-top">
                          <div className="pc-move-title-group">
                            <strong className="pc-move-name">{m.name}</strong>
                            <TypePill type={m.type || 'Normal'} />
                            <span
                              className={`pc-cat-pill is-${cat.toLowerCase()}`}
                            >
                              {cat}
                            </span>
                          </div>

                          <button
                            type="button"
                            className="pc-pick-move-btn"
                            disabled={isAlreadyPicked}
                            onClick={() => handleSelectMoveFromLibrary(m)}
                          >
                            {isAlreadyPicked ? (
                              <>
                                <Check size={13} />
                                <span>SET</span>
                              </>
                            ) : (
                              <span>
                                {selectedMoves.length < MAX_MOVES
                                  ? '+ ADD'
                                  : `SET M${Math.min(MAX_MOVES, targetSlotIndex + 1)}`}
                              </span>
                            )}
                          </button>
                        </div>

                        <div className="pc-move-metrics">
                          {isStatusMove ? (
                            <span className="pc-metric is-status">STATUS (NO DIRECT DMG)</span>
                          ) : (
                            <span className="pc-metric">
                              PWR: <strong>{m.power ?? '—'}</strong>
                            </span>
                          )}
                          <span className="pc-metric">
                            ACC:{' '}
                            <strong>
                              {bypassesAccuracy
                                ? 'NEVER MISS'
                                : m.accuracy != null
                                  ? `${m.accuracy}%`
                                  : '—'}
                            </strong>
                          </span>
                          <span className="pc-metric">
                            PP: <strong>{m.pp ?? '—'}</strong>
                          </span>
                          <span className="pc-metric">
                            PRIO: <strong>{m.priority ?? 0}</strong>
                          </span>
                        </div>

                        {m.description && (
                          <p className="pc-move-desc">{m.description}</p>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </section>
          </div>
        )}

        {/* ==================== FOOTER ACTIONS ==================== */}
        <footer className="pc-footer">
          <button type="button" className="pc-cancel-btn" onClick={onClose}>
            CANCEL
          </button>

          <div className="pc-footer-status">
            {!canSave ? (
              <span className="pc-footer-warn">Select at least 1 move to save build</span>
            ) : (
              <span className="pc-footer-ok">
                {selectedMoves.length} move{selectedMoves.length > 1 ? 's' : ''} equipped • Lv.{level}
              </span>
            )}
          </div>

          <button
            type="button"
            className="pc-save-btn"
            onClick={handleSaveConfig}
            disabled={loading || !canSave}
          >
            <Save size={16} />
            <span>SAVE BUILD</span>
          </button>
        </footer>
      </div>
    </div>
  );
}