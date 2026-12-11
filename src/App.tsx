import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Moon, Plus, Sun, Trash2, X, FileText, Link2, Play, RotateCcw, Shuffle, RefreshCw, Palette } from 'lucide-react';

type Skill = { id: string; name: string; confidence: string; priority: string; minutes: number; mastered: boolean };
type Material = { id: string; kind: 'file' | 'link' | 'note'; text: string; topic?: string };
type CourseworkFile = { id: string; name: string; type: string };
type CourseworkLink = { id: string; url: string; title: string };
type TopicVideo = { topic: string; url: string };
type PracticeProblem = { id: string; part: string; prompt: string; answer: string; stuckTopic: string; stuckLabel: string; important?: boolean; importantNote?: string };
type Subject = { name: string; difficulty: string; understanding: string; examDate: string; examType: string; examDifficulty: string; topics: string; deadlines: string; progress: number; mode?: string; goal?: string; targetDate?: string; level?: string; skills?: Skill[]; courseworkFiles?: CourseworkFile[]; courseworkLinks?: CourseworkLink[]; notes?: string; videoLinks?: TopicVideo[]; flashcardsEnabled?: boolean; quizzesEnabled?: boolean; materials?: Material[]; prompt?: string; derivedTopics?: string[]; understood?: string; foundationalTopics?: string[]; practiceProblems?: PracticeProblem[] };
type Settings = { availability: Record<string, number>; overrides: { date: string; hours: number }[]; channels: string[]; targetDaily: number; mainColor?: string };
type Rec = { id: string; value: any; created_at?: string; updated_at?: string };
type StopwatchBreak = { id: string; plannedMinutes: number; actualSeconds: number; status: 'completed' | 'ended-early' };
type StopwatchState = { date: string; mode: 'idle' | 'study' | 'paused' | 'break' | 'break-over'; label: string; blockId: string | null; focusedTodayBase: number; sessionBase: number; studyStartedAt: number | null; breakStartedAt: number | null; breakElapsedBase: number; breakRemainingBase: number; breakPlanned: number; breaks: StopwatchBreak[]; suggestionCycle: number; customBreak: number };
const DEFAULT_STOPWATCH: StopwatchState = { date: '', mode: 'idle', label: '', blockId: null, focusedTodayBase: 0, sessionBase: 0, studyStartedAt: null, breakStartedAt: null, breakElapsedBase: 0, breakRemainingBase: 0, breakPlanned: 5, breaks: [], suggestionCycle: 0, customBreak: 10 };
function fmtStopwatch(totalSeconds: number) { const s = Math.max(0, Math.floor(totalSeconds)); const h = Math.floor(s / 3600); const m = Math.floor((s % 3600) / 60); const sec = s % 60; return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}` : `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`; }

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const DIFFS = ['Easy', 'Moderate', 'Difficult', 'Very Difficult'];
const QUICK_CHANNELS = ['The Organic Chemistry Tutor', 'Khan Academy', 'Professor Leonard'];
const DEFAULT_SETTINGS: Settings = { availability: { Monday: 2, Tuesday: 2.5, Wednesday: 2, Thursday: 2.5, Friday: 2, Saturday: 2.5, Sunday: 2.5 }, overrides: [], channels: ['Khan Academy'], targetDaily: 2.3, mainColor: '#0F172A' };
type ThemeScheme = { label: string; bg: string; card: string; ink: string; muted: string; line: string; inner: string; accent: string; accentSoft: string; dark: boolean; text: string; mutedText: string; accentText: string; link: string; linkText: string; onAccentSoft: string; accentDark: string; accentLight: string; buttonBg: string; borderStrong: string };
const THEME_PRESETS = [
  { label: 'Midnight', hex: '#0F172A' },
  { label: 'Light', hex: '#FFFFFF' },
  { label: 'Ocean', hex: '#0E7490' },
  { label: 'Forest', hex: '#166534' },
  { label: 'Warm', hex: '#FDE68A' },
  { label: 'True Black', hex: '#000000' },
];
function normalizeHex(v?: string): string {
  if (!v) return '#0F172A';
  let h = v.trim();
  if (!h.startsWith('#')) h = `#${h}`;
  if (/^#[0-9a-fA-F]{3}$/.test(h)) h = `#${h[1]}${h[1]}${h[2]}${h[2]}${h[3]}${h[3]}`;
  if (!/^#[0-9a-fA-F]{6}$/.test(h)) return '#0F172A';
  return h.toUpperCase();
}
function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const h = normalizeHex(hex).slice(1);
  return { r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16) };
}
function rgbToHex(r: number, g: number, b: number): string {
  const c = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0').toUpperCase();
  return `#${c(r)}${c(g)}${c(b)}`;
}
function mixHex(a: string, b: string, amount: number): string {
  const ca = hexToRgb(a); const cb = hexToRgb(b); const t = Math.max(0, Math.min(1, amount));
  return rgbToHex(ca.r + (cb.r - ca.r) * t, ca.g + (cb.g - ca.g) * t, ca.b + (cb.b - ca.b) * t);
}
function relativeLuminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex);
  const lin = (n: number) => { const s = n / 255; return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4); };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}
function rgbaFromHex(hex: string, alpha: number): string {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r},${g},${b},${alpha})`;
}
function contrastRatio(a: string, b: string): number { const la = relativeLuminance(a); const lb = relativeLuminance(b); const hi = Math.max(la, lb); const lo = Math.min(la, lb); return (hi + 0.05) / (lo + 0.05); }
function bestBlackWhite(bg: string): string { return contrastRatio('#FFFFFF', bg) >= contrastRatio('#0F172A', bg) ? '#FFFFFF' : '#0F172A'; }
function isColorful(hex: string): boolean { const { r, g, b } = hexToRgb(hex); const mx = Math.max(r, g, b); const mn = Math.min(r, g, b); return mx > 0 && (mx - mn) / mx > 0.12; }
/* Text for a surface: hue-matched dark/light shade when it passes WCAG AA
   (so green bg -> dark/light green text), otherwise the best black/white. */
function textForSurface(surface: string): string {
  const lum = relativeLuminance(surface);
  if (isColorful(surface)) {
    const hue = lum >= 0.35 ? mixHex(surface, '#000000', 0.82) : mixHex(surface, '#FFFFFF', 0.82);
    if (contrastRatio(hue, surface) >= 4.5) return hue;
    // A lighter/darker hue shade can still pass for mid-tones (e.g. red).
    const hue2 = lum >= 0.35 ? mixHex(surface, '#000000', 0.9) : mixHex(surface, '#FFFFFF', 0.9);
    if (contrastRatio(hue2, surface) >= 4.5) return hue2;
  }
  return bestBlackWhite(surface);
}
/* Muted text: start part-way toward the surface, then pull back toward the
   main text until it passes 4.5:1 against the surface it actually sits on. */
function mutedFor(text: string, surface: string): string {
  let m = mixHex(text, surface, 0.35);
  for (let i = 0; i < 10 && contrastRatio(m, surface) < 4.5; i++) m = mixHex(m, text, 0.35);
  return m;
}
/* Link text: start from the accent, move toward black (dark surface text)
   or white (light surface text) until it passes 4.5:1 on the card. */
function linkFor(accent: string, card: string, text: string): string {
  const lightText = relativeLuminance(text) > 0.5;
  let link = lightText ? mixHex(accent, '#FFFFFF', 0.45) : mixHex(accent, '#000000', 0.45);
  for (let i = 0; i < 10 && contrastRatio(link, card) < 4.5; i++) link = lightText ? mixHex(link, '#FFFFFF', 0.3) : mixHex(link, '#000000', 0.3);
  if (contrastRatio(link, card) < 4.5) link = text;
  return link;
}
/* Card/inner: shift the background AWAY from the text (light text -> darker
   card, dark text -> lighter card) for maximum contrast + visible separation.
   Fall back to shifting toward the text when the away direction is exhausted
   (pure black / pure white backgrounds), still clamped to 4.5:1. */
function shiftedSurface(base: string, text: string, maxShift: number): string {
  const lightText = relativeLuminance(text) > 0.5;
  const awayTarget = lightText ? '#000000' : '#FFFFFF';
  const towardTarget = lightText ? '#FFFFFF' : '#000000';
  const shifts = [maxShift, 0.2, 0.16, 0.12, 0.08, 0.05];
  for (const s of shifts) { const c = mixHex(base, awayTarget, s); if (contrastRatio(text, c) >= 4.5) return c; }
  for (const s of shifts) { const c = mixHex(base, towardTarget, s); if (contrastRatio(text, c) >= 4.5) return c; }
  return mixHex(base, towardTarget, 0.08);
}
function deriveTheme(mainHex: string): ThemeScheme {
  const main = normalizeHex(mainHex);
  const lum = relativeLuminance(main);
  const accent = main;
  // ONE accent: the exact chosen color. Text, cards, borders and buttons are
  // all derived from it by measured contrast — never a fixed dark/light branch.
  const text = textForSurface(main);
  const isDark = relativeLuminance(text) > 0.5;
  const card = shiftedSurface(main, text, 0.22);
  const inner = shiftedSurface(card, text, 0.1);
  const line = mixHex(card, text, 0.22);
  const borderStrong = mixHex(card, text, 0.4);
  const mutedText = mutedFor(text, card);
  // Filled buttons: darken a light/mid accent, lighten a dark accent, so the
  // button is a strong shade of the same hue (sage -> dark green #1E3A1E-ish,
  // dark green -> light mint). Button text = best black/white on that button.
  let buttonBg = lum >= 0.35 ? mixHex(accent, '#000000', 0.55) : mixHex(accent, '#FFFFFF', 0.58);
  for (let i = 0; i < 6 && contrastRatio(bestBlackWhite(buttonBg), buttonBg) < 4.5; i++) buttonBg = lum >= 0.35 ? mixHex(buttonBg, '#000000', 0.25) : mixHex(buttonBg, '#FFFFFF', 0.25);
  const accentText = bestBlackWhite(buttonBg);
  const accentDark = lum >= 0.35 ? mixHex(accent, '#000000', 0.55) : buttonBg;
  const accentLight = lum >= 0.35 ? mixHex(accent, '#FFFFFF', 0.55) : buttonBg;
  const link = linkFor(accent, card, text);
  // --link-text: darker tint on light bg, lighter tint on dark bg; pick max contrast vs card AND bg, >=4.5
  const linkText = (() => {
    const candidates = [mixHex(accent,'#000000',0.82), mixHex(accent,'#000000',0.65), mixHex(accent,'#FFFFFF',0.82), mixHex(accent,'#FFFFFF',0.65), mixHex(accent,'#000000',0.9), mixHex(accent,'#FFFFFF',0.9), text];
    let best = candidates[0], bestScore = -1;
    for (const c of candidates) { const s = Math.min(contrastRatio(c, card), contrastRatio(c, main)); if (s > bestScore) { bestScore = s; best = c; } }
    if (bestScore >= 4.5) return best;
    // fallback: best black/white vs card
    return contrastRatio('#000000', card) >= contrastRatio('#FFFFFF', card) ? '#000000' : '#FFFFFF';
  })();
  const onAccentSoft = text;
  return { label: main, bg: main, card, ink: text, muted: mutedText, line, inner, accent, accentSoft: rgbaFromHex(accent, 0.16), dark: isDark, text, mutedText, accentText, link: linkText, linkText, onAccentSoft, accentDark, accentLight, buttonBg, borderStrong };
}
const PROMPT_EXAMPLES = [
  "I want to get better at the algebra I struggled with in Calc 1 so I'm ready for Calc 2 by Jan 8th. I get stuck on fractions, logs, and exponents.",
  'Make me a 2-week plan to review Organic Chemistry Chapter 5 for my exam.',
  'Help me learn photosynthesis for my Biology test, I have 3 days.',
];

function skillId() { return `skill-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`; }
function makeSkill(name: string): Skill { return { id: skillId(), name, confidence: 'Shaky', priority: 'Medium', minutes: 45, mastered: false }; }
function uid() { return `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`; }

// GitHub Pages version: same records API shape, but stored in localStorage instead of the hosted database. No backend needed.
async function api(action: string, args: any) {
  const key = (c: string) => `study-planner:${c}`;
  const read = (c: string): any[] => {
    try { return JSON.parse(localStorage.getItem(key(c)) || '[]'); } catch { return []; }
  };
  const write = (c: string, rows: any[]) => localStorage.setItem(key(c), JSON.stringify(rows));
  const col = args?.collection || 'items';
  if (action === 'records.list') return { records: read(col) };
  if (action === 'records.create') {
    const rows = read(col);
    const id = args?.id || `${Date.now()}-${Math.random().toString(36).slice(2,7)}`;
    const rec = { id, value: args.value };
    if (args?.idempotency_key) {
      const k = `study-planner:idem:${args.idempotency_key}`;
      if (localStorage.getItem(k)) return { id: localStorage.getItem(k) };
      localStorage.setItem(k, id);
    }
    if (!rows.find((r:any)=>r.id===id)) rows.push(rec);
    write(col, rows);
    return rec;
  }
  if (action === 'records.replace' || action === 'records.put') {
    const rows = read(col);
    const idx = rows.findIndex((r:any)=>r.id===args.id);
    if (idx>=0) rows[idx] = { id: args.id, value: args.value };
    else rows.push({ id: args.id, value: args.value });
    write(col, rows);
    return { id: args.id };
  }
  if (action === 'records.delete') {
    write(col, read(col).filter((r:any)=>r.id!==args.id));
    return { deleted: true };
  }
  if (action === 'records.get') return read(col).find((r:any)=>r.id===args.id) || null;
  return {};
}

function daysUntil(d: string) { if (!d) return null; const a = new Date(); a.setHours(0, 0, 0, 0); const b = new Date(d + 'T00:00:00'); return Math.round((b.getTime() - a.getTime()) / 86400000); }
function fmtDate(d: Date) { return d.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' }); }
function dateKey(d: Date) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
function addDays(d: Date, n: number) { const x = new Date(d); x.setDate(x.getDate() + n); return x; }
function weekdayName(d: Date) { return ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][d.getDay()]; }
function slugify(s: string) { return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'topic'; }

/* ---------- Verified videos only. No channel / search links anywhere. ---------- */
type VerifiedVideo = { key: string; videoId: string; url: string; title: string; channel: string };
/* Curated map by topic. Every entry is a direct watch link only:
   https://www.youtube.com/watch?v=VIDEO_ID — never a channel, search,
   playlist, or profile URL. Channels are text labels only. */
/* ONLY these verified IDs are ever used. No other video ID exists in this file.
   Topics without a dedicated verified ID reuse the closest verified ID and are
   labelled "Related video" — never a newly invented ID. */
const VERIFIED_VIDEOS: VerifiedVideo[] = [
  { key: 'fractions', videoId: 'TuId1spuyoc', url: 'https://www.youtube.com/watch?v=TuId1spuyoc', title: 'Adding fractions with unlike denominators', channel: 'Khan Academy' },
  { key: 'factoring', videoId: 'qeByhTF8WEw', url: 'https://www.youtube.com/watch?v=qeByhTF8WEw', title: 'Solving Quadratic Equations By Factoring', channel: 'The Organic Chemistry Tutor' },
  { key: 'exponents', videoId: 'CZ5ne_mX5_I', url: 'https://www.youtube.com/watch?v=CZ5ne_mX5_I', title: 'Multiplying & dividing powers', channel: 'Khan Academy' },
  { key: 'exponent-props', videoId: '-TpiL4J_yUA', url: 'https://www.youtube.com/watch?v=-TpiL4J_yUA', title: 'Exponents properties 1', channel: 'Khan Academy' },
  { key: 'rational', videoId: 'TuId1spuyoc', url: 'https://www.youtube.com/watch?v=TuId1spuyoc', title: 'Related video: Adding fractions with unlike denominators', channel: 'Khan Academy' },
  { key: 'functions', videoId: 'qeByhTF8WEw', url: 'https://www.youtube.com/watch?v=qeByhTF8WEw', title: 'Related video: Solving Quadratic Equations By Factoring', channel: 'The Organic Chemistry Tutor' },
  { key: 'logs', videoId: 'Z5myJ8dg_rM', url: 'https://www.youtube.com/watch?v=Z5myJ8dg_rM', title: 'Intro to logarithms', channel: 'The Organic Chemistry Tutor' },
  { key: 'ln', videoId: 'Z5myJ8dg_rM', url: 'https://www.youtube.com/watch?v=Z5myJ8dg_rM', title: 'Related video: Intro to logarithms', channel: 'The Organic Chemistry Tutor' },
  { key: 'trig', videoId: '54_XRjHhZzI', url: 'https://www.youtube.com/watch?v=54_XRjHhZzI', title: 'Related video: Intro to Limits', channel: 'Professor Leonard' },
  { key: 'limits', videoId: '54_XRjHhZzI', url: 'https://www.youtube.com/watch?v=54_XRjHhZzI', title: 'Intro to Limits', channel: 'Professor Leonard' },
  { key: 'derivatives', videoId: 'CeD4GraKC0Y', url: 'https://www.youtube.com/watch?v=CeD4GraKC0Y', title: 'Definition of derivative', channel: 'Professor Leonard' },
  { key: 'sn', videoId: 'CeD4GraKC0Y', url: 'https://www.youtube.com/watch?v=CeD4GraKC0Y', title: 'Related video: Definition of derivative', channel: 'Professor Leonard' },
  { key: 'photosynthesis', videoId: 'Z5myJ8dg_rM', url: 'https://www.youtube.com/watch?v=Z5myJ8dg_rM', title: 'Related video: Intro to logarithms', channel: 'The Organic Chemistry Tutor' },
];
function fallbackVideoFor(topic: string): VerifiedVideo {
  const key = topicKey(topic);
  return VERIFIED_VIDEOS.find(v => v.key === key) || VERIFIED_VIDEOS.find(v => v.key === 'logs') || VERIFIED_VIDEOS[0];
}
function isDirectWatchUrl(url: string): boolean {
  return !!url && url.startsWith('https://www.youtube.com/watch?v=') && isValidYouTubeWatchUrl(url);
}
function topicKey(topic: string): string | null {
  const t = topic.toLowerCase();
  if (t.includes('photo')) return 'photosynthesis';
  if (t.includes('sn1') || t.includes('sn2') || t.includes('substitution')) return 'sn';
  if (t.includes('ln') || t.includes('natural log') || t.includes(' e^') || t.includes('e^x')) return 'ln';
  if (t.includes('log')) return 'logs';
  if (t.includes('exponent') || t.includes('power')) return 'exponents';
  if (t.includes('fraction')) return 'fractions';
  if (t.includes('factor')) return 'factoring';
  if (t.includes('rational')) return 'rational';
  if (t.includes('function') || t.includes('domain')) return 'functions';
  if (t.includes('trig') || t.includes('unit circle')) return 'trig';
  if (t.includes('limit')) return 'limits';
  if (t.includes('derivative') || t.includes('difference quotient') || t.includes('simplifying after')) return 'derivatives';
  return null;
}
function parseYouTubeId(url: string): string | null {
  try {
    const u = new URL(url.trim());
    const host = u.hostname.replace(/^www\./, '');
    if (host === 'youtu.be') { const id = u.pathname.replace(/^\/+/, '').split(/[?#]/)[0]; return id || null; }
    if (host === 'youtube.com' || host.endsWith('.youtube.com')) {
      const v = u.searchParams.get('v'); if (v) return v;
      const m = u.pathname.match(/\/(embed|shorts|live)\/([^/?#]+)/); if (m) return m[2];
    }
    return null;
  } catch { return null; }
}
/* Strict: only youtube.com/watch?v=... or youtu.be/ID count as a working video URL. */
function isValidYouTubeWatchUrl(url: string): boolean {
  try {
    const u = new URL(url.trim());
    const host = u.hostname.replace(/^www\./, '');
    if (host === 'youtu.be') {
      const id = u.pathname.replace(/^\/+/, '').split(/[?#]/)[0];
      return !!id && /^[A-Za-z0-9_-]{6,}$/.test(id);
    }
    if (host === 'youtube.com' || host.endsWith('.youtube.com')) {
      if (u.pathname !== '/watch') return false;
      const v = u.searchParams.get('v');
      return !!v && /^[A-Za-z0-9_-]{6,}$/.test(v);
    }
    return false;
  } catch { return false; }
}
function extractYouTubeCandidates(text: string): string[] {
  if (!text) return [];
  const re = /https?:\/\/[^\s'"<>]*?(?:youtube\.com|youtu\.be)[^\s'"<>]*/gi;
  const out: string[] = [];
  const m = text.match(re);
  if (m) m.forEach(s => { const clean = s.replace(/[.,;)\]]+$/, ''); if (clean && !out.includes(clean)) out.push(clean); });
  return out;
}
function invalidYouTubeUrls(materials: Material[] | undefined, prompt: string | undefined): string[] {
  const texts: string[] = [];
  if (prompt) texts.push(prompt);
  (materials || []).forEach(m => { if (m.kind === 'link') texts.push(m.text); });
  const all: string[] = [];
  texts.forEach(t => extractYouTubeCandidates(t).forEach(u => { if (!all.includes(u)) all.push(u); }));
  return all.filter(u => !isValidYouTubeWatchUrl(u));
}
function isYouTubeLike(url: string) { return url.includes('youtube.com') || url.includes('youtu.be'); }
type VideoLink = { url: string; videoId: string | null; title: string; channel: string; source: 'user' | 'verified' | 'embed-search'; embedUrl: string; externalUrl: string; searchQuery: string };
function resolveVideo(topic: string, videoLinks: TopicVideo[] | undefined, materials?: Material[], prompt?: string, preferredChannel?: string): VideoLink {
  const tl = topic.toLowerCase();
  // Built-in fallback: never rely on saved videoLinks, never a search/channel URL.
  const fallbackVideo = fallbackVideoFor(topic);
  const makeFallback = (): VideoLink => ({ url: fallbackVideo.url, videoId: fallbackVideo.videoId, title: fallbackVideo.title, channel: fallbackVideo.channel, source: 'verified', embedUrl: `https://www.youtube.com/embed/${fallbackVideo.videoId}`, externalUrl: fallbackVideo.url, searchQuery: topic });
  // 1a) Exact YouTube URL pasted in the prompt — verbatim, never modified.
  if (prompt) {
    const candidates = extractYouTubeCandidates(prompt).filter(isValidYouTubeWatchUrl);
    if (candidates.length) {
      const url = candidates[0];
      const vid = parseYouTubeId(url);
      return { url, videoId: vid, title: `Your video: ${topic}`, channel: 'Your prompt link', source: 'user', embedUrl: vid ? `https://www.youtube.com/embed/${vid}` : url, externalUrl: url, searchQuery: topic };
    }
  }
  // 1b) Exact YouTube URL pasted for this topic (topic-specific material or legacy video link).
  const userTopic = (videoLinks || []).find(v => {
    const vt = v.topic.toLowerCase();
    return vt === tl || tl.includes(vt) || vt.includes(tl);
  });
  if (userTopic && userTopic.url && isValidYouTubeWatchUrl(userTopic.url)) {
    const vid = parseYouTubeId(userTopic.url);
    const clean = userTopic.url.trim();
    return { url: clean, videoId: vid, title: `Your video: ${topic}`, channel: 'Your coursework link', source: 'user', embedUrl: vid ? `https://www.youtube.com/embed/${vid}` : clean, externalUrl: clean, searchQuery: topic };
  }
  const mats = materials || [];
  const topicMat = mats.find(m => m.kind === 'link' && m.topic && (m.topic.toLowerCase() === tl || tl.includes(m.topic.toLowerCase()) || m.topic.toLowerCase().includes(tl)) && isYouTubeLike(m.text) && isValidYouTubeWatchUrl(m.text));
  if (topicMat) {
    const vid = parseYouTubeId(topicMat.text);
    const clean = topicMat.text.trim();
    return { url: clean, videoId: vid, title: `Your video: ${topic}`, channel: 'Your materials link', source: 'user', embedUrl: vid ? `https://www.youtube.com/embed/${vid}` : clean, externalUrl: clean, searchQuery: topic };
  }
  // 1c) Any other exact YouTube URL pasted in Materials — verbatim.
  const matVideo = mats.find(m => m.kind === 'link' && isYouTubeLike(m.text) && isValidYouTubeWatchUrl(m.text));
  if (matVideo) {
    const vid = parseYouTubeId(matVideo.text);
    const clean = matVideo.text.trim();
    return { url: clean, videoId: vid, title: `Your video: ${topic}`, channel: 'Your materials link', source: 'user', embedUrl: vid ? `https://www.youtube.com/embed/${vid}` : clean, externalUrl: clean, searchQuery: topic };
  }
  // 2) Verified direct watch URL from the curated list.
  const key = topicKey(topic);
  if (key) {
    const found = VERIFIED_VIDEOS.find(v => v.key === key);
    if (found && isValidYouTubeWatchUrl(found.url)) {
      return { url: found.url, videoId: found.videoId, title: found.title, channel: found.channel, source: 'verified', embedUrl: `https://www.youtube.com/embed/${found.videoId}`, externalUrl: found.url, searchQuery: topic };
    }
  }
  // 3) Built-in direct watch link — always returns a direct video, never null,
  // never a search / channel / playlist URL.
  return makeFallback();
}
function domainOf(url: string) { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return url; } }
function isValidUrl(v: string) { return /^https?:\/\/\S+$/i.test(v.trim()); }

function isGeneral(v: any) { return v?.mode === 'general'; }
function masteryPct(v: Subject) { const s = v.skills || []; if (!s.length) return 0; return Math.round(s.filter(x => x.mastered).length / s.length * 100); }

