import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Upload } from 'lucide-react';
import type {
  AnalysisQueueItem,
  AppView,
  AudioSettings,
  CuePoint,
  DeckId,
  DeckState,
  IdeaFilter,
  LibraryFilters,
  MixMode,
  Playlist,
  SavedMashup,
  StemLevels,
  Track,
} from './types/audio';
import { DEFAULT_PLAYLISTS, DEMO_TRACKS } from './data/demoLibrary';
import { CAMELOT_KEYS, formatTime, getSuggestedTracks } from './utils/camelot';
import { audioEngine } from './utils/audioEngine';
import { analyzeAudioFile } from './utils/audioAnalyzer';
import { TopBar } from './components/TopBar';
import { DeckPanel } from './components/DeckPanel';
import { CenterMixer } from './components/CenterMixer';
import { TrackLibrary } from './components/TrackLibrary';
import { CamelotWheelView } from './components/CamelotWheelView';
import { TagEditorView } from './components/TagEditorView';
import { GuideView } from './components/GuideView';
import { SettingsView } from './components/SettingsView';

const STORAGE_KEYS = {
  tracks: 'harmokey_tracks_v1',
  playlists: 'harmokey_playlists_v1',
  mashups: 'harmokey_mashups_v1',
  settings: 'harmokey_settings_v1',
};

const DEFAULT_SETTINGS: AudioSettings = {
  notation: 'camelot',
  autoSnapCues: true,
  crossfadeDuration: 6,
  masterVolume: 0.85,
  muted: false,
  analysisSensitivity: 'standard',
};

const DEFAULT_FILTERS: LibraryFilters = {
  search: '',
  key: 'ALL',
  bpmMin: 60,
  bpmMax: 180,
  energyMin: 1,
  energyMax: 10,
  genre: 'ALL',
};

