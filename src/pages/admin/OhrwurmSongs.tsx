import { useTranslation } from 'react-i18next';
import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, Plus, Search, Trash2, Edit3, Music2, Sparkles, Check, X, Power, Play, Square } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import type { Database } from '@/integrations/supabase/types';
import type { SupabaseClient } from '@supabase/supabase-js';
import { toast } from 'sonner';
import { OHRWURM_GENRES } from '@/games/ohrwurm/ohrwurm-content';
import { resolveSpotifyUri } from '@/games/ohrwurm/playback';

const LANGS = [
  { code: 'de', flag: '🇩🇪', name: 'Deutsch' },
  { code: 'en', flag: '🇬🇧', name: 'English' },
  { code: 'es', flag: '🇪🇸', name: 'Español' },
  { code: 'fr', flag: '🇫🇷', name: 'Français' },
  { code: 'it', flag: '🇮🇹', name: 'Italiano' },
  { code: 'nl', flag: '🇳🇱', name: 'Nederlands' },
  { code: 'pl', flag: '🇵🇱', name: 'Polski' },
  { code: 'pt', flag: '🇵🇹', name: 'Português' },
  { code: 'tr', flag: '🇹🇷', name: 'Türkçe' },
  { code: 'ar', flag: '🇸🇦', name: 'العربية' },
];

type SongRow = {
  id: string;
  /** Gesetzt bei den 1281 importierten Grundsongs ("ow-0001"). */
  base_id: string | null;
  year: number;
  artist: string;
  title: string;
  country: string;
  genre: string;
  language: string;
  /** Sprachfassungen, in denen der Song erscheint. ['*'] = alle zehn. */
  languages: string[];
  spotify_uri: string | null;
  preview_url: string | null;
  is_active: boolean;
};

/** Wie viele Zeilen auf einmal gerendert werden — 1281 Karten gleichzeitig
 *  machen die Seite spürbar zäh. */
const PAGE = 120;

const EMPTY: Omit<SongRow, 'id'> = {
  base_id: null,
  year: 2020,
  artist: '', title: '', country: '🌍', genre: 'Pop', language: 'de',
  // Vorgabe: überall sichtbar. Einschränken ist der bewusste Schritt.
  languages: ['*'],
  spotify_uri: '', preview_url: null, is_active: true,
};

// This migrated table is not yet present in the generated database type file.
type SongsDatabase = Database & { public: { Tables: {
  ohrwurm_songs: {
    Row: SongRow;
    Insert: Omit<SongRow, 'id'> & { id?: string };
    Update: Partial<SongRow>;
    Relationships: [];
  };
} } };
const db = () => (supabase as SupabaseClient<SongsDatabase>).from('ohrwurm_songs');