/* ---------- Schedule prompt parsing (internal only — user never fills a topic list) ---------- */
const TOPIC_DEFS: { label: string; patterns: string[] }[] = [
  { label: 'Fractions', patterns: ['fraction'] },
  { label: 'Logarithms', patterns: ['logarithm', 'log ', 'logs', 'ln ', 'natural log'] },
  { label: 'Exponents', patterns: ['exponent', 'powers', 'power '] },
  { label: 'Factoring', patterns: ['factor'] },
  { label: 'Rational expressions', patterns: ['rational'] },
  { label: 'Functions and domain', patterns: ['function', 'domain'] },
  { label: 'SN1 / SN2 reactions', patterns: ['sn1', 'sn2', 'substitution', 'nucleophilic'] },
  { label: 'Photosynthesis', patterns: ['photosynthesis', 'photo'] },
  { label: 'Algebra', patterns: ['algebra'] },
  { label: 'Calculus', patterns: ['calculus', 'calc ', 'calc 1', 'calc 2', 'derivative', 'integral'] },
  { label: 'Trig basics for calc', patterns: ['trig', 'unit circle', 'sine', 'cosine', 'sin ', 'cos '] },
  { label: 'Limits intro', patterns: ['limit'] },
  { label: 'Derivatives', patterns: ['derivative', 'differentiat'] },
  { label: 'Difference quotient algebra', patterns: ['difference quotient', '(x+h)'] },
  { label: 'ln & e', patterns: ['ln ', 'natural log', ' e^x', 'e^x', 'solving e'] },
  { label: 'Simplifying after a derivative', patterns: ['simplifying after', 'after taking a derivative'] },
  { label: 'Organic Chemistry', patterns: ['organic chemistry', 'organic'] },
  { label: 'Biology', patterns: ['biology', 'bio '] },
];
const STRUGGLE_PHRASES = ['stuck', 'struggl', 'not good at', "don't know", 'do not know', 'weak', 'confused', 'hard for me', 'difficult for me', 'trouble with', 'got stuck', 'keep getting'];
function firstIndex(hay: string, needles: string[]) { let best = Infinity; for (const n of needles) { const i = hay.indexOf(n); if (i >= 0 && i < best) best = i; } return best === Infinity ? -1 : best; }
function extractTopics(prompt: string, materials: Material[], planName = ''): string[] {
  const promptText = prompt.toLowerCase();
  const matText = materials.map(m => m.text.toLowerCase()).join(' ');
  const combined = `${promptText} ${matText} ${planName.toLowerCase()}`;
  const found: { label: string; at: number }[] = [];
  for (const def of TOPIC_DEFS) {
    const at = firstIndex(combined, def.patterns);
    if (at >= 0) found.push({ label: def.label, at });
  }
  found.sort((a, b) => a.at - b.at);
  let topics = found.map(f => f.label);
  if (!topics.length) topics = [planName.trim() ? planName.trim() : 'General review'];
  return [...new Set(topics)];
}
function detectFoundational(prompt: string, topics: string[]): string[] {
  const p = prompt.toLowerCase();
  if (!STRUGGLE_PHRASES.some(s => p.includes(s))) return [];
  const foundationalPool = ['Algebra', 'Fractions', 'Logarithms', 'Exponents', 'Factoring', 'Rational expressions', 'Functions and domain'];
  return topics.filter(t => foundationalPool.includes(t));
}
/* ---------- Progressive difficulty: easiest first, hardest last, like a real class ---------- */
const PROGRESSIVE_TOPICS = ['Fractions', 'Factoring', 'Exponents', 'Rational expressions', 'Functions and domain', 'Logarithms', 'ln & e', 'Trig basics for calc', 'Limits intro', 'Derivatives', 'Difference quotient algebra', 'Simplifying after a derivative'];
const LEVEL_META = [
  { level: 1, name: 'Foundation', focus: 'Fractions, factoring, exponent rules' },
  { level: 2, name: 'Building', focus: 'Rational expressions, functions, domain / range' },
  { level: 3, name: 'Harder Algebra', focus: 'Logs, log rules, ln & e' },
  { level: 4, name: 'Bridge to Calc', focus: 'Trig basics for calc, limits intro' },
  { level: 5, name: 'Calc Finale', focus: 'Derivatives, difference quotient algebra' },
];
function topicLevel(topic: string): number {
  const t = topic.toLowerCase();
  if (t.includes('fraction')) return 1;
  if (t.includes('factor')) return 1;
  if (t.includes('exponent') || t.includes('power')) return 1;
  if (t.includes('rational')) return 2;
  if (t.includes('function') || t.includes('domain') || t.includes('range')) return 2;
  if (t.includes('log') || t.includes('ln ') || t.includes(' e^') || t.includes('e^x')) return 3;
  if (t.includes('trig') || t.includes('unit circle') || t.includes('sine') || t.includes('cosine')) return 4;
  if (t.includes('limit')) return 4;
  if (t.includes('derivative') || t.includes('difference quotient') || t.includes('simplifying after')) return 5;
  if (t.includes('photo')) return 2;
  if (t.includes('sn1') || t.includes('sn2') || t.includes('substitution')) return 3;
  if (t.includes('organic')) return 3;
  if (t.includes('calculus') || t.includes('calc')) return 5;
  return 2;
}
function topicOrderWithinLevel(topic: string): number {
  const t = topic.toLowerCase();
  const lvl = topicLevel(topic);
  if (lvl === 1) { if (t.includes('fraction')) return 0; if (t.includes('factor')) return 1; if (t.includes('exponent') || t.includes('power')) return 2; return 0; }
  if (lvl === 2) { if (t.includes('rational')) return 0; if (t.includes('function') || t.includes('domain') || t.includes('range')) return 1; return 0; }
  if (lvl === 3) { if (t.includes('ln ') || t.includes(' e^') || t.includes('e^x')) return 1; return 0; }
  if (lvl === 4) { if (t.includes('trig') || t.includes('unit circle')) return 0; if (t.includes('limit')) return 1; return 0; }
  if (lvl === 5) { if (t.includes('difference quotient')) return 1; if (t.includes('simplifying after')) return 2; return 0; }
  return 0;
}
function orderTopicsByDifficulty(topics: string[]): string[] {
  return [...new Set(topics)].sort((a, b) => (topicLevel(a) - topicLevel(b)) || (topicOrderWithinLevel(a) - topicOrderWithinLevel(b)));
}
function detectKnownWell(prompt: string): string[] {
  if (!prompt) return [];
  const sentences = prompt.toLowerCase().split(/[.!?;\n]+/);
  const cue = /(pretty well|really well|very well|good at|great at|comfortable|already know|already mastered|solid|strong|know .* well|i know)/;
  const keywords: [string, string][] = [['Fractions', 'fraction'], ['Factoring', 'factor'], ['Exponents', 'exponent'], ['Rational expressions', 'rational'], ['Functions and domain', 'function'], ['Logarithms', 'log'], ['ln & e', 'ln'], ['Trig basics for calc', 'trig'], ['Limits intro', 'limit'], ['Derivatives', 'derivat'], ['Difference quotient algebra', 'difference quotient'], ['Simplifying after a derivative', 'simplifying after']];
  const out: string[] = [];
  sentences.forEach(s => { if (!cue.test(s)) return; keywords.forEach(([label, kw]) => { if (s.includes(kw) && !out.includes(label)) out.push(label); }); });
  return out;
}
function isAlgebraCalcContext(prompt: string, planName = ''): boolean {
  const t = `${prompt} ${planName}`.toLowerCase();
  return t.includes('algebra') || t.includes('calc') || t.includes('derivative') || t.includes('difference quotient');
}
function expandProgressiveTopics(topics: string[], prompt: string, planName = ''): string[] {
  const known = detectKnownWell(prompt);
  const ordered = orderTopicsByDifficulty(topics).filter(t => !known.includes(t));
  if (!isAlgebraCalcContext(prompt, planName)) return ordered;
  const canonical = PROGRESSIVE_TOPICS.filter(t => !known.includes(t));
  const extras = ordered.filter(t => !PROGRESSIVE_TOPICS.includes(t));
  return [...canonical, ...extras];
}
function progressiveTopicsFor(v: Subject): string[] {
  const prompt = legacyPrompt(v);
  let base: string[] = [];
  if (v.derivedTopics && v.derivedTopics.length) base = v.derivedTopics;
  else if (v.skills && v.skills.length) base = v.skills.map(s => s.name);
  else if (v.topics && v.topics.trim()) base = v.topics.split(',').map(x => x.trim()).filter(Boolean);
  else if (v.prompt) base = extractTopics(v.prompt, legacyToMaterials(v), v.name);
  else base = [v.name];
  return expandProgressiveTopics(base, prompt, v.name);
}
function effectiveEndDate(v: Subject): string {
  const picker = isGeneral(v) ? (v.targetDate || '') : (v.examDate || '');
  if (picker) return picker;
  try { return parseDateFromPrompt(legacyPrompt(v)) || ''; } catch { return ''; }
}
function subjectHorizon(v: Subject): number {
  const d = daysUntil(effectiveEndDate(v));
  if (d == null || d < 0) return 7;
  return Math.min(120, Math.max(1, d + 1));
}
function levelForDay(day: number, horizon: number): number {
  const h = horizon > 0 ? horizon : 7;
  if (h <= 7) {
    if (day >= h - 2) return 5;
    return Math.min(5, Math.floor((day * 5) / h) + 1);
  }
  // Spread 5 levels across the FULL range so derivatives land in the final days.
  const finalDays = Math.max(4, Math.min(6, Math.ceil(h * 0.18)));
  if (day >= h - finalDays) return 5;
  return Math.min(4, Math.floor((day * 4) / (h - finalDays)) + 1);
}
function prerequisiteForTopic(topic: string, level: number): string {
  const t = topic.toLowerCase();
  if (t.includes('rational')) return 'You need Fractions + Factoring first';
  if (t.includes('function') || t.includes('domain')) return 'You need Fractions + Factoring first';
  if (t.includes('log') || t.includes('ln')) return 'You need Exponents first';
  if (t.includes('trig') || t.includes('limit')) return 'You need Logs + Functions first';
  if (t.includes('derivative') || t.includes('difference quotient') || t.includes('simplifying after')) return 'You need all the algebra from Levels 1–4 first';
  if (level === 2) return 'You need Fractions + Factoring first';
  if (level === 3) return 'You need Exponents + Rational expressions first';
  if (level === 4) return 'You need Logs + Functions first';
  if (level === 5) return 'You need all the algebra from Levels 1–4 first';
  return '';
}
function parseDateFromPrompt(prompt: string): string | null {
  const p = prompt.toLowerCase();
  const months: Record<string, number> = { jan: 0, january: 0, feb: 1, february: 1, mar: 2, march: 2, apr: 3, april: 3, may: 4, jun: 5, june: 5, jul: 6, july: 6, aug: 7, august: 7, sep: 8, sept: 8, september: 8, oct: 9, october: 9, nov: 10, november: 10, dec: 11, december: 11 };
  const m = p.match(/\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t)?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.?\s+(\d{1,2})(?:st|nd|rd|th)?(?:\s*,?\s*(\d{4}))?/);
  if (m) {
    const month = months[m[1].replace('.', '')] ?? 0;
    const day = parseInt(m[2], 10);
    const now = new Date();
    let year = m[3] ? parseInt(m[3], 10) : now.getFullYear();
    let d = new Date(year, month, day);
    if (!m[3] && d.getTime() < new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()) d = new Date(year + 1, month, day);
    return dateKey(d);
  }
  const relDays = p.match(/in\s+(\d+)\s+days?/);
  if (relDays) return dateKey(addDays(new Date(), parseInt(relDays[1], 10)));
  const relWeeks = p.match(/in\s+(\d+)\s+weeks?/);
  if (relWeeks) return dateKey(addDays(new Date(), parseInt(relWeeks[1], 10) * 7));
  const twoWeek = p.match(/(\d+)[\s-]*week/);
  if (twoWeek) return dateKey(addDays(new Date(), parseInt(twoWeek[1], 10) * 7));
  return null;
}
function buildUnderstood(planName: string, prompt: string, topics: string[], materials: Material[], foundational: string[]): string {
  const fileNames = materials.filter(m => m.kind === 'file').map(m => m.text);
  const hasNotes = materials.some(m => m.kind === 'note');
  const sources: string[] = ['your prompt'];
  if (fileNames.length) sources.push(fileNames[0]);
  if (hasNotes) sources.push('your pasted notes');
  const base = `AI understood your plan as: ${planName} — ${topics.join(', ')} (from ${sources.join(' + ')})`;
  if (foundational.length) return `${base}. Foundational first: ${foundational.join(', ')}.`;
  return `${base}.`;
}
function legacyPrompt(v: Subject): string {
  if (v.prompt && v.prompt.trim()) return v.prompt;
  const parts: string[] = [];
  if (v.topics && v.topics.trim()) parts.push(`Topics: ${v.topics}`);
  if (v.skills && v.skills.length) parts.push(`Skills: ${v.skills.map(s => s.name).join(', ')}`);
  if (v.goal && v.goal.trim()) parts.push(v.goal);
  if (!parts.length) return 'Imported plan';
  return `Imported plan — ${parts.join('. ')}`;
}
function effectiveTopics(v: Subject): string[] {
  if (v.derivedTopics && v.derivedTopics.length) return orderTopicsByDifficulty(v.derivedTopics);
  if (v.skills && v.skills.length) return orderTopicsByDifficulty(v.skills.map(s => s.name));
  if (v.topics && v.topics.trim()) return orderTopicsByDifficulty(v.topics.split(',').map(x => x.trim()).filter(Boolean));
  if (v.prompt) return orderTopicsByDifficulty(extractTopics(v.prompt, legacyToMaterials(v), v.name));
  return [v.name];
}
function effectivePrompt(v: Subject) { return legacyPrompt(v); }
function practiceProblemsFor(v: Subject): PracticeProblem[] {
  if (v.practiceProblems && v.practiceProblems.length) return orderedPracticeProblems(v.practiceProblems);
  if (v.name.toLowerCase().includes('algebra prep')) return orderedPracticeProblems(PRACTICE_PROBLEMS);
  return [];
}
function isAlgebraPrepName(name: string) { return name.toLowerCase().includes('algebra prep'); }
function effectiveUnderstood(v: Subject): string {
  if (v.understood && v.understood.trim()) return v.understood;
  const topics = effectiveTopics(v);
  const mats = legacyToMaterials(v);
  return buildUnderstood(v.name, legacyPrompt(v), topics, mats, detectFoundational(legacyPrompt(v), topics));
}

/* ---------- AI auto-categorization (internal only — never shown as an input) ---------- */
type MaterialCategory = 'Video' | 'Slides' | 'Notes' | 'Practice Problems' | 'Previous Exam' | 'Textbook' | 'Assignment' | 'Link' | 'Other';
function categorizeMaterial(m: Material): MaterialCategory {
  const t = m.text.toLowerCase();
  const has = (...words: string[]) => words.some(w => t.includes(w));
  if (m.kind === 'link') {
    if (t.includes('youtube.com') || t.includes('youtu.be') || t.includes('vimeo.com')) return 'Video';
    if (has('exam', 'midterm', 'final', 'past paper', 'past-paper')) return 'Previous Exam';
    if (has('assignment', 'homework', 'problem set')) return 'Assignment';
    if (has('practice', 'problem')) return 'Practice Problems';
    if (has('slides', 'lecture', 'presentation', 'deck')) return 'Slides';
    if (has('textbook', 'book', 'chapter')) return 'Textbook';
    return 'Link';
  }
  if (m.kind === 'file') {
    if (has('exam', 'midterm', 'final', 'test', 'quiz', 'past paper')) return 'Previous Exam';
    if (has('assignment', 'homework', 'problem set')) return 'Assignment';
    if (has('practice', 'problems', 'worksheet', 'exercises')) return 'Practice Problems';
    if (has('textbook', 'book')) return 'Textbook';
    if (t.endsWith('.ppt') || t.endsWith('.pptx') || has('slides', 'lecture', 'presentation', 'deck')) return 'Slides';
    if (has('notes', 'note')) return 'Notes';
    if (t.endsWith('.pdf')) return 'Notes';
    return 'Other';
  }
  if (has('exam', 'midterm', 'final', 'past paper')) return 'Previous Exam';
  if (has('assignment', 'homework', 'due', 'problem set')) return 'Assignment';
  if (has('practice', 'problems', 'worksheet', 'exercises')) return 'Practice Problems';
  if (has('youtube', 'watch', 'video')) return 'Video';
  if (has('slides', 'lecture', 'presentation')) return 'Slides';
  if (has('textbook', 'chapter', 'book')) return 'Textbook';
  return 'Notes';
}
function aiSummary(materials: Material[] | undefined): string {
  const list = materials || [];
  if (!list.length) return '';
  const links = list.filter(m => m.kind === 'link').length;
  const files = list.filter(m => m.kind === 'file').length;
  const notes = list.filter(m => m.kind === 'note').length;
  const parts: string[] = [];
  if (links) parts.push(`${links} ${links === 1 ? 'link' : 'links'}`);
  if (files) parts.push(`${files} ${files === 1 ? 'file name' : 'file names'}`);
  if (notes) parts.push(`${notes} ${notes === 1 ? 'note' : 'notes'}`);
  return `AI sorted: ${parts.join(', ')}`;
}
function legacyToMaterials(v: Subject): Material[] {
  if (v.materials && v.materials.length) return v.materials;
  const out: Material[] = [];
  const seen = new Set<string>();
  (v.courseworkFiles || []).forEach(f => { const key = `file:${f.name}`; if (!seen.has(key)) { seen.add(key); out.push({ id: uid(), kind: 'file', text: f.name }); } });
  (v.courseworkLinks || []).forEach(l => { const key = `link:${l.url}`; if (!seen.has(key)) { seen.add(key); out.push({ id: uid(), kind: 'link', text: l.url }); } });
  (v.videoLinks || []).forEach(vl => { const key = `link:${vl.url}`; if (vl.url && !seen.has(key)) { seen.add(key); out.push({ id: uid(), kind: 'link', text: vl.url, topic: vl.topic }); } });
  if (v.notes && v.notes.trim()) {
    v.notes.split('\n\n').map(s => s.trim()).filter(Boolean).forEach(n => { const key = `note:${n}`; if (!seen.has(key)) { seen.add(key); out.push({ id: uid(), kind: 'note', text: n }); } });
  }
  return out;
}
function fileTypeOf(name: string) {
  const m = name.match(/\.([a-z0-9]+)$/i);
  return m ? m[1].toUpperCase() : 'FILE';
}
function materialsToLegacy(materials: Material[], fallbackTopic: string) {
  const courseworkFiles: CourseworkFile[] = materials.filter(m => m.kind === 'file').map(m => ({ id: m.id, name: m.text, type: fileTypeOf(m.text) }));
  const courseworkLinks: CourseworkLink[] = materials.filter(m => m.kind === 'link').map(m => ({ id: m.id, url: m.text, title: domainOf(m.text) }));
  const notes = materials.filter(m => m.kind === 'note').map(m => m.text).join('\n\n');
  const videoLinks: TopicVideo[] = materials.filter(m => m.kind === 'link' && (m.text.includes('youtube.com') || m.text.includes('youtu.be')) && isValidYouTubeWatchUrl(m.text)).map(m => ({ topic: m.topic || fallbackTopic, url: m.text }));
  return { courseworkFiles, courseworkLinks, notes, videoLinks };
}
function reviewLabelFor(v: Subject, day: number): string | null {
  const mats = legacyToMaterials(v);
  const priority: MaterialCategory[] = ['Previous Exam', 'Slides', 'Assignment', 'Practice Problems', 'Textbook', 'Notes', 'Link'];
  for (const cat of priority) {
    const pool = mats.filter(m => categorizeMaterial(m) === cat);
    if (!pool.length) continue;
    const m = pool[day % pool.length];
    if (cat === 'Previous Exam') return `Practice with your previous exam: ${m.text}`;
    if (cat === 'Slides') return `Review your slides: ${m.text}`;
    if (cat === 'Assignment') return `Work on your assignment: ${m.text}`;
    if (cat === 'Practice Problems') return `Practice problems: ${m.text}`;
    if (cat === 'Textbook') return `Review your textbook: ${m.text}`;
    if (cat === 'Notes') return `Review your notes: ${m.text}`;
    return `Review your link: ${m.text}`;
  }
  return null;
}

function recommendation(subjects: Rec[]) {
  const per = subjects.map(s => {
    const v = s.value as Subject;
    const base = { Easy: .5, Moderate: .9, Difficult: 1.4, 'Very Difficult': 1.9 }[v.difficulty] || .9;
    const d = daysUntil(effectiveEndDate(v));
    const urgency = d == null ? 0 : d <= 7 ? .65 : d <= 14 ? .45 : d <= 30 ? .25 : .12;
    const gaps = isGeneral(v) ? (v.skills || []).filter(x => !x.mastered).length : 0;
    const topicCount = progressiveTopicsFor(v).length || 1;
    const horizon = subjectHorizon(v);
    const spread = horizon > 7 ? Math.min(.3, topicCount / horizon) : 0;
    const hrs = Math.max(.4, base + urgency + Math.min(.6, gaps * .08) - (horizon > 14 ? spread : 0));
    return { id: s.id, name: v.name, low: Math.max(.4, hrs - .25), high: hrs + .35, hrs };
  });
  const total = per.reduce((a, b) => a + b.hrs, 0);
  const review = subjects.length ? 0.5 : 0;
  return { per, total: total + review, review, low: Math.max(1, total + review - .5), high: total + review + .7 };
}