const DEFAULT_IDEA_FILTER: IdeaFilter = {
  sameKey: true,
  adjacentKey: true,
  relativeMajorMinor: true,
  energyBoost: true,
  bpmRange: 6,
  matchChordPace: false,
};

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function downloadFile(content: string, filename: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export default function App() {
  const [activeView, setActiveView] = useState<AppView>('studio');

  // Persisted library (keep only demo tracks on reload since local audio buffers are session-only)
  const [tracks, setTracks] = useState<Track[]>(() => {
    const saved = loadJson<Track[] | null>(STORAGE_KEYS.tracks, null);
    if (!saved || saved.length === 0) return DEMO_TRACKS;
    return saved.filter((t) => t.sourceType === 'demo');
  });

  const [playlists, setPlaylists] = useState<Playlist[]>(() =>
    loadJson<Playlist[]>(STORAGE_KEYS.playlists, DEFAULT_PLAYLISTS)
  );
  const [activePlaylistId, setActivePlaylistId] = useState<string>('all');

  const [savedMashups, setSavedMashups] = useState<SavedMashup[]>(() =>
    loadJson<SavedMashup[]>(STORAGE_KEYS.mashups, [])
  );

  const [settings, setSettings] = useState<AudioSettings>(() =>
    loadJson<AudioSettings>(STORAGE_KEYS.settings, DEFAULT_SETTINGS)
  );

  const [filters, setFilters] = useState<LibraryFilters>(DEFAULT_FILTERS);
  const [ideaFilter, setIdeaFilter] = useState<IdeaFilter>(DEFAULT_IDEA_FILTER);
  const [mixMode, setMixMode] = useState<MixMode>('djmix');
  const [masterBpm, setMasterBpm] = useState<number>(127);
  const [bpmLocked, setBpmLocked] = useState<boolean>(true);
  const [crossfader, setCrossfader] = useState<number>(0);
  const [suggestionIndex, setSuggestionIndex] = useState<number>(0);
  const [isTestingMix, setIsTestingMix] = useState<boolean>(false);
  const [vuLevels, setVuLevels] = useState<{ A: number; B: number }>({ A: 0, B: 0 });
  const [analysisQueue, setAnalysisQueue] = useState<AnalysisQueueItem[]>([]);
  const [dragOver, setDragOver] = useState<boolean>(false);
  const [toast, setToast] = useState<string | null>(null);

  const [deckA, setDeckA] = useState<DeckState>({
    trackId: 'trk-03', // Four Tet, Skrillex, Fred again.. - Baby again.. (6A, 127 BPM)
    isPlaying: false,
    currentTime: 260,
    bpmOffset: 0,
    semitoneShift: 0,
    loopBeats: 16,
    volume: 1,
    stems: { vocals: 1, melody: 1, bass: 1, drums: 1 },
    zoom: 1,
  });

  const [deckB, setDeckB] = useState<DeckState>({
    trackId: 'trk-01', // Larse - A Part Of (7A, 126 BPM)
    isPlaying: false,
    currentTime: 76,
    bpmOffset: 0,
    semitoneShift: 0,
    loopBeats: 16,
    volume: 1,
    stems: { vocals: 1, melody: 1, bass: 1, drums: 1 },
    zoom: 1,
  });

  const toastTimer = useRef<number | null>(null);
  const mixFadeTimer = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  // Persist user edits
  useEffect(() => {
    const demoOnly = tracks.filter((t) => t.sourceType === 'demo');
    localStorage.setItem(STORAGE_KEYS.tracks, JSON.stringify(demoOnly));
  }, [tracks]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.playlists, JSON.stringify(playlists));
  }, [playlists]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.mashups, JSON.stringify(savedMashups));
  }, [savedMashups]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(settings));
    audioEngine.setMasterVolume(settings.masterVolume, settings.muted);
  }, [settings]);

  // Cleanup audio engine on unmount
  useEffect(() => {
    return () => {
      if (mixFadeTimer.current) window.clearInterval(mixFadeTimer.current);
      if (toastTimer.current) window.clearTimeout(toastTimer.current);
      audioEngine.dispose();
    };
  }, []);

  const deckATrack = useMemo(
    () => tracks.find((t) => t.id === deckA.trackId) ?? tracks[0],
    [tracks, deckA.trackId]
  );

  const deckBTrack = useMemo(
    () => tracks.find((t) => t.id === deckB.trackId) ?? tracks[1] ?? tracks[0],
    [tracks, deckB.trackId]
  );

  // Harmonic suggestions derived from Deck A
  const suggestions = useMemo(
    () => getSuggestedTracks(deckATrack, tracks, ideaFilter),
    [deckATrack, tracks, ideaFilter]
  );

  const dynamicSuggestionIds = useMemo(
    () => new Set(suggestions.map((t) => t.id)),
    [suggestions]
  );

  // Sync crossfader to audio engine
  useEffect(() => {
    audioEngine.setCrossfader(crossfader);
  }, [crossfader]);

  // Sync loop state to audio engine
  const syncLoopForDeck = useCallback(
    (deckId: DeckId, state: DeckState, track: Track) => {
      if (state.loopBeats === null) {
        audioEngine.setDeckLoop(deckId, null, null);
        return;
      }
      const barDur = (60 / Math.max(60, track.bpm)) * state.loopBeats;
      const start = Math.floor(state.currentTime / barDur) * barDur;
      const end = Math.min(track.duration, start + barDur);
      audioEngine.setDeckLoop(deckId, start, end);
    },
    []
  );

  // Sync playhead & VU meters while either deck plays
  useEffect(() => {
    if (!deckA.isPlaying && !deckB.isPlaying) {
      setVuLevels({ A: 0, B: 0 });
      return;
    }
    let rafId = 0;
    let lastTick = 0;
    const tick = (now: number) => {
      if (now - lastTick >= 45) {
        lastTick = now;
        if (deckA.isPlaying) {
          const tA = audioEngine.getDeckTime('A');
          setDeckA((prev) => ({ ...prev, currentTime: tA }));
        }
        if (deckB.isPlaying) {
          const tB = audioEngine.getDeckTime('B');
          setDeckB((prev) => ({ ...prev, currentTime: tB }));
        }
        setVuLevels({
          A: deckA.isPlaying ? audioEngine.getVuLevel('A') : 0,
          B: deckB.isPlaying ? audioEngine.getVuLevel('B') : 0,
        });
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [deckA.isPlaying, deckB.isPlaying]);

  const getDeckTargetBpm = useCallback(
    (state: DeckState, track: Track) =>
      bpmLocked ? masterBpm : Math.max(60, Math.min(200, track.bpm + state.bpmOffset)),
    [bpmLocked, masterBpm]
  );

  // Update engine tempo when master BPM / lock changes
  useEffect(() => {
    audioEngine.setDeckTempoAndPitch('A', getDeckTargetBpm(deckA, deckATrack), deckA.semitoneShift);
    audioEngine.setDeckTempoAndPitch('B', getDeckTargetBpm(deckB, deckBTrack), deckB.semitoneShift);
  }, [masterBpm, bpmLocked, deckA.bpmOffset, deckA.semitoneShift, deckB.bpmOffset, deckB.semitoneShift, deckATrack, deckBTrack, getDeckTargetBpm]);

  const togglePlayDeck = useCallback(
    (deckId: DeckId) => {
      const state = deckId === 'A' ? deckA : deckB;
      const track = deckId === 'A' ? deckATrack : deckBTrack;
      const setter = deckId === 'A' ? setDeckA : setDeckB;

      if (state.isPlaying) {
        audioEngine.pauseDeck(deckId);
        setter((prev) => ({ ...prev, isPlaying: false }));
      } else {
        const targetBpm = getDeckTargetBpm(state, track);
        audioEngine.playDeck(
          deckId,
          track,
          state.currentTime,
          targetBpm,
          state.semitoneShift,
          state.stems,
          state.volume
        );
        syncLoopForDeck(deckId, state, track);
        setter((prev) => ({ ...prev, isPlaying: true }));
      }
    },
    [deckA, deckB, deckATrack, deckBTrack, getDeckTargetBpm, syncLoopForDeck]
  );

  const seekDeck = useCallback(
    (deckId: DeckId, time: number) => {
      const track = deckId === 'A' ? deckATrack : deckBTrack;
      const clamped = Math.max(0, Math.min(track.duration, time));
      const setter = deckId === 'A' ? setDeckA : setDeckB;
      setter((prev) => ({ ...prev, currentTime: clamped }));
      audioEngine.seekDeck(deckId, clamped);
    },
    [deckATrack, deckBTrack]
  );

  const loadTrackToDeck = useCallback(
    (trackId: string, deckId: DeckId) => {
      const target = tracks.find((t) => t.id === trackId);
      if (!target) return;
      audioEngine.pauseDeck(deckId);
      const setter = deckId === 'A' ? setDeckA : setDeckB;
      setter((prev) => ({
        ...prev,
        trackId: target.id,
        isPlaying: false,
        currentTime: target.cues[0]?.time ?? 0,
        bpmOffset: 0,
        semitoneShift: 0,
      }));
      if (deckId === 'A') {
        if (bpmLocked) setMasterBpm(target.bpm);
        setSuggestionIndex(0);
      }
      showToast(`Chargée sur Platine ${deckId} : ${target.title}`);
    },
    [tracks, bpmLocked, showToast]
  );

  const handleSwapBToA = useCallback(() => {
    audioEngine.pauseDeck('A');
    audioEngine.pauseDeck('B');
    setDeckA({ ...deckB, isPlaying: false });
    setDeckB({ ...deckA, isPlaying: false });
    if (bpmLocked) setMasterBpm(deckBTrack.bpm);
    showToast(`Platine B déplacée vers Platine A`);
  }, [deckA, deckB, bpmLocked, deckBTrack.bpm, showToast]);

  const handleChangeStem = useCallback((deckId: DeckId, key: keyof StemLevels, value: number) => {
    const setter = deckId === 'A' ? setDeckA : setDeckB;
    setter((prev) => {
      const nextStems = { ...prev.stems, [key]: value };
      audioEngine.setDeckStems(deckId, nextStems);
      return { ...prev, stems: nextStems };
    });
  }, []);

  const handleApplyStemPreset = useCallback((deckId: DeckId, stems: StemLevels) => {
    const setter = deckId === 'A' ? setDeckA : setDeckB;
    audioEngine.setDeckStems(deckId, stems);
    setter((prev) => ({ ...prev, stems }));
  }, []);

  const handleChangeDeckVolume = useCallback((deckId: DeckId, value: number) => {
    const setter = deckId === 'A' ? setDeckA : setDeckB;
    audioEngine.setDeckVolume(deckId, value);
    setter((prev) => ({ ...prev, volume: value }));
  }, []);

  const handleAdjustDeckBpm = useCallback(
    (deckId: DeckId, delta: number) => {
      if (bpmLocked) {
        setMasterBpm((b) => Math.max(60, Math.min(200, b + delta)));
      } else {
        const setter = deckId === 'A' ? setDeckA : setDeckB;
        setter((prev) => ({ ...prev, bpmOffset: prev.bpmOffset + delta }));
      }
    },
    [bpmLocked]
  );

  const handleAddCue = useCallback(
    (deckId: DeckId) => {
      const state = deckId === 'A' ? deckA : deckB;
      const track = deckId === 'A' ? deckATrack : deckBTrack;
      let time = state.currentTime;
      if (settings.autoSnapCues) {
        const beatDur = 60 / Math.max(60, track.bpm);
        time = Math.round(time / beatDur) * beatDur;
      }
      const nextCue: CuePoint = {
        id: `cue-${Date.now()}`,
        label: `Cue ${track.cues.length + 1}`,
        time: Number(Math.max(0, Math.min(track.duration - 0.5, time)).toFixed(1)),
      };
      setTracks((prev) =>
        prev.map((t) =>
          t.id === track.id
            ? { ...t, cues: [...t.cues, nextCue].sort((a, b) => a.time - b.time) }
            : t
        )
      );
      showToast(`${nextCue.label} ajouté à ${formatTime(nextCue.time)}`);
    },
    [deckA, deckB, deckATrack, deckBTrack, settings.autoSnapCues, showToast]
  );

  const handleSnapCue = useCallback(
    (deckId: DeckId) => {
      const state = deckId === 'A' ? deckA : deckB;
      const track = deckId === 'A' ? deckATrack : deckBTrack;
      const barDur = (60 / Math.max(60, track.bpm)) * 4;
      setTracks((prev) =>
        prev.map((t) => {
          if (t.id !== track.id || t.cues.length === 0) return t;
          // Snap closest cue to current playhead onto nearest bar
          let closestIdx = 0;
          let minDiff = Infinity;
          t.cues.forEach((c, idx) => {
            const d = Math.abs(c.time - state.currentTime);
            if (d < minDiff) {
              minDiff = d;
              closestIdx = idx;
            }
          });
          const nextCues = t.cues.map((c, idx) =>
            idx === closestIdx
              ? { ...c, time: Number(Math.max(0, Math.min(t.duration - 0.5, Math.round(c.time / barDur) * barDur)).toFixed(1)) }
              : c
          );
          return { ...t, cues: nextCues };
        })
      );
      showToast(`Cue aligné sur la grille rythmique`);
    },
    [deckA, deckB, deckATrack, deckBTrack, showToast]
  );

  const handleExportTrackCueSheet = useCallback(
    (track: Track) => {
      const payload = {
        artist: track.artist,
        title: track.title,
        camelotKey: track.camelot,
        standardKey: CAMELOT_KEYS[track.camelot].standard,
        bpm: track.bpm,
        energy: track.energy,
        chordPace: track.chordPace,
        progression: track.progression,
        cues: track.cues.map((c) => ({ label: c.label, time: formatTime(c.time), seconds: c.time })),
      };
      downloadFile(
        JSON.stringify(payload, null, 2),
        `${track.artist} - ${track.title}.json`.replace(/[^\w\s.-]/g, ''),
        'application/json'
      );
      showToast(`Feuille de cues exportée`);
    },
    [showToast]
  );

  const handleExportLibrary = useCallback(
    (format: 'json' | 'csv' | 'm3u') => {
      if (format === 'json') {
        downloadFile(JSON.stringify(tracks, null, 2), 'harmokey-bibliotheque.json', 'application/json');
      } else if (format === 'csv') {
        const header = 'Artiste,Titre,Camelot,Standard,BPM,Energie,Genre,Rythme,Progression\n';
        const rows = tracks
          .map(
            (t) =>
              `"${t.artist.replace(/"/g, '""')}","${t.title.replace(/"/g, '""')}",${t.camelot},${CAMELOT_KEYS[t.camelot].shortStandard},${t.bpm},${t.energy},"${t.genre}",${t.chordPace},"${t.progression.join(' ')}"`
          )
          .join('\n');
        downloadFile(header + rows, 'harmokey-bibliotheque.csv', 'text/csv;charset=utf-8');
      } else {
        const lines = ['#EXTM3U'];
        tracks.forEach((t) => {
          lines.push(`#EXTINF:${Math.round(t.duration)},${t.artist} - ${t.title} [${t.camelot} | ${t.bpm} BPM]`);
          lines.push(t.fileName || `${t.artist} - ${t.title}.mp3`);
        });
        downloadFile(lines.join('\n'), 'harmokey-set.m3u', 'audio/x-mpegurl');
      }
      showToast(`Bibliothèque exportée en ${format.toUpperCase()}`);
    },
    [tracks, showToast]
  );

  // Stop test mix helper
  const stopMixTest = useCallback(() => {
    if (mixFadeTimer.current) {
      window.clearInterval(mixFadeTimer.current);
      mixFadeTimer.current = null;
    }
    setIsTestingMix(false);
    audioEngine.pauseDeck('A');
    audioEngine.pauseDeck('B');
    setDeckA((p) => ({ ...p, isPlaying: false }));
    setDeckB((p) => ({ ...p, isPlaying: false }));
  }, []);

  // Test DJ Mix or Mashup
  const handleTestMix = useCallback(() => {
    if (isTestingMix) {
      stopMixTest();
      return;
    }

    setBpmLocked(true);
    const syncBpm = deckATrack.bpm;
    setMasterBpm(syncBpm);
    setIsTestingMix(true);

    const startA = deckATrack.cues[1]?.time ?? 0;
    const startB = deckBTrack.cues[1]?.time ?? 0;

    if (mixMode === 'mashup') {
      // Mashup: Deck A = Bass + Drums, Deck B = Vocals + Melody
      const stemsA: StemLevels = { vocals: 0, melody: 0.1, bass: 1, drums: 1 };
      const stemsB: StemLevels = { vocals: 1, melody: 0.9, bass: 0, drums: 0 };
      setCrossfader(0);
      audioEngine.setCrossfader(0);
      setDeckA((p) => ({ ...p, stems: stemsA, currentTime: startA, isPlaying: true }));
      setDeckB((p) => ({ ...p, stems: stemsB, currentTime: startB, isPlaying: true }));
      audioEngine.playDeck('A', deckATrack, startA, syncBpm, deckA.semitoneShift, stemsA, deckA.volume);
      audioEngine.playDeck('B', deckBTrack, startB, syncBpm, deckB.semitoneShift, stemsB, deckB.volume);
      showToast(`Mashup actif : rythmique A + voix/mélodie B (${syncBpm} BPM)`);
    } else {
      // DJ Mix: smooth automated crossfade from A (-1) to B (+1)
      const full: StemLevels = { vocals: 1, melody: 1, bass: 1, drums: 1 };
      setCrossfader(-1);
      audioEngine.setCrossfader(-1);
      setDeckA((p) => ({ ...p, stems: full, currentTime: startA, isPlaying: true }));
      setDeckB((p) => ({ ...p, stems: full, currentTime: startB, isPlaying: true }));
      audioEngine.playDeck('A', deckATrack, startA, syncBpm, deckA.semitoneShift, full, deckA.volume);
      audioEngine.playDeck('B', deckBTrack, startB, syncBpm, deckB.semitoneShift, full, deckB.volume);
      showToast(`Transition DJ Mix auto en cours (${settings.crossfadeDuration} s)`);

      const steps = 60;
      const intervalMs = (settings.crossfadeDuration * 1000) / steps;
      let count = 0;
      if (mixFadeTimer.current) window.clearInterval(mixFadeTimer.current);
      mixFadeTimer.current = window.setInterval(() => {
        count++;
        const nextVal = Number((-1 + (2 * count) / steps).toFixed(2));
        setCrossfader(Math.min(1, nextVal));
        if (count >= steps) {
          if (mixFadeTimer.current) {
            window.clearInterval(mixFadeTimer.current);
            mixFadeTimer.current = null;
          }
          setIsTestingMix(false);
        }
      }, intervalMs);
    }
  }, [isTestingMix, stopMixTest, mixMode, deckATrack, deckBTrack, deckA, deckB, settings.crossfadeDuration, showToast]);

  const handleSaveMashup = useCallback(() => {
    const newItem: SavedMashup = {
      id: `mix-${Date.now()}`,
      name: `${deckATrack.artist.split(',')[0]} × ${deckBTrack.artist.split(',')[0]}`,
      mode: mixMode,
      deckATrackId: deckATrack.id,
      deckBTrackId: deckBTrack.id,
      bpm: masterBpm,
      createdAt: new Date().toISOString(),
    };
    setSavedMashups((prev) => [newItem, ...prev]);
    showToast(`Combo sauvegardé dans « Mashups favoris »`);
  }, [deckATrack, deckBTrack, mixMode, masterBpm, showToast]);

  const handleSelectSuggestion = useCallback(
    (delta: number) => {
      if (suggestions.length === 0) return;
      const nextIdx = (suggestionIndex + delta + suggestions.length) % suggestions.length;
      setSuggestionIndex(nextIdx);
      const nextTrack = suggestions[nextIdx];
      if (nextTrack) {
        loadTrackToDeck(nextTrack.id, 'B');
      }
    },
    [suggestions, suggestionIndex, loadTrackToDeck]
  );

  // Import local MP3/WAV/FLAC/OGG files with real Web Audio DSP analysis
  const handleImportFiles = useCallback(
    async (fileList: FileList | File[]) => {
      const files = Array.from(fileList).filter((f) => f.type.startsWith('audio/') || /\.(mp3|wav|flac|ogg|m4a|aac|webm)$/i.test(f.name));
      if (files.length === 0) {
        showToast('Aucun fichier audio valide détecté.');
        return;
      }

      const ctx = audioEngine.ensureContext();
      const queueItems: AnalysisQueueItem[] = files.map((f, i) => ({
        id: `q-${Date.now()}-${i}`,
        fileName: f.name,
        status: 'pending',
        progress: 10,
      }));
      setAnalysisQueue((prev) => [...queueItems, ...prev]);
      showToast(`Analyse harmonique de ${files.length} fichier${files.length > 1 ? 's' : ''}…`);

      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const qId = queueItems[i].id;
        setAnalysisQueue((prev) =>
          prev.map((q) => (q.id === qId ? { ...q, status: 'analyzing', progress: 45 } : q))
        );

        try {
          const { track, buffer } = await analyzeAudioFile(file, ctx);
          audioEngine.registerLocalBuffer(track.id, buffer);
          setTracks((prev) => [track, ...prev]);
          setAnalysisQueue((prev) =>
            prev.map((q) =>
              q.id === qId
                ? { ...q, status: 'done', progress: 100, resultKey: track.camelot, resultBpm: track.bpm }
                : q
            )
          );
          if (i === 0) {
            setDeckA((prev) => ({ ...prev, trackId: track.id, isPlaying: false, currentTime: 0 }));
            setMasterBpm(track.bpm);
          }
          showToast(`${track.title} → ${track.camelot} · ${track.bpm} BPM`);
        } catch {
          setAnalysisQueue((prev) =>
            prev.map((q) => (q.id === qId ? { ...q, status: 'error', progress: 100, error: 'Décodage impossible' } : q))
          );
          showToast(`Impossible d'analyser ${file.name}`);
        }
      }
    },
    [showToast]
  );

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.code === 'Space') {
        e.preventDefault();
        togglePlayDeck('A');
      } else if (e.key === 'a' || e.key === 'A') {
        togglePlayDeck('A');
      } else if (e.key === 'b' || e.key === 'B') {
        togglePlayDeck('B');
      } else if (e.key >= '1' && e.key <= '8') {
        const idx = Number(e.key) - 1;
        const cue = deckATrack.cues[idx];
        if (cue) seekDeck('A', cue.time);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [togglePlayDeck, seekDeck, deckATrack.cues]);

  const handleCreatePlaylist = (name: string) => {
    const newPl: Playlist = {
      id: `pl-${Date.now()}`,
      name,
      type: 'custom',
      trackIds: [deckATrack.id, deckBTrack.id],
      icon: 'custom',
    };
    setPlaylists((prev) => [...prev, newPl]);
    setActivePlaylistId(newPl.id);
    showToast(`Playlist « ${name} » créée`);
  };

  const handleDeletePlaylist = (id: string) => {
    setPlaylists((prev) => prev.filter((p) => p.id !== id));
    if (activePlaylistId === id) setActivePlaylistId('all');
  };

  const handleUpdateTrack = (trackId: string, patch: Partial<Track>) => {
    setTracks((prev) => prev.map((t) => (t.id === trackId ? { ...t, ...patch } : t)));
    showToast('Métadonnées enregistrées');
  };

  const handleDeleteTrack = (trackId: string) => {
    setTracks((prev) => prev.filter((t) => t.id !== trackId));
    showToast('Piste supprimée');
  };

  const handleResetAll = () => {
    setTracks(DEMO_TRACKS);
    setPlaylists(DEFAULT_PLAYLISTS);
    setSavedMashups([]);
    setSettings(DEFAULT_SETTINGS);
    setFilters(DEFAULT_FILTERS);
    setActivePlaylistId('all');
    localStorage.clear();
    showToast('Bibliothèque de démonstration réinitialisée');
  };

  return (
    <div
      className="h-screen w-screen overflow-hidden bg-[#111316] text-[#F1F3F5] flex flex-col relative"
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setDragOver(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setDragOver(false);
        if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
          void handleImportFiles(e.dataTransfer.files);
        }
      }}
    >
      {/* Top Navigation Bar */}
      <TopBar
        activeView={activeView}
        onSelectView={setActiveView}
        masterBpm={masterBpm}
        bpmLocked={bpmLocked}
        onToggleBpmLock={() => setBpmLocked((l) => !l)}
        onAdjustMasterBpm={(d) => setMasterBpm((b) => Math.max(60, Math.min(200, b + d)))}
        masterVolume={settings.masterVolume}
        muted={settings.muted}
        onToggleMute={() => setSettings((s) => ({ ...s, muted: !s.muted }))}
        onChangeMasterVolume={(vol) => setSettings((s) => ({ ...s, masterVolume: vol, muted: vol === 0 }))}
      />

      {/* Main Content Viewport */}
      {activeView === 'studio' && (
        <main className="flex-1 min-h-0 flex flex-col gap-3 p-3 overflow-hidden">
          {/* Upper Dual Decks + Center Stems Mixer */}
          <div className="grid grid-cols-1 xl:grid-cols-[1fr_auto_1fr] gap-2.5 items-stretch shrink-0">
            <DeckPanel
              deckId="A"
              track={deckATrack}
              deck={deckA}
              masterBpm={masterBpm}
              bpmLocked={bpmLocked}
              notation={settings.notation}
              onTogglePlay={() => togglePlayDeck('A')}
              onSeek={(t) => seekDeck('A', t)}
              onJumpToCue={(cue) => seekDeck('A', cue.time)}
              onZoomChange={(z) => setDeckA((p) => ({ ...p, zoom: z }))}
              onAdjustBpm={(d) => handleAdjustDeckBpm('A', d)}
              onChangeLoop={(beats) => {
                setDeckA((p) => {
                  const next = { ...p, loopBeats: beats };
                  syncLoopForDeck('A', next, deckATrack);
                  return next;
                });
              }}
              onChangeSemitone={(st) => setDeckA((p) => ({ ...p, semitoneShift: st }))}
              onApplyStemPreset={(stems) => handleApplyStemPreset('A', stems)}
              onAddCue={() => handleAddCue('A')}
              onSnapCue={() => handleSnapCue('A')}
              onExportCueSheet={() => handleExportTrackCueSheet(deckATrack)}
              onInspectChords={() => setActiveView('camelot')}
            />

            <CenterMixer
              deckAStems={deckA.stems}
              deckBStems={deckB.stems}
              deckAVolume={deckA.volume}
              deckBVolume={deckB.volume}
              vuA={vuLevels.A}
              vuB={vuLevels.B}
              crossfader={crossfader}
              mixMode={mixMode}
              suggestionIndex={suggestionIndex}
              suggestionCount={suggestions.length}
              ideaFilter={ideaFilter}
              isTestingMix={isTestingMix}
              onChangeStem={handleChangeStem}
              onChangeVolume={handleChangeDeckVolume}
              onChangeCrossfader={setCrossfader}
              onChangeMixMode={setMixMode}
              onPrevSuggestion={() => handleSelectSuggestion(-1)}
              onNextSuggestion={() => handleSelectSuggestion(1)}
              onChangeIdeaFilter={(f) => {
                setIdeaFilter(f);
                setSuggestionIndex(0);
              }}
              onTestMix={handleTestMix}
              onSaveToPlaylist={handleSaveMashup}
            />

            <DeckPanel
              deckId="B"
              track={deckBTrack}
              deck={deckB}
              masterBpm={masterBpm}
              bpmLocked={bpmLocked}
              notation={settings.notation}
              onTogglePlay={() => togglePlayDeck('B')}
              onSeek={(t) => seekDeck('B', t)}
              onJumpToCue={(cue) => seekDeck('B', cue.time)}
              onZoomChange={(z) => setDeckB((p) => ({ ...p, zoom: z }))}
              onAdjustBpm={(d) => handleAdjustDeckBpm('B', d)}
              onChangeLoop={(beats) => {
                setDeckB((p) => {
                  const next = { ...p, loopBeats: beats };
                  syncLoopForDeck('B', next, deckBTrack);
                  return next;
                });
              }}
              onChangeSemitone={(st) => setDeckB((p) => ({ ...p, semitoneShift: st }))}
              onApplyStemPreset={(stems) => handleApplyStemPreset('B', stems)}
              onAddCue={() => handleAddCue('B')}
              onSnapCue={() => handleSnapCue('B')}
              onExportCueSheet={() => handleExportTrackCueSheet(deckBTrack)}
              onSwapToDeckA={handleSwapBToA}
              onInspectChords={() => setActiveView('camelot')}
            />
          </div>

          {/* Lower Playlists Sidebar + Track Library Table */}
          <TrackLibrary
            tracks={tracks}
            playlists={playlists}
            activePlaylistId={activePlaylistId}
            onSelectPlaylist={setActivePlaylistId}
            onCreatePlaylist={handleCreatePlaylist}
            onDeletePlaylist={handleDeletePlaylist}
            savedMashups={savedMashups}
            onLoadMashup={(m) => {
              loadTrackToDeck(m.deckATrackId, 'A');
              loadTrackToDeck(m.deckBTrackId, 'B');
              setMixMode(m.mode);
              setMasterBpm(m.bpm);
              setActiveView('studio');
            }}
            analysisQueue={analysisQueue}
            dynamicSuggestionIds={dynamicSuggestionIds}
            deckATrack={deckATrack}
            deckBTrackId={deckBTrack.id}
            notation={settings.notation}
            filters={filters}
            onChangeFilters={setFilters}
            onResetFilters={() => setFilters(DEFAULT_FILTERS)}
            onLoadTrack={loadTrackToDeck}
            onImportFiles={(fl) => void handleImportFiles(fl)}
          />
        </main>
      )}

      {activeView === 'collection' && (
        <main className="flex-1 min-h-0 flex flex-col p-3 overflow-hidden">
          <TrackLibrary
            tracks={tracks}
            playlists={playlists}
            activePlaylistId={activePlaylistId}
            onSelectPlaylist={setActivePlaylistId}
            onCreatePlaylist={handleCreatePlaylist}
            onDeletePlaylist={handleDeletePlaylist}
            savedMashups={savedMashups}
            onLoadMashup={(m) => {
              loadTrackToDeck(m.deckATrackId, 'A');
              loadTrackToDeck(m.deckBTrackId, 'B');
              setMixMode(m.mode);
              setMasterBpm(m.bpm);
              setActiveView('studio');
            }}
            analysisQueue={analysisQueue}
            dynamicSuggestionIds={dynamicSuggestionIds}
            deckATrack={deckATrack}
            deckBTrackId={deckBTrack.id}
            notation={settings.notation}
            filters={filters}
            onChangeFilters={setFilters}
            onResetFilters={() => setFilters(DEFAULT_FILTERS)}
            onLoadTrack={(id, d) => {
              loadTrackToDeck(id, d);
              setActiveView('studio');
            }}
            onImportFiles={(fl) => void handleImportFiles(fl)}
            fullHeight
          />
        </main>
      )}

      {activeView === 'camelot' && (
        <CamelotWheelView
          tracks={tracks}
          deckATrack={deckATrack}
          deckBTrack={deckBTrack}
          notation={settings.notation}
          onLoadTrack={(id, d) => {
            loadTrackToDeck(id, d);
            setActiveView('studio');
          }}
        />
      )}

      {activeView === 'tags' && (
        <TagEditorView
          tracks={tracks}
          notation={settings.notation}
          onUpdateTrack={handleUpdateTrack}
          onDeleteTrack={handleDeleteTrack}
          onExportLibrary={handleExportLibrary}
        />
      )}

      {activeView === 'guide' && <GuideView />}

      {activeView === 'settings' && (
        <SettingsView
          settings={settings}
          onChangeSettings={setSettings}
          onExportLibrary={handleExportLibrary}
          onResetAll={handleResetAll}
        />
      )}

      {/* Drag & Drop Audio Import Overlay */}
      {dragOver && (
        <div className="fixed inset-0 z-50 bg-[#0D1117]/85 backdrop-blur-sm flex items-center justify-center p-8 pointer-events-none">
          <div className="max-w-md w-full rounded-xl border-2 border-dashed border-[#2E9DF2] bg-[#161C24] p-10 text-center">
            <Upload className="w-10 h-10 text-[#4BB5FF] mx-auto mb-3" />
            <h2 className="text-[18px] font-bold text-white">Déposez vos fichiers audio ici</h2>
            <p className="text-[13px] text-[#AEB6C2] mt-1.5">
              Analyse locale instantanée : tonalité Camelot, BPM, niveau d’énergie, forme d’onde et points Cue.
            </p>
          </div>
        </div>
      )}

      {/* Toast Feedback */}
      {toast && (
        <div className="fixed bottom-4 right-4 z-50 px-4 py-2 rounded-full bg-[#1F2937] border border-[#3B4C63] text-[12px] font-medium text-white shadow-2xl pointer-events-none">
          {toast}
        </div>
      )}
    </div>
  );
}