export default function OhrwurmSongs() {
  const navigate = useNavigate();
  const { t: translate } = useTranslation();
  const location = useLocation();
  const [rows, setRows] = useState<SongRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterLang, setFilterLang] = useState('');
  const [filterCountry, setFilterCountry] = useState('');
  const [filterState, setFilterState] = useState<'all' | 'active' | 'inactive'>('all');
  const [filterOrigin, setFilterOrigin] = useState<'all' | 'base' | 'custom'>('all');
  const [page, setPage] = useState(1);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkLangOpen, setBulkLangOpen] = useState(false);
  const [bulkLangs, setBulkLangs] = useState<string[]>(['*']);
  const [modal, setModal] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState<Omit<SongRow, 'id'>>(EMPTY);
  const [resolving, setResolving] = useState(false);
  const [previewingId, setPreviewingId] = useState<string | null>(null);
  const previewAudio = useRef<HTMLAudioElement | null>(null);
  const previewRequest = useRef(0);

  useEffect(() => () => { previewRequest.current++; previewAudio.current?.pause(); previewAudio.current = null; }, []);

  const testPreview = async (row: SongRow) => {
    const request = ++previewRequest.current;
    if (previewingId === row.id) { previewAudio.current?.pause(); previewAudio.current = null; setPreviewingId(null); return; }
    previewAudio.current?.pause(); previewAudio.current = null; setPreviewingId(row.id);
    let url = row.preview_url;
    if (!url) {
      const { data, error } = await supabase.functions.invoke('ohrwurm-preview', { body: { artist: row.artist, title: row.title } });
      if (previewRequest.current !== request) return;
      if (error) { toast.error('Vorschau-Resolver nicht erreichbar'); setPreviewingId(null); return; }
      url = (data as { previewUrl?: string | null } | null)?.previewUrl ?? null;
    }
    if (!url) { toast.error('Keine Vorschau für diesen Song gefunden'); setPreviewingId(null); return; }
    const audio = new Audio(url);
    previewAudio.current = audio;
    audio.onended = () => { if (previewAudio.current === audio) { previewAudio.current = null; setPreviewingId(null); } };
    audio.onerror = () => { if (previewAudio.current === audio) { previewAudio.current = null; setPreviewingId(null); toast.error('Vorschau konnte nicht abgespielt werden'); } };
    try { await audio.play(); } catch { if (previewAudio.current === audio) { previewAudio.current = null; setPreviewingId(null); toast.error('Vorschau konnte nicht gestartet werden'); } }
  };

  const load = useCallback(async () => {
    setLoading(true);
    // Seitenweise laden. `.limit()` reicht NICHT: Supabase deckelt die REST-API
    // projektweit bei max-rows (Standard 1000). Von den 1281 Grundsongs fehlten
    // sonst still 281 — ohne Fehlermeldung, man sah nur "1000 / 1000".
    const PAGE = 1000;
    const all: SongRow[] = [];
    for (let from = 0; ; from += PAGE) {
      const { data, error } = await db()
        .select('*')
        .order('year', { ascending: true })
        .range(from, from + PAGE - 1);
      if (error) { toast.error('Laden fehlgeschlagen: ' + error.message); break; }
      const chunk = (data ?? []) as SongRow[];
      all.push(...chunk);
      if (chunk.length < PAGE) break;
    }
    setRows(all);
    setLoading(false);
  }, []);

  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    const songId = new URLSearchParams(location.search).get('song');
    if (!songId) return;
    setFilterLang('');
    setFilterCountry('');
    setFilterState('all');
    setFilterOrigin('all');
    setSearch(songId.replace(/^db-/, ''));
  }, [location.search]);

  const filtered = useMemo(() => {
    const s = search.trim().toLowerCase();
    return rows.filter((r) => {
      // Sprachzuordnung ist ein Array. '*' heißt „alle zehn Sprachfassungen"
      // und muss deshalb bei JEDER Sprachauswahl erscheinen.
      const langs = r.languages?.length ? r.languages : [r.language || '*'];
      if (filterLang === '*') { if (!langs.includes('*')) return false; }
      else if (filterLang && !langs.includes(filterLang) && !langs.includes('*')) return false;
      if (filterCountry && r.country !== filterCountry) return false;
      if (filterState === 'active' && !r.is_active) return false;
      if (filterState === 'inactive' && r.is_active) return false;
      if (filterOrigin === 'base' && !r.base_id) return false;
      if (filterOrigin === 'custom' && r.base_id) return false;
      if (!s) return true;
      return r.artist.toLowerCase().includes(s) || r.title.toLowerCase().includes(s)
        || r.id.toLowerCase() === s || r.base_id?.toLowerCase() === s;
    });
  }, [rows, search, filterLang, filterCountry, filterState, filterOrigin]);

  // Länder nach Häufigkeit — so stehen die relevanten Märkte vorn und der
  // Eurovision-Schwanz hinten, den man abschalten will.
  const countries = useMemo(() => {
    const c: Record<string, number> = {};
    for (const r of rows) c[r.country] = (c[r.country] ?? 0) + 1;
    return Object.entries(c).sort((a, b) => b[1] - a[1]);
  }, [rows]);

  const visible = useMemo(() => filtered.slice(0, page * PAGE), [filtered, page]);

  // Beim Ändern eines Filters wieder oben anfangen.
  useEffect(() => { setPage(1); }, [search, filterLang, filterCountry, filterState, filterOrigin]);

  /**
   * Alle GEFILTERTEN Songs auf einmal an- oder abschalten. Das ist der
   * eigentliche Arbeitsschritt für die Marktpflege: Land wählen, abschalten,
   * fertig — statt 25 Songs einzeln anzuklicken.
   */
  const bulkSetActive = async (active: boolean) => {
    const ids = filtered.filter((r) => r.is_active !== active).map((r) => r.id);
    if (ids.length === 0) { toast.info('Nichts zu ändern'); return; }
    if (!confirm(`${ids.length} Songs ${active ? 'aktivieren' : 'deaktivieren'}?`)) return;
    setBulkBusy(true);
    // In Blöcken, damit die URL-Länge des IN-Filters nicht überläuft.
    for (let i = 0; i < ids.length; i += 200) {
      const chunk = ids.slice(i, i + 200);
      const { error } = await db().update({ is_active: active }).in('id', chunk);
      if (error) { toast.error('Fehlgeschlagen: ' + error.message); break; }
    }
    setBulkBusy(false);
    toast.success(`${ids.length} Songs ${active ? 'aktiviert' : 'deaktiviert'}`);
    void load();
  };

  /**
   * Sprachzuordnung für ALLE gefilterten Songs auf einmal setzen.
   *
   * Das ist bei 1281 Songs der entscheidende Handgriff: Land „Polen" filtern,
   * „nur PL" zuweisen — fertig. Einzeln wären das 25 Dialoge.
   */
  const bulkSetLanguages = async (languages: string[]) => {
    const ids = filtered.map((r) => r.id);
    if (ids.length === 0) return;
    const label = languages.includes('*')
      ? 'alle Sprachfassungen'
      : languages.length === 0
        ? 'keine Sprache (nirgends sichtbar)'
        : languages.join(', ');
    if (!confirm(`${ids.length} Songs auf „${label}" setzen?`)) return;
    setBulkBusy(true);
    for (let i = 0; i < ids.length; i += 200) {
      const { error } = await db().update({ languages }).in('id', ids.slice(i, i + 200));
      if (error) { toast.error('Fehlgeschlagen: ' + error.message); break; }
    }
    setBulkBusy(false);
    setBulkLangOpen(false);
    toast.success(`${ids.length} Songs aktualisiert`);
    void load();
  };

  const openAdd = () => { setEditId(null); setForm(EMPTY); setModal(true); };
  const openEdit = (r: SongRow) => {
    setEditId(r.id);
    setForm({
      base_id: r.base_id,
      year: r.year, artist: r.artist, title: r.title, country: r.country, genre: r.genre,
      language: r.language,
      // Altbestand ohne Array: den früheren Einzelwert übernehmen.
      languages: r.languages?.length ? r.languages : [r.language || '*'],
      spotify_uri: r.spotify_uri ?? '', preview_url: r.preview_url ?? null, is_active: r.is_active,
    });
    setModal(true);
  };

  const autoResolve = async () => {
    if (!form.artist.trim() || !form.title.trim()) { toast.error('Erst Interpret & Titel eingeben'); return; }
    setResolving(true);
    const uri = await resolveSpotifyUri({ artist: form.artist, title: form.title } as never);
    setResolving(false);
    if (uri) { setForm((f) => ({ ...f, spotify_uri: uri })); toast.success('Spotify-URI gefunden'); }
    else toast.error('Keine URI gefunden (Resolver evtl. nicht verfügbar)');
  };

  const save = async () => {
    if (!form.artist.trim() || !form.title.trim() || !form.year) { toast.error('Jahr, Interpret & Titel sind Pflicht'); return; }
    const preview = form.preview_url?.trim() || null;
    if (preview && !/^https:\/\//i.test(preview)) { toast.error('Vorschau-Link muss mit https:// beginnen'); return; }
    const payload = { ...form, spotify_uri: form.spotify_uri?.trim() || null, preview_url: preview };
    const res = editId
      ? await db().update(payload).eq('id', editId)
      : await db().insert(payload);
    if (res.error) { toast.error('Speichern fehlgeschlagen: ' + res.error.message); return; }
    toast.success(editId ? 'Aktualisiert' : 'Song hinzugefügt');
    setModal(false);
    void load();
  };

  const remove = async (r: SongRow) => {
    if (!confirm(`„${r.artist} – ${r.title}" wirklich löschen?`)) return;
    const { error } = await db().delete().eq('id', r.id);
    if (error) { toast.error(error.message); return; }
    toast.success('Gelöscht');
    void load();
  };

  const toggleActive = async (r: SongRow) => {
    const { error } = await db().update({ is_active: !r.is_active }).eq('id', r.id);
    if (error) { toast.error(error.message); return; }
    void load();
  };

  return (
    <div className="min-h-screen bg-[#0a0e14] text-white px-4 py-6">
      <div className="mx-auto max-w-4xl space-y-5">
        {/* Header */}
        <div className="flex items-center gap-3">
          <button aria-label={translate("common.back")} onClick={() => navigate('/admin/games')} className="p-2 rounded-lg hover:bg-white/10 text-[#a8abb3]">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <Music2 className="w-6 h-6 text-[#FF2E88]" />
          <div className="flex-1 min-w-0">
            <h1 className="text-xl font-bold">Songs für Ohrwurm + Hit-Buzzer</h1>
            <p className="text-xs text-[#a8abb3]">
              {rows.length} Songs · {rows.filter((r) => r.is_active).length} aktiv ·{' '}
              {rows.filter((r) => r.base_id).length} Grundbestand ·{' '}
              {rows.filter((r) => r.is_active && r.preview_url).length} aktive Songs mit Vorschau-Link
            </p>
          </div>
          <button onClick={openAdd} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl font-bold text-sm bg-gradient-to-r from-[#FF2E88] to-[#d779ff]">
            <Plus className="w-4 h-4" /> Song
          </button>
        </div>

        <p className="rounded-xl border border-[#ff6b98]/25 bg-[#ff6b98]/5 px-4 py-3 text-xs leading-relaxed text-[#d7d9e0]">
          Eine gemeinsame Bibliothek: Hier ergänzte Songs, Sprachen und Aktivierung werden für Ohrwurm gepflegt
          und von Hit-Buzzer beim Start jeder neuen Partie übernommen.
        </p>

        {/* Filter */}
        <div className="flex flex-wrap gap-2">
          <div className="flex items-center gap-2 flex-1 min-w-[180px] px-3 py-2 rounded-xl bg-white/5 border border-white/10">
            <Search className="w-4 h-4 text-[#a8abb3]" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Interpret oder Titel…"
              className="bg-transparent flex-1 text-sm focus:outline-none" />
          </div>
          <select value={filterLang} onChange={(e) => setFilterLang(e.target.value)}
            aria-label="Nach Sprache filtern"
            className="px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-sm cursor-pointer [color-scheme:dark] [&>option]:bg-[#12161d] [&>option]:text-[#f1f3fc]">
            <option value="">Alle Sprachen</option>
            <option value="*">🌐 Alle Sprachfassungen</option>
            {LANGS.map((l) => <option key={l.code} value={l.code}>{l.flag} {l.name}</option>)}
          </select>
          <select value={filterCountry} onChange={(e) => setFilterCountry(e.target.value)}
            aria-label="Nach Herkunftsland filtern"
            className="px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-sm cursor-pointer [color-scheme:dark] [&>option]:bg-[#12161d] [&>option]:text-[#f1f3fc]">
            <option value="">Alle Länder</option>
            {countries.map(([c, n]) => <option key={c} value={c}>{c} ({n})</option>)}
          </select>
          <select value={filterState} onChange={(e) => setFilterState(e.target.value as typeof filterState)}
            aria-label="Nach Status filtern"
            className="px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-sm cursor-pointer [color-scheme:dark] [&>option]:bg-[#12161d] [&>option]:text-[#f1f3fc]">
            <option value="all">Alle</option>
            <option value="active">Nur aktive</option>
            <option value="inactive">Nur inaktive</option>
          </select>
          <select value={filterOrigin} onChange={(e) => setFilterOrigin(e.target.value as typeof filterOrigin)}
            aria-label="Nach Herkunft filtern"
            className="px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-sm cursor-pointer [color-scheme:dark] [&>option]:bg-[#12161d] [&>option]:text-[#f1f3fc]">
            <option value="all">Grundbestand + eigene</option>
            <option value="base">Nur Grundbestand</option>
            <option value="custom">Nur eigene</option>
          </select>
          <span className="px-3 py-2 text-xs text-[#a8abb3] self-center">{filtered.length} / {rows.length}</span>
        </div>

        {/* Sammelaktion — der eigentliche Arbeitsschritt für die Marktpflege:
            Land wählen, alles davon abschalten. */}
        {filtered.length > 0 && filtered.length < rows.length && (
          <div className="flex flex-wrap items-center gap-2 px-3 py-2.5 rounded-xl bg-[#FFD23F]/5 border border-[#FFD23F]/20">
            <span className="text-xs text-[#a8abb3] flex-1 min-w-[180px]">
              {filtered.length} Songs in dieser Auswahl
              {filterCountry && <> aus {filterCountry}</>}
            </span>
            <button onClick={() => void bulkSetActive(true)} disabled={bulkBusy}
              className="min-h-[36px] px-3 rounded-lg text-xs font-bold bg-white/5 border border-white/10 hover:border-white/20 transition-colors duration-200 cursor-pointer disabled:opacity-50">
              Alle aktivieren
            </button>
            <button onClick={() => void bulkSetActive(false)} disabled={bulkBusy}
              className="min-h-[36px] px-3 rounded-lg text-xs font-bold bg-[#ff6e84]/15 border border-[#ff6e84]/30 text-[#ff6e84] hover:border-[#ff6e84]/50 transition-colors duration-200 cursor-pointer disabled:opacity-50">
              Alle deaktivieren
            </button>
            <button onClick={() => setBulkLangOpen((v) => !v)} disabled={bulkBusy}
              aria-expanded={bulkLangOpen}
              className="min-h-[36px] px-3 rounded-lg text-xs font-bold bg-[#8ff5ff]/10 border border-[#8ff5ff]/30 text-[#8ff5ff] hover:border-[#8ff5ff]/50 transition-colors duration-200 cursor-pointer disabled:opacity-50">
              Sprachen zuweisen
            </button>
          </div>
        )}

        {/* Sammelzuweisung der Sprachen fuer die aktuelle Auswahl */}
        {bulkLangOpen && filtered.length > 0 && (
          <div className="rounded-xl border border-[#8ff5ff]/25 bg-[#8ff5ff]/[0.04] p-3 space-y-3">
            <p className="text-xs text-[#a8abb3]">
              Zuordnung fuer <strong className="text-white">{filtered.length} Songs</strong> dieser Auswahl setzen.
              Das ueberschreibt die bisherige Zuordnung dieser Songs.
            </p>
            <LanguagePicker value={bulkLangs} onChange={setBulkLangs} />
            <div className="flex gap-2">
              <button onClick={() => setBulkLangOpen(false)}
                className="flex-1 min-h-[40px] rounded-lg text-xs font-bold bg-white/5 border border-white/10 hover:border-white/20 transition-colors duration-200 cursor-pointer">
                Abbrechen
              </button>
              <button onClick={() => void bulkSetLanguages(bulkLangs)} disabled={bulkBusy}
                className="flex-1 min-h-[40px] rounded-lg text-xs font-bold bg-gradient-to-r from-[#FF2E88] to-[#d779ff] text-white disabled:opacity-50 cursor-pointer">
                {bulkBusy ? 'Wird gesetzt...' : `${filtered.length} Songs zuweisen`}
              </button>
            </div>
          </div>
        )}

        {/* Liste */}
        {loading ? (
          <p className="text-center text-[#a8abb3] py-10">Lädt…</p>
        ) : filtered.length === 0 ? (
          <p className="text-center text-[#a8abb3] py-10">Noch keine Songs. Mit „+ Song" anlegen.</p>
        ) : (
          <div className="space-y-2">
            {visible.map((r) => (
              <div key={r.id} className={`flex items-center gap-3 px-3 py-2.5 rounded-xl border ${r.is_active ? 'bg-white/5 border-white/10' : 'bg-white/[0.02] border-white/5 opacity-50'}`}>
                <span className="text-lg w-8 text-center">{r.country}</span>
                <span className="text-sm font-mono font-bold text-[#FFD23F] w-12">{r.year}</span>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-semibold truncate">{r.title}</div>
                  <div className="text-xs text-[#a8abb3] truncate">
                    {r.artist} · {r.genre} · {(() => {
                      const ls = r.languages?.length ? r.languages : [r.language || '*'];
                      if (ls.includes('*')) return '🌐';
                      if (ls.length === 0) return '∅';
                      return ls.map((c) => LANGS.find((l) => l.code === c)?.flag ?? c).join('');
                    })()}
                    {r.base_id && <span className="ml-1.5 text-[10px] text-[#5c6270]">Grundbestand</span>}
                  </div>
                </div>
                {r.spotify_uri
                  ? <span title={r.spotify_uri} className="text-[10px] px-2 py-1 rounded-full bg-[#1DB954]/20 text-[#1DB954] font-bold">Spotify ✓</span>
                  : <span className="text-[10px] px-2 py-1 rounded-full bg-white/5 text-[#a8abb3]">nur Vorschau</span>}
                <span title={r.preview_url || 'Vorschau wird beim Start über den Resolver gesucht'} className={`hidden sm:inline text-[10px] px-2 py-1 rounded-full ${r.preview_url ? 'bg-[#8ff5ff]/10 text-[#8ff5ff]' : 'bg-[#ff6b98]/10 text-[#ffb0c7]'}`}>{r.preview_url ? 'Clip-Link' : 'Resolver nötig'}</span>
                <button type="button" onClick={() => void testPreview(r)} aria-label={`${previewingId === r.id ? 'Probehören stoppen' : 'Probehören'}: ${r.artist} – ${r.title}`} title="Probehören" className="grid min-h-11 min-w-11 place-items-center rounded-xl text-[#df8eff] hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#8ff5ff]">{previewingId === r.id ? <Square className="h-4 w-4" /> : <Play className="h-4 w-4" />}</button>
                <button onClick={() => toggleActive(r)} title="Aktiv/Inaktiv" className="p-1.5 rounded-lg hover:bg-white/10 text-[#a8abb3]"><Power className="w-4 h-4" /></button>
                <button onClick={() => openEdit(r)} className="p-1.5 rounded-lg hover:bg-white/10 text-[#8ff5ff]"><Edit3 className="w-4 h-4" /></button>
                <button onClick={() => remove(r)} className="p-1.5 rounded-lg hover:bg-white/10 text-[#ff6e84]"><Trash2 className="w-4 h-4" /></button>
              </div>
            ))}
            {visible.length < filtered.length && (
              <button onClick={() => setPage((p) => p + 1)}
                className="w-full min-h-[44px] rounded-xl text-sm font-bold bg-white/5 border border-white/10 hover:border-white/20 transition-colors duration-200 cursor-pointer">
                Weitere {Math.min(PAGE, filtered.length - visible.length)} laden
                <span className="text-[#a8abb3] font-normal"> · {visible.length} von {filtered.length}</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Modal */}
      {modal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-3" onClick={() => setModal(false)}>
          <div className="w-full max-w-md rounded-2xl bg-[#16101f] border border-white/10 p-5 space-y-3" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h2 className="font-bold">{editId ? 'Song bearbeiten' : 'Neuer Song'}</h2>
              <button onClick={() => setModal(false)} className="p-1.5 rounded-lg hover:bg-white/10 text-[#a8abb3]"><X className="w-4 h-4" /></button>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <label className="text-xs text-[#a8abb3] col-span-1">Jahr
                <input type="number" value={form.year} onChange={(e) => setForm({ ...form, year: Number(e.target.value) })}
                  className="mt-1 w-full px-2 py-2 rounded-lg bg-white/5 border border-white/10 text-sm text-white" />
              </label>
              <label className="text-xs text-[#a8abb3] col-span-1">Flagge
                <input value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} maxLength={4}
                  className="mt-1 w-full px-2 py-2 rounded-lg bg-white/5 border border-white/10 text-sm text-white text-center" />
              </label>
              <label className="text-xs text-[#a8abb3] col-span-1">Genre
                <select value={form.genre} onChange={(e) => setForm({ ...form, genre: e.target.value })}
                  className="mt-1 w-full px-2 py-2 rounded-lg bg-white/5 border border-white/10 text-sm text-white [color-scheme:dark] [&>option]:bg-[#12161d] [&>option]:text-[#f1f3fc]">
                  {OHRWURM_GENRES.map((g) => <option key={g} value={g}>{g}</option>)}
                </select>
              </label>
            </div>

            {/* Sprachzuordnung — der eigentliche Grund für diesen Dialog.
                Ein Song ist selten nur in einem Markt bekannt und selten in
                allen zehn, deshalb Mehrfachauswahl statt Dropdown. */}
            <LanguagePicker
              value={form.languages}
              onChange={(languages) => setForm({ ...form, languages })}
            />

            <label className="text-xs text-[#a8abb3] block">Interpret
              <input value={form.artist} onChange={(e) => setForm({ ...form, artist: e.target.value })}
                className="mt-1 w-full px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-sm text-white" />
            </label>
            <label className="text-xs text-[#a8abb3] block">Titel
              <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })}
                className="mt-1 w-full px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-sm text-white" />
            </label>
            <label className="hidden">Genre
              <select value={form.genre} onChange={(e) => setForm({ ...form, genre: e.target.value })}
                className="mt-1 w-full px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-sm text-white [color-scheme:dark] [&>option]:bg-[#12161d] [&>option]:text-[#f1f3fc]">
                {OHRWURM_GENRES.map((g) => <option key={g} value={g}>{g}</option>)}
              </select>
            </label>

            <label className="text-xs text-[#a8abb3] block">Spotify-URI <span className="opacity-60">(spotify:track:… — leer = nur 30s-Vorschau)</span>
              <div className="mt-1 flex gap-2">
                <input value={form.spotify_uri ?? ''} onChange={(e) => setForm({ ...form, spotify_uri: e.target.value })} placeholder="spotify:track:…"
                  className="flex-1 px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-sm text-white font-mono" />
                <button onClick={autoResolve} disabled={resolving}
                  className="px-3 py-2 rounded-lg bg-[#1DB954]/20 text-[#1DB954] text-xs font-bold inline-flex items-center gap-1 disabled:opacity-50">
                  <Sparkles className="w-3.5 h-3.5" /> {resolving ? '…' : 'Auto'}
                </button>
              </div>
            </label>

            <label className="text-xs text-[#a8abb3] block">30-Sekunden-Vorschau-Link <span className="opacity-60">(leer = Resolver sucht beim Spielstart)</span>
              <input type="url" value={form.preview_url ?? ''} onChange={(e) => setForm({ ...form, preview_url: e.target.value })} placeholder="https://…"
                className="mt-1 w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-white" />
            </label>

            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} />
              Aktiv (im Spiel sichtbar)
            </label>

            <button onClick={save} className="w-full py-3 rounded-xl font-bold bg-gradient-to-r from-[#FF2E88] to-[#d779ff] inline-flex items-center justify-center gap-2">
              <Check className="w-4 h-4" /> Speichern
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Sprachzuordnung als Flaggen-Raster.
 *
 * „Alle" ist bewusst ein eigener Zustand (Array `['*']`) und nicht „alle zehn
 * angehakt": ein Song, der überall laufen soll, bleibt so automatisch dabei,
 * wenn später eine elfte Sprache dazukommt.
 */
function LanguagePicker({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const all = value.includes('*');
  const toggle = (code: string) => {
    if (all) { onChange([code]); return; }            // aus „alle" heraus gezielt auf eine
    const next = value.includes(code) ? value.filter((c) => c !== code) : [...value, code];
    onChange(next);
  };
  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
      <div className="flex items-center justify-between gap-2 mb-2">
        <span className="text-xs font-semibold text-[#a8abb3]">In welchen Sprachfassungen?</span>
        <button type="button" onClick={() => onChange(all ? [] : ['*'])}
          aria-pressed={all}
          className={`px-2.5 h-7 rounded-lg text-[11px] font-bold transition-colors duration-200 cursor-pointer ${
            all ? 'bg-[#FF2E88] text-[#16101f]' : 'bg-white/5 text-[#a8abb3] hover:text-white'
          }`}>
          Alle 10
        </button>
      </div>
      <div className="grid grid-cols-5 gap-1.5">
        {LANGS.map((l) => {
          const on = all || value.includes(l.code);
          return (
            <button key={l.code} type="button" onClick={() => toggle(l.code)}
              aria-pressed={on} title={l.name}
              className={`h-11 rounded-lg text-[11px] font-bold flex flex-col items-center justify-center gap-0.5 transition-colors duration-200 cursor-pointer ${
                on ? 'bg-white/15 text-white ring-1 ring-[#FF2E88]/60' : 'bg-white/[0.04] text-[#5c6270] hover:text-[#a8abb3]'
              } ${all ? 'opacity-60' : ''}`}>
              <span className="text-base leading-none">{l.flag}</span>
              <span className="uppercase">{l.code}</span>
            </button>
          );
        })}
      </div>
      <p className="text-[11px] text-[#5c6270] mt-2 leading-snug">
        {all
          ? 'Läuft in allen Sprachfassungen — auch in künftig ergänzten.'
          : value.length === 0
            ? 'Keine Sprache gewählt — der Song erscheint nirgends.'
            : `Nur in: ${value.map((c) => LANGS.find((l) => l.code === c)?.name ?? c).join(', ')}`}
      </p>
    </div>
  );
}