/* ---------- Flashcards & quizzes: real content only, skip unknown topics ---------- */
type Card = { front: string; back: string };
type QuizQ = { q: string; options: string[]; correct: number; explanation: string };
const CARDS: Record<string, Card[]> = {
  logs: [
    { front: 'What is log₂(8)?', back: '3, because 2³ = 8.' },
    { front: 'log(a × b) = ?', back: 'log(a) + log(b)' },
    { front: 'log(a ÷ b) = ?', back: 'log(a) − log(b)' },
    { front: 'log(aⁿ) = ?', back: 'n · log(a)' },
    { front: 'What is log₁₀(100)?', back: '2, because 10² = 100.' },
    { front: 'log_b(bˣ) = ?', back: 'x' },
  ],
  exponents: [
    { front: '2³ × 2⁴ = ?', back: '2⁷ = 128. Add exponents with the same base.' },
    { front: '(x³)² = ?', back: 'x⁶. Multiply exponents.' },
    { front: 'x⁰ = ? (x ≠ 0)', back: '1' },
    { front: '2⁻² = ?', back: '1/4' },
    { front: 'xᵃ ÷ xᵇ = ?', back: 'x^(a − b)' },
    { front: '(xy)² = ?', back: 'x²y²' },
  ],
  fractions: [
    { front: '1/2 + 1/3 = ?', back: '5/6. Common denominator is 6.' },
    { front: '3/4 − 1/2 = ?', back: '1/4' },
    { front: '2/3 × 3/4 = ?', back: '1/2' },
    { front: '(1/2) ÷ (1/4) = ?', back: '2. Multiply by the reciprocal.' },
    { front: 'Common denominator for 1/4 and 1/6?', back: '12' },
    { front: '0.75 as a fraction?', back: '3/4' },
  ],
  factoring: [
    { front: 'Factor x² + 5x + 6', back: '(x + 2)(x + 3)' },
    { front: 'Factor x² − 9', back: '(x − 3)(x + 3)' },
    { front: 'Factor x² + 2x + 1', back: '(x + 1)²' },
    { front: 'Factor 2x² + 6x', back: '2x(x + 3)' },
    { front: 'Factor x² − 5x + 6', back: '(x − 2)(x − 3)' },
    { front: 'Factor x² − 4x + 4', back: '(x − 2)²' },
  ],
  rational: [
    { front: 'Simplify (x² − 9) ÷ (x − 3)', back: 'x + 3, for x ≠ 3' },
    { front: 'Domain of 1/(x − 2)?', back: 'x ≠ 2. The denominator cannot be 0.' },
    { front: 'x/2 + x/3 = ?', back: '5x/6' },
    { front: 'Simplify (2x)/(4x), x ≠ 0', back: '1/2' },
    { front: 'Domain of 1/x?', back: 'x ≠ 0' },
    { front: 'Simplify (x² − 4)/(x + 2), x ≠ −2', back: 'x − 2' },
  ],
  functions: [
    { front: 'If f(x) = x², what is f(3)?', back: '9' },
    { front: 'Domain of √x?', back: 'x ≥ 0' },
    { front: 'Domain of 1/x?', back: 'x ≠ 0' },
    { front: 'If f(x) = 2x + 1, what is f(0)?', back: '1' },
    { front: 'Range of f(x) = x²?', back: 'y ≥ 0' },
    { front: 'What does the vertical line test check?', back: 'Whether a graph is a function: each x has one y.' },
  ],
  sn: [
    { front: 'What happens in an SN2 reaction?', back: 'One step: backside attack, leaving group leaves, configuration inverts.' },
    { front: 'What intermediate forms in SN1?', back: 'A carbocation, after the leaving group leaves.' },
    { front: 'SN2 rate depends on what?', back: 'Both substrate and nucleophile concentration.' },
    { front: 'SN1 is favoured by which substrate?', back: 'Tertiary substrates that form a stable carbocation.' },
    { front: 'SN2 is favoured by which substrate?', back: 'Methyl or primary substrates, with little hindrance.' },
    { front: 'What is the stereochemistry of SN1?', back: 'Racemization: a mix of both configurations.' },
  ],
  photosynthesis: [
    { front: 'Overall equation for photosynthesis?', back: '6CO₂ + 6H₂O + light → C₆H₁₂O₆ + 6O₂' },
    { front: 'Where does photosynthesis occur?', back: 'In chloroplasts, mainly in leaf cells.' },
    { front: 'Which pigment absorbs light?', back: 'Chlorophyll, which reflects green light.' },
    { front: 'Where do the light-dependent reactions occur?', back: 'On the thylakoid membrane.' },
    { front: 'Where does the Calvin cycle occur?', back: 'In the stroma.' },
    { front: 'What does the Calvin cycle make?', back: 'Sugar (G3P), using ATP and NADPH from the light reactions.' },
  ],
  trig: [
    { front: 'What is sin(0)?', back: '0' },
    { front: 'What is cos(0)?', back: '1' },
    { front: 'What is sin(π/2)?', back: '1' },
    { front: 'What is cos(π)?', back: '−1' },
    { front: 'sin²(x) + cos²(x) = ?', back: '1' },
    { front: 'What is tan(x) in terms of sin and cos?', back: 'sin(x) / cos(x)' },
  ],
  limits: [
    { front: 'What does lim (x→2) (x + 1) mean?', back: 'The value x + 1 approaches as x gets closer and closer to 2: 3.' },
    { front: 'If a function approaches 3 from both sides, what is the limit?', back: '3' },
    { front: 'What does lim (x→0) sin(x)/x equal?', back: '1' },
    { front: 'A limit describes…?', back: 'What a function approaches, not necessarily what it equals at that point.' },
  ],
  derivatives: [
    { front: 'Derivative of x²?', back: '2x (power rule).' },
    { front: 'Derivative of x³?', back: '3x²' },
    { front: 'Power rule: derivative of xⁿ?', back: 'n·x^(n−1)' },
    { front: 'What is the difference quotient?', back: '(f(x+h) − f(x)) / h' },
    { front: 'Simplify ((x+h)² − x²)/h', back: '2x + h' },
    { front: 'Simplify (1/(x+h) − 1/x)/h', back: '−1 / (x(x+h))' },
  ],
};
const QUIZZES: Record<string, QuizQ[]> = {
  logs: [
    { q: 'What is log₂(16)?', options: ['2', '3', '4', '8'], correct: 2, explanation: '2⁴ = 16, so log₂(16) = 4.' },
    { q: 'log(100) + log(10) = ?', options: ['log(110)', 'log(1000)', '3', 'log(1000) is 3'], correct: 1, explanation: 'log(a)+log(b)=log(ab). log(1000)=3.' },
    { q: 'log₅(25) = ?', options: ['2', '5', '25', '1'], correct: 0, explanation: '5² = 25.' },
    { q: 'log(x³) = ?', options: ['3x', '3 log(x)', 'log(x)/3', 'x³'], correct: 1, explanation: 'Power rule: log(x³)=3 log(x).' },
    { q: 'log₁₀(1) = ?', options: ['1', '10', '0', 'Undefined'], correct: 2, explanation: '10⁰ = 1, so log₁₀(1)=0.' },
  ],
  exponents: [
    { q: '3² × 3³ = ?', options: ['3⁵', '3⁶', '9⁵', '3¹'], correct: 0, explanation: 'Add exponents: 2+3=5.' },
    { q: '(2³)² = ?', options: ['2⁵', '2⁶', '2⁹', '4³'], correct: 1, explanation: 'Multiply exponents: 3×2=6.' },
    { q: '5⁰ = ?', options: ['0', '1', '5', 'Undefined'], correct: 1, explanation: 'Any non-zero base to 0 is 1.' },
    { q: '4⁻¹ = ?', options: ['−4', '1/4', '4', '−1/4'], correct: 1, explanation: 'A negative exponent is the reciprocal.' },
    { q: 'x⁶ ÷ x² = ?', options: ['x³', 'x⁴', 'x⁸', 'x¹²'], correct: 1, explanation: 'Subtract exponents: 6−2=4.' },
  ],
  fractions: [
    { q: '1/4 + 1/4 = ?', options: ['1/8', '1/2', '2/8', '1/4'], correct: 1, explanation: 'Same denominator: (1+1)/4=2/4=1/2.' },
    { q: '2/3 − 1/6 = ?', options: ['1/2', '1/3', '1/6', '1/9'], correct: 0, explanation: 'Common denominator 6: 4/6−1/6=3/6=1/2.' },
    { q: '3/5 × 10/9 = ?', options: ['2/3', '3/4', '1/2', '5/6'], correct: 0, explanation: '30/45 simplifies to 2/3.' },
    { q: '(3/4) ÷ (3/8) = ?', options: ['1/2', '2', '9/32', '3/2'], correct: 1, explanation: 'Multiply by reciprocal: 3/4 × 8/3 = 2.' },
    { q: 'Which is largest?', options: ['1/2', '2/5', '3/8', '1/3'], correct: 0, explanation: '1/2 = 0.5, larger than 0.4, 0.375, and 0.333.' },
  ],
  factoring: [
    { q: 'Factor x² + 7x + 12', options: ['(x+3)(x+4)', '(x+2)(x+6)', '(x+1)(x+12)', '(x−3)(x−4)'], correct: 0, explanation: '3+4=7 and 3×4=12.' },
    { q: 'Factor x² − 16', options: ['(x−4)²', '(x+4)(x−4)', '(x−8)(x+2)', '(x+8)(x−2)'], correct: 1, explanation: 'Difference of squares.' },
    { q: 'Factor 3x² + 9x', options: ['3x(x+3)', '3(x+3)', 'x(3x+9)', '3x²(x+3)'], correct: 0, explanation: 'Greatest common factor is 3x.' },
    { q: 'Factor x² − 6x + 9', options: ['(x−3)²', '(x+3)²', '(x−9)(x+1)', '(x−3)(x+3)'], correct: 0, explanation: 'Perfect square: (x−3)².' },
    { q: 'Factor x² − x − 20', options: ['(x−5)(x+4)', '(x−4)(x+5)', '(x−10)(x+2)', '(x−20)(x+1)'], correct: 0, explanation: '−5+4=−1 and −5×4=−20.' },
  ],
  rational: [
    { q: 'Domain of 1/(x+3)?', options: ['x≠−3', 'x≠3', 'x≠0', 'All x'], correct: 0, explanation: 'x+3=0 when x=−3.' },
    { q: 'Simplify (x²−1)/(x−1), x≠1', options: ['x−1', 'x+1', 'x²+1', '1'], correct: 1, explanation: '(x−1)(x+1)/(x−1)=x+1.' },
    { q: '1/x + 1/x = ?', options: ['1/x²', '2/x', '1/(2x)', '2x'], correct: 1, explanation: 'Same denominator: (1+1)/x=2/x.' },
    { q: 'Simplify (4x²)/(2x), x≠0', options: ['2x', '2', 'x²', '4x'], correct: 0, explanation: 'Divide coefficients and subtract exponents.' },
    { q: 'Which value is excluded from 5/(2x−6)?', options: ['0', '3', '−3', '6'], correct: 1, explanation: '2x−6=0 when x=3.' },
  ],
  functions: [
    { q: 'If f(x)=3x−2, f(2)=?', options: ['4', '6', '8', '2'], correct: 0, explanation: '3(2)−2=4.' },
    { q: 'Domain of √(x−1)?', options: ['x≥1', 'x≥0', 'x>1', 'All x'], correct: 0, explanation: 'x−1 must be ≥0.' },
    { q: 'Which graph fails the vertical line test?', options: ['A circle', 'A line', 'A parabola opening up', 'y=2x'], correct: 0, explanation: 'A circle gives two y values for some x.' },
    { q: 'Range of f(x)=|x|?', options: ['All real numbers', 'y≥0', 'y>0', 'y≤0'], correct: 1, explanation: 'Absolute value is never negative.' },
    { q: 'If f(x)=x², f(−3)=?', options: ['−9', '9', '−6', '6'], correct: 1, explanation: '(−3)²=9.' },
  ],
  sn: [
    { q: 'SN2 reactions happen in how many steps?', options: ['One concerted step', 'Two steps', 'Three steps', 'It depends on temperature'], correct: 0, explanation: 'Attack and leaving happen together.' },
    { q: 'SN1 intermediate is a…', options: ['Carbanion', 'Carbocation', 'Radical', 'Carbene'], correct: 1, explanation: 'The leaving group leaves first, leaving a positive carbon.' },
    { q: 'Which substrate reacts fastest in SN2?', options: ['Tertiary', 'Secondary', 'Primary', 'Methyl'], correct: 3, explanation: 'Least hindrance gives fastest backside attack.' },
    { q: 'SN1 is favoured by…', options: ['Polar aprotic solvent', 'Tertiary substrate + polar protic solvent', 'Strong nucleophile', 'Primary substrate'], correct: 1, explanation: 'Stable carbocation + solvent that stabilizes ions.' },
    { q: 'SN2 product stereochemistry?', options: ['Racemic', 'Retention', 'Inversion', 'No change'], correct: 2, explanation: 'Backside attack inverts configuration.' },
  ],
  photosynthesis: [
    { q: 'Where do light-dependent reactions occur?', options: ['Stroma', 'Thylakoid membrane', 'Mitochondria', 'Nucleus'], correct: 1, explanation: 'Photosystems sit in the thylakoid membrane.' },
    { q: 'What does the Calvin cycle use?', options: ['O₂ only', 'ATP and NADPH', 'Glucose only', 'CO₂ only'], correct: 1, explanation: 'ATP and NADPH from the light reactions power carbon fixation.' },
    { q: 'Reactants of photosynthesis?', options: ['Glucose + O₂', 'CO₂ + H₂O', 'ATP + NADPH', 'Sugar + CO₂'], correct: 1, explanation: '6CO₂ + 6H₂O → sugar + O₂.' },
    { q: 'Chlorophyll looks green because it…', options: ['Absorbs green most', 'Reflects green most', 'Makes green pigment', 'Absorbs all light'], correct: 1, explanation: 'It absorbs red/blue and reflects green.' },
    { q: 'Where does the Calvin cycle occur?', options: ['Thylakoid', 'Grana', 'Stroma', 'Mitochondrion'], correct: 2, explanation: 'The stroma is the fluid around the thylakoids.' },
  ],
  trig: [
    { q: 'sin(π/2) = ?', options: ['0', '1', '−1', '1/2'], correct: 1, explanation: 'On the unit circle, sin(π/2) = 1.' },
    { q: 'cos(0) = ?', options: ['0', '1', '−1', 'Undefined'], correct: 1, explanation: 'cos(0) = 1.' },
    { q: 'sin²(x) + cos²(x) = ?', options: ['0', '1', '2', 'sin(2x)'], correct: 1, explanation: 'The Pythagorean identity.' },
    { q: 'tan(x) = ?', options: ['cos/sin', 'sin/cos', '1/sin', 'sin·cos'], correct: 1, explanation: 'tan = sin / cos.' },
    { q: 'sin(π) = ?', options: ['1', '0', '−1', '1/2'], correct: 1, explanation: 'On the unit circle, sin(π) = 0.' },
  ],
  limits: [
    { q: 'lim (x→2) (x + 1) = ?', options: ['2', '3', '1', 'Undefined'], correct: 1, explanation: 'As x approaches 2, x + 1 approaches 3.' },
    { q: 'A limit describes what a function…', options: ['Equals at a point', 'Approaches', 'Costs', 'Avoids'], correct: 1, explanation: 'A limit is the value approached.' },
    { q: 'lim (x→0) sin(x)/x = ?', options: ['0', '1', 'Undefined', '∞'], correct: 1, explanation: 'A standard limit: 1.' },
    { q: 'If left and right limits differ, the limit…', options: ['Is their average', 'Does not exist', 'Is 0', 'Is ∞'], correct: 1, explanation: 'Both sides must agree.' },
    { q: 'lim (x→3) (2x) = ?', options: ['3', '5', '6', '9'], correct: 2, explanation: '2 × 3 = 6.' },
  ],
  derivatives: [
    { q: 'Derivative of x²?', options: ['x', '2x', 'x²', '2'], correct: 1, explanation: 'Power rule: 2x.' },
    { q: 'Derivative of x⁵?', options: ['5x⁴', '5x⁵', 'x⁴', '4x⁵'], correct: 0, explanation: 'Power rule: 5x⁴.' },
    { q: 'Simplify ((x+h)² − x²)/h', options: ['2x', '2x + h', 'h', 'x + h'], correct: 1, explanation: 'Expand: (2xh + h²)/h = 2x + h.' },
    { q: 'The difference quotient is…', options: ['(f(x+h)−f(x))/h', 'f(x+h)+f(x)', 'f(x)/h', 'f(h)'], correct: 0, explanation: 'That is the definition.' },
    { q: 'Derivative of 3x²?', options: ['3x', '6x', '6x²', '9x'], correct: 1, explanation: 'Power rule: 3·2x = 6x.' },
  ],
};
/* ---------- Practice Problems — exact problems and answers for Algebra Prep for Calc 2 ---------- */
const PRACTICE_PROBLEMS: PracticeProblem[] = [
  { id: 'p1', part: 'Part 1 - Fractions & Rational Expressions', prompt: 'Simplify: 3/4 + 1/2', answer: '5/4', stuckTopic: 'fractions', stuckLabel: 'Fractions' },
  { id: 'p2', part: 'Part 1 - Fractions & Rational Expressions', prompt: 'Simplify: 5/6 ÷ 2/3', answer: '5/4', stuckTopic: 'fractions', stuckLabel: 'Fractions' },
  { id: 'p3', part: 'Part 1 - Fractions & Rational Expressions', prompt: 'Simplify: (x^2 - 9)/(x + 3)', answer: 'x - 3 (x ≠ -3)', stuckTopic: 'fractions', stuckLabel: 'Fractions' },
  { id: 'p4', part: 'Part 1 - Fractions & Rational Expressions', prompt: 'Add: 1/x + 1/(x+1)', answer: '(2x+1)/(x(x+1))', stuckTopic: 'fractions', stuckLabel: 'Fractions' },
  { id: 'p5', part: 'Part 1 - Fractions & Rational Expressions', prompt: 'Simplify: (2x^2 - 8)/(x - 2)', answer: '2x + 4 (x ≠ 2)', stuckTopic: 'fractions', stuckLabel: 'Fractions' },
  { id: 'p6', part: 'Part 2 - Exponents', prompt: 'Simplify: 2^3 * 2^-2', answer: '2', stuckTopic: 'exponents', stuckLabel: 'Exponents' },
  { id: 'p7', part: 'Part 2 - Exponents', prompt: 'Simplify: (x^2)^3 * x^-1', answer: 'x^5', stuckTopic: 'exponents', stuckLabel: 'Exponents' },
  { id: 'p8', part: 'Part 2 - Exponents', prompt: 'Simplify: (4x^3 y^2)/(8xy^4)', answer: 'x^2/(2y^2)', stuckTopic: 'exponents', stuckLabel: 'Exponents' },
  { id: 'p9', part: 'Part 2 - Exponents', prompt: 'Simplify: (3x^2)^2', answer: '9x^4', stuckTopic: 'exponents', stuckLabel: 'Exponents' },
  { id: 'p10', part: 'Part 3 - Logs, ln, e', prompt: 'Evaluate: log2(8)', answer: '3', stuckTopic: 'logs', stuckLabel: 'Logs' },
  { id: 'p11', part: 'Part 3 - Logs, ln, e', prompt: 'Solve: log3(x) = 2', answer: 'x = 9', stuckTopic: 'logs', stuckLabel: 'Logs' },
  { id: 'p12', part: 'Part 3 - Logs, ln, e', prompt: 'Evaluate: ln(e^5)', answer: '5', stuckTopic: 'logs', stuckLabel: 'Logs' },
  { id: 'p13', part: 'Part 3 - Logs, ln, e', prompt: 'Expand: log(ab^2)', answer: 'log(a) + 2log(b)', stuckTopic: 'logs', stuckLabel: 'Logs' },
  { id: 'p14', part: 'Part 3 - Logs, ln, e', prompt: 'Solve for x: e^x = 10', answer: 'x = ln(10)', stuckTopic: 'logs', stuckLabel: 'Logs' },
  { id: 'p15', part: 'Part 4 - Factoring + Calc-style Algebra', prompt: 'Factor: x^2 + 5x + 6', answer: '(x+2)(x+3)', stuckTopic: 'factoring', stuckLabel: 'Factoring' },
  { id: 'p16', part: 'Part 4 - Factoring + Calc-style Algebra', prompt: 'Factor: 2x^2 - 8x + 6', answer: '2(x-1)(x-3)', stuckTopic: 'factoring', stuckLabel: 'Factoring' },
  { id: 'p17', part: 'Part 4 - Factoring + Calc-style Algebra', prompt: 'Simplify: ((x+h)^2 - x^2)/h', answer: '2x + h', stuckTopic: 'derivatives', stuckLabel: 'Difference Quotient', important: true, importantNote: 'This is the one that kills people in Calc 1' },
  { id: 'p18', part: 'Part 4 - Factoring + Calc-style Algebra', prompt: 'Simplify: (1/(x+h) - 1/x)/h', answer: '-1/(x(x+h))', stuckTopic: 'derivatives', stuckLabel: 'Difference Quotient', important: true },
  { id: 'p19', part: 'Part 5 - Functions', prompt: 'If f(x) = 2x + 3, what is f(4)?', answer: '11', stuckTopic: 'functions', stuckLabel: 'Functions' },
];
/* Progressive practice order: Fractions → Factoring → Exponents → Rational → Functions → Logs/ln/e → Difference Quotient at the very end. */
const PRACTICE_ORDER = ['p1', 'p2', 'p15', 'p16', 'p6', 'p7', 'p8', 'p9', 'p3', 'p4', 'p5', 'p19', 'p10', 'p11', 'p12', 'p13', 'p14', 'p17', 'p18'];
function orderedPracticeProblems(problems: PracticeProblem[]): PracticeProblem[] { const rank = (id: string) => { const i = PRACTICE_ORDER.indexOf(id); return i >= 0 ? i : 999; }; return [...problems].sort((a, b) => rank(a.id) - rank(b.id)); }
/* ---------- Greater Modules: course-style grouping, easy -> hard ---------- */
type ModuleDef = { id: string; num: number; name: string; subtitle: string; topics: string[]; practiceIds: string[] };
const MODULE_DEFS: ModuleDef[] = [
  { id: 'm1', num: 1, name: 'Fractions & Rational Expressions', subtitle: 'Foundation', topics: ['Fractions', 'Rational expressions'], practiceIds: ['p1', 'p2', 'p3', 'p4', 'p5'] },
  { id: 'm2', num: 2, name: 'Factoring', subtitle: 'Foundation', topics: ['Factoring'], practiceIds: ['p15', 'p16'] },
  { id: 'm3', num: 3, name: 'Exponents & Radicals', subtitle: 'Building', topics: ['Exponents'], practiceIds: ['p6', 'p7', 'p8', 'p9'] },
  { id: 'm4', num: 4, name: 'Logs, ln & e', subtitle: 'Harder Algebra', topics: ['Logarithms', 'ln & e'], practiceIds: ['p10', 'p11', 'p12', 'p13', 'p14'] },
  { id: 'm5', num: 5, name: 'Functions, Domain & Trig Basics', subtitle: 'Functions', topics: ['Functions and domain', 'Trig basics for calc'], practiceIds: ['p19'] },
  { id: 'm6', num: 6, name: 'Limits', subtitle: 'Bridge', topics: ['Limits intro'], practiceIds: [] },
  { id: 'm7', num: 7, name: 'Derivatives - Difference Quotient & Rules', subtitle: 'Calc Finale', topics: ['Derivatives', 'Difference quotient algebra', 'Simplifying after a derivative'], practiceIds: ['p17', 'p18'] },
];
const MODULE_RECAPS: Record<string, string> = {
  m1: 'Know before moving on: find a common denominator, flip to divide, factor and cancel only common factors, and keep the denominator ≠ 0.',
  m2: 'Know before moving on: find two numbers that add to b and multiply to c, factor out a GCF first, and check by expanding.',
  m3: 'Know before moving on: add exponents when multiplying, multiply when raising a power, and a negative exponent means reciprocal.',
  m4: 'Know before moving on: log asks “what exponent?”, ln is log base e, and log rules turn products into sums and powers into multipliers.',
  m5: 'Know before moving on: evaluate f(a) by substituting, domain excludes zero denominators and negatives under a square root, and sin² + cos² = 1.',
  m6: 'Know before moving on: a limit is the value a function approaches, and both sides must agree for the limit to exist.',
  m7: 'Know before moving on: expand (x+h), combine fractions first, then cancel h — and never stop before that cancellation.',
};
function moduleForTopic(topic: string): ModuleDef { const t = topic.toLowerCase(); const match = MODULE_DEFS.find(m => m.topics.some(x => { const xl = x.toLowerCase(); return xl === t || t.includes(xl) || xl.includes(t); })); if (match) return match; if (t.includes('fraction') || t.includes('factor')) return MODULE_DEFS[0]; if (t.includes('exponent') || t.includes('rational') || t.includes('power')) return MODULE_DEFS[1]; if (t.includes('function') || t.includes('domain')) return MODULE_DEFS[2]; if (t.includes('log') || t.includes('ln')) return MODULE_DEFS[3]; if (t.includes('trig') || t.includes('limit')) return MODULE_DEFS[4]; return MODULE_DEFS[5]; }
function moduleForProblem(p: PracticeProblem): ModuleDef { return MODULE_DEFS.find(m => m.practiceIds.includes(p.id)) || moduleForTopic(p.stuckLabel); }
const MODULE_EXPLANATIONS: Record<string, string[]> = {
  p1: ['Find a common denominator: 12 works for 4 and 2.', 'Rewrite: 3/4 = 9/12 and 1/2 = 6/12.', 'Add numerators only: (9 + 6) / 12 = 15/12.', 'Simplify by dividing by 3: 15/12 = 5/4.'],
  p2: ['Dividing by a fraction means multiplying by its reciprocal.', 'Flip 2/3 to 3/2: (5/6) × (3/2).', 'Multiply: (5 × 3) / (6 × 2) = 15/12.', 'Simplify: 15/12 = 5/4.'],
  p3: ['Factor the numerator: x² − 9 is a difference of squares.', 'x² − 9 = (x − 3)(x + 3).', 'Cancel the common factor (x + 3) — it is in both numerator and denominator.', 'You are left with x − 3, with x ≠ −3 because the original denominator cannot be 0.'],
  p4: ['Common denominator is x(x + 1).', 'Rewrite: 1/x = (x + 1) / (x(x + 1)) and 1/(x + 1) = x / (x(x + 1)).', 'Add numerators: (x + 1 + x) / (x(x + 1)) = (2x + 1) / (x(x + 1)).', 'Nothing else cancels — the numerator and denominator share no factor.'],
  p5: ['Factor the numerator: 2x² − 8 = 2(x² − 4) = 2(x − 2)(x + 2).', 'Cancel the common factor (x − 2).', 'You are left with 2(x + 2) = 2x + 4.', 'Keep the restriction x ≠ 2 from the original denominator.'],
  p6: ['Use the product rule: add exponents with the same base.', '2³ × 2⁻² = 2^(3 + (−2)) = 2¹.', 'So the answer is 2.'],
  p7: ['Power of a power: multiply exponents: (x²)³ = x⁶.', 'Then use the product rule: x⁶ × x⁻¹ = x^(6 − 1).', 'Answer: x⁵.'],
  p8: ['Divide coefficients: 4 / 8 = 1/2.', 'Subtract exponents for x: x³ / x = x².', 'Subtract exponents for y: y² / y⁴ = 1 / y².', 'Combine: x² / (2y²).'],
  p9: ['A power outside brackets applies to every factor inside.', '(3x²)² = 3² × (x²)².', '3² = 9 and (x²)² = x⁴, so 9x⁴.'],
  p10: ['Ask: 2 to what power gives 8?', '2¹ = 2, 2² = 4, 2³ = 8.', 'So log₂(8) = 3.'],
  p11: ['log₃(x) = 2 means 3² = x.', '3² = 9, so x = 9.', 'Check: log₃(9) = 2.'],
  p12: ['ln means log base e, and ln(e⁵) asks for the exponent on e.', 'ln(e⁵) = 5 because e and ln undo each other.', 'General rule: ln(eˣ) = x.'],
  p13: ['Use the product rule: log(ab²) = log(a) + log(b²).', 'Then use the power rule: log(b²) = 2 log(b).', 'Answer: log(a) + 2 log(b).'],
  p14: ['eˣ = 10 means x is the exponent that makes eˣ equal 10.', 'Take ln of both sides: ln(eˣ) = ln(10).', 'ln(eˣ) = x, so x = ln(10).'],
  p15: ['Find two numbers that add to 5 and multiply to 6: 2 and 3.', 'Rewrite: x² + 5x + 6 = (x + 2)(x + 3).', 'Check by expanding: x² + 3x + 2x + 6 = x² + 5x + 6.'],
  p16: ['Factor out the common factor 2 first: 2(x² − 4x + 3).', 'Inside, find two numbers that add to −4 and multiply to 3: −1 and −3.', 'So 2(x − 1)(x − 3).'],
  p17: ['Expand (x + h)² = x² + 2xh + h².', 'Subtract x²: numerator becomes 2xh + h².', 'Factor h: h(2x + h). Cancel h (h ≠ 0) to get 2x + h.', 'This is the difference quotient for f(x) = x² — do not stop before cancelling h.'],
  p18: ['Common denominator for the top is x(x + h).', '1/(x + h) − 1/x = (x − (x + h)) / (x(x + h)) = −h / (x(x + h)).', 'Divide by h: multiply by 1/h and cancel h.', 'Answer: −1 / (x(x + h)). The h cancels only after you combine the fractions.'],
  p19: ['Substitute 4 for x: f(4) = 2(4) + 3.', '2(4) = 8, then 8 + 3 = 11.', 'So f(4) = 11.'],
};
const MODULE_TESTS: Record<string, QuizQ[]> = {
  m1: [
    { q: 'Simplify: 1/3 + 1/6', options: ['1/2', '2/9', '1/9', '1/3'], correct: 0, explanation: 'Common denominator 6: 2/6 + 1/6 = 3/6 = 1/2.' },
    { q: 'Simplify: 7/8 ÷ 1/4', options: ['7/2', '7/32', '2/7', '7/8'], correct: 0, explanation: 'Multiply by reciprocal: 7/8 × 4/1 = 28/8 = 7/2.' },
    { q: 'Factor: x² + 8x + 15', options: ['(x+3)(x+5)', '(x+1)(x+15)', '(x+5)(x+5)', '(x−3)(x−5)'], correct: 0, explanation: '3 + 5 = 8 and 3 × 5 = 15.' },
    { q: 'Simplify: (x² − 25) / (x − 5), x ≠ 5', options: ['x + 5', 'x − 5', 'x² + 5', '25'], correct: 0, explanation: 'Factor: (x−5)(x+5)/(x−5) = x + 5.' },
    { q: 'Factor: 3x² + 12x + 9', options: ['3(x+1)(x+3)', '3(x+3)(x+3)', '(x+1)(x+3)', '3x(x+4)'], correct: 0, explanation: 'Factor out 3: 3(x² + 4x + 3) = 3(x+1)(x+3).' },
  ],
  m2: [
    { q: 'Simplify: 3⁴ × 3⁻¹', options: ['27', '81', '9', '3'], correct: 0, explanation: 'Add exponents: 4 + (−1) = 3, so 3³ = 27.' },
    { q: 'Simplify: (x³)⁴ ÷ x²', options: ['x¹⁰', 'x⁵', 'x¹²', 'x⁶'], correct: 0, explanation: '(x³)⁴ = x¹², then x¹² ÷ x² = x¹⁰.' },
    { q: 'Simplify: (5x²)² / (10x)', options: ['(5x³)/2', '5x³', 'x³/2', '(5x)/2'], correct: 0, explanation: 'Numerator 25x⁴. 25x⁴ / 10x = (5x³)/2.' },
    { q: 'Simplify: (x² − 16) / (x + 4), x ≠ −4', options: ['x − 4', 'x + 4', 'x² − 4', '16'], correct: 0, explanation: 'Factor numerator (x−4)(x+4), cancel (x+4).' },
    { q: 'Add: 2/x + 3/(x+2)', options: ['(5x+4)/(x(x+2))', '5/(2x+2)', '(5x)/(x+2)', '5/x'], correct: 0, explanation: 'Common denominator x(x+2): (2(x+2) + 3x) / x(x+2) = (5x+4) / x(x+2).' },
  ],
  m3: [
    { q: 'If f(x) = 3x − 4, what is f(5)?', options: ['11', '19', '1', '15'], correct: 0, explanation: '3(5) − 4 = 15 − 4 = 11.' },
    { q: 'Domain of √(x + 2)?', options: ['x ≥ −2', 'x ≥ 0', 'x > 2', 'All x'], correct: 0, explanation: 'x + 2 must be ≥ 0, so x ≥ −2.' },
    { q: 'If g(x) = x² − 3, what is g(−2)?', options: ['1', '−7', '7', '−1'], correct: 0, explanation: '(−2)² − 3 = 4 − 3 = 1.' },
    { q: 'Range of f(x) = x² + 1?', options: ['y ≥ 1', 'y ≥ 0', 'All y', 'y > 1'], correct: 0, explanation: 'x² ≥ 0, so x² + 1 ≥ 1.' },
    { q: 'Domain of 1/(x − 4)?', options: ['x ≠ 4', 'x ≠ −4', 'x ≠ 0', 'All x'], correct: 0, explanation: 'Denominator cannot be 0.' },
  ],
  m4: [
    { q: 'What is log₃(27)?', options: ['3', '9', '27', '1'], correct: 0, explanation: '3³ = 27.' },
    { q: 'Solve: log₂(x) = 5', options: ['x = 32', 'x = 10', 'x = 25', 'x = 7'], correct: 0, explanation: 'x = 2⁵ = 32.' },
    { q: 'Evaluate: ln(e⁷)', options: ['7', 'e', '1', '0'], correct: 0, explanation: 'ln(e⁷) = 7.' },
    { q: 'Expand: log(3x³)', options: ['log(3) + 3 log(x)', '3 log(3x)', 'log(3) × log(x)', 'log(3x)³'], correct: 0, explanation: 'Product rule then power rule.' },
    { q: 'Solve: eˣ = 20', options: ['x = ln(20)', 'x = 20', 'x = e²⁰', 'x = log(20)'], correct: 0, explanation: 'Take ln of both sides: x = ln(20).' },
  ],
  m5: [
    { q: 'sin(π/6) = ?', options: ['1/2', '√3/2', '0', '1'], correct: 0, explanation: 'On the unit circle, sin(π/6) = 1/2.' },
    { q: 'cos(π/3) = ?', options: ['1/2', '0', '1', '√3/2'], correct: 0, explanation: 'cos(π/3) = 1/2.' },
    { q: 'lim (x→4) (x²) = ?', options: ['16', '8', '4', 'Undefined'], correct: 0, explanation: 'As x approaches 4, x² approaches 16.' },
    { q: 'lim (x→1) (2x + 3) = ?', options: ['5', '3', '2', '6'], correct: 0, explanation: '2(1) + 3 = 5.' },
    { q: 'sin²(x) + cos²(x) = ?', options: ['1', '0', '2', 'sin(2x)'], correct: 0, explanation: 'Pythagorean identity.' },
  ],
  m6: [
    { q: 'Derivative of x⁴?', options: ['4x³', 'x³', '4x', 'x⁴'], correct: 0, explanation: 'Power rule: 4x³.' },
    { q: 'Simplify: ((x+h)³ − x³)/h, first expansion step?', options: ['3x² + 3xh + h²', '3x²', 'x³ + h³', '3xh'], correct: 0, explanation: 'Expand (x+h)³, subtract x³, divide by h: 3x² + 3xh + h².' },
    { q: 'Simplify: (1/(x+h) − 1/x)/h', options: ['−1/(x(x+h))', '1/(x+h)', '−1/x', '0'], correct: 0, explanation: 'Combine fractions, then cancel h.' },
    { q: 'Derivative of 5x³?', options: ['15x²', '5x²', '15x³', '8x²'], correct: 0, explanation: '5 × 3x² = 15x².' },
    { q: 'Difference quotient for f(x) = x³ is…', options: ['((x+h)³ − x³)/h', '(f(x+h)+f(x))/h', 'f(h)', '3x²'], correct: 0, explanation: 'Definition: (f(x+h) − f(x))/h.' },
  ],
};
function moduleQuizQuestions(moduleId: string): { q: QuizQ; topic: string }[] {
  const mod = MODULE_DEFS.find(m => m.id === moduleId); if (!mod) return [];
  const out: { q: QuizQ; topic: string }[] = [];
  mod.topics.forEach(t => { quizFor(t).forEach(q => { if (out.length < 5) out.push({ q, topic: t }); }); });
  return out.slice(0, 5);
}
function moduleDateRange(moduleIndex: number, totalDays: number, start: Date): { start: Date; end: Date } {
  const per = Math.max(1, Math.ceil(totalDays / MODULE_DEFS.length));
  const s = addDays(start, moduleIndex * per); const e = addDays(start, Math.min(totalDays - 1, (moduleIndex + 1) * per - 1));
  return { start: s, end: e };
}
function practiceSectionFor(p: PracticeProblem): string {
  const i = PRACTICE_ORDER.indexOf(p.id);
  if (i >= 0 && i <= 1) return 'Part 1 - Fractions';
  if (i >= 2 && i <= 3) return 'Part 2 - Factoring';
  if (i >= 4 && i <= 7) return 'Part 3 - Exponents';
  if (i >= 8 && i <= 10) return 'Part 4 - Rational Expressions';
  if (i === 11) return 'Part 5 - Functions';
  if (i >= 12 && i <= 16) return 'Part 6 - Logs, ln, e';
  if (i >= 17) return 'Part 7 - Difference Quotient / Derivative Algebra (Final Days)';
  return p.part;
}
function practiceProblemsForTopic(topic: string, problems: PracticeProblem[]): PracticeProblem[] {
  const t = topic.toLowerCase();
  const byIds = (ids: string[]) => orderedPracticeProblems(problems.filter(p => ids.includes(p.id)));
  if (t.includes('fraction')) return byIds(['p1', 'p2']);
  if (t.includes('factor')) return byIds(['p15', 'p16']);
  if (t.includes('exponent') || t.includes('power')) return byIds(['p6', 'p7', 'p8', 'p9']);
  if (t.includes('rational')) return byIds(['p3', 'p4', 'p5']);
  if (t.includes('function') || t.includes('domain') || t.includes('range')) return byIds(['p19']);
  if (t.includes('log') || t.includes('ln')) return byIds(['p10', 'p11', 'p12', 'p13', 'p14']);
  if (t.includes('derivative') || t.includes('difference quotient') || t.includes('simplifying after')) return byIds(['p17', 'p18']);
  return [];
}
function flashcardsFor(topic: string): Card[] { const k = topicKey(topic); return k ? (CARDS[k] || []) : []; }
function quizFor(topic: string): QuizQ[] { const k = topicKey(topic); return k ? (QUIZZES[k] || []) : []; }

