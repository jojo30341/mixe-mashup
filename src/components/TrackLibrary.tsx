import { useMemo, useRef, useState, useEffect } from 'react';
import {
  Plus,
  Search,
  Infinity as InfinityIcon,
  Lightbulb,
  Clock,
  Star,
  Music2,
  Disc,
  Radio,
  Sparkles,
  Flame,
  Waves,
  FolderPlus,
  Upload,
  ChevronDown,
  ChevronUp,
  ArrowUpDown,
  Trash2,
} from 'lucide-react';
import type {
  AnalysisQueueItem,
  CamelotCode,
  DeckId,
  KeyNotation,
  LibraryFilters,
  Playlist,
  SavedMashup,
  Track,
} from '../types/audio';
import {
  ALL_CAMELOT_CODES,
  CAMELOT_KEYS,
  formatKey,
  getCompatibility,
} from '../utils/camelot';
import { CoverArt } from './CoverArt';

interface TrackLibraryProps {
  tracks: Track[];
  playlists: Playlist[];
  activePlaylistId: string;
  onSelectPlaylist: (id: string) => void;
  onCreatePlaylist: (name: string) => void;
  onDeletePlaylist: (id: string) => void;
  savedMashups: SavedMashup[];
  onLoadMashup: (m: SavedMashup) => void;
  analysisQueue: AnalysisQueueItem[];
  dynamicSuggestionIds: Set<string>;
  deckATrack: Track;
  deckBTrackId: string;
  notation: KeyNotation;
  filters: LibraryFilters;
  onChangeFilters: (next: LibraryFilters) => void;
  onResetFilters: () => void;
  onLoadTrack: (trackId: string, deckId: DeckId) => void;
  onImportFiles: (files: FileList | File[]) => void;
  fullHeight?: boolean;
}

type SortKey = 'index' | 'compat' | 'artist' | 'title' | 'key' | 'chordPace' | 'bpm' | 'energy';

function renderPlaylistIcon(icon: string, active: boolean) {
  const cls = `w-3.5 h-3.5 shrink-0 ${active ? 'text-[#111316]' : ''}`;
  switch (icon) {
    case 'all': return <InfinityIcon className={cls} />;
    case 'dynamic': return <Lightbulb className={`${cls} ${active ? '' : 'text-amber-300'}`} />;
    case 'queue': return <Clock className={`${cls} ${active ? '' : 'text-sky-300'}`} />;
    case 'favorites': return <Star className={`${cls} ${active ? '' : 'text-yellow-400'}`} />;
    case 'techhouse': return <Disc className={`${cls} ${active ? '' : 'text-fuchsia-300'}`} />;
    case 'house': return <Radio className={`${cls} ${active ? '' : 'text-emerald-300'}`} />;
    case 'pop': return <Sparkles className={`${cls} ${active ? '' : 'text-amber-200'}`} />;
    case 'rock': return <Flame className={`${cls} ${active ? '' : 'text-rose-400'}`} />;
    case 'techno': return <Waves className={`${cls} ${active ? '' : 'text-slate-300'}`} />;
    case 'melodic': return <Music2 className={`${cls} ${active ? '' : 'text-cyan-300'}`} />;
    default: return <FolderPlus className={cls} />;
  }
}