type Block = { id: string; day: number; date: string; subject: string; subjectId: string; start: number; duration: number; activity: string; objective: string; resource: string; type: string; isGeneral?: boolean; videoId?: string | null; videoTitle?: string; videoChannel?: string; videoEmbedUrl?: string; videoExternalUrl?: string; videoSource?: string; topic: string; hasVideo: boolean; flashcardsOn: boolean; quizzesOn: boolean; videoInvalid?: boolean; videoInvalidUrl?: string; level: number; levelName: string; focus: string; prerequisite: string };
function buildSchedule(subjects: Rec[], settings: Settings, stuckTopics: string[] = []): Block[] {
  if (!subjects.length) return [];
  const blocks: Block[] = [];
  const maxHorizon = Math.max(7, ...subjects.map(s => subjectHorizon(s.value as Subject)));
  for (let day = 0; day < maxHorizon; day++) {
    const dt = addDays(new Date(), day); const wk = weekdayName(dt);
    const ov = settings.overrides.find(o => o.date === dateKey(dt));
    let hours = ov ? ov.hours : (settings.availability[wk] ?? 0);
    if (hours <= 0) {
      if (!(day === 1 && stuckTopics.length)) continue;
      hours = stuckTopics.length * 0.5;
    }
    const sorted = [...subjects].sort((a, b) => {
      const da = daysUntil(effectiveEndDate(a.value as Subject)) ?? 999;
      const db = daysUntil(effectiveEndDate(b.value as Subject)) ?? 999;
      return da - db;
    });
    const weights = sorted.map(s => {
      const v = s.value as Subject; const d = daysUntil(effectiveEndDate(v)) ?? 999;
      let w = 1 + (d <= 14 ? .9 : 0) + (v.difficulty === 'Very Difficult' ? .5 : v.difficulty === 'Difficult' ? .3 : 0);
      if (isGeneral(v)) { const gaps = (v.skills || []).filter(x => !x.mastered).length; w += Math.min(.6, gaps * .08); }
      const mats = legacyToMaterials(v);
      if (mats.some(m => categorizeMaterial(m) === 'Previous Exam')) w += .4;
      return w;
    });
    const wsum = weights.reduce((a, b) => a + b, 0); let cursor = 0; let used = 0;
    sorted.forEach((s, idx) => {
      const share = idx === sorted.length - 1 ? hours - used : Math.round((weights[idx] / wsum) * hours * 2) / 2;
      if (share <= 0) return; used += share; const v = s.value as Subject;
      const horizon = subjectHorizon(v);
      if (day >= horizon) return;
      const ordered = progressiveTopicsFor(v);
      const level = levelForDay(day, horizon);
      const meta = LEVEL_META[level - 1];
      const topicsInLevel = ordered.filter(t => topicLevel(t) === level);
      const pool = topicsInLevel.length ? topicsInLevel : ordered;
      let levelOccurrence = 0;
      for (let d2 = 0; d2 < day; d2++) { if (levelForDay(d2, horizon) === level) levelOccurrence++; }
      let topic = pool[levelOccurrence % Math.max(1, pool.length)] || v.name;
      const isFoundational = level === 1;
      const matsForVideo = legacyToMaterials(v);
      const promptText = legacyPrompt(v);
      const preferredChannel = (settings.channels && settings.channels[0]) ? settings.channels[0] : 'The Organic Chemistry Tutor';
      const video = resolveVideo(topic, v.videoLinks, matsForVideo, promptText, preferredChannel);
      const invalidUrls = invalidYouTubeUrls(matsForVideo, promptText);
      const videoInvalid = invalidUrls.length > 0;
      const minutes = share * 60;
      const reviewLabel = reviewLabelFor(v, day) || `Review from memory: ${topic}`;
      type Act = { label: string; type: string; frac: number; resource: string; videoId: string | null; videoTitle: string; videoChannel: string; hasVideo: boolean; videoEmbedUrl: string; videoExternalUrl: string; videoSource: string };
      const acts: Act[] = [];
      const foundationalPrefix = isFoundational ? 'Foundational - from your prompt: ' : '';
      acts.push({ label: `${foundationalPrefix}Watch: ${video.title}`, type: 'Video', frac: .4, resource: video.externalUrl, videoId: video.videoId, videoTitle: video.title, videoChannel: video.channel, hasVideo: true, videoEmbedUrl: video.embedUrl, videoExternalUrl: video.externalUrl, videoSource: video.source });
      acts.push({ label: `${foundationalPrefix}Practice problems: ${topic}`, type: 'Practice', frac: .35, resource: '', videoId: null, videoTitle: '', videoChannel: '', hasVideo: false, videoEmbedUrl: '', videoExternalUrl: '', videoSource: '' });
      acts.push({ label: reviewLabel, type: 'Review', frac: .25, resource: '', videoId: null, videoTitle: '', videoChannel: '', hasVideo: false, videoEmbedUrl: '', videoExternalUrl: '', videoSource: '' });
      acts.forEach((a, i) => {
        const dur = Math.max(10, Math.round(minutes * a.frac / 5) * 5);
        // Stable ID by topic + type + position so refresh can match completions by topic.
        const stableId = `${dateKey(dt)}-${s.id}-${slugify(topic)}-${a.type}-${i}`;
        blocks.push({ id: stableId, day, date: dateKey(dt), subject: v.name, subjectId: s.id, start: cursor, duration: dur, activity: a.label, objective: isFoundational ? `Foundational work on ${topic} — from your prompt` : `Work on ${topic}`, resource: a.resource, type: a.type, isGeneral: isGeneral(v), videoId: a.videoId, videoTitle: a.videoTitle, videoChannel: a.videoChannel, videoEmbedUrl: a.videoEmbedUrl, videoExternalUrl: a.videoExternalUrl, videoSource: a.videoSource, topic, hasVideo: a.hasVideo, flashcardsOn: !!v.flashcardsEnabled, quizzesOn: !!v.quizzesEnabled, videoInvalid: i === 0 ? videoInvalid : false, videoInvalidUrl: i === 0 ? (invalidUrls[0] || '') : '', level, levelName: meta.name, focus: meta.focus, prerequisite: prerequisiteForTopic(topic, level) });
        cursor += dur;
      });
    });
    if (day === 1 && stuckTopics.length) {
      const algebraId = subjects.find(s => practiceProblemsFor(s.value as Subject).length)?.id || sorted[0]?.id || '';
      const algebraName = subjects.find(s => s.id === algebraId)?.value?.name || 'Algebra Prep for Calc 2';
      stuckTopics.forEach((topicLabel) => {
        const dur = 20;
        blocks.push({ id: `${dateKey(dt)}-stuck-review-${slugify(topicLabel)}`, day, date: dateKey(dt), subject: algebraName, subjectId: algebraId, start: cursor, duration: dur, activity: `Review: ${topicLabel} — revisit the problems you marked "Still stuck"`, objective: `Review ${topicLabel} — from problems marked "Still stuck"`, resource: '', type: 'Review', isGeneral: false, videoId: null, videoTitle: '', videoChannel: '', videoEmbedUrl: '', videoExternalUrl: '', videoSource: '', topic: topicLabel, hasVideo: false, flashcardsOn: false, quizzesOn: false, level: topicLevel(topicLabel), levelName: LEVEL_META[topicLevel(topicLabel) - 1].name, focus: LEVEL_META[topicLevel(topicLabel) - 1].focus, prerequisite: prerequisiteForTopic(topicLabel, topicLevel(topicLabel)) });
        cursor += dur;
      });
    }
  }
  blocks.sort((a, b) => (a.day - b.day) || (a.start - b.start));
  return blocks;
}
function fmtMin(m: number) { const h = Math.floor(m / 60), mm = m % 60; return `${h}:${String(mm).padStart(2, '0')}`; }
function blockSig(b: Block) { return `${b.date}|${b.subjectId}|${b.topic}|${b.activity}|${b.resource}`; }
function practiceStepsFor(topic: string): string[] { return [`Try 5 problems on ${topic} from your notes / practice material`, `Check your answers and mark any you missed`, `If you get stuck, rewatch the last 5 min of the video`]; }
function reviewStepsFor(b: Block): string[] {
  const afterColon = b.activity.includes(':') ? b.activity.slice(b.activity.indexOf(':') + 1).trim() : '';
  const material = afterColon && !afterColon.toLowerCase().startsWith('review') ? afterColon : `your notes for ${b.topic}`;
  return [`Open ${material}`, `Skim the examples for ${b.topic}`, `Write down 1 example in your own words.`];
}
function afterVideoText(next: Block | undefined, isPracticePlan = false): string {
  if (isPracticePlan) return 'After this video: Do the practice problems for this topic below - try without calculator first, then check answers. Final days get Problems 17 & 18.';
  if (!next) return 'After this video: You are done for today — great work!';
  if (next.type === 'Practice') return `After this video: Do the next block - ${next.activity}. Try 5 problems on what you just watched before moving on.`;
  if (next.type === 'Review') return `After this video: Do the next block - ${next.activity}. Skim the examples, then write down 1 example in your own words.`;
  return `After this video: Do the next block - ${next.activity}.`;
}