export function TrackLibrary({
  tracks,
  playlists,
  activePlaylistId,
  onSelectPlaylist,
  onCreatePlaylist,
  onDeletePlaylist,
  savedMashups,
  onLoadMashup,
  analysisQueue,
  dynamicSuggestionIds,
  deckATrack,
  deckBTrackId,
  notation,
  filters,
  onChangeFilters,
  onResetFilters,
  onLoadTrack,
  onImportFiles,
  fullHeight = false,
}: TrackLibraryProps) {
  const [sortKey, setSortKey] = useState<SortKey>('title');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [openFilter, setOpenFilter] = useState<'key' | 'tempo' | 'energy' | 'genre' | null>(null);
  const [creatingPlaylist, setCreatingPlaylist] = useState(false);
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const filterBarRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (filterBarRef.current && !filterBarRef.current.contains(e.target as Node)) {
        setOpenFilter(null);
      }
    };
    if (openFilter) document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [openFilter]);

  const activePlaylist = playlists.find((p) => p.id === activePlaylistId) || playlists[0];

  const genres = useMemo(() => {
    const set = new Set<string>(tracks.map((t) => t.genre));
    return ['ALL', ...Array.from(set).sort()];
  }, [tracks]);

  const getPlaylistCount = (pl: Playlist): number => {
    if (pl.id === 'all') return tracks.length;
    if (pl.id === 'dynamic') return dynamicSuggestionIds.size;
    if (pl.id === 'queue') return analysisQueue.filter((q) => q.status !== 'done').length;
    if (pl.id === 'favorites') return savedMashups.length;
    if (pl.type === 'genre' && pl.genreFilter) {
      return tracks.filter((t) => t.genre === pl.genreFilter).length;
    }
    return pl.trackIds.length;
  };

  const playlistTracks = useMemo(() => {
    if (!activePlaylist || activePlaylist.id === 'all') return tracks;
    if (activePlaylist.id === 'dynamic') {
      return tracks.filter((t) => dynamicSuggestionIds.has(t.id));
    }
    if (activePlaylist.type === 'genre' && activePlaylist.genreFilter) {
      return tracks.filter((t) => t.genre === activePlaylist.genreFilter);
    }
    if (activePlaylist.type === 'custom') {
      const idSet = new Set(activePlaylist.trackIds);
      return tracks.filter((t) => idSet.has(t.id));
    }
    return tracks;
  }, [activePlaylist, tracks, dynamicSuggestionIds]);

  const filteredAndSorted = useMemo(() => {
    const q = filters.search.trim().toLowerCase();
    const list = playlistTracks.filter((t) => {
      if (q) {
        const hay = `${t.artist} ${t.title} ${t.genre} ${t.camelot} ${CAMELOT_KEYS[t.camelot].shortStandard}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (filters.key !== 'ALL' && t.camelot !== filters.key) return false;
      if (t.bpm < filters.bpmMin || t.bpm > filters.bpmMax) return false;
      if (t.energy < filters.energyMin || t.energy > filters.energyMax) return false;
      if (filters.genre !== 'ALL' && t.genre !== filters.genre) return false;
      return true;
    });

    const dir = sortDir === 'asc' ? 1 : -1;
    return [...list].sort((a, b) => {
      switch (sortKey) {
        case 'artist': return a.artist.localeCompare(b.artist) * dir;
        case 'title': return a.title.localeCompare(b.title) * dir;
        case 'key': return (CAMELOT_KEYS[a.camelot].number - CAMELOT_KEYS[b.camelot].number) * dir;
        case 'chordPace': return a.chordPace.localeCompare(b.chordPace) * dir;
        case 'bpm': return (a.bpm - b.bpm) * dir;
        case 'energy': return (a.energy - b.energy) * dir;
        case 'compat': {
          const sa = getCompatibility(deckATrack.camelot, a.camelot).score;
          const sb = getCompatibility(deckATrack.camelot, b.camelot).score;
          return (sa - sb) * dir;
        }
        default: return 0;
      }
    });
  }, [playlistTracks, filters, sortKey, sortDir, deckATrack.camelot]);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir(key === 'compat' || key === 'energy' ? 'desc' : 'asc');
    }
  };

  const renderSortIcon = (key: SortKey) => {
    if (sortKey !== key) return <ArrowUpDown className="w-2.5 h-2.5 opacity-30" />;
    return sortDir === 'asc' ? (
      <ChevronUp className="w-3 h-3 text-[#4BB5FF]" />
    ) : (
      <ChevronDown className="w-3 h-3 text-[#4BB5FF]" />
    );
  };

  const submitNewPlaylist = () => {
    const trimmed = newPlaylistName.trim();
    if (!trimmed) return;
    onCreatePlaylist(trimmed);
    setNewPlaylistName('');
    setCreatingPlaylist(false);
  };

  const hasActiveFilters =
    filters.search !== '' ||
    filters.key !== 'ALL' ||
    filters.bpmMin > 60 ||
    filters.bpmMax < 180 ||
    filters.energyMin > 1 ||
    filters.energyMax < 10 ||
    filters.genre !== 'ALL';

  return (
    <div className={`flex gap-3 min-h-0 ${fullHeight ? 'flex-1 h-full' : 'flex-1 min-h-[270px]'}`}>
      {/* Left Playlists Sidebar */}
      <aside className="w-[216px] shrink-0 studio-panel-surface rounded-lg flex flex-col overflow-hidden">
        <div className="px-3.5 py-2.5 flex items-center justify-between border-b border-[#252A32]">
          <span className="text-[12.5px] font-semibold text-[#D6DCE5]">Playlists</span>
          <button
            type="button"
            onClick={() => setCreatingPlaylist((v) => !v)}
            title="Créer une playlist"
            aria-label="Créer une playlist"
            className="w-6 h-6 rounded-full bg-[#2E9DF2] hover:bg-[#41A9F8] text-white flex items-center justify-center transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>

        {creatingPlaylist && (
          <div className="p-2 border-b border-[#252A32] bg-[#1D2127] flex gap-1.5">
            <input
              type="text"
              value={newPlaylistName}
              onChange={(e) => setNewPlaylistName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') submitNewPlaylist();
                if (e.key === 'Escape') setCreatingPlaylist(false);
              }}
              placeholder="Nom du set…"
              autoFocus
              className="flex-1 min-w-0 px-2 py-1 text-[11.5px] bg-[#121418] border border-[#323843] rounded text-white focus:outline-none focus:border-[#2E9DF2]"
            />
            <button
              type="button"
              onClick={submitNewPlaylist}
              className="px-2 py-1 text-[11px] font-semibold bg-[#2E9DF2] text-white rounded cursor-pointer"
            >
              OK
            </button>
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-2 space-y-0.5">
          {playlists.map((pl) => {
            const active = pl.id === activePlaylistId;
            const count = getPlaylistCount(pl);
            return (
              <div
                key={pl.id}
                onClick={() => onSelectPlaylist(pl.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => e.key === 'Enter' && onSelectPlaylist(pl.id)}
                className={`group flex items-center justify-between gap-2 px-2.5 py-2 rounded-md text-[12px] cursor-pointer transition-colors ${
                  active
                    ? 'bg-[#F2F4F7] text-[#111316] font-semibold shadow-sm'
                    : 'text-[#C6CDD8] hover:bg-[#22262E] hover:text-white'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  {renderPlaylistIcon(pl.icon, active)}
                  <span className="truncate">{pl.name}</span>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <span className={`text-[11px] font-mono tabular-nums ${active ? 'text-[#4B5563]' : 'text-[#737C8C]'}`}>
                    {count === 0 ? 'vide' : `(${count})`}
                  </span>
                  {pl.type === 'custom' && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeletePlaylist(pl.id);
                      }}
                      title="Supprimer cette playlist"
                      className={`p-0.5 rounded opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer ${
                        active ? 'text-rose-600 hover:bg-rose-100' : 'text-rose-400 hover:bg-white/10'
                      }`}
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Local Audio Import Trigger */}
        <div className="p-2 border-t border-[#252A32]">
          <input
            ref={fileInputRef}
            type="file"
            accept="audio/*"
            multiple
            className="hidden"
            onChange={(e) => {
              if (e.target.files && e.target.files.length > 0) {
                onImportFiles(e.target.files);
                e.target.value = '';
              }
            }}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="w-full py-2 px-2.5 rounded-md bg-[#202630] hover:bg-[#2B3442] border border-dashed border-[#3E4C61] text-[11.5px] font-medium text-[#CFE3FA] flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
          >
            <Upload className="w-3.5 h-3.5 text-[#4BB5FF]" />
            <span>Importer MP3 / WAV</span>
          </button>
        </div>
      </aside>

      {/* Main Track Table Panel */}
      <div className="flex-1 min-w-0 studio-panel-surface rounded-lg flex flex-col overflow-hidden">
        {/* Table Toolbar */}
        <div
          ref={filterBarRef}
          className="px-3.5 py-2 border-b border-[#252A32] flex flex-wrap items-center justify-between gap-2.5 shrink-0"
        >
          <div className="flex items-center gap-2 min-w-0">
            {renderPlaylistIcon(activePlaylist.icon, false)}
            <h2 className="text-[13px] font-semibold text-white truncate">
              {activePlaylist.name}
            </h2>
            <span className="text-[12px] text-[#7D8696] font-mono tabular-nums whitespace-nowrap">
              ({activePlaylist.id === 'favorites'
                ? savedMashups.length
                : activePlaylist.id === 'queue'
                  ? analysisQueue.length
                  : filteredAndSorted.length}{' '}
              {activePlaylist.id === 'favorites' ? 'combos' : 'pistes'})
            </span>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            {/* Search Input */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#7F8897] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={filters.search}
                onChange={(e) => onChangeFilters({ ...filters, search: e.target.value })}
                placeholder="Rechercher…"
                className="w-44 lg:w-52 pl-8 pr-2.5 py-1.5 rounded-md bg-[#2A2E36] border border-[#383E4A] text-[12px] text-white placeholder:text-[#8E96A5] focus:outline-none focus:border-[#2E9DF2] transition-colors"
              />
            </div>

            {/* Key Filter */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setOpenFilter(openFilter === 'key' ? null : 'key')}
                className={`px-2.5 py-1.5 rounded-full text-[11.5px] font-medium flex items-center gap-1 border cursor-pointer whitespace-nowrap transition-colors ${
                  filters.key !== 'ALL'
                    ? 'bg-[#1E2E42] border-[#2E9DF2] text-[#E6F2FF]'
                    : 'bg-[#22262D] hover:bg-[#2C313B] border-[#333944] text-[#D0D6E0]'
                }`}
              >
                <span>{filters.key === 'ALL' ? 'Tonalité' : formatKey(filters.key, notation)}</span>
                <ChevronDown className="w-3 h-3 opacity-70" />
              </button>
              {openFilter === 'key' && (
                <div className="absolute right-0 mt-1.5 w-60 p-2.5 rounded-lg bg-[#1C2026] border border-[#343A46] shadow-2xl z-50">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[11px] font-semibold text-white">Filtrer par tonalité</span>
                    <button
                      type="button"
                      onClick={() => {
                        onChangeFilters({ ...filters, key: 'ALL' });
                        setOpenFilter(null);
                      }}
                      className="text-[10.5px] text-[#4BB5FF] hover:underline cursor-pointer"
                    >
                      Toutes
                    </button>
                  </div>
                  <div className="grid grid-cols-6 gap-1">
                    {ALL_CAMELOT_CODES.map((code: CamelotCode) => {
                      const info = CAMELOT_KEYS[code];
                      const active = filters.key === code;
                      return (
                        <button
                          key={code}
                          type="button"
                          onClick={() => {
                            onChangeFilters({ ...filters, key: active ? 'ALL' : code });
                            setOpenFilter(null);
                          }}
                          style={{ backgroundColor: info.color, color: info.textColor }}
                          className={`py-1 rounded text-[10px] font-mono font-bold cursor-pointer ${
                            active ? 'ring-2 ring-white scale-105' : 'opacity-90 hover:opacity-100'
                          }`}
                        >
                          {formatKey(code, notation)}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Tempo Filter */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setOpenFilter(openFilter === 'tempo' ? null : 'tempo')}
                className={`px-2.5 py-1.5 rounded-full text-[11.5px] font-medium flex items-center gap-1 border cursor-pointer whitespace-nowrap transition-colors ${
                  filters.bpmMin > 60 || filters.bpmMax < 180
                    ? 'bg-[#1E2E42] border-[#2E9DF2] text-[#E6F2FF]'
                    : 'bg-[#22262D] hover:bg-[#2C313B] border-[#333944] text-[#D0D6E0]'
                }`}
              >
                <span>Tempo</span>
                <ChevronDown className="w-3 h-3 opacity-70" />
              </button>
              {openFilter === 'tempo' && (
                <div className="absolute right-0 mt-1.5 w-52 p-3 rounded-lg bg-[#1C2026] border border-[#343A46] shadow-2xl z-50 text-[11.5px]">
                  <div className="flex justify-between text-[#AEB6C2] mb-1">
                    <span>BPM Min</span>
                    <span className="font-mono text-white">{filters.bpmMin}</span>
                  </div>
                  <input
                    type="range"
                    min={60}
                    max={filters.bpmMax}
                    value={filters.bpmMin}
                    onChange={(e) => onChangeFilters({ ...filters, bpmMin: Number(e.target.value) })}
                    className="w-full studio-slider mb-3"
                  />
                  <div className="flex justify-between text-[#AEB6C2] mb-1">
                    <span>BPM Max</span>
                    <span className="font-mono text-white">{filters.bpmMax}</span>
                  </div>
                  <input
                    type="range"
                    min={filters.bpmMin}
                    max={180}
                    value={filters.bpmMax}
                    onChange={(e) => onChangeFilters({ ...filters, bpmMax: Number(e.target.value) })}
                    className="w-full studio-slider"
                  />
                </div>
              )}
            </div>

            {/* Energy Filter */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setOpenFilter(openFilter === 'energy' ? null : 'energy')}
                className={`px-2.5 py-1.5 rounded-full text-[11.5px] font-medium flex items-center gap-1 border cursor-pointer whitespace-nowrap transition-colors ${
                  filters.energyMin > 1 || filters.energyMax < 10
                    ? 'bg-[#1E2E42] border-[#2E9DF2] text-[#E6F2FF]'
                    : 'bg-[#22262D] hover:bg-[#2C313B] border-[#333944] text-[#D0D6E0]'
                }`}
              >
                <span>Énergie</span>
                <ChevronDown className="w-3 h-3 opacity-70" />
              </button>
              {openFilter === 'energy' && (
                <div className="absolute right-0 mt-1.5 w-48 p-3 rounded-lg bg-[#1C2026] border border-[#343A46] shadow-2xl z-50 text-[11.5px]">
                  <div className="flex justify-between text-[#AEB6C2] mb-1">
                    <span>Niveau min</span>
                    <span className="font-mono text-white">{filters.energyMin}</span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={10}
                    value={filters.energyMin}
                    onChange={(e) => onChangeFilters({ ...filters, energyMin: Number(e.target.value) })}
                    className="w-full studio-slider mb-3"
                  />
                  <div className="flex justify-between text-[#AEB6C2] mb-1">
                    <span>Niveau max</span>
                    <span className="font-mono text-white">{filters.energyMax}</span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={10}
                    value={filters.energyMax}
                    onChange={(e) => onChangeFilters({ ...filters, energyMax: Number(e.target.value) })}
                    className="w-full studio-slider"
                  />
                </div>
              )}
            </div>

            {/* Genre Filter */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setOpenFilter(openFilter === 'genre' ? null : 'genre')}
                className={`px-2.5 py-1.5 rounded-full text-[11.5px] font-medium flex items-center gap-1 border cursor-pointer whitespace-nowrap transition-colors ${
                  filters.genre !== 'ALL'
                    ? 'bg-[#1E2E42] border-[#2E9DF2] text-[#E6F2FF]'
                    : 'bg-[#22262D] hover:bg-[#2C313B] border-[#333944] text-[#D0D6E0]'
                }`}
              >
                <span>{filters.genre === 'ALL' ? 'Genres' : filters.genre}</span>
                <ChevronDown className="w-3 h-3 opacity-70" />
              </button>
              {openFilter === 'genre' && (
                <div className="absolute right-0 mt-1.5 w-44 rounded-lg bg-[#1C2026] border border-[#343A46] shadow-2xl py-1 z-50">
                  {genres.map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => {
                        onChangeFilters({ ...filters, genre: g });
                        setOpenFilter(null);
                      }}
                      className={`w-full px-3 py-1.5 text-left text-[11.5px] hover:bg-[#2A303B] cursor-pointer ${
                        filters.genre === g ? 'text-[#4BB5FF] font-semibold' : 'text-[#DCE2EA]'
                      }`}
                    >
                      {g === 'ALL' ? 'Tous les genres' : g}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={onResetFilters}
              disabled={!hasActiveFilters}
              className="px-2.5 py-1.5 text-[11.5px] font-medium text-[#C8CFD9] hover:text-white disabled:opacity-40 cursor-pointer whitespace-nowrap"
            >
              Réinitialiser
            </button>
          </div>
        </div>

        {/* Special Views: Saved Mashups / Analysis Queue */}
        {activePlaylist.id === 'favorites' ? (
          <div className="flex-1 overflow-y-auto p-3">
            {savedMashups.length === 0 ? (
              <div className="h-full min-h-[160px] flex flex-col items-center justify-center text-center text-[#8B94A3]">
                <Star className="w-8 h-8 mb-2 opacity-40" />
                <p className="text-[13px] font-medium text-[#CFD5DF]">Aucun mashup sauvegardé</p>
                <p className="text-[11.5px] mt-1">
                  Chargez deux pistes compatibles et cliquez sur « Sauver playlist » au centre.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {savedMashups.map((m) => {
                  const ta = tracks.find((t) => t.id === m.deckATrackId);
                  const tb = tracks.find((t) => t.id === m.deckBTrackId);
                  return (
                    <div
                      key={m.id}
                      onClick={() => onLoadMashup(m)}
                      className="p-3 rounded-md bg-[#1D2128] hover:bg-[#252A33] border border-[#2F3540] cursor-pointer transition-colors"
                    >
                      <div className="flex items-center justify-between text-[11px] text-[#8F99A8] mb-1">
                        <span className="font-semibold text-[#4BB5FF]">
                          {m.mode === 'mashup' ? 'Mashup' : 'DJ Mix'}
                        </span>
                        <span className="font-mono tabular-nums">{m.bpm} BPM</span>
                      </div>
                      <div className="text-[12.5px] font-semibold text-white truncate">{m.name}</div>
                      <div className="mt-1.5 text-[11px] text-[#AEB6C2] truncate">
                        A : {ta?.title ?? '—'} · B : {tb?.title ?? '—'}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : activePlaylist.id === 'queue' ? (
          <div className="flex-1 overflow-y-auto p-3">
            {analysisQueue.length === 0 ? (
              <div className="h-full min-h-[160px] flex flex-col items-center justify-center text-center text-[#8B94A3]">
                <Clock className="w-8 h-8 mb-2 opacity-40" />
                <p className="text-[13px] font-medium text-[#CFD5DF]">File d’analyse vide</p>
                <p className="text-[11.5px] mt-1">
                  Glissez-déposez des fichiers MP3, WAV, FLAC ou OGG n’importe où dans l’application pour détecter leur tonalité Camelot et BPM.
                </p>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="mt-3 px-4 py-1.5 rounded-full bg-[#2E9DF2] hover:bg-[#41A9F8] text-white text-[12px] font-semibold cursor-pointer"
                >
                  Importer des fichiers audio
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                {analysisQueue.map((item) => (
                  <div
                    key={item.id}
                    className="p-2.5 rounded-md bg-[#1D2128] border border-[#2F3540] flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-[12px] text-white truncate">{item.fileName}</div>
                      <div className="mt-1 h-1.5 rounded-full bg-[#101318] overflow-hidden">
                        <div
                          className={`h-full transition-all ${item.status === 'error' ? 'bg-rose-500' : 'bg-[#2E9DF2]'}`}
                          style={{ width: `${item.progress}%` }}
                        />
                      </div>
                    </div>
                    <div className="text-[11px] font-mono tabular-nums shrink-0 text-[#C8CFD9]">
                      {item.status === 'done' && item.resultKey
                        ? `${item.resultKey} · ${item.resultBpm} BPM`
                        : item.status === 'error'
                          ? 'Erreur'
                          : 'Analyse…'}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          /* Main High-Density Track Table */
          <div className="flex-1 overflow-auto">
            <table className="w-full text-left border-collapse min-w-[920px]">
              <thead className="sticky top-0 z-10 bg-[#1B1F25] border-b border-[#2B313B] text-[11px] font-medium text-[#A2ABB8] select-none">
                <tr>
                  <th className="py-2 pl-3 pr-2 w-9 font-medium">#</th>
                  <th
                    onClick={() => handleSort('compat')}
                    className="py-2 px-2 w-12 cursor-pointer hover:text-white"
                    title="Compatibilité harmonique avec la Platine A"
                  >
                    <div className="flex items-center gap-1">? {renderSortIcon('compat')}</div>
                  </th>
                  <th className="py-2 px-2 w-18 font-medium">Pochette</th>
                  <th onClick={() => handleSort('artist')} className="py-2 px-2.5 w-44 cursor-pointer hover:text-white">
                    <div className="flex items-center gap-1">Artiste {renderSortIcon('artist')}</div>
                  </th>
                  <th onClick={() => handleSort('title')} className="py-2 px-2.5 cursor-pointer hover:text-white">
                    <div className="flex items-center gap-1">Titre {renderSortIcon('title')}</div>
                  </th>
                  <th onClick={() => handleSort('key')} className="py-2 px-2 w-20 cursor-pointer hover:text-white">
                    <div className="flex items-center gap-1">Tonalité {renderSortIcon('key')}</div>
                  </th>
                  <th onClick={() => handleSort('chordPace')} className="py-2 px-2 w-24 cursor-pointer hover:text-white">
                    <div className="flex items-center gap-1">Rythme {renderSortIcon('chordPace')}</div>
                  </th>
                  <th className="py-2 px-2 w-44 font-medium">Progression</th>
                  <th onClick={() => handleSort('bpm')} className="py-2 px-2 w-18 cursor-pointer hover:text-white">
                    <div className="flex items-center gap-1">Tempo {renderSortIcon('bpm')}</div>
                  </th>
                  <th className="py-2 px-2 w-16 font-medium">Standard</th>
                  <th onClick={() => handleSort('energy')} className="py-2 px-2 w-16 cursor-pointer hover:text-white">
                    <div className="flex items-center gap-1">Énergie {renderSortIcon('energy')}</div>
                  </th>
                  <th className="py-2 pr-3 pl-2 w-24 text-right font-medium">Platines</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#22262E] text-[12px]">
                {filteredAndSorted.map((track, idx) => {
                  const keyInfo = CAMELOT_KEYS[track.camelot];
                  const isDeckA = track.id === deckATrack.id;
                  const isDeckB = track.id === deckBTrackId;
                  const compat = getCompatibility(deckATrack.camelot, track.camelot);
                  return (
                    <tr
                      key={track.id}
                      onDoubleClick={() => onLoadTrack(track.id, 'A')}
                      className={`group transition-colors ${
                        isDeckA
                          ? 'bg-[#1D2A38]/80'
                          : isDeckB
                            ? 'bg-[#2A2030]/65'
                            : 'hover:bg-[#1E222A]'
                      }`}
                    >
                      <td className="py-1.5 pl-3 pr-2 font-mono tabular-nums text-[#7C8594]">
                        {idx + 1}
                      </td>
                      <td
                        className="py-1.5 px-2 font-mono text-[11px] font-semibold"
                        title={isDeckA ? 'Chargée sur Platine A' : compat.label}
                      >
                        <span
                          className={
                            isDeckA
                              ? 'text-[#4BB5FF]'
                              : compat.tier === 'perfect'
                                ? 'text-emerald-400'
                                : compat.tier === 'adjacent' || compat.tier === 'relative'
                                  ? 'text-sky-300'
                                  : compat.tier === 'energy'
                                    ? 'text-amber-300'
                                    : 'text-[#5A6270]'
                          }
                        >
                          {isDeckA ? 'A' : compat.badge}
                        </span>
                      </td>
                      <td className="py-1.5 px-2">
                        <CoverArt style={track.coverStyle} title={track.title} />
                      </td>
                      <td className="py-1.5 px-2.5 text-[#D8DEE7] truncate max-w-[180px]">
                        {track.artist}
                      </td>
                      <td className="py-1.5 px-2.5 font-medium text-white truncate max-w-[280px]">
                        {track.title}
                      </td>
                      <td className="py-1.5 px-2">
                        <span
                          className="inline-flex items-center justify-center min-w-[44px] px-2 py-0.5 rounded-[4px] font-mono font-bold text-[11.5px] tabular-nums"
                          style={{ backgroundColor: keyInfo.color, color: keyInfo.textColor }}
                        >
                          {formatKey(track.camelot, notation)}
                        </span>
                      </td>
                      <td className="py-1.5 px-2 text-[#B8C0CC]">
                        {track.chordPace}
                      </td>
                      <td className="py-1.5 px-2">
                        <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#242831] border border-[#323845] font-mono text-[10.5px] text-[#C6CDD8]">
                          <Search className="w-2.5 h-2.5 text-[#7F8897] shrink-0" />
                          {track.progression.slice(0, 5).map((ch, cIdx) => (
                            <span key={cIdx} className={cIdx > 0 ? 'pl-1 border-l border-[#3A414F]' : ''}>
                              {ch}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="py-1.5 px-2 font-mono font-bold tabular-nums text-white">
                        {track.bpm}
                      </td>
                      <td className="py-1.5 px-2 font-mono text-[#B0B8C5]">
                        {keyInfo.shortStandard}
                      </td>
                      <td className="py-1.5 px-2 font-mono tabular-nums text-[#C8CFD9]">
                        {track.energy}
                      </td>
                      <td className="py-1.5 pr-3 pl-2 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onLoadTrack(track.id, 'A')}
                            title="Charger sur la Platine A"
                            className={`px-2 py-0.5 rounded text-[10.5px] font-mono font-bold cursor-pointer transition-colors ${
                              isDeckA
                                ? 'bg-[#2E9DF2] text-white'
                                : 'bg-[#252A33] hover:bg-[#2E9DF2] text-[#C8CFD9] hover:text-white'
                            }`}
                          >
                            A
                          </button>
                          <button
                            type="button"
                            onClick={() => onLoadTrack(track.id, 'B')}
                            title="Charger sur la Platine B"
                            className={`px-2 py-0.5 rounded text-[10.5px] font-mono font-bold cursor-pointer transition-colors ${
                              isDeckB
                                ? 'bg-[#DF6A97] text-white'
                                : 'bg-[#252A33] hover:bg-[#DF6A97] text-[#C8CFD9] hover:text-white'
                            }`}
                          >
                            B
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {filteredAndSorted.length === 0 && (
                  <tr>
                    <td colSpan={12} className="py-10 text-center text-[#8B94A3]">
                      Aucune piste ne correspond aux filtres sélectionnés.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