export default function App() {
  const [view, setView] = useState<'plans' | 'today'>('today');
  const [subjects, setSubjects] = useState<Rec[]>([]);
  const [completions, setCompletions] = useState<Rec[]>([]);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [settingsId, setSettingsId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const mainColor = normalizeHex(settings.mainColor || DEFAULT_SETTINGS.mainColor);
  const theme = useMemo(() => deriveTheme(mainColor), [mainColor]);
  const dark = theme.dark;
  const [hexDraft, setHexDraft] = useState<string>(mainColor);
  const [themesOpen, setThemesOpen] = useState(false);
  useEffect(() => { setHexDraft(mainColor); }, [mainColor]);
  /* Debounced theme persistence: color wheel / sliders update CSS vars instantly
     via local state; the records write is coalesced so dragging does not spam the API. */
  const persistedColorRef = useRef<string>(mainColor);
  const themeSaveTimer = useRef<number | null>(null);
  useEffect(() => {
    if (persistedColorRef.current === mainColor) return;
    if (themeSaveTimer.current) window.clearTimeout(themeSaveTimer.current);
    themeSaveTimer.current = window.setTimeout(() => {
      const next = { ...settings, mainColor };
      const doSave = async () => {
        try {
          if (settingsId) await api('records.replace', { collection: 'planner_settings', id: settingsId, value: next });
          else { const r = await api('records.create', { collection: 'planner_settings', value: next, idempotency_key: `settings-${Date.now()}` }); if (r?.id) setSettingsId(r.id); }
          persistedColorRef.current = mainColor;
        } catch { /* keep local theme; next change retries */ }
      };
      doSave();
    }, 450);
    return () => { if (themeSaveTimer.current) window.clearTimeout(themeSaveTimer.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mainColor]);
  const [form, setForm] = useState({ name: '', mode: 'exam' as 'exam' | 'general', prompt: '', difficulty: 'Moderate', date: '' });
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingSkills, setEditingSkills] = useState<Skill[]>([]);
  const [flashcardsEnabled, setFlashcardsEnabled] = useState(false);
  const [quizzesEnabled, setQuizzesEnabled] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [planDay, setPlanDay] = useState(0);
  const [collapsedWeeks, setCollapsedWeeks] = useState<Set<number>>(new Set([1, 2, 3, 4]));
  const todayScrolledRef = useRef(false);
  const [customHours, setCustomHours] = useState<Record<string, number>>(DEFAULT_SETTINGS.availability);
  const [overrideDate, setOverrideDate] = useState('');
  const [overrideHours, setOverrideHours] = useState(3);
  const [showOverride, setShowOverride] = useState(false);
  const [newChannel, setNewChannel] = useState('');
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [selectedVideo, setSelectedVideo] = useState<{ title: string; channel: string; videoId: string | null; watchUrl: string; embedUrl: string; source: string } | null>(null);
  const [materials, setMaterials] = useState<Material[]>([]);
  const [newFileName, setNewFileName] = useState('');
  const [newLinkUrl, setNewLinkUrl] = useState('');
  const [newNoteText, setNewNoteText] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [expandedPromptId, setExpandedPromptId] = useState<string | null>(null);
  const [addVideo, setAddVideo] = useState<{ subjectId: string; topic: string } | null>(null);
  const [addVideoUrl, setAddVideoUrl] = useState('');
  const [flash, setFlash] = useState<{ topic: string; cards: Card[]; index: number; flipped: boolean } | null>(null);
  const [quiz, setQuiz] = useState<{ topic: string; questions: QuizQ[]; index: number; selected: number | null; feedback: boolean; answers: boolean[]; moduleId?: string; kind?: 'quiz' | 'test'; questionTopics?: string[] } | null>(null);
  const [practiceProgress, setPracticeProgress] = useState<Rec[]>([]);
  const [moduleResults, setModuleResults] = useState<Rec[]>([]);
  const [expandedModules, setExpandedModules] = useState<Set<string>>(new Set(['m1']));
  const [shownExplanations, setShownExplanations] = useState<Set<string>>(new Set());
  const [moduleResultSaved, setModuleResultSaved] = useState<string | null>(null);
  const [stopwatch, setStopwatch] = useState<StopwatchState>(DEFAULT_STOPWATCH);
  const [stopwatchId, setStopwatchId] = useState<string | null>(null);
  const [stopwatchLoaded, setStopwatchLoaded] = useState(false);
  const [nowMs, setNowMs] = useState(Date.now());
  const stopwatchRef = useRef(stopwatch);
  stopwatchRef.current = stopwatch;
  const [shownAnswers, setShownAnswers] = useState<Set<string>>(new Set());
  const [sidebarModuleId, setSidebarModuleId] = useState('m1');
  const [activeDay, setActiveDay] = useState(0);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  /* Day-level scroll-spy: IntersectionObserver (primary) + scroll fallback (secondary).
     Re-observes whenever day headers are added/removed (schedule loads,
     weeks collapse/expand, Jump-To expands) so the side panels follow the
     single day actually in view — no click required. */
  useEffect(() => {
    if (view !== 'today') return;
    let raf = 0;
    let disposed = false;
    const pickFromPositions = () => {
      const headers = Array.from(document.querySelectorAll('[data-day-header]'));
      if (!headers.length) return;
      let best = 0;
      let bestTop = -Infinity;
      headers.forEach((el) => {
        const top = (el as HTMLElement).getBoundingClientRect().top;
        const idx = Number((el as HTMLElement).dataset.dayIndex || 0);
        if (top <= 180 && top > bestTop) { bestTop = top; best = idx; }
      });
      if (bestTop === -Infinity && headers[0]) best = Number((headers[0] as HTMLElement).dataset.dayIndex || 0);
      setActiveDay((prev) => (prev === best ? prev : best));
    };
    const onScroll = () => {
      if (raf) return;
      raf = window.requestAnimationFrame(() => { raf = 0; pickFromPositions(); });
    };
    const observed = new Set<Element>();
    const observeAll = () => {
      document.querySelectorAll('[data-day-header]').forEach((el) => {
        if (!observed.has(el)) { observed.add(el); io.observe(el); }
      });
    };
    const io = new IntersectionObserver((entries) => {
      // A day header crossing the top of the viewport wins; if several are
      // visible, the one closest to (but not below) the top wins.
      let best: number | null = null;
      let bestTop = -Infinity;
      entries.forEach((entry) => {
        const idx = Number((entry.target as HTMLElement).dataset.dayIndex || 0);
        const top = entry.boundingClientRect.top;
        if (entry.isIntersecting && top <= 200 && top > bestTop) { bestTop = top; best = idx; }
      });
      if (best !== null) setActiveDay((prev) => (prev === best ? prev : (best as number)));
      else pickFromPositions();
    }, { root: null, rootMargin: '-100px 0px -65% 0px', threshold: 0 });
    observeAll();
    const mo = new MutationObserver(() => { if (!disposed) { observeAll(); pickFromPositions(); } });
    mo.observe(document.body, { childList: true, subtree: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    onScroll();
    return () => { disposed = true; window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onScroll); if (raf) window.cancelAnimationFrame(raf); io.disconnect(); mo.disconnect(); };
  }, [view]);
  const [leftOpen, setLeftOpen] = useState(true);
  const [rightOpen, setRightOpen] = useState(true);
  const [sidebarFlashIndex, setSidebarFlashIndex] = useState(0);
  const [sidebarFlipped, setSidebarFlipped] = useState(false);
  const [sidebarDeck, setSidebarDeck] = useState<Card[]>([]);
  const migratedPracticeRef = useRef(false);
  // Refresh state
  const [refreshing, setRefreshing] = useState(false);
  const [refreshSummary, setRefreshSummary] = useState('');
  const [flowBanner, setFlowBanner] = useState('');
  const [scheduleDirty, setScheduleDirty] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [snapshotBlocks, setSnapshotBlocks] = useState<Block[]>([]);
  const [snapshotInit, setSnapshotInit] = useState(false);
  const [pendingAuto, setPendingAuto] = useState(false);
  const [showAvailability, setShowAvailability] = useState(false);
  const [availToast, setAvailToast] = useState('');
  const [showChannels, setShowChannels] = useState(false);
  const [channelsToast, setChannelsToast] = useState('');
  const [draftChannels, setDraftChannels] = useState<string[]>([]);
  const snapshotRef = useRef<Block[]>([]);
  snapshotRef.current = snapshotBlocks;
  const autoRef = useRef(true);
  autoRef.current = autoRefresh;

  function openVideo(b: Block) {
    if (b.type !== 'Video' || !b.videoEmbedUrl) return;
    // Validate on render: only a direct watch URL is used; otherwise the topic fallback.
    const fallback = fallbackVideoFor(b.topic);
    const safeExternal = isDirectWatchUrl(b.videoExternalUrl || '') ? (b.videoExternalUrl as string) : fallback.url;
    const safeId = isDirectWatchUrl(b.videoExternalUrl || '') ? (b.videoId || fallback.videoId) : fallback.videoId;
    setSelectedVideo({ title: b.videoTitle || b.activity, channel: b.videoChannel || fallback.channel, videoId: safeId, watchUrl: safeExternal, embedUrl: `https://www.youtube.com/embed/${safeId}`, source: 'verified' });
  }
  const plansRef = useRef<HTMLDivElement>(null);
  const availabilityRef = useRef<HTMLDivElement>(null);

  const reloadRecords = async () => {
    const [s, c, ss, pp, sw, mr] = await Promise.all([api('records.list', { collection: 'subjects' }), api('records.list', { collection: 'completions' }), api('records.list', { collection: 'planner_settings' }), api('records.list', { collection: 'practice_progress' }).catch(() => ({ records: [] })), api('records.list', { collection: 'stopwatch_state' }).catch(() => ({ records: [] })), api('records.list', { collection: 'module_results' }).catch(() => ({ records: [] }))]);
    setSubjects(s.records || []); setCompletions(c.records || []); setPracticeProgress(pp.records || []); setModuleResults(mr.records || []);
    if (sw.records?.length) {
      const raw = sw.records[0].value || {};
      const todayKey = dateKey(new Date());
      const rolled = raw.date !== todayKey;
      const next: StopwatchState = { ...DEFAULT_STOPWATCH, ...raw, date: todayKey, focusedTodayBase: rolled ? 0 : (raw.focusedTodayBase || 0), breaks: rolled ? [] : (raw.breaks || []), suggestionCycle: rolled ? 0 : (raw.suggestionCycle || 0), sessionBase: rolled ? 0 : (raw.sessionBase || 0), studyStartedAt: rolled ? null : (raw.studyStartedAt || null), breakStartedAt: rolled ? null : (raw.breakStartedAt || null), mode: rolled ? 'idle' : (raw.mode || 'idle') };
      // A running study timer survives reload via studyStartedAt; a break that expired while away becomes break-over.
      if (next.mode === 'break' && next.breakStartedAt && next.breakRemainingBase - (Date.now() - next.breakStartedAt) / 1000 <= 0) { next.mode = 'break-over'; next.breakRemainingBase = 0; }
      setStopwatch(next); setStopwatchId(sw.records[0].id); setStopwatchLoaded(true);
    } else {
      setStopwatch({ ...DEFAULT_STOPWATCH, date: dateKey(new Date()) }); setStopwatchLoaded(true);
    }
    if (ss.records?.length) {
      const v = ss.records[0].value;
      const legacyHex: Record<string, string> = { midnight: '#0F172A', light: '#FFFFFF', ocean: '#0E7490', forest: '#166534', warm: '#FDE68A', trueblack: '#000000' };
      const migratedMain = v.mainColor ? normalizeHex(v.mainColor) : (v.theme && legacyHex[v.theme] ? legacyHex[v.theme] : (DEFAULT_SETTINGS.mainColor || '#0F172A'));
      const next: Settings = { availability: { ...DEFAULT_SETTINGS.availability, ...(v.availability || {}) }, overrides: v.overrides || [], channels: v.channels?.length ? v.channels : DEFAULT_SETTINGS.channels, targetDaily: (v.targetDaily && v.targetDaily > 0) ? v.targetDaily : DEFAULT_SETTINGS.targetDaily, mainColor: migratedMain };
      setSettings(next); setSettingsId(ss.records[0].id); setCustomHours(next.availability);
      setHexDraft(migratedMain); persistedColorRef.current = migratedMain;
    }
  };
  useEffect(() => { reloadRecords().catch(() => setLoadError('Saved data is not available right now. You can still explore the planner in this session.')).finally(() => setLoading(false)); }, []);
  useEffect(() => {
    if (view !== 'today' || loading || todayScrolledRef.current) return;
    todayScrolledRef.current = true;
    const t = window.setTimeout(() => { document.getElementById('schedule-day-0')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 350);
    return () => window.clearTimeout(t);
  }, [view, loading]);
  useEffect(() => { if (!availToast) return; const t = setTimeout(() => setAvailToast(''), 2600); return () => clearTimeout(t); }, [availToast]);
  useEffect(() => { if (!channelsToast) return; const t = setTimeout(() => setChannelsToast(''), 2600); return () => clearTimeout(t); }, [channelsToast]);

  const rec = useMemo(() => recommendation(subjects), [subjects]);
  const stuckTopicLabels = useMemo(() => {
    const labels: string[] = [];
    practiceProgress.forEach(p => {
      if (p.value?.status !== 'stuck') return;
      const prob = PRACTICE_PROBLEMS.find(x => x.id === p.value.problemId);
      if (prob && !labels.includes(prob.stuckLabel)) labels.push(prob.stuckLabel);
    });
    return labels;
  }, [practiceProgress]);
  const schedule = useMemo(() => buildSchedule(subjects, settings, stuckTopicLabels), [subjects, settings, stuckTopicLabels]);

  /* Hours: Current Avg is ONLY availability. Recommended is workload-based, never targetDaily.
     Current Avg = sum(all 7 availability values) / 7.
     Recommended = Remaining Hours / Days Left, where
       Total Planned Hours = sum of availability for every day in the plan range (plan start -> target date),
       Completed Hours = sum of durations of completed schedule blocks (completions),
       Remaining Hours = Total Planned - Completed (never below 0),
       Days Left = days from today to target date inclusive (minimum 1).
     As the user falls behind, Recommended goes UP; as they get ahead, it goes DOWN. */
  function computeCurrentAvg(availMap: Record<string, number>): { avg: number; hasValue: boolean } {
    let total = 0;
    let hasValue = false;
    DAYS.forEach(d => {
      const raw = availMap ? availMap[d] : undefined;
      if (raw !== undefined && raw !== null && String(raw).trim() !== '') hasValue = true;
      const v = Number(raw);
      total += Number.isFinite(v) ? Math.max(0, v) : 0;
    });
    const avg = Math.round((total / 7) * 10) / 10;
    return { avg: Number.isFinite(avg) ? avg : 0, hasValue };
  }
  function endDateInfo(): { endStr: string; endDate: Date } {
    const ends = subjects.map(s => effectiveEndDate(s.value as Subject)).filter(Boolean);
    let end = ends.length ? ends.sort()[0] : '';
    if (!end) { const now = new Date(); let y = now.getFullYear(); if (now.getMonth() > 0 || (now.getMonth() === 0 && now.getDate() > 8)) y += 1; end = `${y}-01-08`; }
    const endDate = new Date(end + 'T00:00:00');
    endDate.setHours(0, 0, 0, 0);
    return { endStr: end, endDate };
  }
  function daysLeftUntilEnd(): number {
    const { endDate } = endDateInfo();
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const d = Math.round((endDate.getTime() - today.getTime()) / 86400000) + 1;
    if (!Number.isFinite(d)) return 1;
    return Math.max(1, d);
  }
  function computeRecommended(availMap: Record<string, number>) {
    const { avg, hasValue } = computeCurrentAvg(availMap);
    const { endDate } = endDateInfo();
    const today = new Date(); today.setHours(0, 0, 0, 0);
    let daysLeft = Math.round((endDate.getTime() - today.getTime()) / 86400000) + 1;
    if (!Number.isFinite(daysLeft) || daysLeft < 1) daysLeft = 1;
    // Plan start: earliest subject created_at (fixed), so Total Planned stays fixed
    // as Days Left shrinks. Fallback when created_at is missing: 30-day window
    // ending at the target date (e.g. Dec 10 - Jan 8), clamped to today if later.
    let planStart: Date;
    const createdTimes = subjects.map(s => s.created_at ? new Date(s.created_at as string).getTime() : NaN).filter(t => Number.isFinite(t));
    if (createdTimes.length) {
      planStart = new Date(Math.min(...createdTimes));
      planStart.setHours(0, 0, 0, 0);
      if (planStart.getTime() > today.getTime()) planStart = new Date(today);
      if (planStart.getTime() > endDate.getTime()) planStart = new Date(today);
    } else {
      planStart = new Date(endDate);
      planStart.setDate(planStart.getDate() - 29);
      if (planStart.getTime() > today.getTime()) planStart = new Date(today);
    }
    // Total Planned Hours: sum availability for every day in plan range.
    let totalPlanned = 0;
    for (let d = new Date(planStart); d.getTime() <= endDate.getTime(); d = addDays(d, 1)) {
      const wk = weekdayName(d);
      const v = Number(availMap ? availMap[wk] : undefined);
      totalPlanned += Number.isFinite(v) ? Math.max(0, v) : 0;
    }
    if (!Number.isFinite(totalPlanned) || totalPlanned < 0) totalPlanned = 0;
    // Completed Hours: sum of durations of completed schedule blocks.
    const doneSet = new Set(completions.map(c => c.value.blockId));
    const completedMinutes = schedule.reduce((sum, b) => (doneSet.has(b.id) ? sum + (Number(b.duration) || 0) : sum), 0);
    const completedHours = completedMinutes / 60;
    const remaining = Math.max(0, totalPlanned - completedHours);
    let recommended = Math.round((remaining / daysLeft) * 10) / 10;
    if (!Number.isFinite(recommended) || recommended < 0) recommended = 0;
    // Guard: never show 0 / NaN when availability has values and work remains.
    if (hasValue && remaining > 0 && recommended <= 0) recommended = 0.1;
    if (hasValue && !Number.isFinite(avg)) { /* avg already guarded */ }
    return { avg, recommended, totalPlanned, completedHours, remaining, daysLeft };
  }
  function renderRecommendedRow(availMap: Record<string, number>) {
    const { avg, recommended, remaining, daysLeft } = computeRecommended(availMap);
    const avgText = `${avg.toFixed(1)}h/day`;
    const recText = `${recommended.toFixed(1)}h/day`;
    const remainingText = `${Math.round(remaining)}h`;
    return <div className="mt-2 space-y-1 text-sm">
      <div className="font-semibold [overflow-wrap:anywhere]">Recommended: <span className="recommended-number" style={{color:'var(--link-text)'}}>{recText}</span> <span className={`font-normal ${muted}`}>• Remaining {remainingText} / {daysLeft} days left</span></div>
      <div className="font-semibold [overflow-wrap:anywhere]">Current Avg: <span className="recommended-number" style={{color:'var(--link-text)'}}>{avgText}</span> <span className={`font-normal ${muted}`}>• Your availability</span></div>
    </div>;
  }
  const doneIds = useMemo(() => new Set(completions.map(c => c.value.blockId)), [completions]);
  // Progress bar: completed = watched videos + review items checked in Weeks
  // (schedule blocks except Practice blocks, which are containers for the
  // problems listed under them) + practice problems marked Got it OR Still stuck.
  // Still stuck counts as attempted/done for progress, while its stuck flag
  // still drives the tomorrow review block.
  const progressScheduleItems = schedule.filter((b) => b.type !== 'Practice');
  const progressTotalItems = progressScheduleItems.length + PRACTICE_PROBLEMS.length;
  const progressDoneSchedule = progressScheduleItems.filter((b) => doneIds.has(b.id)).length;
  const progressDonePractice = PRACTICE_PROBLEMS.filter((p) => practiceProgress.some((x) => x.value?.problemId === p.id && (x.value?.status === 'got' || x.value?.status === 'stuck'))).length;
  const progressDoneItems = progressDoneSchedule + progressDonePractice;
  const progressFraction = progressTotalItems > 0 ? progressDoneItems / progressTotalItems : 0;
  // Same Total Hours as Recommended Hours: sum of availability over the plan range.
  const progressTotalHoursRaw = computeRecommended(settings.availability).totalPlanned;
  const scheduleTotalHours = schedule.reduce((s, b) => s + (Number(b.duration) || 0), 0) / 60;
  const progressTotalHours = Math.round((progressTotalHoursRaw > 0 ? progressTotalHoursRaw : scheduleTotalHours) * 10) / 10;
  const progressHoursDone = Math.round(progressTotalHours * progressFraction * 10) / 10;
  const progressPct = Math.round(progressFraction * 100);
  const progressTotalHoursLabel = `${progressTotalHours % 1 === 0 ? Math.round(progressTotalHours) : progressTotalHours}h`;
  const dayBlocks = [...schedule].sort((a, b) => (a.day - b.day) || (a.start - b.start));
  const totalTimelineDays = Math.max(7, ...schedule.map(b => b.day + 1), ...subjects.map(s => subjectHorizon(s.value as Subject)));
  const visibleBlocks = dayBlocks.filter(b => !collapsedWeeks.has(Math.floor(b.day / 7)));
  const allWeekIndexes = Array.from({ length: Math.ceil(totalTimelineDays / 7) }, (_, i) => i);
  const dayDone = dayBlocks.filter(b => doneIds.has(b.id)).length;
  const firstIncompleteId = dayBlocks.find(b => !doneIds.has(b.id))?.id;
  useEffect(() => {
    const blocksForDay = dayBlocks.filter(b => b.day === activeDay);
    let modId = '';
    if (blocksForDay.length) modId = moduleForTopic(blocksForDay[0].topic).id;
    else { const idx = Math.min(MODULE_DEFS.length - 1, Math.floor(activeDay / Math.max(1, totalTimelineDays) * MODULE_DEFS.length)); modId = MODULE_DEFS[idx].id; }
    setExpandedModules(new Set([modId]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeDay, dayBlocks.length]);

  // ---------- Stopwatch ----------
  const stopwatchSegment = stopwatch.mode === 'study' && stopwatch.studyStartedAt ? stopwatch.sessionBase + (nowMs - stopwatch.studyStartedAt) / 1000 : stopwatch.sessionBase;
  const stopwatchFocusedToday = stopwatch.focusedTodayBase + stopwatchSegment;
  const stopwatchBreakRemaining = stopwatch.mode === 'break' && stopwatch.breakStartedAt ? Math.max(0, stopwatch.breakRemainingBase - (nowMs - stopwatch.breakStartedAt) / 1000) : stopwatch.breakRemainingBase;
  const stopwatchBreakElapsed = stopwatch.mode === 'break' && stopwatch.breakStartedAt ? stopwatch.breakElapsedBase + (nowMs - stopwatch.breakStartedAt) / 1000 : stopwatch.breakElapsedBase;
  const stopwatchCycle = Math.floor(stopwatchSegment / 1500);
  const showBreakSuggestion = stopwatch.mode === 'study' && stopwatchCycle >= 1 && stopwatch.suggestionCycle < stopwatchCycle;
  const stopwatchBreakTotalSec = stopwatch.breaks.reduce((s, b) => s + b.actualSeconds, 0);
  const stopwatchBreakSummary = stopwatch.breaks.length ? stopwatch.breaks.map(b => `${Math.max(1, Math.round(b.actualSeconds / 60))} min`).join(' + ') : '';
  async function persistStopwatch(next: StopwatchState) {
    setStopwatch(next);
    try {
      if (stopwatchId) await api('records.replace', { collection: 'stopwatch_state', id: stopwatchId, value: next });
      else { const r = await api('records.create', { collection: 'stopwatch_state', value: next, idempotency_key: 'stopwatch-state' }); if (r?.id) setStopwatchId(r.id); }
    } catch { /* keep local timer running; next transition retries */ }
  }
  function playBreakAlert() {
    try { const nav = navigator as any; if (nav.vibrate) nav.vibrate([200, 120, 200]); } catch {}
    try { const AC = (window as any).AudioContext || (window as any).webkitAudioContext; if (AC) { const ctx = new AC(); const o = ctx.createOscillator(); const g = ctx.createGain(); o.type = 'sine'; o.frequency.value = 660; g.gain.value = 0.06; o.connect(g); g.connect(ctx.destination); o.start(); o.stop(ctx.currentTime + 0.35); window.setTimeout(() => { try { ctx.close(); } catch {} }, 400); } } catch {}
  }
  function startStudyFor(block?: Block) {
    const cur = stopwatchRef.current;
    if (cur.mode === 'break') return;
    const label = block ? block.activity : (cur.label || dayBlocks.find(b => !doneIds.has(b.id))?.activity || 'General review');
    const blockId = block ? block.id : (cur.blockId || dayBlocks.find(b => !doneIds.has(b.id))?.id || null);
    const folding = cur.mode === 'break-over' || !!block;
    const next: StopwatchState = { ...cur, date: dateKey(new Date()), mode: 'study', label, blockId, focusedTodayBase: folding ? cur.focusedTodayBase + cur.sessionBase : cur.focusedTodayBase, sessionBase: cur.mode === 'paused' && !block ? cur.sessionBase : 0, studyStartedAt: Date.now() };
    persistStopwatch(next);
    if (block) setMsg(`Stopwatch started — ${block.activity} is In Progress.`);
  }
  function pauseStudy() {
    const cur = stopwatchRef.current;
    if (cur.mode !== 'study') return;
    const seg = cur.studyStartedAt ? cur.sessionBase + (Date.now() - cur.studyStartedAt) / 1000 : cur.sessionBase;
    persistStopwatch({ ...cur, date: dateKey(new Date()), mode: 'paused', sessionBase: seg, studyStartedAt: null });
  }
  function resetStopwatch() {
    const cur = stopwatchRef.current;
    persistStopwatch({ ...cur, date: dateKey(new Date()), mode: 'idle', focusedTodayBase: cur.focusedTodayBase + cur.sessionBase, sessionBase: 0, studyStartedAt: null, breakStartedAt: null, breakElapsedBase: 0, breakRemainingBase: 0, label: cur.label, blockId: null });
  }
  function startBreak(minutes: number) {
    const cur = stopwatchRef.current;
    if (cur.mode === 'break') return;
    const mins = Math.max(1, Math.min(180, Math.round(minutes) || 5));
    let session = cur.sessionBase;
    if (cur.mode === 'study') { session = cur.studyStartedAt ? cur.sessionBase + (Date.now() - cur.studyStartedAt) / 1000 : cur.sessionBase; }
    persistStopwatch({ ...cur, date: dateKey(new Date()), mode: 'break', sessionBase: session, studyStartedAt: null, breakStartedAt: Date.now(), breakElapsedBase: 0, breakRemainingBase: mins * 60, breakPlanned: mins });
  }
  function finishBreak(status: 'completed' | 'ended-early') {
    const cur = stopwatchRef.current;
    if (cur.mode !== 'break') return;
    const actual = cur.breakStartedAt ? cur.breakElapsedBase + (Date.now() - cur.breakStartedAt) / 1000 : cur.breakElapsedBase;
    const entry: StopwatchBreak = { id: uid(), plannedMinutes: cur.breakPlanned, actualSeconds: Math.max(0, Math.round(actual)), status };
    persistStopwatch({ ...cur, date: dateKey(new Date()), mode: status === 'completed' ? 'break-over' : 'study', focusedTodayBase: status === 'completed' ? cur.focusedTodayBase : cur.focusedTodayBase + cur.sessionBase, sessionBase: 0, studyStartedAt: status === 'completed' ? null : Date.now(), suggestionCycle: 0, breakStartedAt: null, breakElapsedBase: 0, breakRemainingBase: 0, breaks: [...cur.breaks, entry] });
    if (status === 'completed') playBreakAlert();
  }
  function skipBreak() {
    const cur = stopwatchRef.current;
    if (cur.mode !== 'break') return;
    persistStopwatch({ ...cur, date: dateKey(new Date()), mode: 'paused', breakStartedAt: null, breakElapsedBase: 0, breakRemainingBase: 0 });
  }
  function extendBreak() {
    const cur = stopwatchRef.current;
    if (cur.mode !== 'break' || !cur.breakStartedAt) return;
    const remaining = Math.max(0, cur.breakRemainingBase - (Date.now() - cur.breakStartedAt) / 1000);
    const elapsed = cur.breakElapsedBase + (Date.now() - cur.breakStartedAt) / 1000;
    persistStopwatch({ ...cur, mode: 'break', breakStartedAt: Date.now(), breakElapsedBase: elapsed, breakRemainingBase: remaining + 300, breakPlanned: cur.breakPlanned + 5 });
  }
  function resumeStudy() {
    const cur = stopwatchRef.current;
    persistStopwatch({ ...cur, date: dateKey(new Date()), mode: 'study', focusedTodayBase: cur.focusedTodayBase + cur.sessionBase, sessionBase: 0, suggestionCycle: 0, studyStartedAt: Date.now(), breakStartedAt: null, breakElapsedBase: 0, breakRemainingBase: 0 });
  }
  useEffect(() => {
    if (stopwatch.mode !== 'study' && stopwatch.mode !== 'break') return;
    const t = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [stopwatch.mode]);
  useEffect(() => {
    if (!stopwatchLoaded) return;
    if (stopwatch.mode === 'break' && stopwatchBreakRemaining <= 0) finishBreak('completed');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nowMs, stopwatch.mode, stopwatchLoaded]);
  useEffect(() => {
    if (!stopwatchLoaded || !dayBlocks.length) return;
    if (!stopwatch.label && !stopwatch.blockId) {
      const first = dayBlocks.find(b => !doneIds.has(b.id));
      if (first) setStopwatch({ ...stopwatchRef.current, label: first.activity, blockId: first.id });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stopwatchLoaded, dayBlocks.length]);

  // Persist the exact practice problems into an existing Algebra Prep plan record once, so they return on every open.
  useEffect(() => {
    if (loading || migratedPracticeRef.current || !subjects.length) return;
    const target = subjects.find(s => isAlgebraPrepName((s.value as Subject).name) && !(s.value as Subject).practiceProblems?.length);
    if (!target) { migratedPracticeRef.current = true; return; }
    migratedPracticeRef.current = true;
    const v = target.value as Subject;
    api('records.replace', { collection: 'subjects', id: target.id, value: { ...v, practiceProblems: PRACTICE_PROBLEMS } }).then(() => reloadRecords()).catch(() => { migratedPracticeRef.current = false; });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, subjects]);

  // Initial snapshot once data loads.
  useEffect(() => {
    if (!loading && !snapshotInit) { setSnapshotBlocks(schedule); setSnapshotInit(true); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, subjects, settings]);

  // Auto-refresh: when a prompt/materials/availability save set pendingAuto, reconcile snapshot and show summary.
  useEffect(() => {
    if (!pendingAuto || !snapshotInit) return;
    const oldBlocks = snapshotRef.current;
    const newBlocks = schedule;
    const oldSigs = new Set(oldBlocks.map(blockSig));
    const newSigs = new Set(newBlocks.map(blockSig));
    const added = newBlocks.filter(b => !oldSigs.has(blockSig(b))).length;
    const removed = oldBlocks.filter(b => !newSigs.has(blockSig(b))).length;
    const oldByKey = new Map(oldBlocks.map(b => [`${b.subjectId}|${b.topic}|${b.activity}`, b]));
    let updatedVideo = 0;
    newBlocks.forEach(b => {
      const old = oldByKey.get(`${b.subjectId}|${b.topic}|${b.activity}`);
      if (old && old.resource !== b.resource && (old.resource || b.resource)) updatedVideo += 1;
    });
    setSnapshotBlocks(newBlocks);
    setScheduleDirty(false);
    setPendingAuto(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingAuto, schedule]);

  async function handleRefresh() {
    if (refreshing) return;
    setRefreshing(true);
    await new Promise(r => setTimeout(r, 650));
    try {
      const oldBlocks = snapshotRef.current;
      const newBlocks = buildSchedule(subjects, settings, stuckTopicLabels);
      const oldSigs = new Set(oldBlocks.map(blockSig));
      const newSigs = new Set(newBlocks.map(blockSig));
      const addedBlocks = newBlocks.filter(b => !oldSigs.has(blockSig(b)));
      const removedBlocks = oldBlocks.filter(b => !newSigs.has(blockSig(b)));
      const oldByKey = new Map(oldBlocks.map(b => [`${b.subjectId}|${b.topic}|${b.activity}`, b]));
      let updatedVideo = 0;
      newBlocks.forEach(b => {
        const old = oldByKey.get(`${b.subjectId}|${b.topic}|${b.activity}`);
        if (old && old.resource !== b.resource && (old.resource || b.resource)) updatedVideo += 1;
      });
      // Preserve completions matched by topic + subject: remap old completion to new block with same topic.
      const usedNew = new Set<string>();
      const currentCompletions = [...completions];
      for (const comp of currentCompletions) {
        const oldBlock = oldBlocks.find(b => b.id === comp.value.blockId);
        // If old block still exists with same ID in new schedule, keep it.
        if (newBlocks.some(b => b.id === comp.value.blockId)) continue;
        if (!oldBlock) {
          // Old block came from an even older shape — keep it unless its topic vanished; we cannot match, so leave it.
          continue;
        }
        const candidates = newBlocks.filter(b => b.subjectId === oldBlock.subjectId && b.topic === oldBlock.topic && !usedNew.has(b.id) && !doneIds.has(b.id));
        // Prefer same activity type, then same activity text.
        const match = candidates.find(b => b.activity === oldBlock.activity) || candidates.find(b => b.type === oldBlock.type) || candidates[0];
        if (match) {
          usedNew.add(match.id);
          try {
            await api('records.create', { collection: 'completions', value: { blockId: match.id, date: match.date }, idempotency_key: `done-${match.id}` });
            await api('records.delete', { collection: 'completions', id: comp.id });
          } catch { /* keep original if remap fails */ }
        } else {
          // Topic no longer exists — remove stale completion for the removed block.
          if (removedBlocks.some(b => b.id === oldBlock.id)) {
            try { await api('records.delete', { collection: 'completions', id: comp.id }); } catch { /* keep */ }
          }
        }
      }
      await reloadRecords();
      setSnapshotBlocks(newBlocks);
      setScheduleDirty(false);
    } catch (e: any) {
      setMsg(e.message || 'Could not refresh schedule.');
    }
    setRefreshing(false);
  }

  const page = 'bg-[var(--surface)] text-[var(--ink)]';
  const card = 'bg-[var(--card)] border-[var(--line)] text-[var(--ink)]';
  const muted = 'text-[var(--muted)]';
  const inner = 'bg-[var(--inner)] border-[var(--line)]';
  const inputCls = 'w-full rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 py-2.5 text-sm text-[var(--ink)] placeholder:text-[var(--muted)]';
  const labelCls = `text-xs font-semibold uppercase tracking-wide ${muted}`;
  const tabCls = (on: boolean) => on ? 'bg-[var(--accent)] text-[var(--accent-text)] border-[var(--accent)]' : 'bg-[var(--card)] text-[var(--ink)] border-[var(--line)]';
  const primary = 'rounded-xl bg-[var(--button-bg)] px-4 py-2.5 text-sm font-bold text-[var(--accent-text)] border border-[var(--button-bg)]';
  const secondary = 'rounded-xl border border-[var(--border-strong)] bg-[var(--card)] px-4 py-2.5 text-sm font-bold text-[var(--ink)]';

  async function saveSettings(next: Settings, markDirty = false) {
    setSettings(next); setCustomHours(next.availability);
    try {
      if (settingsId) await api('records.replace', { collection: 'planner_settings', id: settingsId, value: next });
      else { const r = await api('records.create', { collection: 'planner_settings', value: next, idempotency_key: `settings-${Date.now()}` }); setSettingsId(r.id); }
      setMsg('Saved.');
      if (markDirty) {
        if (autoRef.current) setPendingAuto(true);
        else setScheduleDirty(true);
      }
    } catch (e: any) { setMsg(e.message || 'Could not save.'); }
  }

  function startNewForm() {
    setEditingId(null); setEditingSkills([]);
    setForm({ name: '', mode: 'exam', prompt: '', difficulty: 'Moderate', date: '' });
    setFlashcardsEnabled(false); setQuizzesEnabled(false);
    setMaterials([]); setNewLinkUrl(''); setNewFileName(''); setNewNoteText('');
    setShowForm(true);
  }
  function startEdit(s: Rec) {
    const v = s.value as Subject;
    setForm({ name: v.name, mode: isGeneral(v) ? 'general' : 'exam', prompt: legacyPrompt(v), difficulty: v.difficulty || 'Moderate', date: effectiveEndDate(v) });
    setEditingSkills(v.skills || []); setEditingId(s.id); setShowForm(true);
    setFlashcardsEnabled(!!v.flashcardsEnabled); setQuizzesEnabled(!!v.quizzesEnabled);
    setMaterials(legacyToMaterials(v)); setNewLinkUrl(''); setNewFileName(''); setNewNoteText('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  async function savePlan(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name.trim()) { setMsg('Enter a plan name.'); return; }
    if (!form.prompt.trim()) { setMsg('Describe what you want your schedule to do — the prompt is required.'); return; }
    const prompt = form.prompt.trim();
    const derived = expandProgressiveTopics(extractTopics(prompt, materials, form.name.trim()), prompt, form.name.trim());
    const foundational = detectFoundational(prompt, derived);
    const parsedDate = parseDateFromPrompt(prompt);
    const effectiveDate = form.date || parsedDate || '';
    const understood = buildUnderstood(form.name.trim(), prompt, derived, materials, foundational);
    const skills = derived.map(name => { const old = editingSkills.find(s => s.name.toLowerCase() === name.toLowerCase()); return old ? old : makeSkill(name); });
    const legacy = materialsToLegacy(materials, derived[0] || form.name.trim());
    const existingPractice = editingId ? (subjects.find(s => s.id === editingId)?.value as Subject)?.practiceProblems : undefined;
    const planPracticeProblems = isAlgebraPrepName(form.name.trim()) ? PRACTICE_PROBLEMS : existingPractice;
    const isGen = form.mode === 'general';
    const payload: Subject = {
      name: form.name.trim(), difficulty: form.difficulty, understanding: 'Intermediate', examDate: isGen ? '' : effectiveDate,
      examType: '', examDifficulty: form.difficulty, topics: derived.join(', '), deadlines: '', progress: 0,
      mode: isGen ? 'general' : 'exam', goal: '', targetDate: isGen ? effectiveDate : '', level: 'Refreshing basics', skills,
      courseworkFiles: legacy.courseworkFiles, courseworkLinks: legacy.courseworkLinks, notes: legacy.notes, videoLinks: legacy.videoLinks,
      flashcardsEnabled, quizzesEnabled,
      materials, prompt, derivedTopics: derived, understood, foundationalTopics: foundational, practiceProblems: planPracticeProblems,
    };
    setBusy(true);
    try {
      await saveSettings({ ...settings, availability: customHours }, false);
      if (editingId) await api('records.replace', { collection: 'subjects', id: editingId, value: payload });
      else await api('records.create', { collection: 'subjects', value: payload, idempotency_key: `subject-${Date.now()}-${form.name}` });
      await reloadRecords(); setShowForm(false); setEditingId(null);
      if (autoRef.current) setPendingAuto(true);
      else { setScheduleDirty(true); setMsg('Plan saved. Refresh Schedule to update your plan.'); }
    } catch (err: any) { setMsg(err.message); }
    setBusy(false);
  }
  async function deleteSubject(id: string) {
    try { await api('records.delete', { collection: 'subjects', id }); await reloadRecords(); setConfirmDelete(null); setMsg('Plan deleted.'); } catch (e: any) { setMsg(e.message); }
  }
  async function toggleBlock(b: Block) {
    const existing = completions.find(c => c.value.blockId === b.id);
    const wasDone = !!existing;
    let nextAfter: Block | undefined;
    if (!wasDone) {
      const idx = dayBlocks.findIndex(x => x.id === b.id);
      nextAfter = dayBlocks.slice(idx + 1).find(x => !doneIds.has(x.id)) || dayBlocks.find(x => !doneIds.has(x.id) && x.id !== b.id);
      setFlowBanner(nextAfter ? `Nice - ${b.type} done. Next: ${nextAfter.activity}` : `Nice - ${b.type} done. You're done for today - great work!`);
    } else {
      setFlowBanner('');
    }
    try {
      if (existing) await api('records.delete', { collection: 'completions', id: existing.id });
      else await api('records.create', { collection: 'completions', value: { blockId: b.id, date: b.date }, idempotency_key: `done-${b.id}` });
      await reloadRecords();
      if (!wasDone && nextAfter) {
        window.setTimeout(() => { document.getElementById(`block-${nextAfter!.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 200);
      }
    } catch (e: any) { setMsg(e.message); }
  }
  async function toggleFeature(subject: Rec, field: 'flashcardsEnabled' | 'quizzesEnabled') {
    const v = subject.value as Subject;
    const next = { ...v, [field]: !v[field] };
    try { await api('records.replace', { collection: 'subjects', id: subject.id, value: next }); await reloadRecords(); } catch (e: any) { setMsg(e.message); }
  }
  async function saveVideoLink() {
    if (!addVideo) return;
    if (!isValidUrl(addVideoUrl) || !isValidYouTubeWatchUrl(addVideoUrl)) { setMsg('Paste a real YouTube watch URL like https://www.youtube.com/watch?v=… or https://youtu.be/… — channel or search links do not work.'); return; }
    const subj = subjects.find(s => s.id === addVideo.subjectId); if (!subj) return;
    const v = subj.value as Subject;
    const mats = legacyToMaterials(v);
    if (mats.some(m => m.kind === 'link' && m.text.trim() === addVideoUrl.trim())) { setAddVideo(null); setAddVideoUrl(''); return; }
    const nextMats = [...mats, { id: uid(), kind: 'link' as const, text: addVideoUrl.trim(), topic: addVideo.topic }];
    const legacy = materialsToLegacy(nextMats, addVideo.topic);
    try { await api('records.replace', { collection: 'subjects', id: subj.id, value: { ...v, materials: nextMats, courseworkFiles: legacy.courseworkFiles, courseworkLinks: legacy.courseworkLinks, notes: legacy.notes, videoLinks: legacy.videoLinks } }); await reloadRecords(); setAddVideo(null); setAddVideoUrl(''); setMsg('Video link saved for that topic.'); if (autoRef.current) setPendingAuto(true); else setScheduleDirty(true); } catch (e: any) { setMsg(e.message); }
  }
  function addChannel(name: string) {
    const n = name.trim(); if (!n) return;
    if (settings.channels.some(c => c.toLowerCase() === n.toLowerCase())) { setMsg('That channel is already in your list.'); return; }
    saveSettings({ ...settings, channels: [...settings.channels, n] }, true); setNewChannel('');
  }
  function removeChannel(name: string) { saveSettings({ ...settings, channels: settings.channels.filter(c => c !== name) }, true); }
  function addDraftChannel(name: string) {
    const n = name.trim(); if (!n) return;
    if (draftChannels.some(c => c.toLowerCase() === n.toLowerCase())) { setMsg('That channel is already in your list.'); return; }
    setDraftChannels([...draftChannels, n]); setNewChannel('');
  }
  function removeDraftChannel(name: string) { setDraftChannels(draftChannels.filter(c => c !== name)); }
  function openChannels() {
    setDraftChannels([...settings.channels]); setNewChannel(''); setShowChannels(true);
  }
  async function saveChannelsPanel() {
    await saveSettings({ ...settings, channels: draftChannels }, true);
    setShowChannels(false); setChannelsToast('YouTube channels saved');
  }
  function cancelChannelsPanel() {
    setDraftChannels([...settings.channels]); setNewChannel(''); setShowChannels(false);
  }

  function openEditPlan() { setView('plans'); startNewForm(); }
  function openEditAvailability() { setCustomHours({ ...settings.availability }); setShowAvailability(true); }
  async function saveAvailabilityPanel() {
    // Save + recalculate immediately, keep the Availability panel open in place.
    await saveSettings({ ...settings, availability: customHours }, true);
    setAvailToast('Availability saved');
  }
  function cancelAvailabilityPanel() {
    setCustomHours({ ...settings.availability }); setShowAvailability(false);
  }
  function openFlashcards(topic: string) {
    const cards = flashcardsFor(topic);
    if (!cards.length) { setMsg('No flashcards for this topic yet.'); return; }
    setFlash({ topic, cards, index: 0, flipped: false });
  }
  function openQuiz(topic: string) {
    const qs = quizFor(topic);
    if (!qs.length) { setMsg('No quiz for this topic yet.'); return; }
    setModuleResultSaved(null);
    setQuiz({ topic, questions: qs, index: 0, selected: null, feedback: false, answers: [], moduleId: moduleForTopic(topic).id, kind: 'quiz', questionTopics: qs.map(() => topic) });
  }
  function startModuleQuiz(moduleId: string) {
    const mod = MODULE_DEFS.find(m => m.id === moduleId); if (!mod) return;
    const items = moduleQuizQuestions(moduleId);
    if (!items.length) { setMsg('No quiz for this module yet.'); return; }
    setModuleResultSaved(null);
    setQuiz({ topic: `Module ${mod.num}: ${mod.name}`, questions: items.map(x => x.q), index: 0, selected: null, feedback: false, answers: [], moduleId, kind: 'quiz', questionTopics: items.map(x => x.topic) });
  }
  function startModuleTest(moduleId: string) {
    const mod = MODULE_DEFS.find(m => m.id === moduleId); if (!mod) return;
    const qs = MODULE_TESTS[moduleId] || [];
    if (!qs.length) { setMsg('No test for this module yet.'); return; }
    setModuleResultSaved(null);
    setQuiz({ topic: `Module ${mod.num} Test: ${mod.name}`, questions: qs, index: 0, selected: null, feedback: false, answers: [], moduleId, kind: 'test', questionTopics: qs.map((_, i) => mod.topics[i % mod.topics.length]) });
  }
  async function saveModuleResult(moduleId: string, kind: 'quiz' | 'test', correct: number, total: number, missedTopics: string[]) {
    const key = `${moduleId}-${kind}-${correct}-${total}-${missedTopics.join(',')}`;
    if (moduleResultSaved === key) return;
    setModuleResultSaved(key);
    try { await api('records.create', { collection: 'module_results', value: { moduleId, kind, correct, total, score: total ? Math.round(correct / total * 100) : 0, missedTopics, date: dateKey(new Date()) }, idempotency_key: `module-${moduleId}-${kind}-${Date.now()}` }); await reloadRecords(); } catch (e: any) { setMsg(e.message || 'Could not save module score.'); }
  }
  function moduleStats(mod: ModuleDef) {
    const probs = PRACTICE_PROBLEMS.filter(p => mod.practiceIds.includes(p.id));
    const marked = probs.filter(p => practiceProgress.some(x => x.value?.problemId === p.id));
    const got = probs.filter(p => practiceProgress.some(x => x.value?.problemId === p.id && x.value?.status === 'got')).length;
    const stuck = probs.filter(p => practiceProgress.some(x => x.value?.problemId === p.id && x.value?.status === 'stuck'));
    const practicePct = marked.length ? Math.round(got / marked.length * 100) : null;
    const results = moduleResults.filter(r => r.value?.moduleId === mod.id);
    const quizRes = results.filter(r => r.value?.kind === 'quiz');
    const testRes = results.filter(r => r.value?.kind === 'test');
    const quizPct = quizRes.length ? Math.round(quizRes[quizRes.length - 1].value.score) : null;
    const testPct = testRes.length ? Math.round(testRes[testRes.length - 1].value.score) : null;
    const parts = [practicePct, quizPct, testPct].filter((x): x is number => x !== null);
    const overall = parts.length ? Math.round(parts.reduce((a, b) => a + b, 0) / parts.length) : null;
    const weakSet = new Set<string>();
    stuck.forEach(p => weakSet.add(p.stuckLabel));
    results.forEach(r => (r.value?.missedTopics || []).forEach((t: string) => weakSet.add(t)));
    const lessonsDone = dayBlocks.filter(b => mod.topics.some(t => b.topic === t || b.topic.toLowerCase().includes(t.toLowerCase().split(' ')[0])) && doneIds.has(b.id)).length;
    const lessonsTotal = Math.max(1, dayBlocks.filter(b => mod.topics.some(t => b.topic === t)).length || 3);
    const weakTopic = weakSet.size ? [...weakSet][0] : (mod.topics[0] || mod.name);
    return { probs, marked, got, stuck, practicePct, quizPct, testPct, overall, weak: [...weakSet], weakTopic, lessonsDone: Math.min(lessonsDone, 5), lessonsTotal: 5, hasScores: parts.length > 0 };
  }
  function adaptiveFor(overall: number | null) {
    if (overall === null) return { label: 'Not started yet', detail: 'Finish the practice, mini quiz and module test to get an adaptive plan.', tone: 'text-[var(--text-muted)]' };
    if (overall >= 85) return { label: 'Strong — Ready for next Module', detail: 'No extra videos needed. Next module unlocked early.', tone: 'text-[var(--link)]' };
    if (overall >= 70) return { label: 'Good, 1 review', detail: 'Add 1 short review video + 1 AI explanation of the most-missed concept.', tone: 'text-[var(--text)]' };
    return { label: 'Needs work', detail: 'Add 2 additional videos on the weakest sub-topic + AI explanations for each missed problem type + extra practice. Next module stays locked until a re-test passes 70%.', tone: 'text-[var(--link)]' };
  }
  function isModuleLocked(mod: ModuleDef) {
    if (mod.num === 1) return false;
    const prev = MODULE_DEFS[mod.num - 2];
    const prevStats = moduleStats(prev);
    if (prevStats.testPct !== null && prevStats.testPct < 70) return true;
    if (prevStats.overall !== null && prevStats.overall < 70 && prevStats.testPct !== null) return true;
    return false;
  }
  function shuffleCards() {
    if (!flash) return;
    const shuffled = [...flash.cards].sort(() => Math.random() - .5);
    setFlash({ ...flash, cards: shuffled, index: 0, flipped: false });
  }

  async function togglePracticeProblem(problemId: string, status: 'got' | 'stuck') {
    const existing = practiceProgress.find(p => p.value?.problemId === problemId);
    try {
      if (existing && existing.value?.status === status) await api('records.delete', { collection: 'practice_progress', id: existing.id });
      else if (existing) await api('records.replace', { collection: 'practice_progress', id: existing.id, value: { problemId, status } });
      else await api('records.create', { collection: 'practice_progress', value: { problemId, status }, idempotency_key: `practice-${problemId}` });
      await reloadRecords();
      if (status === 'stuck') setMsg(`Marked as Still stuck — ${PRACTICE_PROBLEMS.find(p => p.id === problemId)?.stuckLabel} will get a review block tomorrow.`);
    } catch (e: any) { setMsg(e.message || 'Could not save that practice mark.'); }
  }
  function sidebarCardsForModule(moduleId: string): Card[] {
    const mod = MODULE_DEFS.find(m => m.id === moduleId) || MODULE_DEFS[0];
    const out: Card[] = [];
    const push = (front: string, back: string) => { if (front && !out.some(c => c.front === front)) out.push({ front, back }); };
    mod.topics.forEach(t => flashcardsFor(t).forEach(c => push(c.front, c.back)));
    PRACTICE_PROBLEMS.filter(p => mod.practiceIds.includes(p.id)).forEach(p => {
      const expl = (MODULE_EXPLANATIONS[p.id] || [])[0] || `Answer: ${p.answer}`;
      push(p.prompt, `${p.answer} — ${expl}`);
    });
    return out.length ? out : [{ front: `Review ${mod.name}`, back: 'Work through the practice problems for this module, then check the answers.' }];
  }
  useEffect(() => {
    const blocks = dayBlocks.filter((b) => b.day === activeDay);
    const counts = new Map<string, number>();
    blocks.forEach((b) => counts.set(b.topic, (counts.get(b.topic) || 0) + 1));
    let topic = blocks[0]?.topic || '';
    let best = -1;
    counts.forEach((c, t) => { if (c > best) { best = c; topic = t; } });
    const cards: Card[] = [];
    if (topic) { flashcardsFor(topic).forEach((c) => { if (!cards.some((x) => x.front === c.front)) cards.push(c); }); }
    setSidebarDeck(cards);
    setSidebarFlashIndex(0); setSidebarFlipped(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeDay, dayBlocks.length]);
  function modulesForWeek(weekIdx: number) { const map: string[][] = [['m1', 'm2'], ['m3'], ['m4'], ['m5', 'm6'], ['m7']]; const ids = map[weekIdx] || []; return MODULE_DEFS.filter(m => ids.includes(m.id)); }
  function weekCounts(weekIdx: number) {
    const blocks = dayBlocks.filter(b => Math.floor(b.day / 7) === weekIdx);
    const videoReview = blocks.filter(b => b.type !== 'Practice');
    const probsMap = new Map<string, PracticeProblem>();
    blocks.filter(b => b.type === 'Practice').forEach(b => { practiceProblemsForTopic(b.topic, PRACTICE_PROBLEMS).forEach(p => probsMap.set(p.id, p)); });
    modulesForWeek(weekIdx).forEach(m => { PRACTICE_PROBLEMS.filter(p => m.practiceIds.includes(p.id)).forEach(p => probsMap.set(p.id, p)); });
    const probs = [...probsMap.values()];
    const total = videoReview.length + probs.length;
    const done = videoReview.filter(b => doneIds.has(b.id)).length + probs.filter(p => practiceProgress.some(x => x.value?.problemId === p.id)).length;
    return { done, total };
  }
  function weekRecaps(weekIdx: number) { return modulesForWeek(weekIdx).map(m => MODULE_RECAPS[m.id]).filter(Boolean); }
  function renderFlashcardsPanel() {
    const dayLabelF = addDays(new Date(), activeDay).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    const dayBlocksF = dayBlocks.filter((b) => b.day === activeDay);
    const countsF = new Map<string, number>();
    dayBlocksF.forEach((b) => countsF.set(b.topic, (countsF.get(b.topic) || 0) + 1));
    let weekTopicF = dayBlocksF[0]?.topic || '';
    let bestF = -1;
    countsF.forEach((c, t) => { if (c > bestF) { bestF = c; weekTopicF = t; } });
    const mod = { num: activeDay + 1, name: weekTopicF || dayLabelF, topics: weekTopicF ? [weekTopicF] : [], practiceIds: [] as string[] };
    if (!leftOpen) {
      return <aside aria-label="Flashcards collapsed" className={`${card} w-[48px] self-start rounded-2xl border p-1`} style={{ position: 'sticky', top: 'var(--safe-area-inset-top)', height: 'calc(100vh - var(--safe-area-inset-top))', overflowY: 'auto' }}>
        <button type="button" onClick={() => setLeftOpen(true)} aria-expanded={false} aria-label="Open Flashcards panel" className="flex min-h-[320px] w-full flex-col items-center justify-start gap-2 rounded-xl px-1 py-3 text-sm font-bold hover:bg-[#6d28d9]/10">
          <span aria-hidden="true">◀</span>
          <span style={{ writingMode: 'vertical-rl' }}>Flashcards</span>
          <span className={`text-[11px] font-semibold ${muted}`} style={{ writingMode: 'vertical-rl' }}>Click to open</span>
        </button>
      </aside>;
    }
    const realCards: Card[] = [];
    mod.topics.forEach(t => flashcardsFor(t).forEach(c => { if (!realCards.some(x => x.front === c.front)) realCards.push(c); }));
    PRACTICE_PROBLEMS.filter(p => mod.practiceIds.includes(p.id)).forEach(p => { const expl = (MODULE_EXPLANATIONS[p.id] || [])[0] || `Answer: ${p.answer}`; if (!realCards.some(x => x.front === p.prompt)) realCards.push({ front: p.prompt, back: `${p.answer} — ${expl}` }); });
    const cards = realCards.length ? sidebarDeck.filter(c => realCards.some(r => r.front === c.front)) : [];
    const deck = cards.length ? cards : realCards;
    const idx = deck.length ? sidebarFlashIndex % deck.length : 0;
    const current = deck[idx];
    const advance = () => { setSidebarFlipped(false); setSidebarFlashIndex((i) => deck.length ? (i + 1) % deck.length : 0); };
    return <aside aria-label="Flashcards" className={`${card} w-full self-start rounded-2xl border p-4 lg:w-[280px]`} style={{ position: 'sticky', top: 'var(--safe-area-inset-top)', height: 'calc(100vh - var(--safe-area-inset-top))', overflowY: 'auto' }}>
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-bold">Flashcards</h3>
        <button type="button" onClick={() => setLeftOpen(false)} aria-expanded={true} aria-label="Collapse Flashcards panel" className={`${secondary} !px-2 !py-1.5 text-xs`}>◀ Collapse</button>
      </div>
      <div key={activeDay} className="week-switch">
      <p className={`mt-2 text-sm font-semibold ${muted}`}>Flashcards - {dayLabelF}{weekTopicF ? ` - ${weekTopicF}` : ''}</p>
      {!realCards.length && <p className={`mt-3 text-sm ${muted}`}>No flashcards for {dayLabelF}</p>}
      {!!realCards.length && <>
        <p className={`mt-1 text-sm ${muted}`}>Card {deck.length ? idx + 1 : 0} of {deck.length}</p>
        {current && <button type="button" onClick={() => setSidebarFlipped(!sidebarFlipped)} className={`mt-2 min-h-[160px] w-full rounded-2xl border p-4 text-center text-base font-bold [overflow-wrap:anywhere] ${inner}`}>{sidebarFlipped ? current.back : current.front}<span className={`mt-3 block text-xs font-normal ${muted}`}>{sidebarFlipped ? 'Answer — tap to see question' : 'Question — tap to flip'}</span></button>}
        <div className="mt-2 flex gap-2"><button type="button" onClick={() => { setSidebarFlipped(false); setSidebarFlashIndex((i) => deck.length ? (i - 1 + deck.length) % deck.length : 0); }} className={`${secondary} min-h-[44px] flex-1 !px-2`}>Previous</button><button type="button" onClick={() => setSidebarFlipped(!sidebarFlipped)} className={`${secondary} min-h-[44px] flex-1 !px-2`}>Flip</button><button type="button" onClick={advance} className={`${secondary} min-h-[44px] flex-1 !px-2`}>Next</button></div>
        <div className="mt-2 flex gap-2"><button type="button" onClick={() => { const shuffled = [...deck].sort(() => Math.random() - .5); setSidebarDeck(shuffled); setSidebarFlashIndex(0); setSidebarFlipped(false); }} className={`${secondary} min-h-[44px] flex-1`}><Shuffle size={15} className="mr-1 inline" /> Shuffle</button></div>
      </>}
      </div>
    </aside>;
  }
  function renderQuizzesPanel() {
    const dayLabelQ = addDays(new Date(), activeDay).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    const dayBlocksQ = dayBlocks.filter((b) => b.day === activeDay);
    const countsQ = new Map<string, number>();
    dayBlocksQ.forEach((b) => countsQ.set(b.topic, (countsQ.get(b.topic) || 0) + 1));
    let weekTopicQ = dayBlocksQ[0]?.topic || '';
    let bestQ = -1;
    countsQ.forEach((c, t) => { if (c > bestQ) { bestQ = c; weekTopicQ = t; } });
    const mod = { num: activeDay + 1, name: weekTopicQ || dayLabelQ, topics: weekTopicQ ? [weekTopicQ] : [], practiceIds: [] as string[] };
    if (!rightOpen) {
      return <aside aria-label="Quizzes collapsed" className={`${card} w-[48px] self-start rounded-2xl border p-1`} style={{ position: 'sticky', top: 'var(--safe-area-inset-top)', height: 'calc(100vh - var(--safe-area-inset-top))', overflowY: 'auto' }}>
        <button type="button" onClick={() => setRightOpen(true)} aria-expanded={false} aria-label="Open Quizzes panel" className="flex min-h-[320px] w-full flex-col items-center justify-start gap-2 rounded-xl px-1 py-3 text-sm font-bold hover:bg-[#6d28d9]/10">
          <span aria-hidden="true">▶</span>
          <span style={{ writingMode: 'vertical-rl' }}>Quizzes</span>
          <span className={`text-[11px] font-semibold ${muted}`} style={{ writingMode: 'vertical-rl' }}>Click to open</span>
        </button>
      </aside>;
    }
    const quizItems = weekTopicQ ? quizFor(weekTopicQ).map((q) => ({ q, topic: weekTopicQ })) : [];
    return <aside aria-label="Optional mini quizzes" className={`${card} w-full self-start rounded-2xl border p-4 lg:w-[280px]`} style={{ position: 'sticky', top: 'var(--safe-area-inset-top)', height: 'calc(100vh - var(--safe-area-inset-top))', overflowY: 'auto' }}>
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-bold">Optional Mini Quizzes</h3>
        <button type="button" onClick={() => setRightOpen(false)} aria-expanded={true} aria-label="Collapse Quizzes panel" className={`${secondary} !px-2 !py-1.5 text-xs`}>Collapse ▶</button>
      </div>
      <div key={activeDay} className="week-switch">
      <p className={`mt-2 text-sm font-semibold ${muted}`}>Quiz - {dayLabelQ}{weekTopicQ ? ` - ${weekTopicQ}` : ''}</p>
      <p className="mt-1 text-sm font-semibold text-emerald-700">Optional - Not Required</p>
      <p className={`mt-1 text-sm ${muted}`}>Skipping a quiz does not block progress. Quizzes only add adaptive help if you take them.</p>
      {!quizItems.length && <p className={`mt-3 text-sm ${muted}`}>No quiz for {dayLabelQ}</p>}
      {!!quizItems.length && <div className={`mt-3 flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-sm ${inner}`}><span className="min-w-0 [overflow-wrap:anywhere]">{weekTopicQ} • {quizItems.length} questions</span><button type="button" onClick={() => openQuiz(weekTopicQ)} className={`${primary} min-h-[44px] shrink-0 !px-3`}>Start</button></div>}
      </div>
    </aside>;
  }
  function renderCanvasModules() { return null;
    const firstSubject = subjects[0]?.value as Subject | undefined;
    const firstMats = firstSubject ? legacyToMaterials(firstSubject) : [];
    const firstPrompt = firstSubject ? legacyPrompt(firstSubject) : '';
    const watchedIds = new Set(completions.map(c => c.value?.blockId));
    const toggleModuleVideo = async (mod: ModuleDef, topic: string) => {
      const vidId = `module-video-${mod.id}-${slugify(topic)}`;
      const existing = completions.find(c => c.value?.blockId === vidId);
      try {
        if (existing) await api('records.delete', { collection: 'completions', id: existing.id });
        else await api('records.create', { collection: 'completions', value: { blockId: vidId, date: dateKey(new Date()) }, idempotency_key: `done-${vidId}` });
        await reloadRecords();
      } catch (e: any) { setMsg(e.message || 'Could not save that checkmark.'); }
    };
    return <section aria-label="Study modules" className="mt-4 space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2"><h2 className="text-lg font-bold">Study</h2><p className={`text-sm ${muted}`}>Dec 10 – Jan 8 • Easy → hard</p></div>
      {MODULE_DEFS.map((mod) => {
        const probs = PRACTICE_PROBLEMS.filter(p => mod.practiceIds.includes(p.id));
        const seenVid = new Set<string>();
        const videoItems: { topic: string; video: VideoLink }[] = [];
        mod.topics.forEach(t => { const v = resolveVideo(t, firstSubject?.videoLinks, firstMats, firstPrompt); const key = v.videoId || v.url; if (!seenVid.has(key)) { seenVid.add(key); videoItems.push({ topic: t, video: v }); } });
        const videoDone = videoItems.filter(x => watchedIds.has(`module-video-${mod.id}-${slugify(x.topic)}`)).length;
        const practiceDone = probs.filter(p => practiceProgress.some(x => x.value?.problemId === p.id)).length;
        const notesDone = (videoDone === videoItems.length && practiceDone === probs.length) ? 1 : 0;
        const doneCount = videoDone + practiceDone + notesDone;
        const totalCount = videoItems.length + probs.length + 1;
        const expanded = expandedModules.has(mod.id);
        const toggle = () => { const n = new Set(expandedModules); if (n.has(mod.id)) n.delete(mod.id); else n.add(mod.id); setExpandedModules(n); };
        return <article key={mod.id} className={`${card} overflow-hidden rounded-2xl border`}>
          <button type="button" onClick={toggle} aria-expanded={expanded} aria-controls={`module-${mod.id}`} className="flex w-full flex-wrap items-center justify-between gap-2 px-4 py-3 text-left">
            <span className="min-w-0"><span className="font-extrabold">Module {mod.num}: {mod.name}</span><span className={`ml-2 text-sm ${muted}`}>({mod.subtitle})</span><span className={`mt-0.5 block text-sm ${muted}`}>{mod.topics.join(', ')}</span></span>
            <span className="flex shrink-0 items-center gap-2 text-sm"><span className="font-bold">{doneCount} / {totalCount} done</span><span aria-hidden="true">{expanded ? '▲' : '▼'}</span></span>
          </button>
          {expanded && <div id={`module-${mod.id}`} className="border-t px-4 py-3" style={{ borderColor: 'var(--line)' }}>
            <ul className="space-y-2">
              {videoItems.map(({ topic, video }) => { const vidId = `module-video-${mod.id}-${slugify(topic)}`; const watched = watchedIds.has(vidId); return <li key={vidId} className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-sm ${inner}`}>
                <span className="flex min-w-0 items-center gap-2"><Play size={16} className="shrink-0" /><span className="min-w-0 [overflow-wrap:anywhere]"><span className="font-bold">Watch: {topic}</span><span className={`mt-0.5 block text-xs ${muted} [overflow-wrap:anywhere]`}>{video.title} • {video.channel}</span><a href={video.externalUrl} target="_blank" rel="noopener" className="mt-0.5 block text-xs font-bold underline">Watch on YouTube</a></span></span>
                <button type="button" onClick={() => toggleModuleVideo(mod, topic)} aria-pressed={watched} className={`flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold ${watched ? 'border-emerald-600 bg-emerald-600 text-white' : secondary}`}>{watched && <Check size={14} />} {watched ? 'Watched' : 'Mark watched'}</button>
              </li>; })}
              <li className={`rounded-xl border px-3 py-2.5 text-sm ${inner}`}>
                <p className="flex items-center gap-2 font-bold"><FileText size={16} className="shrink-0" /> Practice: {probs.length ? `${probs.length} problem${probs.length === 1 ? '' : 's'}` : 'No practice problems — use flashcards and the quiz for this module'}</p>
                {probs.length > 0 && renderPracticeProblems(probs)}
                {probs.length === 0 && <p className={`mt-1 text-sm ${muted}`}>Work through the Limits flashcards and quiz in the side panels, then move on.</p>}
              </li>
              <li className={`flex flex-wrap items-start justify-between gap-2 rounded-xl border px-3 py-2.5 text-sm ${inner}`}>
                <span className="min-w-0"><span className="font-bold">Notes / Review</span><span className={`mt-0.5 block [overflow-wrap:anywhere]`}>{MODULE_RECAPS[mod.id] || ''}</span></span>
                <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold ${notesDone ? 'bg-emerald-600 text-white' : 'bg-[var(--accent-soft)]'}`}>{notesDone ? 'Done' : 'Review'}</span>
              </li>
            </ul>
          </div>}
        </article>;
      })}
    </section>;
  }
  function renderModules() {
    return null;
    const start = new Date();
    return <section aria-label="Math modules" className="mb-6 space-y-3">
      <h2 className="text-lg font-bold">Math Modules — Algebra for Calc 2</h2>
      <p className={`text-sm ${muted}`}>Easy → hard. Each module has video lessons, practice problems, a mini quiz and a module test. Scores adapt what comes next.</p>
      {MODULE_DEFS.map((mod, idx) => {
        const st = moduleStats(mod); const adaptive = adaptiveFor(st.overall); const locked = isModuleLocked(mod); const expanded = expandedModules.has(mod.id);
        const range = moduleDateRange(idx, totalTimelineDays, start);
        const fmtR = (d: Date) => d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
        const modBlocks = dayBlocks.filter(b => mod.topics.includes(b.topic));
        const weakVideoTopic = st.weakTopic;
        const toggle = () => { const n = new Set(expandedModules); if (n.has(mod.id)) n.delete(mod.id); else n.add(mod.id); setExpandedModules(n); setSidebarModuleId(mod.id); };
        return <article key={mod.id} className={`${card} rounded-2xl border p-4 ${locked ? 'opacity-90' : ''}`}>
          <button type="button" onClick={toggle} aria-expanded={expanded} className="flex w-full flex-wrap items-center justify-between gap-2 text-left">
            <span className="min-w-0"><span className="font-extrabold">Module {mod.num}: {mod.name}</span><span className={`ml-2 text-sm ${muted}`}>({mod.subtitle})</span><span className={`mt-1 block text-sm ${muted}`}>{fmtR(range.start)} – {fmtR(range.end)} • {mod.topics.join(', ')}</span></span>
            <span className="flex flex-wrap items-center gap-2 text-sm"><span className="font-bold">{st.lessonsDone}/{st.lessonsTotal} lessons done</span><span className="font-bold">Average score: {st.overall === null ? '—' : `${st.overall}%`}</span>{locked && <span className="rounded-full bg-[#6b6b7d] px-2 py-0.5 text-[11px] font-bold text-white">Locked</span>}<span>{expanded ? '▲' : '▼'}</span></span>
          </button>
          {st.hasScores && <p className="mt-2 text-sm font-bold [overflow-wrap:anywhere]">Module {mod.num} Score: {st.overall}% - Practice: {st.practicePct === null ? '—' : `${st.practicePct}%`}, Quiz: {st.quizPct === null ? '—' : `${st.quizPct}%`}, Test: {st.testPct === null ? '—' : `${st.testPct}%`}</p>}
          <p className={`mt-1 text-sm font-semibold ${adaptive.tone}`}>{adaptive.label}</p>
          {locked && <p className="mt-1 text-sm font-semibold text-red-700">Locked — pass Module {mod.num - 1} re-test at 70% to unlock this module.</p>}
          {st.weak.length > 0 && <p className="mt-2 rounded-xl border border-amber-500 bg-amber-50 p-2 text-sm font-semibold text-amber-900">Weak Areas: {st.weak.map(w => `Weak: ${w}`).join(' • ')}</p>}
          {expanded && <div className="mt-3 space-y-3 border-t pt-3" style={{ borderColor: dark ? '#3a3a3a' : '#e7e6f2' }}>
            <p className={`text-sm ${adaptive.tone} font-semibold`}>{adaptive.detail}</p>
            {st.overall !== null && st.overall < 70 && <div className={`rounded-xl border p-3 text-sm ${inner}`}><p className="font-bold">Extra Help: {weakVideoTopic} - Based on your Module {mod.num} score</p><p className="mt-1 [overflow-wrap:anywhere]">Scheduled for tomorrow: 2 additional videos focused on {weakVideoTopic} + AI explanations for each missed problem type + extra practice set for Module {mod.num}. Watch the video for {weakVideoTopic} below, then re-take the test.</p><div className="mt-2 flex flex-wrap gap-2"><button type="button" onClick={() => { const b = dayBlocks.find(x => x.topic.toLowerCase().includes(weakVideoTopic.toLowerCase().split(' ')[0]) && x.type === 'Video') || dayBlocks.find(x => x.type === 'Video'); if (b) openVideo(b); else setMsg(`Extra help video for ${weakVideoTopic} — use the video block for this topic in the schedule below.`); }} className={primary}>Watch extra help video</button><button type="button" onClick={() => startModuleTest(mod.id)} className={secondary}>Re-take Module Test</button></div></div>}
            {st.overall !== null && st.overall >= 70 && st.overall < 85 && <div className={`rounded-xl border p-3 text-sm ${inner}`}><p className="font-bold">Review: 1 short review video + 1 AI explanation</p><p className="mt-1">Most-missed concept: {st.weakTopic}. Open a stuck problem in the practice list below and tap “Explain this” for its step-by-step explanation.</p></div>}
            <div><p className="font-bold">Video lessons</p>{modBlocks.filter(b => b.type === 'Video').slice(0, 3).map(b => <div key={b.id} className={`mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 text-sm ${inner}`}><span className="[overflow-wrap:anywhere]">{b.activity}</span><button type="button" onClick={() => openVideo(b)} className={primary}>Watch Video</button></div>)}{!modBlocks.filter(b => b.type === 'Video').length && <p className={`mt-1 text-sm ${muted}`}>Video lessons appear in the schedule below for this module’s topics.</p>}</div>
            <div><p className="font-bold">Practice Problems — Module {mod.num}</p>{st.probs.length ? renderPracticeProblems(st.probs) : <p className={`mt-1 text-sm ${muted}`}>Practice with flashcards and quizzes for {mod.topics.join(', ')} — problems are in the schedule below.</p>}</div>
            <div className="flex flex-wrap gap-2"><button type="button" onClick={() => startModuleQuiz(mod.id)} className={primary}>Mini Quiz • {mod.num} (3–5 questions)</button><button type="button" onClick={() => startModuleTest(mod.id)} className={secondary}>Module Test • {mod.num} (5 questions)</button></div>
            {st.overall !== null && st.overall < 70 && <p className="text-sm font-semibold text-red-700">Extra practice set: re-do the stuck problems above, then re-take the Module Test. Next module stays locked until the re-test passes 70%.</p>}
          </div>}
        </article>;
      })}
    </section>;
  }
  function renderPracticeProblems(problems: PracticeProblem[], filterLabel?: string) {
    const orderedList = orderedPracticeProblems(problems);
    const list = filterLabel ? orderedList.filter(p => p.stuckLabel === filterLabel) : orderedList;
    const parts: string[] = [];
    list.forEach(p => { const sec = practiceSectionFor(p); if (!parts.includes(sec)) parts.push(sec); });
    const gotCount = problems.filter(p => practiceProgress.some(x => x.value?.problemId === p.id && x.value?.status === 'got')).length;
    const stuckCount = problems.filter(p => practiceProgress.some(x => x.value?.problemId === p.id && x.value?.status === 'stuck')).length;
    return <div className="mt-3 space-y-4">
      <p className={`text-sm ${muted}`}>Try without a calculator first, then check answers. {gotCount} marked “I got it” • {stuckCount} marked “Still stuck”.</p>
      {stuckTopicLabels.length > 0 && <p className="rounded-xl border border-amber-500 bg-amber-50 p-3 text-sm font-semibold text-amber-900">Flagged for review tomorrow: {stuckTopicLabels.join(', ')}</p>}
      {parts.map(part => <div key={part}>
        <h4 className="font-bold">{part}</h4>
        <ol className="mt-2 space-y-2">{list.filter(p => practiceSectionFor(p) === part).map((p, idx) => {
          const globalIndex = PRACTICE_ORDER.indexOf(p.id) >= 0 ? PRACTICE_ORDER.indexOf(p.id) : problems.findIndex(x => x.id === p.id);
          const status = practiceProgress.find(x => x.value?.problemId === p.id)?.value?.status;
          const shown = shownAnswers.has(p.id);
          return <li key={p.id} className={`rounded-xl border p-3 text-sm ${inner}`}>
            <div className="flex flex-wrap items-start justify-between gap-2"><span className="font-bold [overflow-wrap:anywhere]">{globalIndex + 1}. {p.prompt}</span>{p.important && <span className="shrink-0 rounded-full bg-red-600 px-2 py-0.5 text-[11px] font-bold text-white">MOST IMPORTANT</span>}</div>
            {p.importantNote && <p className="mt-1 font-semibold text-red-700">“{p.importantNote}”</p>}
            {shown ? <p className="mt-2 rounded-lg bg-white p-2 font-bold [overflow-wrap:anywhere]">Answer: {p.answer}</p> : <p className={`mt-2 text-xs ${muted}`}>Answer hidden — try it first.</p>}
            {shownExplanations.has(p.id) && <ol className="mt-2 space-y-1 rounded-lg bg-white p-3 text-sm [overflow-wrap:anywhere]"><li className="font-bold">Step-by-step explanation:</li>{(MODULE_EXPLANATIONS[p.id] || [`Work through ${p.prompt} step by step, then check the answer: ${p.answer}.`]).map((s, si) => <li key={si}>{si + 1}. {s}</li>)}</ol>}
            <div className="mt-2 flex flex-wrap gap-2">
              <button type="button" onClick={() => { const next = new Set(shownAnswers); if (shown) next.delete(p.id); else next.add(p.id); setShownAnswers(next); }} className={secondary}>{shown ? 'Hide Answer' : 'Show Answer'}</button>
              <button type="button" onClick={() => togglePracticeProblem(p.id, 'got')} aria-pressed={status === 'got'} className={`rounded-xl border px-3 py-2 text-sm font-bold ${status === 'got' ? 'border-emerald-600 bg-emerald-600 text-white' : secondary}`}>{status === 'got' ? '✓ I got it' : 'I got it'}</button>
              <button type="button" onClick={() => togglePracticeProblem(p.id, 'stuck')} aria-pressed={status === 'stuck'} className={`rounded-xl border px-3 py-2 text-sm font-bold ${status === 'stuck' ? 'border-amber-600 bg-amber-600 text-white' : secondary}`}>{status === 'stuck' ? '✓ Still stuck' : 'Still stuck'}</button>
              <button type="button" onClick={() => { const next = new Set(shownExplanations); if (next.has(p.id)) next.delete(p.id); else next.add(p.id); setShownExplanations(next); }} className={secondary}>{shownExplanations.has(p.id) ? 'Hide explanation' : 'Explain this'}</button>
            </div>
          </li>;
        })}</ol>
      </div>)}
    </div>;
  }

  function renderRefreshBar() {
    return <div className="mt-3 flex flex-wrap items-center gap-2">
      <button type="button" onClick={handleRefresh} disabled={refreshing} className={`${primary} flex items-center gap-2 disabled:opacity-60`}><RefreshCw size={16} className={refreshing ? 'animate-spin' : ''} />{refreshing ? 'Refreshing…' : 'Refresh Schedule'}</button>
      <button type="button" onClick={handleRefresh} disabled={refreshing} className={secondary}>Regenerate with New Resources</button>
      <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={autoRefresh} onChange={e => setAutoRefresh(e.target.checked)} className="h-4 w-4 accent-[#6d28d9]" /> Auto-refresh schedule when I add new resources</label>
    </div>;
  }

  function renderChannels(standalone = false) {
    const list = standalone ? draftChannels : settings.channels;
    const handleAdd = (name: string) => { if (standalone) addDraftChannel(name); else addChannel(name); };
    const handleRemove = (name: string) => { if (standalone) removeDraftChannel(name); else removeChannel(name); };
    return <section id={standalone ? 'channels-panel' : undefined} className={`${card} rounded-2xl border p-4`}>
      <h3 className="font-bold">YouTube Channels You Like</h3>
      <p className={`mt-1 text-sm ${muted}`}>Preference only. Video blocks use your materials link or a verified video — never a channel name alone.</p>
      <div className="mt-3 flex gap-2"><input value={newChannel} onChange={e => setNewChannel(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); handleAdd(newChannel); } }} placeholder="Add a YouTube channel (e.g. The Organic Chemistry Tutor)" className={inputCls} /><button type="button" onClick={() => handleAdd(newChannel)} className={primary}>Add</button></div>
      <div className="mt-3 flex flex-wrap gap-2">{QUICK_CHANNELS.map(c => <button key={c} type="button" onClick={() => handleAdd(c)} className={secondary}>+ {c}</button>)}</div>
      <ul className="mt-3 space-y-2">{list.map(c => <li key={c} className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-sm ${inner}`}><span className="[overflow-wrap:anywhere]">{c}</span><button type="button" onClick={() => handleRemove(c)} aria-label={`Remove ${c}`}><X size={16} /></button></li>)}</ul>
      {!list.length && <p className={`mt-2 text-sm ${muted}`}>No channels yet.</p>}
      {standalone && <div className="mt-4 flex gap-2"><button type="button" onClick={saveChannelsPanel} className={`${primary} flex-1`}>Save Changes</button><button type="button" onClick={cancelChannelsPanel} className={secondary}>Cancel</button></div>}
    </section>;
  }

  function renderMaterialsInput() {
    return <section className={`${card} rounded-2xl border p-4`}>
      <h3 className="font-bold">Add Your Materials</h3>
      <p className={`mt-1 text-sm ${muted}`}>Add links, file names, or pasted text. The AI sorts them by link, file type, and keywords.</p>
      <p className={`mt-2 text-sm ${muted}`}>File uploads aren&apos;t available yet - paste a link to your file, type its name, or paste the text from it.</p>
      <div className="mt-4 space-y-4">
        <div>
          <label className={labelCls} htmlFor="material-link">Paste a link to your file</label>
          <div className="mt-1 flex gap-2"><input id="material-link" type="text" value={newLinkUrl} onChange={e => setNewLinkUrl(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); if (!isValidUrl(newLinkUrl)) { setMsg('Paste a full URL starting with https://'); return; } if (isYouTubeLike(newLinkUrl) && !isValidYouTubeWatchUrl(newLinkUrl)) { setMsg('That YouTube link looks invalid. Paste a watch URL like https://www.youtube.com/watch?v=… or https://youtu.be/…'); return; } setMaterials([...materials, { id: uid(), kind: 'link', text: newLinkUrl.trim() }]); setNewLinkUrl(''); } }} placeholder="Paste a Google Drive / Docs / Slides / YouTube / website link..." className={inputCls} /><button type="button" onClick={() => { if (!isValidUrl(newLinkUrl)) { setMsg('Paste a full URL starting with https://'); return; } if (isYouTubeLike(newLinkUrl) && !isValidYouTubeWatchUrl(newLinkUrl)) { setMsg('That YouTube link looks invalid. Paste a watch URL like https://www.youtube.com/watch?v=… or https://youtu.be/…'); return; } setMaterials([...materials, { id: uid(), kind: 'link', text: newLinkUrl.trim() }]); setNewLinkUrl(''); }} className={secondary}>Add</button></div>
          {isYouTubeLike(newLinkUrl) && !isValidYouTubeWatchUrl(newLinkUrl) && newLinkUrl.trim() && <p className="mt-1 text-xs font-semibold text-red-700">Invalid video link — paste a youtube.com/watch?v=… or youtu.be/… URL.</p>}
        </div>
        <div>
          <label className={labelCls} htmlFor="material-file-name">File name (if you have a file on your device)</label>
          <div className="mt-1 flex gap-2"><input id="material-file-name" type="text" value={newFileName} onChange={e => setNewFileName(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); if (!newFileName.trim()) { setMsg('Enter a file name.'); return; } setMaterials([...materials, { id: uid(), kind: 'file', text: newFileName.trim() }]); setNewFileName(''); } }} placeholder="e.g. Chapter 5 slides.pdf" className={inputCls} /><button type="button" onClick={() => { if (!newFileName.trim()) { setMsg('Enter a file name.'); return; } setMaterials([...materials, { id: uid(), kind: 'file', text: newFileName.trim() }]); setNewFileName(''); }} className={secondary}>Add</button></div>
        </div>
        <div>
          <label className={labelCls} htmlFor="material-note">Paste notes, assignments, or text from your file...</label>
          <textarea id="material-note" value={newNoteText} onChange={e => setNewNoteText(e.target.value)} rows={6} placeholder="Copy and paste text from your PDF / PPT / Doc here..." className={`${inputCls} mt-1`} />
          <button type="button" onClick={() => { if (!newNoteText.trim()) { setMsg('Enter a note first.'); return; } setMaterials([...materials, { id: uid(), kind: 'note', text: newNoteText.trim() }]); setNewNoteText(''); }} className={`${secondary} mt-2`}>Add</button>
        </div>
      </div>
      {materials.length > 0 && <ul className="mt-4 space-y-2">{materials.map(m => <li key={m.id} className={`flex items-start justify-between gap-2 rounded-xl border px-3 py-2 text-sm ${inner}`}>
        {m.kind === 'link' ? <a href={m.text} target="_blank" rel="noopener" className="min-w-0 [overflow-wrap:anywhere] font-semibold text-[#6d28d9] underline"><Link2 size={14} className="mr-1 inline" />{m.text}</a> : m.kind === 'file' ? <span className="min-w-0 [overflow-wrap:anywhere]"><FileText size={15} className="mr-1 inline" />{m.text}</span> : <span className="min-w-0 whitespace-pre-wrap [overflow-wrap:anywhere]">{m.text}</span>}
        <button type="button" onClick={() => setMaterials(materials.filter(x => x.id !== m.id))} aria-label={`Remove ${m.text.slice(0, 40)}`} className="shrink-0"><X size={16} /></button>
      </li>)}</ul>}
      {materials.length === 0 && <p className={`mt-3 text-sm ${muted}`}>No materials yet.</p>}
    </section>;
  }

  function renderAvailability() {
    return <section className={`${card} rounded-2xl border p-4`}>
      <h3 className="font-bold">Availability</h3>
      <p className={`mt-1 text-sm ${muted}`}>How many hours can you study each day?</p>
      {renderRecommendedRow(customHours)}
      <div className="mt-3 space-y-2">{DAYS.map(d => <div key={d} className="flex flex-wrap items-center justify-between gap-2"><span className="text-sm font-semibold">{d}</span><div className="flex items-center gap-3"><label className="flex items-center gap-1.5 text-sm"><input type="checkbox" checked={(customHours[d] ?? 0) === 0} onChange={e => setCustomHours({ ...customHours, [d]: e.target.checked ? 0 : 2 })} className="h-4 w-4 accent-[#6d28d9]" /> Rest</label><input aria-label={`${d} hours`} type="number" min="0" max="12" step="0.5" value={customHours[d] ?? 0} onChange={e => setCustomHours({ ...customHours, [d]: Number(e.target.value) })} className={`${inputCls} !w-20 !py-1.5`} /></div></div>)}</div>
      <div className="mt-4 flex gap-2"><button type="button" onClick={saveAvailabilityPanel} className={`${primary} flex-1`}>Save Changes</button><button type="button" onClick={cancelAvailabilityPanel} className={secondary}>Cancel</button></div>
      <div className="mt-4 border-t pt-3" style={{ borderColor: dark ? '#3a3a3a' : '#e7e6f2' }}>
        <button type="button" onClick={() => setShowOverride(!showOverride)} className="text-sm font-bold" aria-expanded={showOverride}>{showOverride ? 'Hide date override' : 'Override a specific date'}</button>
        {showOverride && <div className="mt-3 flex flex-wrap gap-2"><input type="date" value={overrideDate} onChange={e => setOverrideDate(e.target.value)} className={`${inputCls} min-w-0 flex-1 basis-32`} /><input type="number" min="0" max="12" step="0.5" value={overrideHours} onChange={e => setOverrideHours(Number(e.target.value))} className={`${inputCls} !w-20`} /><button type="button" onClick={() => { if (!overrideDate) { setMsg('Pick a date to override.'); return; } saveSettings({ ...settings, overrides: [...settings.overrides.filter(o => o.date !== overrideDate), { date: overrideDate, hours: overrideHours }] }, true); }} className={primary}>Add override</button></div>}
        {settings.overrides.map(o => <p key={o.date} className="mt-2 flex justify-between text-sm">{o.date} — {o.hours} hrs <button type="button" onClick={() => saveSettings({ ...settings, overrides: settings.overrides.filter(x => x.date !== o.date) }, true)} className="font-bold text-[#b91c1c]">Remove</button></p>)}
      </div>
    </section>;
  }

  const draftTopics = form.prompt.trim() ? extractTopics(form.prompt, materials, form.name) : [];
  const draftFoundational = form.prompt.trim() ? detectFoundational(form.prompt, draftTopics) : [];
  const draftUnderstood = form.prompt.trim() ? buildUnderstood(form.name.trim() || 'This plan', form.prompt, draftTopics, materials, draftFoundational) : '';

  return <div data-safe-area-inset-root style={{ boxSizing: 'border-box', paddingTop: 'var(--safe-area-inset-top)', colorScheme: dark ? 'dark' : 'light', '--surface': theme.bg, '--bg': theme.bg, '--card': theme.card, '--card-bg': theme.card, '--ink': theme.text, '--text': theme.text, '--muted': theme.mutedText, '--text-muted': theme.mutedText, '--line': theme.line, '--border': theme.line, '--inner': theme.inner, '--accent': theme.accent, '--accent-soft': theme.accentSoft, '--accent-text': theme.accentText, '--link': theme.linkText, '--link-text': theme.linkText, '--text-on-accent': theme.accentText, '--on-accent-soft': theme.onAccentSoft, '--accent-dark': theme.accentDark, '--accent-light': theme.accentLight, '--button-bg': theme.buttonBg, '--border-strong': theme.borderStrong } as React.CSSProperties} className={`min-h-screen ${page}`}>
    <div data-safe-area-sticky-top style={{ top: 'var(--safe-area-inset-top)' }} className="sticky z-40 w-full border-b border-[var(--line)] bg-[var(--card)]">
      <div className="mx-auto w-full max-w-[1440px] px-3 py-2 sm:px-4">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-sm">
          <span className="font-bold">Progress</span>
          <span className="hours-number font-semibold [overflow-wrap:anywhere]" style={{color:'var(--link-text)'}}>{progressHoursDone.toFixed(1)}h done / {progressTotalHoursLabel} total</span>
          <span className="hours-number font-bold" style={{color:'var(--link-text)'}}>{progressPct}% complete</span>
        </div>
        <div role="progressbar" aria-valuenow={progressPct} aria-valuemin={0} aria-valuemax={100} aria-label={`Study progress: ${progressPct}% complete, ${progressHoursDone.toFixed(1)} hours done out of ${progressTotalHoursLabel} total`} className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-[var(--inner)]">
          <div className="h-full rounded-full bg-[var(--button-bg)] transition-all duration-300" style={{ width: `${progressPct}%` }} />
        </div>

      </div>
    </div>
    <div className={view === 'today' ? 'mx-auto w-full max-w-[1440px] px-3 pb-16 sm:px-4' : 'mx-auto max-w-[800px] px-4 pb-16 sm:px-6'}>
      <header className="flex flex-wrap items-center justify-between gap-3 py-5">
        <h1 className="text-xl font-extrabold [overflow-wrap:anywhere]">Smart Study Planner</h1>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <button type="button" onClick={() => setThemesOpen(!themesOpen)} aria-expanded={themesOpen} aria-controls="themes-panel" className={secondary}><Palette size={16} className="mr-1 inline" /> Themes {themesOpen ? '▲' : '▼'}</button>
            {themesOpen && <div id="themes-panel" className={`${card} absolute right-0 z-50 mt-2 w-[300px] max-w-[86vw] rounded-2xl border p-3 shadow-xl`}>
              <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Theme color">
                <label className="flex items-center gap-1.5 text-xs font-bold" style={{ color: 'var(--muted)' }}>Theme
                  <input type="color" value={mainColor} onChange={e => { const n = normalizeHex(e.target.value); setHexDraft(n); setSettings(s => ({ ...s, mainColor: n })); }} aria-label="Pick main color" className="h-9 w-9 shrink-0 cursor-pointer rounded-full border-2 p-0" style={{ borderColor: 'var(--line)', backgroundColor: mainColor }} />
                </label>
                <input value={hexDraft} onChange={e => setHexDraft(e.target.value)} onBlur={() => { if (/^#?[0-9a-fA-F]{6}$/.test(hexDraft.trim())) { const n = normalizeHex(hexDraft); setHexDraft(n); if (n !== mainColor) setSettings(s => ({ ...s, mainColor: n })); } else setHexDraft(mainColor); }} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); (e.target as HTMLInputElement).blur(); } }} aria-label="Main color hex" placeholder="#3B82F6" className={`${inputCls} !w-[92px] !py-2 font-mono uppercase`} />

              </div>
              <div className="mt-2 flex items-center gap-1" role="group" aria-label="Preset colors">
                {THEME_PRESETS.map(p => <button key={p.label} type="button" onClick={() => { if (p.hex !== mainColor) { setHexDraft(p.hex); setSettings(s => ({ ...s, mainColor: p.hex })); } }} aria-pressed={mainColor === p.hex} aria-label={`Use ${p.label} preset ${p.hex}`} title={`${p.label} ${p.hex}`} className="h-6 w-6 shrink-0 rounded-full border-2" style={{ backgroundColor: p.hex, borderColor: mainColor === p.hex ? 'var(--accent)' : 'var(--line)', boxShadow: mainColor === p.hex ? '0 0 0 2px var(--card), 0 0 0 4px var(--accent)' : undefined }} />)}
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-2" role="group" aria-label="RGB sliders">
                {(['r', 'g', 'b'] as const).map(ch => { const rgb = hexToRgb(mainColor); const val = rgb[ch]; return <label key={ch} className="flex items-center gap-1 text-[11px] font-bold uppercase" style={{ color: 'var(--muted)' }}>{ch}<input type="range" min="0" max="255" value={val} onChange={e => { const next = { ...rgb, [ch]: Number(e.target.value) }; const n = rgbToHex(next.r, next.g, next.b); setHexDraft(n); setSettings(s => ({ ...s, mainColor: n })); }} aria-label={`${ch.toUpperCase()} ${val}`} className="w-14 accent-[var(--accent)]" /><span className="w-7 tabular-nums" style={{ color: 'var(--ink)' }}>{val}</span></label>; })}
              </div>
            </div>}
          </div>
          <button onClick={() => { setView('plans'); startNewForm(); }} className={primary}><Plus size={16} className="inline" /> Add Plan</button>
        </div>
      </header>

      <nav aria-label="Main navigation" className="flex gap-2">
        <button onClick={() => setView('plans')} className={`rounded-full border px-4 py-2 text-sm font-bold ${tabCls(view === 'plans')}`}>My Plans</button>
        <button onClick={() => setView('today')} className={`rounded-full border px-4 py-2 text-sm font-bold ${tabCls(view === 'today')}`}>Today&apos;s Plan</button>
      </nav>



      {msg && <div className={`mt-4 flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-sm ${card}`}><span className="[overflow-wrap:anywhere]">{msg}</span><button onClick={() => setMsg('')} aria-label="Dismiss message"><X size={16} /></button></div>}
      {availToast && <div className="mt-4 rounded-xl border border-emerald-600 bg-emerald-50 px-3 py-2.5 text-sm font-bold text-emerald-900">{availToast}</div>}
      {channelsToast && <div className="mt-4 rounded-xl border border-emerald-600 bg-emerald-50 px-3 py-2.5 text-sm font-bold text-emerald-900">{channelsToast}</div>}
      {loadError && <p className={`mt-4 rounded-xl p-3 text-sm ${dark ? 'bg-[#2a2a2a] text-[#EDEDED]' : 'bg-amber-50 text-amber-900'}`}>{loadError}</p>}
      {loading && <p className={`mt-4 text-sm ${muted}`}>Loading your saved plan…</p>}

      {view === 'plans' && <main>
        <div ref={plansRef} className="mt-6 flex items-center justify-between gap-3">
          <h2 className="text-lg font-bold">My Plans</h2>
        </div>

        {showForm && <form onSubmit={savePlan} className="mt-4 grid gap-4">
          <div className={`${card} grid gap-3 rounded-2xl border p-4`}>
            <h3 className="font-bold">{editingId ? 'Edit plan' : 'Add plan'}</h3>
            <div><label className={labelCls} htmlFor="plan-name">Plan name</label><input id="plan-name" required value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="Algebra Prep for Calc 2" className={inputCls} /></div>
            <div>
              <label className={labelCls} htmlFor="plan-prompt">What do you want your schedule to do?</label>
              <textarea id="plan-prompt" required value={form.prompt} onChange={e => setForm({ ...form, prompt: e.target.value })} placeholder="I want to get better at the algebra I struggled with in Calc 1 so I'm ready for Calc 2 by Jan 8th. I get stuck on fractions, logs, and exponents." rows={6} className={`${inputCls} mt-1`} />
              <p className={`mt-1 text-sm ${muted}`}>Just describe it in your own words - what you need to learn, what you&apos;re struggling with, when you need it by, and anything else. The app will figure out the topics from this + your resources.</p>
              <div className="mt-2 flex flex-wrap gap-2">{PROMPT_EXAMPLES.map((ex, i) => <button key={i} type="button" onClick={() => setForm({ ...form, prompt: ex })} className={secondary}>Use example {i + 1}</button>)}</div>
              {draftUnderstood && <p className={`mt-3 rounded-xl border p-3 text-sm ${inner} [overflow-wrap:anywhere]`}>{draftUnderstood}</p>}
            </div>
            <div><label className={labelCls} htmlFor="plan-mode">Mode</label><select id="plan-mode" value={form.mode} onChange={e => setForm({ ...form, mode: e.target.value as 'exam' | 'general' })} className={inputCls}><option value="exam">Exam</option><option value="general">General</option></select></div>
            <div><label className={labelCls} htmlFor="plan-date">{form.mode === 'general' ? 'Target date (optional)' : 'Exam date (optional)'}</label><input id="plan-date" type="date" value={form.date} onChange={e => setForm({ ...form, date: e.target.value })} className={inputCls} /><p className={`mt-1 text-xs ${muted}`}>Optional — a date mentioned in your prompt is used if this is empty.</p></div>
            <div><label className={labelCls} htmlFor="plan-difficulty">Difficulty</label><select id="plan-difficulty" value={form.difficulty} onChange={e => setForm({ ...form, difficulty: e.target.value })} className={inputCls}>{DIFFS.map(d => <option key={d}>{d}</option>)}</select></div>
          </div>

          {renderChannels()}
          {renderMaterialsInput()}

          <div className={`${card} rounded-2xl border p-4`}>
            <h3 className="font-bold">Optional practice</h3>
            <div className="mt-3 flex flex-wrap items-center gap-4">
              <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={flashcardsEnabled} onChange={e => setFlashcardsEnabled(e.target.checked)} className="h-4 w-4 accent-[#6d28d9]" /> Include Flashcards</label>
              <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={quizzesEnabled} onChange={e => setQuizzesEnabled(e.target.checked)} className="h-4 w-4 accent-[#6d28d9]" /> Include Mini-Quizzes</label>
            </div>
            <p className={`mt-2 text-sm ${muted}`}>Flashcards and quizzes are built from the topics the app finds in your prompt and materials.</p>
          </div>

          <div className="flex gap-2"><button disabled={busy} className={`${primary} flex-1`}>{editingId ? 'Save changes' : 'Add Plan'}</button><button type="button" onClick={() => setShowForm(false)} className={secondary}>Cancel</button></div>
        </form>}

        {!subjects.length && !loading && !showForm && <div className={`${card} mt-4 rounded-2xl border p-5 text-center`}>
          <p className="font-bold">No plans yet.</p>
          <p className={`mt-1 text-sm ${muted}`}>Add your first plan to get started.</p>
          <button onClick={startNewForm} className={`${primary} mt-4`}><Plus size={16} className="inline" /> Add your first plan</button>
        </div>}

        <div className="mt-4 space-y-3">
          {subjects.map(s => {
            const v = s.value as Subject; const gen = isGeneral(v);
            const subjBlocks = schedule.filter(b => b.subjectId === s.id);
            const subjDone = subjBlocks.filter(b => doneIds.has(b.id)).length;
            const prog = subjBlocks.length ? Math.round(subjDone / subjBlocks.length * 100) : masteryPct(v);
            const endDateStr = effectiveEndDate(v); const d = daysUntil(endDateStr);
            const topics = effectiveTopics(v);
            const promptText = effectivePrompt(v);
            const firstLine = promptText.split('\n')[0] || promptText;
            const promptTruncated = firstLine.length > 140;
            const promptShown = expandedPromptId === s.id ? promptText : (promptTruncated ? `${firstLine.slice(0, 140)}…` : firstLine);
            const dateLabel = gen ? (endDateStr ? `Target: ${endDateStr}` : 'No deadline') : (endDateStr ? (d == null ? `Exam: ${endDateStr}` : d < 0 ? `Exam: ${endDateStr}` : d === 0 ? 'Exam today' : `Exam in ${d} days (${endDateStr})`) : 'No exam date');
            const expanded = expandedId === s.id;
            const savedMaterials = legacyToMaterials(v);
            const summary = aiSummary(savedMaterials);
            return <article key={s.id} className={`${card} rounded-2xl border p-4`}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0"><h3 className="font-bold [overflow-wrap:anywhere]">{v.name}</h3><p className={`mt-0.5 text-sm ${muted}`}>{gen ? 'General' : 'Exam'} • {dateLabel}</p></div>
              </div>
              <p className="mt-2 text-sm [overflow-wrap:anywhere]">{promptShown}</p>
              {promptTruncated && <button type="button" onClick={() => setExpandedPromptId(expandedPromptId === s.id ? null : s.id)} className="mt-1 text-xs font-bold underline" style={{color:'var(--link-text)'}}>{expandedPromptId === s.id ? 'Show less' : 'Show more'}</button>}
              <div className="mt-3"><div className="flex justify-between text-xs font-bold"><span>Progress</span><span>{prog}%</span></div><div className={`mt-1 h-2 overflow-hidden rounded-full ${dark ? 'bg-[#3a3a3a]' : 'bg-[#e7e6f2]'}`}><div className="h-full bg-[#6d28d9]" style={{ width: `${prog}%` }} /></div></div>
              {confirmDelete === s.id ? <div className="mt-3 flex flex-wrap items-center gap-2 text-sm"><span>Delete this plan?</span><button onClick={() => deleteSubject(s.id)} className="rounded-lg bg-[#b91c1c] px-3 py-1.5 font-bold text-white">Delete</button><button onClick={() => setConfirmDelete(null)} className={secondary}>Keep</button></div> :
                <div className="mt-3 flex flex-wrap gap-2"><button onClick={() => startEdit(s)} className={secondary}>Edit</button><button onClick={() => setConfirmDelete(s.id)} className={secondary}><Trash2 size={15} className="inline" /> Delete</button><button onClick={() => { setView('today'); setPlanDay(0); }} className={primary}>View plan</button><button onClick={() => { setExpandedId(expanded ? null : s.id); }} className={secondary}>{expanded ? 'Hide details' : 'Details'}</button></div>}
              {expanded && <div className="mt-4 border-t pt-3" style={{ borderColor: dark ? '#3a3a3a' : '#e7e6f2' }}>
                <h4 className="font-bold">What do you want your schedule to do?</h4>
                <p className="mt-2 whitespace-pre-wrap text-sm [overflow-wrap:anywhere]">{promptText}</p>
                <p className="mt-3 rounded-xl border p-3 text-sm [overflow-wrap:anywhere]" style={{ borderColor: dark ? '#3a3a3a' : '#e7e6f2' }}>{effectiveUnderstood(v)}</p>
                
                {renderRefreshBar()}
                {practiceProblemsFor(v).length > 0 && <div className="mt-4">
                  <h4 className="font-bold">Practice Problems</h4>
                  <p className={`mt-1 text-sm ${muted}`}>Problems in progressive order for this plan — easiest first, Problems 17 &amp; 18 (difference quotient) at the very end. Try without a calculator first, then check answers.</p>
                  {renderPracticeProblems(practiceProblemsFor(v))}
                </div>}
                <h4 className="mt-4 font-bold">Add Your Materials</h4>
                {savedMaterials.length === 0 && <p className={`mt-2 text-sm ${muted}`}>No materials added yet. Use Edit to add materials.</p>}
                {savedMaterials.length > 0 && <>
                  {summary && <p className={`mt-2 text-xs ${muted}`}>{summary}</p>}
                  <ul className="mt-2 space-y-2">{savedMaterials.map(m => <li key={m.id} className={`flex items-start justify-between gap-2 rounded-xl border px-3 py-2 text-sm ${inner}`}>
                    {m.kind === 'link' ? <a href={m.text} target="_blank" rel="noopener" className="min-w-0 [overflow-wrap:anywhere] font-semibold text-[#6d28d9] underline"><Link2 size={14} className="mr-1 inline" />{m.text}</a> : m.kind === 'file' ? <span className="min-w-0 [overflow-wrap:anywhere]"><FileText size={14} className="mr-1 inline" />{m.text}</span> : <span className="min-w-0 whitespace-pre-wrap [overflow-wrap:anywhere]">{m.text}</span>}
                  </li>)}</ul>
                </>}
                <div className="mt-4 flex flex-wrap items-center gap-4">
                  <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={!!v.flashcardsEnabled} onChange={() => toggleFeature(s, 'flashcardsEnabled')} className="h-4 w-4 accent-[#6d28d9]" /> Include Flashcards</label>
                  <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={!!v.quizzesEnabled} onChange={() => toggleFeature(s, 'quizzesEnabled')} className="h-4 w-4 accent-[#6d28d9]" /> Include Mini-Quizzes</label>
                </div>
                {v.flashcardsEnabled && <div className="mt-4"><p className="font-bold">Flashcards</p><div className="mt-2 space-y-2">
                  {topics.map(t => { const cards = flashcardsFor(t); if (!cards.length) return null; return <div key={t} className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-sm ${inner}`}><span className="[overflow-wrap:anywhere]">{t} • {cards.length} cards</span><button onClick={() => openFlashcards(t)} className={primary}>Practice</button></div>; })}
                  {topics.every(t => !flashcardsFor(t).length) && <p className={`text-sm ${muted}`}>No flashcards for these topics yet.</p>}
                </div></div>}
                {v.quizzesEnabled && <div className="mt-4"><p className="font-bold">Mini-Quizzes</p><div className="mt-2 space-y-2">
                  {topics.map(t => { const qs = quizFor(t); if (!qs.length) return null; return <div key={t} className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-sm ${inner}`}><span className="[overflow-wrap:anywhere]">{t} • 5 questions</span><button onClick={() => openQuiz(t)} className={primary}>Take quiz</button></div>; })}
                  {topics.every(t => !quizFor(t).length) && <p className={`text-sm ${muted}`}>No quizzes for these topics yet.</p>}
                </div></div>}
                {!v.flashcardsEnabled && !v.quizzesEnabled && <p className={`mt-3 text-sm ${muted}`}>Turn on flashcards or mini-quizzes above to use them.</p>}
              </div>}
            </article>;
          })}
        </div>



        {!showForm && <div className="mt-6"><button type="button" onClick={openChannels} className={`${secondary} w-full`}>Edit YouTube Channels</button></div>}

        {!showForm && <div className="mt-6"><button onClick={openEditAvailability} className={`${secondary} w-full`}>Edit Availability</button></div>}


      </main>}

      {view === 'today' && <main className="mt-6">
        {subjects.length > 0 && <div className={`${card} mb-4 rounded-2xl border p-4`}><p className="font-bold [overflow-wrap:anywhere]">{subjects[0].value.name}</p><div className="mt-2 flex flex-wrap gap-2"><button onClick={openEditPlan} className={secondary}>Edit Plan</button><button onClick={openEditAvailability} className={secondary}>Edit Availability</button></div></div>}
        <section aria-label="Stopwatch" className={`${card} mb-4 rounded-2xl border p-4 ${stopwatch.mode === 'break' ? 'border-teal-600 ring-2 ring-teal-600/30' : ''}`}>
          <h3 className="font-bold">Stopwatch</h3>
          <p className="mt-3 text-center font-extrabold leading-none [overflow-wrap:anywhere]" style={{ fontSize: 'clamp(2.5rem, 10vw, 3.5rem)' }} aria-live="polite">{stopwatch.mode === 'break' ? fmtStopwatch(stopwatchBreakRemaining) : fmtStopwatch(stopwatchSegment)}</p>
          {stopwatch.mode === 'break' && <p className="mt-1 text-center text-sm font-semibold">{fmtStopwatch(stopwatchBreakRemaining)} left</p>}
          {showBreakSuggestion && <div className="mt-3 rounded-xl border border-amber-500 bg-amber-50 p-3 text-sm font-semibold text-amber-900"><p>You&apos;ve focused for 25 min - Want a 5 min break?</p><div className="mt-2 flex flex-wrap gap-2"><button type="button" onClick={() => startBreak(5)} className="min-h-[44px] rounded-xl bg-teal-600 px-4 py-2 text-sm font-bold text-white">Take Break</button><button type="button" onClick={() => persistStopwatch({ ...stopwatchRef.current, suggestionCycle: stopwatchCycle })} className="min-h-[44px] rounded-xl border border-amber-600 bg-white px-4 py-2 text-sm font-bold text-amber-900">Keep Going</button></div></div>}
          {stopwatch.mode === 'break-over' && <div className="mt-3 rounded-xl border border-teal-600 bg-teal-50 p-3 text-sm font-bold text-teal-900"><p>Break over - Ready to continue?</p><button type="button" onClick={resumeStudy} className="mt-2 min-h-[44px] w-full rounded-xl bg-teal-600 px-4 py-2 text-sm font-bold text-white">Resume Study</button></div>}
          <div className="mt-3 flex flex-wrap gap-2">
            {stopwatch.mode === 'study' && <><button type="button" onClick={pauseStudy} className={`${secondary} min-h-[44px] flex-1`}>Pause</button><button type="button" onClick={resetStopwatch} className={`${secondary} min-h-[44px] flex-1`}>Reset</button></>}
            {stopwatch.mode !== 'study' && stopwatch.mode !== 'break' && stopwatch.mode !== 'break-over' && <><button type="button" onClick={() => startStudyFor()} className={`${primary} min-h-[44px] flex-1`}>{stopwatch.mode === 'paused' ? 'Resume Study' : 'Start'}</button><button type="button" onClick={resetStopwatch} className={`${secondary} min-h-[44px] flex-1`}>Reset</button></>}
            {stopwatch.mode === 'break' && <><button type="button" onClick={() => finishBreak('ended-early')} className="min-h-[44px] flex-1 rounded-xl bg-teal-600 px-4 py-2 text-sm font-bold text-white">End Break Early - Back to Study</button><button type="button" onClick={extendBreak} className={`${secondary} min-h-[44px] flex-1`}>Extend Break +5 min</button><button type="button" onClick={skipBreak} className={`${secondary} min-h-[44px] flex-1`}>Skip Break</button></>}
          </div>
          {stopwatch.mode !== 'break' && stopwatch.mode !== 'break-over' && <div className="mt-3 rounded-xl border p-3" style={{ borderColor: 'var(--line)' }}>
            <p className="text-sm font-bold">Break length</p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {[5, 10, 15].map(m => <button key={m} type="button" onClick={() => setStopwatch({ ...stopwatchRef.current, breakPlanned: m })} aria-pressed={stopwatch.breakPlanned === m} className={`min-h-[44px] rounded-xl border px-4 py-2 text-sm font-bold ${stopwatch.breakPlanned === m ? 'border-teal-600 bg-teal-600 text-white' : secondary}`}>{m} min</button>)}
              <label className="flex min-h-[44px] items-center gap-2 text-sm font-semibold">Custom <input aria-label="Custom break minutes" type="number" min="1" max="180" value={stopwatch.customBreak} onChange={e => { const v = Math.max(1, Math.min(180, Number(e.target.value) || 1)); setStopwatch({ ...stopwatchRef.current, customBreak: v, breakPlanned: v }); }} className={`${inputCls} !w-20 !py-2`} /> min</label>
            </div>
            <button type="button" onClick={() => startBreak(stopwatch.breakPlanned)} className="mt-2 min-h-[44px] w-full rounded-xl bg-teal-600 px-4 py-2 text-sm font-bold text-white">Take a Break</button>
          </div>}
          <p className="mt-3 text-sm font-semibold [overflow-wrap:anywhere]">Focused today: {fmtStopwatch(stopwatchFocusedToday)} • Breaks today: {stopwatch.breaks.length ? `${stopwatch.breaks.length} — ${stopwatchBreakSummary}` : '0'} • Total break time: {fmtStopwatch(stopwatchBreakTotalSec)}</p>
        </section>
        <div className="pb-2">
        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[280px_minmax(0,1fr)_280px]">
        {renderFlashcardsPanel()}
        <div className="min-w-0">
        <h2 className="text-lg font-bold">Today&apos;s Plan</h2>
        <p className="text-sm font-bold">Dec 10 – Jan 8</p>
        {renderRecommendedRow(settings.availability)}
        <p className={`mt-1 text-sm ${muted}`}>{fmtDate(new Date())} – {fmtDate(addDays(new Date(), totalTimelineDays - 1))} • {dayDone} of {dayBlocks.length} blocks complete • All {totalTimelineDays} days, oldest first</p>
        {(() => { const totalDays = totalTimelineDays; const horizon = totalDays; const curLevel = dayBlocks[0]?.level ?? levelForDay(0, horizon); const curMeta = LEVEL_META[curLevel - 1]; const startD = new Date(); const endD = addDays(startD, totalDays - 1); const fmtMD = (d: Date) => d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }); const finalWeek = Math.floor((totalDays - 1) / 7); const jumpTo = (id: string) => { const weekMatch = id.match(/schedule-(?:week|day)-(\d+)/); if (weekMatch) { const n = Number(weekMatch[1]); setActiveDay(id.startsWith('schedule-day-') ? n : n * 7); } if (collapsedWeeks.size) { setCollapsedWeeks(new Set()); window.setTimeout(() => { document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 80); } else { document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); } }; const allCollapsed = collapsedWeeks.size >= allWeekIndexes.length && allWeekIndexes.length > 0; return <div><div className="mt-2" aria-label={`Schedule from ${fmtMD(startD)} to ${fmtMD(endD)}`}><div className="flex items-center justify-between gap-2"><span className="shrink-0 text-sm font-bold">{fmtMD(startD)}</span><span className="shrink-0 text-sm font-bold">{fmtMD(endD)}</span></div></div><div className={`mt-3 flex flex-wrap items-center gap-2 rounded-xl border p-2 ${card}`}><span className="text-sm font-bold">Jump to:</span><button type="button" onClick={() => jumpTo('schedule-day-0')} className={secondary}>Today</button><button type="button" onClick={() => jumpTo('schedule-week-0')} className={secondary}>This Week</button><button type="button" onClick={() => jumpTo(`schedule-week-${finalWeek}`)} className={secondary}>Final Week (Derivatives)</button><button type="button" onClick={() => jumpTo(`schedule-day-${totalDays - 1}`)} className={secondary}>{fmtMD(endD)}</button><button type="button" onClick={() => { if (allCollapsed) setCollapsedWeeks(new Set()); else setCollapsedWeeks(new Set(allWeekIndexes)); }} className={secondary}>{allCollapsed ? 'Show All Dates' : 'Collapse'}</button></div><p className="mt-2 font-bold">{fmtMD(startD)} - {fmtMD(endD)} • Day 1 of {totalDays} - Level {curLevel}: {curMeta.name} - {curMeta.focus}</p></div>; })()}
        {null}
        {renderRefreshBar()}
        {null}
        {flowBanner && <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-emerald-600 bg-emerald-50 px-3 py-2.5 text-sm font-bold text-emerald-900"><span className="[overflow-wrap:anywhere]">{flowBanner}</span><button onClick={() => setFlowBanner('')} aria-label="Dismiss flow message" className="shrink-0"><X size={16} /></button></div>}
        <div className="mt-4">
          <div className="space-y-3">
          {dayBlocks.length === 0 && <div className={`${card} rounded-2xl border p-5`}><p className="font-bold">Rest day</p><p className={`mt-1 text-sm ${muted}`}>No study time is scheduled. Add hours in Availability to plan this day.</p></div>}
          {dayBlocks.length > 0 && visibleBlocks.length === 0 && <div className={`${card} rounded-2xl border p-5`}><p className="font-bold">Weeks collapsed</p><p className={`mt-1 text-sm ${muted}`}>Use Show All Dates above to expand them again.</p></div>}
          {visibleBlocks.map((b, blockIdx) => { const done = doneIds.has(b.id); const isVideo = b.type === 'Video' && !!b.videoEmbedUrl; const dayList = visibleBlocks.filter(x => x.day === b.day); const nextBlock = dayList[dayList.indexOf(b) + 1]; const isCurrent = !done && b.id === firstIncompleteId; const blockSubject = subjects.find(s => s.id === b.subjectId)?.value as Subject | undefined; const allPractice = blockSubject ? practiceProblemsFor(blockSubject) : []; const blockPractice = b.type === 'Practice' ? practiceProblemsForTopic(b.topic, allPractice) : allPractice; const isStuckReview = b.type === 'Review' && b.activity.includes('Still stuck'); const prevBlock = visibleBlocks[blockIdx - 1]; const isFirstOfDay = !prevBlock || prevBlock.day !== b.day; const isFirstPracticeForTopic = dayBlocks.findIndex(x => x.type === 'Practice' && x.topic === b.topic) === dayBlocks.findIndex(x => x.id === b.id); const weekIdx = Math.floor(b.day / 7); const isFirstOfWeek = !prevBlock || Math.floor(prevBlock.day / 7) !== weekIdx; const dayDate = addDays(new Date(), b.day); const fmtMD2 = (d: Date) => d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }); const weekStartDay = weekIdx * 7; const weekEndDay = Math.min(totalTimelineDays - 1, weekStartDay + 6); const weekLabel = `Week ${weekIdx + 1} - ${fmtMD2(addDays(new Date(), weekStartDay))}-${fmtMD2(addDays(new Date(), weekEndDay))}`; const dayTotalMin = dayList.reduce((s, x) => s + x.duration, 0); const dayLevel = dayList[0]?.level ?? levelForDay(b.day, totalTimelineDays); const dayMeta = LEVEL_META[dayLevel - 1]; const isTodayDay = b.day === 0; const isPastDay = dayDate < new Date(new Date().setHours(0, 0, 0, 0)); const dayBadge = isTodayDay ? 'Today' : isPastDay ? 'Past' : 'Upcoming'; const gapDays: number[] = []; if (isFirstOfDay && prevBlock) { for (let gd = prevBlock.day + 1; gd < b.day; gd++) { if (!collapsedWeeks.has(Math.floor(gd / 7))) gapDays.push(gd); } } const toggleWeek = () => { const next = new Set(collapsedWeeks); if (next.has(weekIdx)) next.delete(weekIdx); else next.add(weekIdx); setCollapsedWeeks(next); }; return <React.Fragment key={b.id}>{isFirstOfWeek && <div id={`schedule-week-${weekIdx}`} data-week-header data-week-index={weekIdx} className="pt-2"><div className="flex flex-wrap items-center justify-between gap-2"><h3 className="text-base font-extrabold">{weekLabel}{weekIdx === Math.floor((totalTimelineDays - 1) / 7) ? ' — Final Week (Derivatives)' : ''}</h3><span className="text-sm font-bold">{(() => { const c = weekCounts(weekIdx); return `${c.done} / ${c.total} done`; })()}</span><button type="button" onClick={toggleWeek} className={secondary} aria-expanded={!collapsedWeeks.has(weekIdx)}>{collapsedWeeks.has(weekIdx) ? 'Expand week' : 'Collapse week'}</button></div>{weekRecaps(weekIdx).map((r, ri) => <p key={ri} className={`mt-1 text-sm ${muted} [overflow-wrap:anywhere]`}>Short Review: {r}</p>)}</div>}{gapDays.map(gd => { const gdDate = addDays(new Date(), gd); const gdWeek = Math.floor(gd / 7); const gdIsFirstOfWeek = gd % 7 === 0; return <React.Fragment key={`rest-${gd}`}>{gdIsFirstOfWeek && gdWeek !== weekIdx && <div id={`schedule-week-${gdWeek}`} data-week-header data-week-index={gdWeek} className="pt-2"><div className="flex flex-wrap items-center justify-between gap-2"><h3 className="text-base font-extrabold">Week {gdWeek + 1} - {fmtMD2(addDays(new Date(), gdWeek * 7))}-{fmtMD2(addDays(new Date(), Math.min(totalTimelineDays - 1, gdWeek * 7 + 6)))}</h3><button type="button" onClick={() => { const next = new Set(collapsedWeeks); if (next.has(gdWeek)) next.delete(gdWeek); else next.add(gdWeek); setCollapsedWeeks(next); }} className={secondary}>Collapse week</button></div></div>}<div id={`schedule-day-${gd}`} data-day-header data-day-index={gd} className={`${card} rounded-2xl border p-4 opacity-70`}><p className="font-bold">{gdDate.toLocaleDateString(undefined, { weekday: 'short' })}, {gdDate.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} - Day {gd + 1} of {totalTimelineDays} - Level {levelForDay(gd, totalTimelineDays)}: {LEVEL_META[levelForDay(gd, totalTimelineDays) - 1].name}</p><p className={`mt-1 text-sm ${muted}`}>Rest day • 0 min</p></div></React.Fragment>; })}{isFirstOfDay && <div id={`schedule-day-${b.day}`} data-day-header data-day-index={b.day} className={`relative ${card} rounded-2xl border p-4 ${isTodayDay ? 'border-[#6d28d9] ring-2 ring-[#6d28d9]/40' : ''} ${isPastDay ? 'opacity-70' : ''}`}><div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-bold">{dayDate.toLocaleDateString(undefined, { weekday: 'short' })}, {dayDate.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} - Day {b.day + 1} of {totalTimelineDays} - Level {dayLevel}: {dayMeta.name}</h3><span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${isTodayDay ? 'bg-[#6d28d9] text-white' : 'bg-[#e7e6f2] text-[#141324]'}`}>{dayBadge}</span></div><p className={`mt-1 text-sm ${muted}`}>{dayDate.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })} • {dayMeta.focus} • {dayTotalMin} min total • {dayList.length} blocks</p></div>}<article id={`block-${b.id}`} className={`${card} rounded-2xl border p-4 ${isCurrent ? 'border-[#6d28d9] ring-2 ring-[#6d28d9]/40' : ''} ${done ? 'border-emerald-600/50' : ''} ${isPastDay ? 'opacity-70' : ''}`}>
            <div className="flex gap-3"><button aria-label={done ? 'Mark incomplete' : 'Mark complete'} onClick={(e) => { e.stopPropagation(); toggleBlock(b); }} className={`relative z-10 grid h-7 w-7 shrink-0 place-items-center rounded-full border-2 ${done ? 'border-emerald-600 bg-emerald-600 text-white' : dark ? 'border-[#6b7280] bg-[#242424]' : 'border-[#d1d5db] bg-white'}`}>{done && <Check size={16} />}</button>
              <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><p className="text-sm font-bold">{b.duration} min • {b.subject}</p><span className="rounded-full bg-[#6d28d9]/10 px-2 py-0.5 text-[11px] font-bold text-[#6d28d9]">Level {b.level}: {b.levelName}</span>{done && <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-[11px] font-bold text-white">Done</span>}{isCurrent && <span className="rounded-full bg-[#6d28d9] px-2 py-0.5 text-[11px] font-bold text-white">You are here</span>}</div>
                <p className="mt-1 text-sm [overflow-wrap:anywhere]">{b.activity}</p><p className={`mt-1 text-xs ${muted}`}>{b.objective} • {b.duration} min</p>
                {b.prerequisite && <p className="mt-1 text-xs font-semibold text-amber-800">Prerequisite: {b.prerequisite}</p>}
                {b.level === 5 && <p className="mt-1 text-xs font-semibold text-emerald-800">You made it to derivatives - this uses all the algebra from Days 1-6.</p>}
                {b.videoInvalid && <p className="mt-2 rounded-xl bg-red-50 p-2 text-xs font-semibold text-red-900 [overflow-wrap:anywhere]">That pasted link was invalid, so we auto-found a video instead: {b.videoInvalidUrl} — only youtube.com/watch?v=… or youtu.be/… links are used directly.</p>}
                {b.type === 'Practice' && blockPractice.length > 0 && isFirstPracticeForTopic && <div><p className="mt-3 font-bold">Practice Problems for {b.topic}</p>{renderPracticeProblems(blockPractice)}</div>}
                {b.type === 'Practice' && blockPractice.length > 0 && !isFirstPracticeForTopic && <p className={`mt-3 text-sm ${muted}`}>Practice problems for {b.topic} are grouped above in this week.</p>}
                {b.type === 'Practice' && blockPractice.length === 0 && <ol className={`mt-3 space-y-1.5 rounded-xl border p-3 text-sm ${inner}`}><li className="font-bold">Do this:</li>{practiceStepsFor(b.topic).map((s, i) => <li key={i} className="[overflow-wrap:anywhere]">{i + 1}) {s}</li>)}</ol>}
                {b.type === 'Review' && isStuckReview && blockPractice.length > 0 && <div><p className="mt-3 font-bold">Revisit the problems you marked “Still stuck”</p>{renderPracticeProblems(blockPractice, b.topic)}</div>}
                {b.type === 'Review' && !isStuckReview && <ol className={`mt-3 space-y-1.5 rounded-xl border p-3 text-sm ${inner}`}><li className="font-bold">Do this:</li>{reviewStepsFor(b).map((s, i) => <li key={i} className="[overflow-wrap:anywhere]">{i + 1}) {s}</li>)}</ol>}
                {isVideo && <div className={`mt-3 rounded-xl border p-3 text-sm ${inner}`}><p className="font-bold">After this video:</p><p className="mt-1 [overflow-wrap:anywhere]">{afterVideoText(nextBlock, blockPractice.length > 0)}</p></div>}
                {isVideo && <div className="mt-3"><button onClick={() => openVideo(b)} className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#6d28d9] px-4 py-3 text-sm font-bold text-[var(--accent-text)]"><Play size={16} /> Watch Video</button><button type="button" onClick={() => toggleBlock(b)} aria-pressed={done} className={`mt-2 flex w-full items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-bold ${done ? 'border-emerald-600 bg-emerald-600 text-white' : secondary}`}>{done ? '✓ Watched' : 'Mark watched'}</button>{nextBlock && <p className="mt-2 text-xs font-semibold [overflow-wrap:anywhere]"><span className={muted}>Do this next:</span> {nextBlock.activity}</p>}<p className={`mt-2 text-xs ${muted}`}>{b.videoSource === 'embed-search' ? <><span className="font-bold text-emerald-600">Auto-found:</span> {b.videoTitle} • {b.videoChannel}</> : <><span className="font-bold text-emerald-600">✓ Verified:</span> {b.videoTitle} • {b.videoChannel}</>}</p><a href={isDirectWatchUrl(b.videoExternalUrl || '') ? (b.videoExternalUrl as string) : fallbackVideoFor(b.topic).url} target="_blank" rel="noopener" className="mt-1 block text-xs font-semibold text-[#6d28d9] underline [overflow-wrap:anywhere]">Watch: {b.topic} Video</a><button onClick={() => { setAddVideo({ subjectId: b.subjectId, topic: b.topic }); setAddVideoUrl(''); }} className={`mt-2 text-xs underline ${muted}`}>Use a different video</button></div>}

                {null}
                <p className="mt-3 border-t pt-2 text-sm font-semibold [overflow-wrap:anywhere]" style={{ borderColor: dark ? '#3a3a3a' : '#e7e6f2' }}>{nextBlock ? <>Next up: {nextBlock.activity} <span aria-hidden="true">→</span></> : <>Next up: You&apos;re done for today - great work!</>}</p>
              </div>
            </div>
          </article></React.Fragment>; })}
          {dayBlocks.length > 0 && [...collapsedWeeks].sort((a, b) => a - b).map(w => { const ws = w * 7; const we = Math.min(totalTimelineDays - 1, ws + 6); const c = weekCounts(w); return <div key={`collapsed-${w}`} id={`schedule-week-${w}`} data-week-header data-week-index={w} className="pt-2"><div className="flex flex-wrap items-center justify-between gap-2"><h3 className="text-base font-extrabold">Week {w + 1} - {addDays(new Date(), ws).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}-{addDays(new Date(), we).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}{w === Math.floor((totalTimelineDays - 1) / 7) ? ' — Final Week (Derivatives)' : ''} (collapsed)</h3><span className="text-sm font-bold">{c.done} / {c.total} done</span><button type="button" onClick={() => { const next = new Set(collapsedWeeks); next.delete(w); setCollapsedWeeks(next); }} className={secondary}>Expand week</button></div>{weekRecaps(w).map((r, ri) => <p key={ri} className={`mt-1 text-sm ${muted} [overflow-wrap:anywhere]`}>Short Review: {r}</p>)}</div>; })}
          {visibleBlocks.length > 0 && (() => { const lastDay = Math.max(...visibleBlocks.map(x => x.day)); const trailing: number[] = []; for (let gd = lastDay + 1; gd < totalTimelineDays; gd++) trailing.push(gd); if (!trailing.length) return null; return <>{trailing.map(gd => { const gdDate = addDays(new Date(), gd); const gdWeek = Math.floor(gd / 7); const showWeek = gd % 7 === 0; return <React.Fragment key={`trailing-${gd}`}>{showWeek && <div id={`schedule-week-${gdWeek}`} data-week-header data-week-index={gdWeek} className="pt-2"><h3 className="text-base font-extrabold">Week {gdWeek + 1} - {gdDate.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}-{addDays(new Date(), Math.min(totalTimelineDays - 1, gdWeek * 7 + 6)).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}{gdWeek === Math.floor((totalTimelineDays - 1) / 7) ? ' — Final Week (Derivatives)' : ''}</h3></div>}<div id={`schedule-day-${gd}`} data-day-header data-day-index={gd} className={`${card} rounded-2xl border p-4 opacity-70`}><p className="font-bold">{gdDate.toLocaleDateString(undefined, { weekday: 'short' })}, {gdDate.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} - Day {gd + 1} of {totalTimelineDays} - Level {levelForDay(gd, totalTimelineDays)}: {LEVEL_META[levelForDay(gd, totalTimelineDays) - 1].name}</p><p className={`mt-1 text-sm ${muted}`}>{gdDate.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })} • Rest day • 0 min</p></div></React.Fragment>; })}</>; })()}
          </div>
        </div>
        </div>
        {renderQuizzesPanel()}
        </div>
        </div>
      </main>}
      {null}

      {selectedVideo && <div className="fixed inset-0 z-50 overflow-y-auto bg-black/70 pt-[max(1rem,var(--safe-area-inset-top))] pb-6" role="dialog" aria-modal="true" aria-label={selectedVideo.title} onClick={() => setSelectedVideo(null)}>
        <div className="mx-auto min-h-full flex w-full max-w-[720px] items-center justify-center px-4" onClick={(e) => e.stopPropagation()}>
          <div className={`${card} w-full rounded-2xl border p-4`}>
            <div className="flex items-start justify-between gap-3"><h3 className="font-bold [overflow-wrap:anywhere]">{selectedVideo.title}</h3><button onClick={() => setSelectedVideo(null)} aria-label="Close video" className={secondary}><X size={16} /></button></div>
            <p className={`mt-1 text-sm ${muted}`}>{selectedVideo.source === 'embed-search' ? <><span className="font-bold text-emerald-600">Auto-found:</span> {selectedVideo.channel}</> : <><span className="font-bold text-emerald-600">✓ Verified:</span> {selectedVideo.channel}</>}</p>
            <div className="mt-3 aspect-video w-full overflow-hidden rounded-xl bg-black"><iframe title={selectedVideo.title} src={selectedVideo.embedUrl} className="h-full w-full border-0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen /></div>
            <div className="mt-3 flex flex-wrap gap-2"><a href={selectedVideo.watchUrl} target="_blank" rel="noopener" className={`${primary} flex-1 text-center`}>Open on YouTube</a><button onClick={() => setSelectedVideo(null)} className={secondary}>Close</button></div>
          </div>
        </div>
      </div>}

      {addVideo && <div className="fixed inset-0 z-50 overflow-y-auto bg-black/70 pt-[max(1rem,var(--safe-area-inset-top))] pb-6" role="dialog" aria-modal="true" aria-label="Add video link" onClick={() => setAddVideo(null)}>
        <div className="mx-auto min-h-full flex w-full max-w-[520px] items-center justify-center px-4" onClick={(e) => e.stopPropagation()}>
          <div className={`${card} w-full rounded-2xl border p-4`}>
            <div className="flex items-start justify-between gap-3"><h3 className="font-bold">Use a different video for {addVideo.topic}</h3><button onClick={() => setAddVideo(null)} aria-label="Close" className={secondary}><X size={16} /></button></div>
            <label className={`${labelCls} mt-3 block`}>Paste a real YouTube URL</label>
            <input value={addVideoUrl} onChange={e => setAddVideoUrl(e.target.value)} placeholder="https://www.youtube.com/watch?v=…" className={`${inputCls} mt-1`} />
            {addVideoUrl.trim() && isYouTubeLike(addVideoUrl) && !isValidYouTubeWatchUrl(addVideoUrl) && <p className="mt-2 text-xs font-semibold text-red-700">Invalid video link — paste a youtube.com/watch?v=… or youtu.be/… URL. Channel or search links do not work.</p>}
            <p className={`mt-2 text-xs ${muted}`}>This exact URL will be used for future blocks on this topic. Only youtube.com/watch?v=… or youtu.be/… links work.</p>
            <div className="mt-3 flex gap-2"><button onClick={saveVideoLink} className={`${primary} flex-1`}>Save video link</button><button onClick={() => setAddVideo(null)} className={secondary}>Cancel</button></div>
          </div>
        </div>
      </div>}

      {flash && <div className="fixed inset-0 z-50 overflow-y-auto bg-black/70 pt-[max(1rem,var(--safe-area-inset-top))] pb-6" role="dialog" aria-modal="true" aria-label={`Flashcards for ${flash.topic}`}>
        <div className="mx-auto min-h-full flex w-full max-w-[520px] items-center justify-center px-4">
          <div className={`${card} w-full rounded-2xl border p-4`}>
            <div className="flex items-start justify-between gap-3"><h3 className="font-bold [overflow-wrap:anywhere]">Flashcards • {flash.topic}</h3><button onClick={() => setFlash(null)} aria-label="Close flashcards" className={secondary}><X size={16} /></button></div>
            <p className={`mt-2 text-sm ${muted}`}>Optional practice • Card {flash.index + 1} of {flash.cards.length}</p>
            <button onClick={() => setFlash({ ...flash, flipped: !flash.flipped })} className={`mt-3 min-h-[180px] w-full rounded-2xl border p-5 text-center text-lg font-bold [overflow-wrap:anywhere] ${inner}`}>{flash.flipped ? flash.cards[flash.index].back : flash.cards[flash.index].front}<span className={`mt-3 block text-xs font-normal ${muted}`}>{flash.flipped ? 'Answer — tap to see question' : 'Question — tap to flip'}</span></button>
            <div className="mt-3 flex gap-2"><button onClick={() => setFlash({ ...flash, index: Math.max(0, flash.index - 1), flipped: false })} disabled={flash.index === 0} className={`${secondary} flex-1 disabled:opacity-50`}>Prev</button><button onClick={() => setFlash({ ...flash, index: Math.min(flash.cards.length - 1, flash.index + 1), flipped: false })} disabled={flash.index === flash.cards.length - 1} className={`${secondary} flex-1 disabled:opacity-50`}>Next</button></div>
            <div className="mt-2 flex gap-2"><button onClick={() => setFlash({ ...flash, index: Math.min(flash.cards.length - 1, flash.index + 1), flipped: false })} className="flex-1 rounded-xl bg-emerald-600 px-3 py-2.5 text-sm font-bold text-white">I knew it</button><button onClick={() => setFlash({ ...flash, index: Math.min(flash.cards.length - 1, flash.index + 1), flipped: false })} className="flex-1 rounded-xl bg-amber-600 px-3 py-2.5 text-sm font-bold text-white">Still learning</button></div>
            <button onClick={shuffleCards} className={`${secondary} mt-2 w-full`}><Shuffle size={15} className="mr-1 inline" /> Shuffle &amp; Replay</button>
            <p className="mt-2 text-center text-xs font-bold">{flash.index + 1} / {flash.cards.length}</p>
          </div>
        </div>
      </div>}

      {quiz && <div className="fixed inset-0 z-50 overflow-y-auto bg-black/70 pt-[max(1rem,var(--safe-area-inset-top))] pb-6" role="dialog" aria-modal="true" aria-label={`Quiz for ${quiz.topic}`}>
        <div className="mx-auto min-h-full flex w-full max-w-[520px] items-center justify-center px-4">
          <div className={`${card} w-full rounded-2xl border p-4`}>
            <div className="flex items-start justify-between gap-3"><h3 className="font-bold [overflow-wrap:anywhere]">Quiz • {quiz.topic}</h3><button onClick={() => setQuiz(null)} aria-label="Close quiz" className={secondary}><X size={16} /></button></div>
            {quiz.index >= quiz.questions.length ? <div>
              {(() => { const correct = quiz.answers.filter(Boolean).length; const pct = Math.round(correct / quiz.questions.length * 100); const wrong = quiz.questions.filter((_, i) => !quiz.answers[i]); const modForSummary = quiz.moduleId ? MODULE_DEFS.find(m => m.id === quiz.moduleId) : undefined; const summ = modForSummary ? moduleStats(modForSummary) : null; const adaptive = adaptiveFor(pct); return <div><p className="mt-3 text-2xl font-extrabold">Score: {correct}/{quiz.questions.length} — {pct}%</p>{modForSummary && summ && <p className="mt-2 text-sm font-bold">Score: {pct}% - Practice: {summ.practicePct === null ? '—' : `${summ.practicePct}%`}, Quiz: {quiz.kind === 'quiz' ? `${pct}%` : (summ.quizPct === null ? '—' : `${summ.quizPct}%`)}, Test: {quiz.kind === 'test' ? `${pct}%` : (summ.testPct === null ? '—' : `${summ.testPct}%`)}</p>}<p className={`mt-1 text-sm font-bold ${adaptive.tone}`}>{quiz.kind === 'test' ? 'Module Test: ' : 'Mini Quiz: '}{adaptive.label}</p><p className="mt-1 text-sm">{adaptive.detail}</p>{pct < 70 && modForSummary && <p className="mt-2 rounded-xl border border-red-600 bg-red-50 p-3 text-sm font-bold text-red-900">Extra Help: {summ?.weakTopic} - Based on your score — 2 additional videos + explanations + extra practice added for this topic. Re-take the test after review.</p>}<p className={`mt-2 text-sm ${muted}`}>{pct >= 80 ? 'Strong work.' : pct >= 60 ? 'Good progress — review the misses below.' : 'Review the misses below, then retake.'}</p>
                <div className="mt-3 space-y-2"><p className="font-bold">Review Mistakes</p>{wrong.length === 0 ? <p className="text-sm">No mistakes — all correct.</p> : wrong.map((q, i) => <div key={i} className={`rounded-xl border p-3 text-sm ${inner}`}><p className="font-bold [overflow-wrap:anywhere]">{q.q}</p><p className="mt-1 [overflow-wrap:anywhere]">Correct: {q.options[q.correct]}</p><p className={`mt-1 ${muted} [overflow-wrap:anywhere]`}>{q.explanation}</p></div>)}</div>
                <div className="mt-3 flex gap-2"><button onClick={() => { setModuleResultSaved(null); setQuiz({ ...quiz, index: 0, selected: null, feedback: false, answers: [] }); }} className={`${primary} flex-1`}><RotateCcw size={15} className="mr-1 inline" /> Retake</button><button onClick={() => setQuiz(null)} className={secondary}>Close</button></div></div>; })()}
            </div> : <div>
              <p className={`mt-2 text-sm ${muted}`}>Question {quiz.index + 1} of {quiz.questions.length}</p>
              <p className="mt-2 font-bold [overflow-wrap:anywhere]">{quiz.questions[quiz.index].q}</p>
              <div className="mt-3 space-y-2">{quiz.questions[quiz.index].options.map((opt, i) => { const isSel = quiz.selected === i; const isCorr = quiz.feedback && i === quiz.questions[quiz.index].correct; const isWrong = quiz.feedback && isSel && i !== quiz.questions[quiz.index].correct; return <button key={i} disabled={quiz.feedback} onClick={() => setQuiz({ ...quiz, selected: i, feedback: true, answers: [...quiz.answers, i === quiz.questions[quiz.index].correct] })} className={`w-full rounded-xl border px-3 py-2.5 text-left text-sm font-semibold [overflow-wrap:anywhere] ${isCorr ? 'border-emerald-600 bg-emerald-600 text-white' : isWrong ? 'border-red-600 bg-red-100 text-red-900' : inner}`}>{opt}</button>; })}</div>
              {quiz.feedback && <p className={`mt-3 rounded-xl p-3 text-sm ${quiz.selected === quiz.questions[quiz.index].correct ? 'bg-emerald-50 text-emerald-900' : 'bg-red-50 text-red-900'}`}>{quiz.selected === quiz.questions[quiz.index].correct ? 'Correct! ' : 'Not quite. '}{quiz.questions[quiz.index].explanation}</p>}
              {quiz.feedback && <button onClick={() => { const isLast = quiz.index + 1 >= quiz.questions.length; if (isLast && quiz.moduleId && quiz.kind) { const missed = quiz.questions.map((q, i) => ({ q, i })).filter(({ i }) => !quiz.answers[i]).map(({ i }) => (quiz.questionTopics || [])[i] || quiz.topic); const correctCount = quiz.answers.filter(Boolean).length; saveModuleResult(quiz.moduleId, quiz.kind, correctCount, quiz.questions.length, [...new Set(missed)]); } setQuiz({ ...quiz, index: quiz.index + 1, selected: null, feedback: false }); }} className={`${primary} mt-3 w-full`}>{quiz.index + 1 >= quiz.questions.length ? 'See score' : 'Next question'}</button>}
            </div>}
          </div>
        </div>
      </div>}

      {showAvailability && <div className="fixed inset-0 z-50 overflow-y-auto bg-black/70 pt-[max(1rem,var(--safe-area-inset-top))] pb-6" role="dialog" aria-modal="true" aria-label="Availability" onClick={cancelAvailabilityPanel}>
        <div className="mx-auto min-h-full flex w-full max-w-[520px] items-center justify-center px-4" onClick={(e) => e.stopPropagation()}>
          <div className={`${card} w-full rounded-2xl border p-4`}>
            <div className="flex items-start justify-between gap-3"><h3 className="font-bold">Availability</h3><button onClick={cancelAvailabilityPanel} aria-label="Close availability" className={secondary}><X size={16} /></button></div>
            <p className={`mt-1 text-sm ${muted}`}>How many hours can you study each day?</p>
            {renderRecommendedRow(customHours)}
            <div className="mt-3 space-y-2">{DAYS.map(d => <div key={d} className="flex flex-wrap items-center justify-between gap-2"><span className="text-sm font-semibold">{d}</span><div className="flex items-center gap-3"><label className="flex items-center gap-1.5 text-sm"><input type="checkbox" checked={(customHours[d] ?? 0) === 0} onChange={e => setCustomHours({ ...customHours, [d]: e.target.checked ? 0 : 2 })} className="h-4 w-4 accent-[#6d28d9]" /> Rest</label><input aria-label={`${d} hours`} type="number" min="0" max="12" step="0.5" value={customHours[d] ?? 0} onChange={e => setCustomHours({ ...customHours, [d]: Number(e.target.value) })} className={`${inputCls} !w-20 !py-1.5`} /></div></div>)}</div>
            <div className="mt-4 flex gap-2"><button onClick={saveAvailabilityPanel} className={`${primary} flex-1`}>Save Changes</button><button onClick={cancelAvailabilityPanel} className={secondary}>Cancel</button></div>
            <div className="mt-4 border-t pt-3" style={{ borderColor: dark ? '#3a3a3a' : '#e7e6f2' }}>
              <button onClick={() => setShowOverride(!showOverride)} className="text-sm font-bold" aria-expanded={showOverride}>{showOverride ? 'Hide date override' : 'Override a specific date'}</button>
              {showOverride && <div className="mt-3 flex flex-wrap gap-2"><input type="date" value={overrideDate} onChange={e => setOverrideDate(e.target.value)} className={`${inputCls} min-w-0 flex-1 basis-32`} /><input type="number" min="0" max="12" step="0.5" value={overrideHours} onChange={e => setOverrideHours(Number(e.target.value))} className={`${inputCls} !w-20`} /><button onClick={() => { if (!overrideDate) { setMsg('Pick a date to override.'); return; } saveSettings({ ...settings, overrides: [...settings.overrides.filter(o => o.date !== overrideDate), { date: overrideDate, hours: overrideHours }] }, true); }} className={primary}>Add override</button></div>}
              {settings.overrides.map(o => <p key={o.date} className="mt-2 flex justify-between text-sm">{o.date} — {o.hours} hrs <button onClick={() => saveSettings({ ...settings, overrides: settings.overrides.filter(x => x.date !== o.date) }, true)} className="font-bold text-[#b91c1c]">Remove</button></p>)}
            </div>
          </div>
        </div>
      </div>}

      {showChannels && <div className="fixed inset-0 z-50 overflow-y-auto bg-black/70 pt-[max(1rem,var(--safe-area-inset-top))] pb-6" role="dialog" aria-modal="true" aria-label="YouTube channels" onClick={cancelChannelsPanel}>
        <div className="mx-auto min-h-full flex w-full max-w-[520px] items-center justify-center px-4" onClick={(e) => e.stopPropagation()}>
          <div className="w-full">
            <div className="mb-2 flex justify-end"><button onClick={cancelChannelsPanel} aria-label="Close channels" className={secondary}><X size={16} /></button></div>
            {renderChannels(true)}
          </div>
        </div>
      </div>}

      <footer className={`mt-10 text-center text-xs ${muted}`}>Your plan is saved and returns after reload.</footer>
    </div>
  </div>;
}
