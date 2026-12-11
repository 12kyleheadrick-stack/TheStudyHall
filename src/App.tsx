import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Plus, Trash2, X, FileText, Link2, Play, RefreshCw, Palette, Shuffle } from 'lucide-react';

type Skill = { id: string; name: string; confidence: string; priority: string; minutes: number; mastered: boolean };
type Material = { id: string; kind: 'file' | 'link' | 'note'; text: string; topic?: string };
type PracticeProblem = { id: string; topic: string; prompt: string; answer: string };
type Subject = { name: string; difficulty: string; examDate: string; examType: string; topics: string; progress: number; mode?: string; targetDate?: string; skills?: Skill[]; materials?: Material[]; prompt?: string; derivedTopics?: string[]; understood?: string; practiceProblems?: PracticeProblem[]; flashcardsEnabled?: boolean; quizzesEnabled?: boolean };
type Settings = { availability: Record<string, number>; overrides: { date: string; hours: number }[]; channels: string[]; targetDaily: number; mainColor?: string };
type Rec = { id: string; value: any; created_at?: string; updated_at?: string };
type StopwatchBreak = { id: string; plannedMinutes: number; actualSeconds: number; status: 'completed' | 'ended-early' };
type StopwatchState = { date: string; mode: 'idle' | 'study' | 'paused' | 'break' | 'break-over'; label: string; blockId: string | null; focusedTodayBase: number; sessionBase: number; studyStartedAt: number | null; breakStartedAt: number | null; breakElapsedBase: number; breakRemainingBase: number; breakPlanned: number; breaks: StopwatchBreak[]; suggestionCycle: number; customBreak: number };
const DEFAULT_STOPWATCH: StopwatchState = { date: '', mode: 'idle', label: '', blockId: null, focusedTodayBase: 0, sessionBase: 0, studyStartedAt: null, breakStartedAt: null, breakElapsedBase: 0, breakRemainingBase: 0, breakPlanned: 5, breaks: [], suggestionCycle: 0, customBreak: 10 };
const fmtStopwatch = (totalSeconds: number) => { const s = totalSeconds < 0 ? 0 : (totalSeconds | 0); const h = (s / 3600) | 0; const m = ((s % 3600) / 60) | 0; const sec = s % 60; return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}` : `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`; };

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const DIFFS = ['Easy', 'Moderate', 'Difficult', 'Very Difficult'];
const DEFAULT_SETTINGS: Settings = { availability: { Monday: 0, Tuesday: 0, Wednesday: 0, Thursday: 0, Friday: 0, Saturday: 0, Sunday: 0 }, overrides: [], channels: [], targetDaily: 0, mainColor: '#0F172A' };
type ThemeScheme = { bg: string; card: string; ink: string; muted: string; line: string; inner: string; accent: string; accentSoft: string; dark: boolean; text: string; mutedText: string; accentText: string; linkText: string; accentDark: string; accentLight: string; buttonBg: string; borderStrong: string };
const THEME_PRESETS = [
  { label: 'Midnight', hex: '#0F172A' },
  { label: 'Light', hex: '#FFFFFF' },
  { label: 'Ocean', hex: '#0E7490' },
  { label: 'Forest', hex: '#166534' },
  { label: 'Warm', hex: '#FDE68A' },
  { label: 'True Black', hex: '#000000' },
];
const roundNum = (n: number) => n >= 0 ? ((n + 0.5) | 0) : -(((-n + 0.5) | 0));
const floorNum = (n: number) => n >= 0 ? (n | 0) : (n | 0) - (n % 1 === 0 ? 0 : 1);
const ceilNum = (n: number) => n >= 0 ? (n | 0) + (n % 1 === 0 ? 0 : 1) : (n | 0);
const maxNum = (...vals: number[]) => vals.reduce((a, b) => (b > a ? b : a), vals[0] ?? 0);
const minNum = (...vals: number[]) => vals.reduce((a, b) => (b < a ? b : a), vals[0] ?? 0);
const clampNum = (n: number, lo: number, hi: number) => n < lo ? lo : n > hi ? hi : n;
let uidCounter = 0;
const uid = () => `id-${Date.now()}-${(uidCounter += 1)}-${Date.now().toString(36).slice(-4)}`;
const normalizeHex = (v?: string): string => {
  if (!v) return '#0F172A';
  let h = v.trim();
  if (!h.startsWith('#')) h = `#${h}`;
  if (/^#[0-9a-fA-F]{3}$/.test(h)) h = `#${h[1]}${h[1]}${h[2]}${h[2]}${h[3]}${h[3]}`;
  if (!/^#[0-9a-fA-F]{6}$/.test(h)) return '#0F172A';
  return h.toUpperCase();
};
const hexToRgb = (hex: string) => { const h = normalizeHex(hex).slice(1); return { r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16) }; };
const rgbToHex = (r: number, g: number, b: number) => { const c = (n: number) => clampNum(roundNum(n), 0, 255).toString(16).padStart(2, '0').toUpperCase(); return `#${c(r)}${c(g)}${c(b)}`; };
const mixHex = (a: string, b: string, amount: number) => { const ca = hexToRgb(a); const cb = hexToRgb(b); const t = clampNum(amount, 0, 1); return rgbToHex(ca.r + (cb.r - ca.r) * t, ca.g + (cb.g - ca.g) * t, ca.b + (cb.b - ca.b) * t); };
const relativeLuminance = (hex: string): number => { const { r, g, b } = hexToRgb(hex); const lin = (n: number) => { const s = n / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; }; return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b); };
const rgbaFromHex = (hex: string, alpha: number) => { const { r, g, b } = hexToRgb(hex); return `rgba(${r},${g},${b},${alpha})`; };
const contrastRatio = (a: string, b: string) => { const la = relativeLuminance(a); const lb = relativeLuminance(b); const hi = maxNum(la, lb); const lo = minNum(la, lb); return (hi + 0.05) / (lo + 0.05); };
const bestBlackWhite = (bg: string) => contrastRatio('#FFFFFF', bg) >= contrastRatio('#0F172A', bg) ? '#FFFFFF' : '#0F172A';
const isColorful = (hex: string) => { const { r, g, b } = hexToRgb(hex); const mx = maxNum(r, g, b); const mn = minNum(r, g, b); return mx > 0 && (mx - mn) / mx > 0.12; };
const textForSurface = (surface: string): string => {
  const lum = relativeLuminance(surface);
  if (isColorful(surface)) {
    const hue = lum >= 0.35 ? mixHex(surface, '#000000', 0.82) : mixHex(surface, '#FFFFFF', 0.82);
    if (contrastRatio(hue, surface) >= 4.5) return hue;
    const hue2 = lum >= 0.35 ? mixHex(surface, '#000000', 0.9) : mixHex(surface, '#FFFFFF', 0.9);
    if (contrastRatio(hue2, surface) >= 4.5) return hue2;
  }
  return bestBlackWhite(surface);
};
const mutedFor = (text: string, surface: string) => { let m = mixHex(text, surface, 0.35); for (let i = 0; i < 10 && contrastRatio(m, surface) < 4.5; i++) m = mixHex(m, text, 0.35); return m; };
const linkFor = (accent: string, card: string, text: string) => {
  const lightText = relativeLuminance(text) > 0.5;
  let link = lightText ? mixHex(accent, '#FFFFFF', 0.45) : mixHex(accent, '#000000', 0.45);
  for (let i = 0; i < 10 && contrastRatio(link, card) < 4.5; i++) link = lightText ? mixHex(link, '#FFFFFF', 0.3) : mixHex(link, '#000000', 0.3);
  if (contrastRatio(link, card) < 4.5) link = text;
  return link;
};
const shiftedSurface = (base: string, text: string, maxShift: number) => {
  const lightText = relativeLuminance(text) > 0.5;
  const awayTarget = lightText ? '#000000' : '#FFFFFF';
  const towardTarget = lightText ? '#FFFFFF' : '#000000';
  const shifts = [maxShift, 0.2, 0.16, 0.12, 0.08, 0.05];
  for (const s of shifts) { const c = mixHex(base, awayTarget, s); if (contrastRatio(text, c) >= 4.5) return c; }
  for (const s of shifts) { const c = mixHex(base, towardTarget, s); if (contrastRatio(text, c) >= 4.5) return c; }
  return mixHex(base, towardTarget, 0.08);
};
const deriveTheme = (mainHex: string): ThemeScheme => {
  const main = normalizeHex(mainHex);
  const lum = relativeLuminance(main);
  const accent = main;
  const text = textForSurface(main);
  const isDark = relativeLuminance(text) > 0.5;
  const card = shiftedSurface(main, text, 0.22);
  const inner = shiftedSurface(card, text, 0.1);
  const line = mixHex(card, text, 0.22);
  const borderStrong = mixHex(card, text, 0.4);
  const mutedText = mutedFor(text, card);
  let buttonBg = lum >= 0.35 ? mixHex(accent, '#000000', 0.55) : mixHex(accent, '#FFFFFF', 0.58);
  for (let i = 0; i < 6 && contrastRatio(bestBlackWhite(buttonBg), buttonBg) < 4.5; i++) buttonBg = lum >= 0.35 ? mixHex(buttonBg, '#000000', 0.25) : mixHex(buttonBg, '#FFFFFF', 0.25);
  const accentText = bestBlackWhite(buttonBg);
  const accentDark = lum >= 0.35 ? mixHex(accent, '#000000', 0.55) : buttonBg;
  const accentLight = lum >= 0.35 ? mixHex(accent, '#FFFFFF', 0.55) : buttonBg;
  const linkText = (() => {
    const candidates = [mixHex(accent, '#000000', 0.82), mixHex(accent, '#000000', 0.65), mixHex(accent, '#FFFFFF', 0.82), mixHex(accent, '#FFFFFF', 0.65), mixHex(accent, '#000000', 0.9), mixHex(accent, '#FFFFFF', 0.9), text];
    let best = candidates[0]; let bestScore = -1;
    for (const c of candidates) { const s = minNum(contrastRatio(c, card), contrastRatio(c, main)); if (s > bestScore) { bestScore = s; best = c; } }
    if (bestScore >= 4.5) return best;
    return contrastRatio('#000000', card) >= contrastRatio('#FFFFFF', card) ? '#000000' : '#FFFFFF';
  })();
  return { bg: main, card, ink: text, muted: mutedText, line, inner, accent, accentSoft: rgbaFromHex(accent, 0.16), dark: isDark, text, mutedText, accentText, linkText, accentDark, accentLight, buttonBg, borderStrong };
};
const PROMPT_EXAMPLES = [
  "I want to review Topic 1 and Topic 2 before my assessment. I get stuck on Topic 3.",
  'Make me a 2-week plan to review Topic 1 for my assessment.',
  'Help me learn Topic 1 for my assessment, I have 3 days.',
];
const skillId = () => `skill-${Date.now()}-${uidCounter}-${(uidCounter += 1)}`;
const makeSkill = (name: string): Skill => ({ id: skillId(), name, confidence: 'Shaky', priority: 'Medium', minutes: 45, mastered: false });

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

const daysUntil = (d: string) => { if (!d) return null; const a = new Date(); a.setHours(0, 0, 0, 0); const b = new Date(d + 'T00:00:00'); return roundNum((b.getTime() - a.getTime()) / 86400000); };
const fmtDate = (d: Date) => d.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' });
const dateKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const addDays = (d: Date, n: number) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const weekdayName = (d: Date) => ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][d.getDay()];
const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'topic';

/* Videos come ONLY from what the user pastes. No curated list, no fallback. */
const parseYouTubeId = (url: string): string | null => {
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
};
const isValidYouTubeWatchUrl = (url: string): boolean => {
  try {
    const u = new URL(url.trim());
    const host = u.hostname.replace(/^www\./, '');
    if (host === 'youtu.be') { const id = u.pathname.replace(/^\/+/, '').split(/[?#]/)[0]; return !!id && /^[A-Za-z0-9_-]{6,}$/.test(id); }
    if (host === 'youtube.com' || host.endsWith('.youtube.com')) {
      if (u.pathname !== '/watch') return false;
      const v = u.searchParams.get('v');
      return !!v && /^[A-Za-z0-9_-]{6,}$/.test(v);
    }
    return false;
  } catch { return false; }
};
const extractYouTubeCandidates = (text: string): string[] => {
  if (!text) return [];
  const re = /https?:\/\/[^\s'"<>]*?(?:youtube\.com|youtu\.be)[^\s'"<>]*/gi;
  const out: string[] = [];
  const m = text.match(re);
  if (m) m.forEach(s => { const clean = s.replace(/[.,;)\]]+$/, ''); if (clean && !out.includes(clean)) out.push(clean); });
  return out;
};
const isYouTubeLike = (url: string) => url.includes('youtube.com') || url.includes('youtu.be');
type VideoLink = { url: string; videoId: string | null; title: string; channel: string; embedUrl: string; externalUrl: string } | null;
const resolveVideo = (topic: string, materials?: Material[], prompt?: string): VideoLink => {
  const tl = topic.toLowerCase();
  if (prompt) {
    const candidates = extractYouTubeCandidates(prompt).filter(isValidYouTubeWatchUrl);
    if (candidates.length) { const url = candidates[0]; const vid = parseYouTubeId(url); return { url, videoId: vid, title: `Your video: ${topic}`, channel: 'Your prompt link', embedUrl: vid ? `https://www.youtube.com/embed/${vid}` : url, externalUrl: url }; }
  }
  const mats = materials || [];
  const topicMat = mats.find(m => m.kind === 'link' && m.topic && (m.topic.toLowerCase() === tl || tl.includes(m.topic.toLowerCase()) || m.topic.toLowerCase().includes(tl)) && isYouTubeLike(m.text) && isValidYouTubeWatchUrl(m.text));
  if (topicMat) { const vid = parseYouTubeId(topicMat.text); const clean = topicMat.text.trim(); return { url: clean, videoId: vid, title: `Your video: ${topic}`, channel: 'Your resources link', embedUrl: vid ? `https://www.youtube.com/embed/${vid}` : clean, externalUrl: clean }; }
  const matVideo = mats.find(m => m.kind === 'link' && isYouTubeLike(m.text) && isValidYouTubeWatchUrl(m.text));
  if (matVideo) { const vid = parseYouTubeId(matVideo.text); const clean = matVideo.text.trim(); return { url: clean, videoId: vid, title: `Your video: ${topic}`, channel: 'Your resources link', embedUrl: vid ? `https://www.youtube.com/embed/${vid}` : clean, externalUrl: clean }; }
  return null;
};
const domainOf = (url: string) => { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return url; } };
const isValidUrl = (v: string) => /^https?:\/\/\S+$/i.test(v.trim());
const isGeneral = (v: any) => v?.mode === 'general';
const masteryPct = (v: Subject) => { const s = v.skills || []; if (!s.length) return 0; return roundNum(s.filter(x => x.mastered).length / s.length * 100); };

/* Topics come ONLY from what the user types in the plan form. */
const parseTopicsInput = (raw: string): string[] => raw.split(',').map(x => x.trim()).filter(Boolean);
const effectiveTopics = (v: Subject): string[] => {
  if (v.derivedTopics && v.derivedTopics.length) return [...new Set(v.derivedTopics)];
  if (v.skills && v.skills.length) return [...new Set(v.skills.map(s => s.name))];
  if (v.topics && v.topics.trim()) return [...new Set(parseTopicsInput(v.topics))];
  return ['Topic 1'];
};
const legacyPrompt = (v: Subject): string => {
  if (v.prompt && v.prompt.trim()) return v.prompt;
  if (v.topics && v.topics.trim()) return `Topics: ${v.topics}`;
  return 'Plan';
};
const effectiveEndDate = (v: Subject): string => isGeneral(v) ? (v.targetDate || '') : (v.examDate || '');
const subjectHorizon = (v: Subject): number => { const d = daysUntil(effectiveEndDate(v)); if (d == null || d < 0) return 7; return minNum(120, maxNum(1, d + 1)); };
const legacyToMaterials = (v: Subject): Material[] => {
  if (v.materials && v.materials.length) return v.materials;
  return [];
};
const fileTypeOf = (name: string) => { const m = name.match(/\.([a-z0-9]+)$/i); return m ? m[1].toUpperCase() : 'FILE'; };
const materialsToLegacy = (materials: Material[]) => {
  const notes = materials.filter(m => m.kind === 'note').map(m => m.text).join('\n\n');
  return { notes };
};
type Card = { front: string; back: string };
type QuizQ = { q: string; options: string[]; correct: number; explanation: string };
/* Generic cards and self-checks built only from the user's own topic names. */
const flashcardsFor = (topic: string): Card[] => [
  { front: `Explain ${topic} in your own words`, back: `Check your notes for ${topic} and write one example in your own words.` },
  { front: `What is the hardest part of ${topic}?`, back: `Write it down, then review that part again.` },
  { front: `Give one example from ${topic}`, back: `Use an example from your own notes or resources for ${topic}.` },
];
const quizFor = (topic: string): QuizQ[] => [
  { q: `Can you explain ${topic} without looking at your notes?`, options: ['Yes, clearly', 'Mostly', 'Not yet', 'Not at all'], correct: 0, explanation: `If not yet, review your notes for ${topic} and try again.` },
  { q: `Can you do a practice problem on ${topic} without help?`, options: ['Yes, clearly', 'Mostly', 'Not yet', 'Not at all'], correct: 0, explanation: `Try one problem on ${topic}, then check your answer.` },
  { q: `What would you review next for ${topic}?`, options: ['The part I got stuck on', 'A new example', 'My notes from the start', 'Nothing — I feel ready'], correct: 0, explanation: `Start with the part you got stuck on for ${topic}.` },
];

type Block = { id: string; day: number; date: string; subject: string; subjectId: string; start: number; duration: number; activity: string; objective: string; resource: string; type: string; isGeneral?: boolean; videoId?: string | null; videoTitle?: string; videoChannel?: string; videoEmbedUrl?: string; videoExternalUrl?: string; topic: string; hasVideo: boolean };
const buildSchedule = (subjects: Rec[], settings: Settings, stuckTopics: string[] = []): Block[] => {
  if (!subjects.length) return [];
  const blocks: Block[] = [];
  const maxHorizon = maxNum(7, ...subjects.map(s => subjectHorizon(s.value as Subject)));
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
      if (isGeneral(v)) { const gaps = (v.skills || []).filter(x => !x.mastered).length; w += minNum(.6, gaps * .08); }
      return w;
    });
    const wsum = weights.reduce((a, b) => a + b, 0); let cursor = 0; let used = 0;
    sorted.forEach((s, idx) => {
      const share = idx === sorted.length - 1 ? hours - used : roundNum((weights[idx] / wsum) * hours * 2) / 2;
      if (share <= 0) return; used += share; const v = s.value as Subject;
      const horizon = subjectHorizon(v);
      if (day >= horizon) return;
      const ordered = effectiveTopics(v);
      const topic = ordered[day % maxNum(1, ordered.length)] || v.name;
      const matsForVideo = legacyToMaterials(v);
      const promptText = legacyPrompt(v);
      const video = resolveVideo(topic, matsForVideo, promptText);
      const minutes = share * 60;
      type Act = { label: string; type: string; frac: number; resource: string; videoId: string | null; videoTitle: string; videoChannel: string; hasVideo: boolean; videoEmbedUrl: string; videoExternalUrl: string };
      const acts: Act[] = [];
      if (video) acts.push({ label: `Watch: ${video.title}`, type: 'Video', frac: .4, resource: video.externalUrl, videoId: video.videoId, videoTitle: video.title, videoChannel: video.channel, hasVideo: true, videoEmbedUrl: video.embedUrl, videoExternalUrl: video.externalUrl });
      else acts.push({ label: `Add a video link in Resources for ${topic}`, type: 'Video', frac: .4, resource: '', videoId: null, videoTitle: '', videoChannel: '', hasVideo: false, videoEmbedUrl: '', videoExternalUrl: '' });
      acts.push({ label: `Practice problems: ${topic}`, type: 'Practice', frac: .35, resource: '', videoId: null, videoTitle: '', videoChannel: '', hasVideo: false, videoEmbedUrl: '', videoExternalUrl: '' });
      acts.push({ label: `Review: ${topic}`, type: 'Review', frac: .25, resource: '', videoId: null, videoTitle: '', videoChannel: '', hasVideo: false, videoEmbedUrl: '', videoExternalUrl: '' });
      acts.forEach((a, i) => {
        const dur = maxNum(10, roundNum(minutes * a.frac / 5) * 5);
        const stableId = `${dateKey(dt)}-${s.id}-${slugify(topic)}-${a.type}-${i}`;
        blocks.push({ id: stableId, day, date: dateKey(dt), subject: v.name, subjectId: s.id, start: cursor, duration: dur, activity: a.label, objective: `Work on ${topic}`, resource: a.resource, type: a.type, isGeneral: isGeneral(v), videoId: a.videoId, videoTitle: a.videoTitle, videoChannel: a.videoChannel, videoEmbedUrl: a.videoEmbedUrl, videoExternalUrl: a.videoExternalUrl, topic, hasVideo: a.hasVideo });
        cursor += dur;
      });
    });
    if (day === 1 && stuckTopics.length) {
      const firstId = sorted[0]?.id || '';
      const firstName = subjects.find(s => s.id === firstId)?.value?.name || sorted[0]?.value?.name || 'Your plan';
      stuckTopics.forEach((topicLabel) => {
        const dur = 20;
        blocks.push({ id: `${dateKey(dt)}-stuck-review-${slugify(topicLabel)}`, day, date: dateKey(dt), subject: firstName, subjectId: firstId, start: cursor, duration: dur, activity: `Review: ${topicLabel} — revisit the problems you marked "Still stuck"`, objective: `Review ${topicLabel}`, resource: '', type: 'Review', isGeneral: false, videoId: null, videoTitle: '', videoChannel: '', videoEmbedUrl: '', videoExternalUrl: '', topic: topicLabel, hasVideo: false });
        cursor += dur;
      });
    }
  }
  blocks.sort((a, b) => (a.day - b.day) || (a.start - b.start));
  return blocks;
};
const fmtMin = (m: number) => { const h = (m / 60) | 0; const mm = m % 60; return `${h}:${String(mm).padStart(2, '0')}`; };

const App = () => {
  const [view, setView] = useState<'plans' | 'today'>('plans');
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
  const [form, setForm] = useState({ name: '', mode: 'exam' as 'exam' | 'general', prompt: '', difficulty: 'Moderate', date: '', topics: '' });
  const [editingId, setEditingId] = useState<string | null>(null);
  const [flashcardsEnabled, setFlashcardsEnabled] = useState(false);
  const [quizzesEnabled, setQuizzesEnabled] = useState(false);
  const [showForm, setShowForm] = useState(true);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [collapsedWeeks, setCollapsedWeeks] = useState<Set<number>>(new Set([1, 2, 3, 4]));
  const [customHours, setCustomHours] = useState<Record<string, number>>(DEFAULT_SETTINGS.availability);
  const [overrideDate, setOverrideDate] = useState('');
  const [overrideHours, setOverrideHours] = useState(3);
  const [showOverride, setShowOverride] = useState(false);
  const [newChannel, setNewChannel] = useState('');
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [selectedVideo, setSelectedVideo] = useState<{ title: string; channel: string; videoId: string | null; watchUrl: string; embedUrl: string } | null>(null);
  const [materials, setMaterials] = useState<Material[]>([]);
  const [newFileName, setNewFileName] = useState('');
  const [newLinkUrl, setNewLinkUrl] = useState('');
  const [newNoteText, setNewNoteText] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [expandedPromptId, setExpandedPromptId] = useState<string | null>(null);
  const [addVideo, setAddVideo] = useState<{ subjectId: string; topic: string } | null>(null);
  const [addVideoUrl, setAddVideoUrl] = useState('');
  const [flash, setFlash] = useState<{ topic: string; cards: Card[]; index: number; flipped: boolean } | null>(null);
  const [quiz, setQuiz] = useState<{ topic: string; questions: QuizQ[]; index: number; selected: number | null; feedback: boolean; answers: boolean[] } | null>(null);
  const [practiceProgress, setPracticeProgress] = useState<Rec[]>([]);
  const [stopwatch, setStopwatch] = useState<StopwatchState>(DEFAULT_STOPWATCH);
  const [stopwatchId, setStopwatchId] = useState<string | null>(null);
  const [stopwatchLoaded, setStopwatchLoaded] = useState(false);
  const [nowMs, setNowMs] = useState(Date.now());
  const stopwatchRef = useRef(stopwatch);
  stopwatchRef.current = stopwatch;
  const [shownAnswers, setShownAnswers] = useState<Set<string>>(new Set());
  const [shownExplanations, setShownExplanations] = useState<Set<string>>(new Set());
  const [activeDay, setActiveDay] = useState(0);
  const [leftOpen, setLeftOpen] = useState(true);
  const [rightOpen, setRightOpen] = useState(true);
  const [sidebarFlashIndex, setSidebarFlashIndex] = useState(0);
  const [sidebarFlipped, setSidebarFlipped] = useState(false);
  const [sidebarDeck, setSidebarDeck] = useState<Card[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [flowBanner, setFlowBanner] = useState('');
  const [scheduleDirty, setScheduleDirty] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [showAvailability, setShowAvailability] = useState(false);
  const [availToast, setAvailToast] = useState('');
  const [showChannels, setShowChannels] = useState(false);
  const [channelsToast, setChannelsToast] = useState('');
  const [draftChannels, setDraftChannels] = useState<string[]>([]);
  const [newPracticeTopic, setNewPracticeTopic] = useState('');
  const [newPracticePrompt, setNewPracticePrompt] = useState('');
  const [newPracticeAnswer, setNewPracticeAnswer] = useState('');
  const [newPracticeFor, setNewPracticeFor] = useState<string | null>(null);
  const autoRef = useRef(true);
  autoRef.current = autoRefresh;

  const openVideo = (b: Block) => {
    if (b.type !== 'Video' || !b.videoEmbedUrl || !b.hasVideo) return;
    setSelectedVideo({ title: b.videoTitle || b.activity, channel: b.videoChannel || 'Your resources link', videoId: b.videoId || null, watchUrl: b.videoExternalUrl || '', embedUrl: b.videoEmbedUrl });
  };

  const reloadRecords = async () => {
    const [s, c, ss, pp, sw] = await Promise.all([api('records.list', { collection: 'subjects' }), api('records.list', { collection: 'completions' }), api('records.list', { collection: 'planner_settings' }), api('records.list', { collection: 'practice_progress' }).catch(() => ({ records: [] })), api('records.list', { collection: 'stopwatch_state' }).catch(() => ({ records: [] }))]);
    setSubjects(s.records || []); setCompletions(c.records || []); setPracticeProgress(pp.records || []);
    if (sw.records?.length) {
      const raw = sw.records[0].value || {};
      const todayKey = dateKey(new Date());
      const rolled = raw.date !== todayKey;
      const next: StopwatchState = { ...DEFAULT_STOPWATCH, ...raw, date: todayKey, focusedTodayBase: rolled ? 0 : (raw.focusedTodayBase || 0), breaks: rolled ? [] : (raw.breaks || []), suggestionCycle: rolled ? 0 : (raw.suggestionCycle || 0), sessionBase: rolled ? 0 : (raw.sessionBase || 0), studyStartedAt: rolled ? null : (raw.studyStartedAt || null), breakStartedAt: rolled ? null : (raw.breakStartedAt || null), mode: rolled ? 'idle' : (raw.mode || 'idle') };
      if (next.mode === 'break' && next.breakStartedAt && next.breakRemainingBase - (Date.now() - next.breakStartedAt) / 1000 <= 0) { next.mode = 'break-over'; next.breakRemainingBase = 0; }
      setStopwatch(next); setStopwatchId(sw.records[0].id); setStopwatchLoaded(true);
    } else {
      setStopwatch({ ...DEFAULT_STOPWATCH, date: dateKey(new Date()) }); setStopwatchLoaded(true);
    }
    if (ss.records?.length) {
      const v = ss.records[0].value;
      const legacyHex: Record<string, string> = { midnight: '#0F172A', light: '#FFFFFF', ocean: '#0E7490', forest: '#166534', warm: '#FDE68A', trueblack: '#000000' };
      const migratedMain = v.mainColor ? normalizeHex(v.mainColor) : (v.theme && legacyHex[v.theme] ? legacyHex[v.theme] : (DEFAULT_SETTINGS.mainColor || '#0F172A'));
      const next: Settings = { availability: { ...DEFAULT_SETTINGS.availability, ...(v.availability || {}) }, overrides: v.overrides || [], channels: v.channels?.length ? v.channels : [], targetDaily: (v.targetDaily && v.targetDaily > 0) ? v.targetDaily : 0, mainColor: migratedMain };
      setSettings(next); setSettingsId(ss.records[0].id); setCustomHours(next.availability);
      setHexDraft(migratedMain); persistedColorRef.current = migratedMain;
    } else {
      setSettings(DEFAULT_SETTINGS); setCustomHours(DEFAULT_SETTINGS.availability);
    }
  };
  useEffect(() => { reloadRecords().catch(() => setLoadError('Saved data is not available right now. You can still explore the planner in this session.')).finally(() => setLoading(false)); }, []);
  /* Empty state: start directly on the Add Plan form. */
  useEffect(() => {
    if (!loading && subjects.length === 0) { setView('plans'); setShowForm(true); }
  }, [loading, subjects.length]);
  useEffect(() => { if (!availToast) return; const t = setTimeout(() => setAvailToast(''), 2600); return () => clearTimeout(t); }, [availToast]);
  useEffect(() => { if (!channelsToast) return; const t = setTimeout(() => setChannelsToast(''), 2600); return () => clearTimeout(t); }, [channelsToast]);

  const hasPlans = subjects.length > 0;
  const stuckTopicLabels = useMemo(() => {
    const labels: string[] = [];
    const allProblems: PracticeProblem[] = [];
    subjects.forEach(s => { const v = s.value as Subject; (v.practiceProblems || []).forEach(p => allProblems.push(p)); });
    practiceProgress.forEach(p => {
      if (p.value?.status !== 'stuck') return;
      const prob = allProblems.find(x => x.id === p.value.problemId);
      if (prob && !labels.includes(prob.topic)) labels.push(prob.topic);
    });
    return labels;
  }, [practiceProgress, subjects]);
  const schedule = useMemo(() => buildSchedule(subjects, settings, stuckTopicLabels), [subjects, settings, stuckTopicLabels]);

  const computeCurrentAvg = (availMap: Record<string, number>) => {
    let total = 0; let hasValue = false;
    DAYS.forEach(d => {
      const raw = availMap ? availMap[d] : undefined;
      if (raw !== undefined && raw !== null && String(raw).trim() !== '') hasValue = true;
      const v = Number(raw);
      total += Number.isFinite(v) ? maxNum(0, v) : 0;
    });
    const avg = roundNum((total / 7) * 10) / 10;
    return { avg: Number.isFinite(avg) ? avg : 0, hasValue };
  };
  const endDateInfo = () => {
    const ends = subjects.map(s => effectiveEndDate(s.value as Subject)).filter(Boolean);
    let end = ends.length ? ends.sort()[0] : '';
    if (!end) { const now = new Date(); end = dateKey(addDays(now, 7)); }
    const endDate = new Date(end + 'T00:00:00');
    endDate.setHours(0, 0, 0, 0);
    return { endStr: end, endDate };
  };
  const daysLeftUntilEnd = () => {
    const { endDate } = endDateInfo();
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const d = roundNum((endDate.getTime() - today.getTime()) / 86400000) + 1;
    if (!Number.isFinite(d)) return 1;
    return maxNum(1, d);
  };
  const computeRecommended = (availMap: Record<string, number>) => {
    const { avg, hasValue } = computeCurrentAvg(availMap);
    const { endDate } = endDateInfo();
    const today = new Date(); today.setHours(0, 0, 0, 0);
    let daysLeft = roundNum((endDate.getTime() - today.getTime()) / 86400000) + 1;
    if (!Number.isFinite(daysLeft) || daysLeft < 1) daysLeft = 1;
    let planStart: Date;
    const createdTimes = subjects.map(s => s.created_at ? new Date(s.created_at as string).getTime() : NaN).filter(t => Number.isFinite(t));
    if (createdTimes.length) {
      planStart = new Date(minNum(...createdTimes));
      planStart.setHours(0, 0, 0, 0);
      if (planStart.getTime() > today.getTime()) planStart = new Date(today);
      if (planStart.getTime() > endDate.getTime()) planStart = new Date(today);
    } else {
      planStart = new Date(endDate);
      planStart.setDate(planStart.getDate() - 29);
      if (planStart.getTime() > today.getTime()) planStart = new Date(today);
    }
    let totalPlanned = 0;
    for (let d = new Date(planStart); d.getTime() <= endDate.getTime(); d = addDays(d, 1)) {
      const wk = weekdayName(d);
      const v = Number(availMap ? availMap[wk] : undefined);
      totalPlanned += Number.isFinite(v) ? maxNum(0, v) : 0;
    }
    if (!Number.isFinite(totalPlanned) || totalPlanned < 0) totalPlanned = 0;
    const doneSet = new Set(completions.map(c => c.value.blockId));
    const completedMinutes = schedule.reduce((sum, b) => (doneSet.has(b.id) ? sum + (Number(b.duration) || 0) : sum), 0);
    const completedHours = completedMinutes / 60;
    const remaining = maxNum(0, totalPlanned - completedHours);
    let recommended = roundNum((remaining / daysLeft) * 10) / 10;
    if (!Number.isFinite(recommended) || recommended < 0) recommended = 0;
    if (hasValue && remaining > 0 && recommended <= 0) recommended = 0.1;
    return { avg, recommended, totalPlanned, completedHours, remaining, daysLeft, hasValue };
  };
  const renderRecommendedRow = (availMap: Record<string, number>) => {
    const { avg, recommended, remaining, daysLeft, hasValue } = computeRecommended(availMap);
    if (!hasPlans) return null;
    if (!hasValue || (DAYS.every(d => (availMap[d] ?? 0) === 0))) {
      return <div className="mt-2 space-y-1 text-sm"><p className="font-semibold">Set your availability to see a recommendation</p></div>;
    }
    const avgText = `${avg.toFixed(1)}h/day`;
    const recText = `${recommended.toFixed(1)}h/day`;
    const remainingText = `${roundNum(remaining)}h`;
    return <div className="mt-2 space-y-1 text-sm">
      <div className="font-semibold [overflow-wrap:anywhere]">Recommended: <span className="recommended-number" style={{ color: 'var(--link-text)' }}>{recText}</span> <span className="font-normal text-[var(--muted)]">• Remaining {remainingText} / {daysLeft} days left</span></div>
      <div className="font-semibold [overflow-wrap:anywhere]">Current Avg: <span className="recommended-number" style={{ color: 'var(--link-text)' }}>{avgText}</span> <span className="font-normal text-[var(--muted)]">• Your availability</span></div>
    </div>;
  };
  const doneIds = useMemo(() => new Set(completions.map(c => c.value.blockId)), [completions]);
  const allPracticeProblems: PracticeProblem[] = useMemo(() => { const out: PracticeProblem[] = []; subjects.forEach(s => { const v = s.value as Subject; (v.practiceProblems || []).forEach(p => out.push(p)); }); return out; }, [subjects]);
  const progressScheduleItems = schedule.filter((b) => b.type !== 'Practice');
  const progressTotalItems = progressScheduleItems.length + allPracticeProblems.length;
  const progressDoneSchedule = progressScheduleItems.filter((b) => doneIds.has(b.id)).length;
  const progressDonePractice = allPracticeProblems.filter((p) => practiceProgress.some((x) => x.value?.problemId === p.id && (x.value?.status === 'got' || x.value?.status === 'stuck'))).length;
  const progressDoneItems = progressDoneSchedule + progressDonePractice;
  const progressFraction = progressTotalItems > 0 ? progressDoneItems / progressTotalItems : 0;
  const progressTotalHoursRaw = computeRecommended(settings.availability).totalPlanned;
  const scheduleTotalHours = schedule.reduce((s, b) => s + (Number(b.duration) || 0), 0) / 60;
  const progressTotalHours = roundNum((progressTotalHoursRaw > 0 ? progressTotalHoursRaw : scheduleTotalHours) * 10) / 10;
  const progressHoursDone = roundNum(progressTotalHours * progressFraction * 10) / 10;
  const progressPct = roundNum(progressFraction * 100);
  const progressTotalHoursLabel = `${progressTotalHours % 1 === 0 ? roundNum(progressTotalHours) : progressTotalHours}h`;
  const dayBlocks = [...schedule].sort((a, b) => (a.day - b.day) || (a.start - b.start));
  const totalTimelineDays = maxNum(7, ...schedule.map(b => b.day + 1), ...subjects.map(s => subjectHorizon(s.value as Subject)));
  const visibleBlocks = dayBlocks.filter(b => !collapsedWeeks.has(floorNum(b.day / 7)));
  const allWeekIndexes = Array.from({ length: ceilNum(totalTimelineDays / 7) }, (_, i) => i);
  const dayDone = dayBlocks.filter(b => doneIds.has(b.id)).length;

  // Stopwatch
  const stopwatchSegment = stopwatch.mode === 'study' && stopwatch.studyStartedAt ? stopwatch.sessionBase + (nowMs - stopwatch.studyStartedAt) / 1000 : stopwatch.sessionBase;
  const stopwatchFocusedToday = stopwatch.focusedTodayBase + stopwatchSegment;
  const stopwatchBreakRemaining = stopwatch.mode === 'break' && stopwatch.breakStartedAt ? maxNum(0, stopwatch.breakRemainingBase - (nowMs - stopwatch.breakStartedAt) / 1000) : stopwatch.breakRemainingBase;
  const stopwatchBreakElapsed = stopwatch.mode === 'break' && stopwatch.breakStartedAt ? stopwatch.breakElapsedBase + (nowMs - stopwatch.breakStartedAt) / 1000 : stopwatch.breakElapsedBase;
  const stopwatchCycle = floorNum(stopwatchSegment / 1500);
  const showBreakSuggestion = stopwatch.mode === 'study' && stopwatchCycle >= 1 && stopwatch.suggestionCycle < stopwatchCycle;
  const stopwatchBreakTotalSec = stopwatch.breaks.reduce((s, b) => s + b.actualSeconds, 0);
  const stopwatchBreakSummary = stopwatch.breaks.length ? stopwatch.breaks.map(b => `${maxNum(1, roundNum(b.actualSeconds / 60))} min`).join(' + ') : '';
  const persistStopwatch = async (next: StopwatchState) => {
    setStopwatch(next);
    try {
      if (stopwatchId) await api('records.replace', { collection: 'stopwatch_state', id: stopwatchId, value: next });
      else { const r = await api('records.create', { collection: 'stopwatch_state', value: next, idempotency_key: 'stopwatch-state' }); if (r?.id) setStopwatchId(r.id); }
    } catch { /* keep local timer running */ }
  };
  const playBreakAlert = () => {
    try { const nav = navigator as any; if (nav.vibrate) nav.vibrate([200, 120, 200]); } catch {}
    try { const AC = (window as any).AudioContext || (window as any).webkitAudioContext; if (AC) { const ctx = new AC(); const o = ctx.createOscillator(); const g = ctx.createGain(); o.type = 'sine'; o.frequency.value = 660; g.gain.value = 0.06; o.connect(g); g.connect(ctx.destination); o.start(); o.stop(ctx.currentTime + 0.35); window.setTimeout(() => { try { ctx.close(); } catch {} }, 400); } } catch {}
  };
  const startStudyFor = (block?: Block) => {
    const cur = stopwatchRef.current;
    if (cur.mode === 'break') return;
    const label = block ? block.activity : (cur.label || dayBlocks.find(b => !doneIds.has(b.id))?.activity || 'General review');
    const blockId = block ? block.id : (cur.blockId || dayBlocks.find(b => !doneIds.has(b.id))?.id || null);
    const folding = cur.mode === 'break-over' || !!block;
    const next: StopwatchState = { ...cur, date: dateKey(new Date()), mode: 'study', label, blockId, focusedTodayBase: folding ? cur.focusedTodayBase + cur.sessionBase : cur.focusedTodayBase, sessionBase: cur.mode === 'paused' && !block ? cur.sessionBase : 0, studyStartedAt: Date.now() };
    persistStopwatch(next);
    if (block) setMsg(`Stopwatch started — ${block.activity} is In Progress.`);
  };
  const pauseStudy = () => {
    const cur = stopwatchRef.current;
    if (cur.mode !== 'study') return;
    const seg = cur.studyStartedAt ? cur.sessionBase + (Date.now() - cur.studyStartedAt) / 1000 : cur.sessionBase;
    persistStopwatch({ ...cur, date: dateKey(new Date()), mode: 'paused', sessionBase: seg, studyStartedAt: null });
  };
  const resetStopwatch = () => {
    const cur = stopwatchRef.current;
    persistStopwatch({ ...cur, date: dateKey(new Date()), mode: 'idle', focusedTodayBase: cur.focusedTodayBase + cur.sessionBase, sessionBase: 0, studyStartedAt: null, breakStartedAt: null, breakElapsedBase: 0, breakRemainingBase: 0, label: cur.label, blockId: null });
  };
  const startBreak = (minutes: number) => {
    const cur = stopwatchRef.current;
    if (cur.mode === 'break') return;
    const mins = maxNum(1, minNum(180, roundNum(minutes) || 5));
    let session = cur.sessionBase;
    if (cur.mode === 'study') { session = cur.studyStartedAt ? cur.sessionBase + (Date.now() - cur.studyStartedAt) / 1000 : cur.sessionBase; }
    persistStopwatch({ ...cur, date: dateKey(new Date()), mode: 'break', sessionBase: session, studyStartedAt: null, breakStartedAt: Date.now(), breakElapsedBase: 0, breakRemainingBase: mins * 60, breakPlanned: mins });
  };
  const finishBreak = (status: 'completed' | 'ended-early') => {
    const cur = stopwatchRef.current;
    if (cur.mode !== 'break') return;
    const actual = cur.breakStartedAt ? cur.breakElapsedBase + (Date.now() - cur.breakStartedAt) / 1000 : cur.breakElapsedBase;
    const entry: StopwatchBreak = { id: uid(), plannedMinutes: cur.breakPlanned, actualSeconds: maxNum(0, roundNum(actual)), status };
    persistStopwatch({ ...cur, date: dateKey(new Date()), mode: status === 'completed' ? 'break-over' : 'study', focusedTodayBase: status === 'completed' ? cur.focusedTodayBase : cur.focusedTodayBase + cur.sessionBase, sessionBase: 0, studyStartedAt: status === 'completed' ? null : Date.now(), suggestionCycle: 0, breakStartedAt: null, breakElapsedBase: 0, breakRemainingBase: 0, breaks: [...cur.breaks, entry] });
    if (status === 'completed') playBreakAlert();
  };
  const skipBreak = () => {
    const cur = stopwatchRef.current;
    if (cur.mode !== 'break') return;
    persistStopwatch({ ...cur, date: dateKey(new Date()), mode: 'paused', breakStartedAt: null, breakElapsedBase: 0, breakRemainingBase: 0 });
  };
  const extendBreak = () => {
    const cur = stopwatchRef.current;
    if (cur.mode !== 'break' || !cur.breakStartedAt) return;
    const remaining = maxNum(0, cur.breakRemainingBase - (Date.now() - cur.breakStartedAt) / 1000);
    const elapsed = cur.breakElapsedBase + (Date.now() - cur.breakStartedAt) / 1000;
    persistStopwatch({ ...cur, mode: 'break', breakStartedAt: Date.now(), breakElapsedBase: elapsed, breakRemainingBase: remaining + 300, breakPlanned: cur.breakPlanned + 5 });
  };
  const resumeStudy = () => {
    const cur = stopwatchRef.current;
    persistStopwatch({ ...cur, date: dateKey(new Date()), mode: 'study', focusedTodayBase: cur.focusedTodayBase + cur.sessionBase, sessionBase: 0, suggestionCycle: 0, studyStartedAt: Date.now(), breakStartedAt: null, breakElapsedBase: 0, breakRemainingBase: 0 });
  };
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

  const handleRefresh = async () => {
    if (refreshing) return;
    setRefreshing(true);
    await new Promise(r => setTimeout(r, 650));
    try { await reloadRecords(); setScheduleDirty(false); setMsg('Schedule refreshed.'); } catch (e: any) { setMsg(e.message || 'Could not refresh schedule.'); }
    setRefreshing(false);
  };

  const page = 'bg-[var(--surface)] text-[var(--ink)]';
  const card = 'bg-[var(--card)] border-[var(--line)] text-[var(--ink)]';
  const muted = 'text-[var(--muted)]';
  const inner = 'bg-[var(--inner)] border-[var(--line)]';
  const inputCls = 'w-full rounded-xl border border-[var(--line)] bg-[var(--card)] px-3 py-2.5 text-sm text-[var(--ink)] placeholder:text-[var(--muted)]';
  const labelCls = `text-xs font-semibold uppercase tracking-wide ${muted}`;
  const tabCls = (on: boolean) => on ? 'bg-[var(--accent)] text-[var(--accent-text)] border-[var(--accent)]' : 'bg-[var(--card)] text-[var(--ink)] border-[var(--line)]';
  const primary = 'rounded-xl bg-[var(--button-bg)] px-4 py-2.5 text-sm font-bold text-[var(--accent-text)] border border-[var(--button-bg)]';
  const secondary = 'rounded-xl border border-[var(--border-strong)] bg-[var(--card)] px-4 py-2.5 text-sm font-bold text-[var(--ink)]';

  const saveSettings = async (next: Settings, markDirty = false) => {
    setSettings(next); setCustomHours(next.availability);
    try {
      if (settingsId) await api('records.replace', { collection: 'planner_settings', id: settingsId, value: next });
      else { const r = await api('records.create', { collection: 'planner_settings', value: next, idempotency_key: `settings-${Date.now()}` }); setSettingsId(r.id); }
      setMsg('Saved.');
      if (markDirty) setScheduleDirty(true);
    } catch (e: any) { setMsg(e.message || 'Could not save.'); }
  };

  const startNewForm = () => {
    setEditingId(null);
    setForm({ name: '', mode: 'exam', prompt: '', difficulty: 'Moderate', date: '', topics: '' });
    setFlashcardsEnabled(false); setQuizzesEnabled(false);
    setMaterials([]); setNewLinkUrl(''); setNewFileName(''); setNewNoteText('');
    setShowForm(true);
  };
  const startEdit = (s: Rec) => {
    const v = s.value as Subject;
    setForm({ name: v.name, mode: isGeneral(v) ? 'general' : 'exam', prompt: legacyPrompt(v), difficulty: v.difficulty || 'Moderate', date: effectiveEndDate(v), topics: effectiveTopics(v).join(', ') });
    setEditingId(s.id); setShowForm(true);
    setFlashcardsEnabled(!!v.flashcardsEnabled); setQuizzesEnabled(!!v.quizzesEnabled);
    setMaterials(legacyToMaterials(v)); setNewLinkUrl(''); setNewFileName(''); setNewNoteText('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const savePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) { setMsg('Enter a plan name.'); return; }
    if (!form.prompt.trim()) { setMsg('Describe what you want your schedule to do — the prompt is required.'); return; }
    const prompt = form.prompt.trim();
    const topics = parseTopicsInput(form.topics);
    const derived = topics.length ? topics : ['Topic 1'];
    const skills = derived.map(name => makeSkill(name));
    const isGen = form.mode === 'general';
    const payload: Subject = {
      name: form.name.trim(), difficulty: form.difficulty, examDate: isGen ? '' : form.date,
      examType: '', topics: derived.join(', '), progress: 0,
      mode: isGen ? 'general' : 'exam', targetDate: isGen ? form.date : '',
      skills,
      materials, prompt, derivedTopics: derived, understood: `Plan: ${form.name.trim()} — ${derived.join(', ')}`,
      flashcardsEnabled, quizzesEnabled,
      practiceProblems: editingId ? (subjects.find(s => s.id === editingId)?.value as Subject)?.practiceProblems || [] : [],
    };
    setBusy(true);
    try {
      await saveSettings({ ...settings, availability: customHours }, false);
      if (editingId) await api('records.replace', { collection: 'subjects', id: editingId, value: payload });
      else await api('records.create', { collection: 'subjects', value: payload, idempotency_key: `subject-${Date.now()}-${form.name}` });
      await reloadRecords(); setShowForm(false); setEditingId(null);
      setView('today');
      if (autoRef.current) setScheduleDirty(false); else { setScheduleDirty(true); setMsg('Plan saved. Refresh Schedule to update your plan.'); }
    } catch (err: any) { setMsg(err.message); }
    setBusy(false);
  };
  const deleteSubject = async (id: string) => {
    try { await api('records.delete', { collection: 'subjects', id }); await reloadRecords(); setConfirmDelete(null); setMsg('Plan deleted.'); } catch (e: any) { setMsg(e.message); }
  };
  const toggleBlock = async (b: Block) => {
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
  };
  const toggleFeature = async (subject: Rec, field: 'flashcardsEnabled' | 'quizzesEnabled') => {
    const v = subject.value as Subject;
    const next = { ...v, [field]: !v[field] };
    try { await api('records.replace', { collection: 'subjects', id: subject.id, value: next }); await reloadRecords(); } catch (e: any) { setMsg(e.message); }
  };
  const saveVideoLink = async () => {
    if (!addVideo) return;
    if (!isValidUrl(addVideoUrl) || !isValidYouTubeWatchUrl(addVideoUrl)) { setMsg('Paste a real YouTube watch URL like https://www.youtube.com/watch?v=… or https://youtu.be/… — channel or search links do not work.'); return; }
    const subj = subjects.find(s => s.id === addVideo.subjectId); if (!subj) return;
    const v = subj.value as Subject;
    const mats = legacyToMaterials(v);
    if (mats.some(m => m.kind === 'link' && m.text.trim() === addVideoUrl.trim())) { setAddVideo(null); setAddVideoUrl(''); return; }
    const nextMats = [...mats, { id: uid(), kind: 'link' as const, text: addVideoUrl.trim(), topic: addVideo.topic }];
    try { await api('records.replace', { collection: 'subjects', id: subj.id, value: { ...v, materials: nextMats } }); await reloadRecords(); setAddVideo(null); setAddVideoUrl(''); setMsg('Video link saved for that topic.'); setScheduleDirty(true); } catch (e: any) { setMsg(e.message); }
  };
  const addChannel = (name: string) => {
    const n = name.trim(); if (!n) return;
    if (settings.channels.some(c => c.toLowerCase() === n.toLowerCase())) { setMsg('That channel is already in your list.'); return; }
    saveSettings({ ...settings, channels: [...settings.channels, n] }, true); setNewChannel('');
  };
  const removeChannel = (name: string) => { saveSettings({ ...settings, channels: settings.channels.filter(c => c !== name) }, true); };
  const addDraftChannel = (name: string) => {
    const n = name.trim(); if (!n) return;
    if (draftChannels.some(c => c.toLowerCase() === n.toLowerCase())) { setMsg('That channel is already in your list.'); return; }
    setDraftChannels([...draftChannels, n]); setNewChannel('');
  };
  const removeDraftChannel = (name: string) => { setDraftChannels(draftChannels.filter(c => c !== name)); };
  const openChannels = () => { setDraftChannels([...settings.channels]); setNewChannel(''); setShowChannels(true); };
  const saveChannelsPanel = async () => { await saveSettings({ ...settings, channels: draftChannels }, true); setShowChannels(false); setChannelsToast('Channels saved'); };
  const cancelChannelsPanel = () => { setDraftChannels([...settings.channels]); setNewChannel(''); setShowChannels(false); };

  const openEditPlan = () => { setView('plans'); startNewForm(); };
  const openEditAvailability = () => { setCustomHours({ ...settings.availability }); setShowAvailability(true); };
  const saveAvailabilityPanel = async () => { await saveSettings({ ...settings, availability: customHours }, true); setAvailToast('Availability saved'); };
  const cancelAvailabilityPanel = () => { setCustomHours({ ...settings.availability }); setShowAvailability(false); };
  const openFlashcards = (topic: string) => {
    const cards = flashcardsFor(topic);
    setFlash({ topic, cards, index: 0, flipped: false });
  };
  const openQuiz = (topic: string) => {
    const qs = quizFor(topic);
    setQuiz({ topic, questions: qs, index: 0, selected: null, feedback: false, answers: [] });
  };
  const shuffleCards = () => {
    if (!flash) return;
    const mixed = [...flash.cards].reverse();
    setFlash({ ...flash, cards: mixed, index: 0, flipped: false });
  };
  const togglePracticeProblem = async (problemId: string, status: 'got' | 'stuck') => {
    const existing = practiceProgress.find(p => p.value?.problemId === problemId);
    try {
      if (existing && existing.value?.status === status) await api('records.delete', { collection: 'practice_progress', id: existing.id });
      else if (existing) await api('records.replace', { collection: 'practice_progress', id: existing.id, value: { problemId, status } });
      else await api('records.create', { collection: 'practice_progress', value: { problemId, status }, idempotency_key: `practice-${problemId}` });
      await reloadRecords();
      if (status === 'stuck') { const prob = allPracticeProblems.find(p => p.id === problemId); setMsg(`Marked as Still stuck — ${prob?.topic || 'that topic'} will get a review block tomorrow.`); }
    } catch (e: any) { setMsg(e.message || 'Could not save that practice mark.'); }
  };
  const addPracticeProblem = async (subjectId: string) => {
    const subj = subjects.find(s => s.id === subjectId); if (!subj) return;
    if (!newPracticePrompt.trim()) { setMsg('Enter a practice problem.'); return; }
    const v = subj.value as Subject;
    const next: PracticeProblem = { id: uid(), topic: newPracticeTopic.trim() || 'Topic 1', prompt: newPracticePrompt.trim(), answer: newPracticeAnswer.trim() };
    const list = [...(v.practiceProblems || []), next];
    try { await api('records.replace', { collection: 'subjects', id: subjectId, value: { ...v, practiceProblems: list } }); await reloadRecords(); setNewPracticePrompt(''); setNewPracticeAnswer(''); setNewPracticeTopic(''); setNewPracticeFor(null); setMsg('Practice problem added.'); } catch (e: any) { setMsg(e.message); }
  };
  const deletePracticeProblem = async (subjectId: string, problemId: string) => {
    const subj = subjects.find(s => s.id === subjectId); if (!subj) return;
    const v = subj.value as Subject;
    const list = (v.practiceProblems || []).filter(p => p.id !== problemId);
    try { await api('records.replace', { collection: 'subjects', id: subjectId, value: { ...v, practiceProblems: list } }); await reloadRecords(); } catch (e: any) { setMsg(e.message); }
  };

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

  const renderRefreshBar = () => <div className="mt-3 flex flex-wrap items-center gap-2">
    <button type="button" onClick={handleRefresh} disabled={refreshing} className={`${primary} flex items-center gap-2 disabled:opacity-60`}><RefreshCw size={16} className={refreshing ? 'animate-spin' : ''} />{refreshing ? 'Refreshing…' : 'Refresh Schedule'}</button>
    <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={autoRefresh} onChange={e => setAutoRefresh(e.target.checked)} className="h-4 w-4 accent-[#6d28d9]" /> Auto-refresh schedule when I add new resources</label>
  </div>;

  const renderChannels = (standalone = false) => {
    const list = standalone ? draftChannels : settings.channels;
    const handleAdd = (name: string) => { if (standalone) addDraftChannel(name); else addChannel(name); };
    const handleRemove = (name: string) => { if (standalone) removeDraftChannel(name); else removeChannel(name); };
    return <section id={standalone ? 'channels-panel' : undefined} className={`${card} rounded-2xl border p-4`}>
      <h3 className="font-bold">YouTube Channels You Like</h3>
      <p className={`mt-1 text-sm ${muted}`}>Preference only. Video blocks use your resources link — never a channel name alone.</p>
      <div className="mt-3 flex gap-2"><input value={newChannel} onChange={e => setNewChannel(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); handleAdd(newChannel); } }} placeholder="Add a channel you like" className={inputCls} /><button type="button" onClick={() => handleAdd(newChannel)} className={primary}>Add</button></div>
      <ul className="mt-3 space-y-2">{list.map(c => <li key={c} className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-sm ${inner}`}><span className="[overflow-wrap:anywhere]">{c}</span><button type="button" onClick={() => handleRemove(c)} aria-label={`Remove ${c}`}><X size={16} /></button></li>)}</ul>
      {!list.length && <p className={`mt-2 text-sm ${muted}`}>No channels yet.</p>}
      {standalone && <div className="mt-4 flex gap-2"><button type="button" onClick={saveChannelsPanel} className={`${primary} flex-1`}>Save Changes</button><button type="button" onClick={cancelChannelsPanel} className={secondary}>Cancel</button></div>}
    </section>;
  };

  const renderMaterialsInput = () => <section className={`${card} rounded-2xl border p-4`}>
    <h3 className="font-bold">Add Your Materials</h3>
    <p className={`mt-1 text-sm ${muted}`}>Add links, file names, or pasted text. Video suggestions come only from what you add here.</p>
    <p className={`mt-2 text-sm ${muted}`}>File uploads aren&apos;t available yet - paste a link to your file, type its name, or paste the text from it.</p>
    <div className="mt-4 space-y-4">
      <div>
        <label className={labelCls} htmlFor="material-link">Paste a link to your file</label>
        <div className="mt-1 flex gap-2"><input id="material-link" type="text" value={newLinkUrl} onChange={e => setNewLinkUrl(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); if (!isValidUrl(newLinkUrl)) { setMsg('Paste a full URL starting with https://'); return; } if (isYouTubeLike(newLinkUrl) && !isValidYouTubeWatchUrl(newLinkUrl)) { setMsg('That YouTube link looks invalid. Paste a watch URL like https://www.youtube.com/watch?v=… or https://youtu.be/…'); return; } setMaterials([...materials, { id: uid(), kind: 'link', text: newLinkUrl.trim() }]); setNewLinkUrl(''); } }} placeholder="Paste a Drive / Docs / Slides / YouTube / website link..." className={inputCls} /><button type="button" onClick={() => { if (!isValidUrl(newLinkUrl)) { setMsg('Paste a full URL starting with https://'); return; } if (isYouTubeLike(newLinkUrl) && !isValidYouTubeWatchUrl(newLinkUrl)) { setMsg('That YouTube link looks invalid. Paste a watch URL like https://www.youtube.com/watch?v=… or https://youtu.be/…'); return; } setMaterials([...materials, { id: uid(), kind: 'link', text: newLinkUrl.trim() }]); setNewLinkUrl(''); }} className={secondary}>Add</button></div>
        {isYouTubeLike(newLinkUrl) && !isValidYouTubeWatchUrl(newLinkUrl) && newLinkUrl.trim() && <p className="mt-1 text-xs font-semibold text-red-700">Invalid video link — paste a youtube.com/watch?v=… or youtu.be/… URL.</p>}
      </div>
      <div>
        <label className={labelCls} htmlFor="material-file-name">File name (if you have a file on your device)</label>
        <div className="mt-1 flex gap-2"><input id="material-file-name" type="text" value={newFileName} onChange={e => setNewFileName(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); if (!newFileName.trim()) { setMsg('Enter a file name.'); return; } setMaterials([...materials, { id: uid(), kind: 'file', text: newFileName.trim() }]); setNewFileName(''); } }} placeholder="e.g. Topic 1 notes.pdf" className={inputCls} /><button type="button" onClick={() => { if (!newFileName.trim()) { setMsg('Enter a file name.'); return; } setMaterials([...materials, { id: uid(), kind: 'file', text: newFileName.trim() }]); setNewFileName(''); }} className={secondary}>Add</button></div>
      </div>
      <div>
        <label className={labelCls} htmlFor="material-note">Paste notes, assignments, or text from your file...</label>
        <textarea id="material-note" value={newNoteText} onChange={e => setNewNoteText(e.target.value)} rows={6} placeholder="Copy and paste text from your file here..." className={`${inputCls} mt-1`} />
        <button type="button" onClick={() => { if (!newNoteText.trim()) { setMsg('Enter a note first.'); return; } setMaterials([...materials, { id: uid(), kind: 'note', text: newNoteText.trim() }]); setNewNoteText(''); }} className={`${secondary} mt-2`}>Add</button>
      </div>
    </div>
    {materials.length > 0 && <ul className="mt-4 space-y-2">{materials.map(m => <li key={m.id} className={`flex items-start justify-between gap-2 rounded-xl border px-3 py-2 text-sm ${inner}`}>
      {m.kind === 'link' ? <a href={m.text} target="_blank" rel="noopener" className="min-w-0 [overflow-wrap:anywhere] font-semibold underline"><Link2 size={14} className="mr-1 inline" />{m.text}</a> : m.kind === 'file' ? <span className="min-w-0 [overflow-wrap:anywhere]"><FileText size={15} className="mr-1 inline" />{m.text}</span> : <span className="min-w-0 whitespace-pre-wrap [overflow-wrap:anywhere]">{m.text}</span>}
      <button type="button" onClick={() => setMaterials(materials.filter(x => x.id !== m.id))} aria-label={`Remove ${m.text.slice(0, 40)}`} className="shrink-0"><X size={16} /></button>
    </li>)}</ul>}
    {materials.length === 0 && <p className={`mt-3 text-sm ${muted}`}>No materials yet.</p>}
  </section>;

  const renderAvailability = () => <section className={`${card} rounded-2xl border p-4`}>
    <h3 className="font-bold">Availability</h3>
    <p className={`mt-1 text-sm ${muted}`}>How many hours can you study each day?</p>
    {renderRecommendedRow(customHours)}
    <div className="mt-3 space-y-2">{DAYS.map(d => <div key={d} className="flex flex-wrap items-center justify-between gap-2"><span className="text-sm font-semibold">{d}</span><div className="flex items-center gap-3"><label className="flex items-center gap-1.5 text-sm"><input type="checkbox" checked={(customHours[d] ?? 0) === 0} onChange={e => setCustomHours({ ...customHours, [d]: e.target.checked ? 0 : 2 })} className="h-4 w-4 accent-[#6d28d9]" /> Rest</label><input aria-label={`${d} hours`} type="number" min="0" max="12" step="0.5" value={customHours[d] ?? 0} onChange={e => setCustomHours({ ...customHours, [d]: Number(e.target.value) })} className={`${inputCls} !w-20 !py-1.5`} /></div></div>)}</div>
    <div className="mt-4 flex gap-2"><button type="button" onClick={saveAvailabilityPanel} className={`${primary} flex-1`}>Save Changes</button><button type="button" onClick={cancelAvailabilityPanel} className={secondary}>Cancel</button></div>
    <div className="mt-4 border-t pt-3" style={{ borderColor: 'var(--line)' }}>
      <button type="button" onClick={() => setShowOverride(!showOverride)} className="text-sm font-bold" aria-expanded={showOverride}>{showOverride ? 'Hide date override' : 'Override a specific date'}</button>
      {showOverride && <div className="mt-3 flex flex-wrap gap-2"><input type="date" value={overrideDate} onChange={e => setOverrideDate(e.target.value)} className={`${inputCls} min-w-0 flex-1 basis-32`} /><input type="number" min="0" max="12" step="0.5" value={overrideHours} onChange={e => setOverrideHours(Number(e.target.value))} className={`${inputCls} !w-20`} /><button type="button" onClick={() => { if (!overrideDate) { setMsg('Pick a date to override.'); return; } saveSettings({ ...settings, overrides: [...settings.overrides.filter(o => o.date !== overrideDate), { date: overrideDate, hours: overrideHours }] }, true); }} className={primary}>Add override</button></div>}
      {settings.overrides.map(o => <p key={o.date} className="mt-2 flex justify-between text-sm">{o.date} — {o.hours} hrs <button type="button" onClick={() => saveSettings({ ...settings, overrides: settings.overrides.filter(x => x.date !== o.date) }, true)} className="font-bold">Remove</button></p>)}
    </div>
  </section>;

  const renderPracticeProblems = (problems: PracticeProblem[], subjectId?: string) => {
    const list = [...problems];
    const gotCount = problems.filter(p => practiceProgress.some(x => x.value?.problemId === p.id && x.value?.status === 'got')).length;
    const stuckCount = problems.filter(p => practiceProgress.some(x => x.value?.problemId === p.id && x.value?.status === 'stuck')).length;
    return <div className="mt-3 space-y-3">
      <p className={`text-sm ${muted}`}>Try without help first, then check answers. {gotCount} marked “I got it” • {stuckCount} marked “Still stuck”.</p>
      {stuckTopicLabels.length > 0 && <p className="rounded-xl border border-amber-500 bg-amber-50 p-3 text-sm font-semibold text-amber-900">Flagged for review tomorrow: {stuckTopicLabels.join(', ')}</p>}
      {!list.length && <p className={`text-sm ${muted}`}>No practice problems yet. Add your own below.</p>}
      <ol className="space-y-2">{list.map((p, idx) => {
        const status = practiceProgress.find(x => x.value?.problemId === p.id)?.value?.status;
        const shown = shownAnswers.has(p.id);
        return <li key={p.id} className={`rounded-xl border p-3 text-sm ${inner}`}>
          <div className="flex flex-wrap items-start justify-between gap-2"><span className="font-bold [overflow-wrap:anywhere]">{idx + 1}. {p.prompt}</span><span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold ${inner}`}>{p.topic}</span></div>
          {shown ? <p className="mt-2 rounded-lg bg-white p-2 font-bold [overflow-wrap:anywhere]">Answer: {p.answer || 'No answer added yet.'}</p> : <p className={`mt-2 text-xs ${muted}`}>Answer hidden — try it first.</p>}
          {shownExplanations.has(p.id) && <p className="mt-2 rounded-lg bg-white p-3 text-sm [overflow-wrap:anywhere]">Work through it step by step, then check: {p.answer || 'no answer added yet.'}</p>}
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" onClick={() => { const next = new Set(shownAnswers); if (shown) next.delete(p.id); else next.add(p.id); setShownAnswers(next); }} className={secondary}>{shown ? 'Hide Answer' : 'Show Answer'}</button>
            <button type="button" onClick={() => togglePracticeProblem(p.id, 'got')} aria-pressed={status === 'got'} className={`rounded-xl border px-3 py-2 text-sm font-bold ${status === 'got' ? 'border-emerald-600 bg-emerald-600 text-white' : secondary}`}>{status === 'got' ? '✓ I got it' : 'I got it'}</button>
            <button type="button" onClick={() => togglePracticeProblem(p.id, 'stuck')} aria-pressed={status === 'stuck'} className={`rounded-xl border px-3 py-2 text-sm font-bold ${status === 'stuck' ? 'border-amber-600 bg-amber-600 text-white' : secondary}`}>{status === 'stuck' ? '✓ Still stuck' : 'Still stuck'}</button>
            <button type="button" onClick={() => { const next = new Set(shownExplanations); if (next.has(p.id)) next.delete(p.id); else next.add(p.id); setShownExplanations(next); }} className={secondary}>{shownExplanations.has(p.id) ? 'Hide explanation' : 'Explain this'}</button>
            {subjectId && <button type="button" onClick={() => deletePracticeProblem(subjectId, p.id)} className={secondary}>Delete</button>}
          </div>
        </li>;
      })}</ol>
    </div>;
  };

  const renderPlanForm = () => <form onSubmit={savePlan} className="mt-4 grid gap-4">
    <div className={`${card} grid gap-3 rounded-2xl border p-4`}>
      <h3 className="font-bold">{editingId ? 'Edit plan' : 'Add plan'}</h3>
      <div><label className={labelCls} htmlFor="plan-name">Plan name</label><input id="plan-name" required value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="Your subject" className={inputCls} /></div>
      <div>
        <label className={labelCls} htmlFor="plan-prompt">What do you want your schedule to do?</label>
        <textarea id="plan-prompt" required value={form.prompt} onChange={e => setForm({ ...form, prompt: e.target.value })} placeholder="I want to review Topic 1 and Topic 2 before my assessment. I get stuck on Topic 3." rows={6} className={`${inputCls} mt-1`} />
        <p className={`mt-1 text-sm ${muted}`}>Just describe it in your own words - what you need to learn, what you&apos;re struggling with, when you need it by, and anything else.</p>
        <div className="mt-2 flex flex-wrap gap-2">{PROMPT_EXAMPLES.map((ex, i) => <button key={i} type="button" onClick={() => setForm({ ...form, prompt: ex })} className={secondary}>Use example {i + 1}</button>)}</div>
      </div>
      <div><label className={labelCls} htmlFor="plan-topics">Topics (comma-separated)</label><input id="plan-topics" value={form.topics} onChange={e => setForm({ ...form, topics: e.target.value })} placeholder="Topic 1, Topic 2, Topic 3" className={inputCls} /><p className={`mt-1 text-xs ${muted}`}>Only topics you type here are used. Nothing is guessed from your prompt.</p></div>
      <div><label className={labelCls} htmlFor="plan-mode">Mode</label><select id="plan-mode" value={form.mode} onChange={e => setForm({ ...form, mode: e.target.value as 'exam' | 'general' })} className={inputCls}><option value="exam">Exam</option><option value="general">General</option></select></div>
      <div><label className={labelCls} htmlFor="plan-date">{form.mode === 'general' ? 'Target date (optional)' : 'Exam date (optional)'}</label><input id="plan-date" type="date" value={form.date} onChange={e => setForm({ ...form, date: e.target.value })} className={inputCls} /><p className={`mt-1 text-xs ${muted}`}>Optional — leave empty if you do not have a date yet.</p></div>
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
      <p className={`mt-2 text-sm ${muted}`}>Flashcards and quizzes are built from the topics you type above.</p>
    </div>
    <div className="flex gap-2"><button disabled={busy} className={`${primary} flex-1`}>{editingId ? 'Save changes' : 'Add Plan'}</button>{hasPlans && <button type="button" onClick={() => setShowForm(false)} className={secondary}>Cancel</button>}</div>
  </form>;

  const renderFlashcardsPanel = () => {
    const dayLabelF = addDays(new Date(), activeDay).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    const dayBlocksF = dayBlocks.filter((b) => b.day === activeDay);
    const countsF = new Map<string, number>();
    dayBlocksF.forEach((b) => countsF.set(b.topic, (countsF.get(b.topic) || 0) + 1));
    let weekTopicF = dayBlocksF[0]?.topic || '';
    let bestF = -1;
    countsF.forEach((c, t) => { if (c > bestF) { bestF = c; weekTopicF = t; } });
    if (!leftOpen) {
      return <aside aria-label="Flashcards collapsed" className={`${card} w-[48px] self-start rounded-2xl border p-1`} style={{ position: 'sticky', top: 'var(--safe-area-inset-top)', height: 'calc(100vh - var(--safe-area-inset-top))', overflowY: 'auto' }}>
        <button type="button" onClick={() => setLeftOpen(true)} aria-expanded={false} aria-label="Open Flashcards panel" className="flex min-h-[320px] w-full flex-col items-center justify-start gap-2 rounded-xl px-1 py-3 text-sm font-bold hover:bg-[#6d28d9]/10">
          <span aria-hidden="true">◀</span>
          <span style={{ writingMode: 'vertical-rl' }}>Flashcards</span>
          <span className={`text-[11px] font-semibold ${muted}`} style={{ writingMode: 'vertical-rl' }}>Click to open</span>
        </button>
      </aside>;
    }
    const deck = sidebarDeck.length ? sidebarDeck : (weekTopicF ? flashcardsFor(weekTopicF) : []);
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
        {!deck.length && <p className={`mt-3 text-sm ${muted}`}>No flashcards for {dayLabelF}</p>}
        {!!deck.length && <>
          <p className={`mt-1 text-sm ${muted}`}>Card {deck.length ? idx + 1 : 0} of {deck.length}</p>
          {current && <button type="button" onClick={() => setSidebarFlipped(!sidebarFlipped)} className={`mt-2 min-h-[160px] w-full rounded-2xl border p-4 text-center text-base font-bold [overflow-wrap:anywhere] ${inner}`}>{sidebarFlipped ? current.back : current.front}<span className={`mt-3 block text-xs font-normal ${muted}`}>{sidebarFlipped ? 'Answer — tap to see question' : 'Question — tap to flip'}</span></button>}
          <div className="mt-2 flex gap-2"><button type="button" onClick={() => { setSidebarFlipped(false); setSidebarFlashIndex((i) => deck.length ? (i - 1 + deck.length) % deck.length : 0); }} className={`${secondary} min-h-[44px] flex-1 !px-2`}>Previous</button><button type="button" onClick={() => setSidebarFlipped(!sidebarFlipped)} className={`${secondary} min-h-[44px] flex-1 !px-2`}>Flip</button><button type="button" onClick={advance} className={`${secondary} min-h-[44px] flex-1 !px-2`}>Next</button></div>
          <div className="mt-2 flex gap-2"><button type="button" onClick={() => { const mixed = [...deck].reverse(); setSidebarDeck(mixed); setSidebarFlashIndex(0); setSidebarFlipped(false); }} className={`${secondary} min-h-[44px] flex-1`}><Shuffle size={15} className="mr-1 inline" /> Shuffle</button></div>
        </>}
      </div>
    </aside>;
  };
  const renderQuizzesPanel = () => {
    const dayLabelQ = addDays(new Date(), activeDay).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    const dayBlocksQ = dayBlocks.filter((b) => b.day === activeDay);
    const countsQ = new Map<string, number>();
    dayBlocksQ.forEach((b) => countsQ.set(b.topic, (countsQ.get(b.topic) || 0) + 1));
    let weekTopicQ = dayBlocksQ[0]?.topic || '';
    let bestQ = -1;
    countsQ.forEach((c, t) => { if (c > bestQ) { bestQ = c; weekTopicQ = t; } });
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
        <p className={`mt-1 text-sm ${muted}`}>Skipping a quiz does not block progress. Quizzes only add extra review if you take them.</p>
        {!quizItems.length && <p className={`mt-3 text-sm ${muted}`}>No quiz for {dayLabelQ}</p>}
        {!!quizItems.length && <div className={`mt-3 flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-sm ${inner}`}><span className="min-w-0 [overflow-wrap:anywhere]">{weekTopicQ} • {quizItems.length} questions</span><button type="button" onClick={() => openQuiz(weekTopicQ)} className={`${primary} min-h-[44px] shrink-0 !px-3`}>Start</button></div>}
      </div>
    </aside>;
  };

  return <div data-safe-area-inset-root style={{ boxSizing: 'border-box', paddingTop: 'var(--safe-area-inset-top)', colorScheme: dark ? 'dark' : 'light', '--surface': theme.bg, '--bg': theme.bg, '--card': theme.card, '--card-bg': theme.card, '--ink': theme.text, '--text': theme.text, '--muted': theme.mutedText, '--text-muted': theme.mutedText, '--line': theme.line, '--border': theme.line, '--inner': theme.inner, '--accent': theme.accent, '--accent-soft': theme.accentSoft, '--accent-text': theme.accentText, '--link': theme.linkText, '--link-text': theme.linkText, '--text-on-accent': theme.accentText, '--on-accent-soft': theme.text, '--accent-dark': theme.accentDark, '--accent-light': theme.accentLight, '--button-bg': theme.buttonBg, '--border-strong': theme.borderStrong } as React.CSSProperties} className={`min-h-screen ${page}`}>
    {hasPlans && <div data-safe-area-sticky-top style={{ top: 'var(--safe-area-inset-top)' }} className="sticky z-40 w-full border-b border-[var(--line)] bg-[var(--card)]">
      <div className="mx-auto w-full max-w-[1440px] px-3 py-2 sm:px-4">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-sm">
          <span className="font-bold">Progress</span>
          <span className="hours-number font-semibold [overflow-wrap:anywhere]" style={{ color: 'var(--link-text)' }}>{progressHoursDone.toFixed(1)}h done / {progressTotalHoursLabel} total</span>
          <span className="hours-number font-bold" style={{ color: 'var(--link-text)' }}>{progressPct}% complete</span>
        </div>
        <div role="progressbar" aria-valuenow={progressPct} aria-valuemin={0} aria-valuemax={100} aria-label={`Study progress: ${progressPct}% complete, ${progressHoursDone.toFixed(1)} hours done out of ${progressTotalHoursLabel} total`} className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-[var(--inner)]">
          <div className="h-full rounded-full bg-[var(--button-bg)] transition-all duration-300" style={{ width: `${progressPct}%` }} />
        </div>
      </div>
    </div>}
    <div className={view === 'today' && hasPlans ? 'mx-auto w-full max-w-[1440px] px-3 pb-16 sm:px-4' : 'mx-auto max-w-[800px] px-4 pb-16 sm:px-6'}>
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

      {hasPlans && <nav aria-label="Main navigation" className="flex gap-2">
        <button onClick={() => setView('plans')} className={`rounded-full border px-4 py-2 text-sm font-bold ${tabCls(view === 'plans')}`}>My Plans</button>
        <button onClick={() => setView('today')} className={`rounded-full border px-4 py-2 text-sm font-bold ${tabCls(view === 'today')}`}>Today&apos;s Plan</button>
      </nav>}

      {msg && <div className={`mt-4 flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-sm ${card}`}><span className="[overflow-wrap:anywhere]">{msg}</span><button onClick={() => setMsg('')} aria-label="Dismiss message"><X size={16} /></button></div>}
      {availToast && <div className="mt-4 rounded-xl border border-emerald-600 bg-emerald-50 px-3 py-2.5 text-sm font-bold text-emerald-900">{availToast}</div>}
      {channelsToast && <div className="mt-4 rounded-xl border border-emerald-600 bg-emerald-50 px-3 py-2.5 text-sm font-bold text-emerald-900">{channelsToast}</div>}
      {loadError && <p className={`mt-4 rounded-xl p-3 text-sm ${dark ? 'bg-[#2a2a2a] text-[#EDEDED]' : 'bg-amber-50 text-amber-900'}`}>{loadError}</p>}
      {loading && <p className={`mt-4 text-sm ${muted}`}>Loading your saved plan…</p>}

      {!hasPlans && !loading && <main>
        <p className={`mt-2 text-sm ${muted}`}>Create your first plan to get started.</p>
        {renderPlanForm()}
      </main>}

      {hasPlans && view === 'plans' && <main>
        <div className="mt-6 flex items-center justify-between gap-3">
          <h2 className="text-lg font-bold">My Plans</h2>
        </div>
        {showForm && renderPlanForm()}
        {showAvailability && <div className="mt-4">{renderAvailability()}</div>}
        {showChannels && <div className="mt-4">{renderChannels(true)}</div>}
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
            const prog = subjBlocks.length ? roundNum(subjDone / subjBlocks.length * 100) : masteryPct(v);
            const endDateStr = effectiveEndDate(v); const d = daysUntil(endDateStr);
            const topics = effectiveTopics(v);
            const promptText = legacyPrompt(v);
            const firstLine = promptText.split('\n')[0] || promptText;
            const promptTruncated = firstLine.length > 140;
            const promptShown = expandedPromptId === s.id ? promptText : (promptTruncated ? `${firstLine.slice(0, 140)}…` : firstLine);
            const dateLabel = gen ? (endDateStr ? `Target: ${endDateStr}` : 'No deadline') : (endDateStr ? (d == null ? `Exam: ${endDateStr}` : d < 0 ? `Exam: ${endDateStr}` : d === 0 ? 'Exam today' : `Exam in ${d} days (${endDateStr})`) : 'No exam date');
            const expanded = expandedId === s.id;
            const savedMaterials = legacyToMaterials(v);
            const probs = v.practiceProblems || [];
            return <article key={s.id} className={`${card} rounded-2xl border p-4`}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0"><h3 className="font-bold [overflow-wrap:anywhere]">{v.name}</h3><p className={`mt-0.5 text-sm ${muted}`}>{gen ? 'General' : 'Exam'} • {dateLabel}</p></div>
              </div>
              <p className="mt-2 text-sm [overflow-wrap:anywhere]">{promptShown}</p>
              {promptTruncated && <button type="button" onClick={() => setExpandedPromptId(expandedPromptId === s.id ? null : s.id)} className="mt-1 text-xs font-bold underline" style={{ color: 'var(--link-text)' }}>{expandedPromptId === s.id ? 'Show less' : 'Show more'}</button>}
              <div className="mt-3"><div className="flex justify-between text-xs font-bold"><span>Progress</span><span>{prog}%</span></div><div className={`mt-1 h-2 overflow-hidden rounded-full ${dark ? 'bg-[#3a3a3a]' : 'bg-[#e7e6f2]'}`}><div className="h-full bg-[#6d28d9]" style={{ width: `${prog}%` }} /></div></div>
              {confirmDelete === s.id ? <div className="mt-3 flex flex-wrap items-center gap-2 text-sm"><span>Delete this plan?</span><button onClick={() => deleteSubject(s.id)} className="rounded-lg bg-[#b91c1c] px-3 py-1.5 font-bold text-white">Delete</button><button onClick={() => setConfirmDelete(null)} className={secondary}>Keep</button></div> :
                <div className="mt-3 flex flex-wrap gap-2"><button onClick={() => startEdit(s)} className={secondary}>Edit</button><button onClick={() => setConfirmDelete(s.id)} className={secondary}><Trash2 size={15} className="inline" /> Delete</button><button onClick={() => { setView('today'); }} className={primary}>View plan</button><button onClick={() => { setExpandedId(expanded ? null : s.id); }} className={secondary}>{expanded ? 'Hide details' : 'Details'}</button></div>}
              {expanded && <div className="mt-4 border-t pt-3" style={{ borderColor: 'var(--line)' }}>
                <h4 className="font-bold">What do you want your schedule to do?</h4>
                <p className="mt-2 whitespace-pre-wrap text-sm [overflow-wrap:anywhere]">{promptText}</p>
                <p className="mt-3 rounded-xl border p-3 text-sm [overflow-wrap:anywhere]" style={{ borderColor: 'var(--line)' }}>Plan: {v.name} — {topics.join(', ')}</p>
                {renderRefreshBar()}
                <div className="mt-4">
                  <h4 className="font-bold">Practice Problems</h4>
                  <p className={`mt-1 text-sm ${muted}`}>Only practice you add yourself shows here.</p>
                  {renderPracticeProblems(probs, s.id)}
                  {newPracticeFor === s.id ? <div className="mt-3 space-y-2 rounded-xl border p-3">
                    <input value={newPracticeTopic} onChange={e => setNewPracticeTopic(e.target.value)} placeholder="Topic (e.g. Topic 1)" className={inputCls} />
                    <input value={newPracticePrompt} onChange={e => setNewPracticePrompt(e.target.value)} placeholder="Practice problem" className={inputCls} />
                    <input value={newPracticeAnswer} onChange={e => setNewPracticeAnswer(e.target.value)} placeholder="Answer (optional)" className={inputCls} />
                    <div className="flex gap-2"><button type="button" onClick={() => addPracticeProblem(s.id)} className={primary}>Add problem</button><button type="button" onClick={() => setNewPracticeFor(null)} className={secondary}>Cancel</button></div>
                  </div> : <button type="button" onClick={() => { setNewPracticeFor(s.id); setNewPracticeTopic(topics[0] || 'Topic 1'); }} className={`${secondary} mt-3`}>Add a practice problem</button>}
                </div>
                <h4 className="mt-4 font-bold">Add Your Materials</h4>
                {savedMaterials.length === 0 && <p className={`mt-2 text-sm ${muted}`}>No materials added yet. Use Edit to add materials.</p>}
                {savedMaterials.length > 0 && <ul className="mt-2 space-y-2">{savedMaterials.map(m => <li key={m.id} className={`flex items-start justify-between gap-2 rounded-xl border px-3 py-2 text-sm ${inner}`}>
                  {m.kind === 'link' ? <a href={m.text} target="_blank" rel="noopener" className="min-w-0 [overflow-wrap:anywhere] font-semibold underline"><Link2 size={14} className="mr-1 inline" />{m.text}</a> : m.kind === 'file' ? <span className="min-w-0 [overflow-wrap:anywhere]"><FileText size={14} className="mr-1 inline" />{m.text}</span> : <span className="min-w-0 whitespace-pre-wrap [overflow-wrap:anywhere]">{m.text}</span>}
                </li>)}</ul>}
                <div className="mt-4 flex flex-wrap items-center gap-4">
                  <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={!!v.flashcardsEnabled} onChange={() => toggleFeature(s, 'flashcardsEnabled')} className="h-4 w-4 accent-[#6d28d9]" /> Include Flashcards</label>
                  <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={!!v.quizzesEnabled} onChange={() => toggleFeature(s, 'quizzesEnabled')} className="h-4 w-4 accent-[#6d28d9]" /> Include Mini-Quizzes</label>
                </div>
                {v.flashcardsEnabled && <div className="mt-4"><p className="font-bold">Flashcards</p><div className="mt-2 space-y-2">
                  {topics.map(t => { const cards = flashcardsFor(t); return <div key={t} className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-sm ${inner}`}><span className="[overflow-wrap:anywhere]">{t} • {cards.length} cards</span><button onClick={() => openFlashcards(t)} className={primary}>Practice</button></div>; })}
                </div></div>}
                {v.quizzesEnabled && <div className="mt-4"><p className="font-bold">Mini-Quizzes</p><div className="mt-2 space-y-2">
                  {topics.map(t => { const qs = quizFor(t); return <div key={t} className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-sm ${inner}`}><span className="[overflow-wrap:anywhere]">{t} • {qs.length} questions</span><button onClick={() => openQuiz(t)} className={primary}>Take quiz</button></div>; })}
                </div></div>}
                {!v.flashcardsEnabled && !v.quizzesEnabled && <p className={`mt-3 text-sm ${muted}`}>Turn on flashcards or mini-quizzes above to use them.</p>}
              </div>}
            </article>;
          })}
        </div>
        {!showForm && <div className="mt-6"><button type="button" onClick={openChannels} className={`${secondary} w-full`}>Edit YouTube Channels</button></div>}
        {!showForm && <div className="mt-6"><button onClick={openEditAvailability} className={`${secondary} w-full`}>Edit Availability</button></div>}
        {showAvailability && <div className="mt-6">{renderAvailability()}</div>}
        {showChannels && <div className="mt-6">{renderChannels(true)}</div>}
      </main>}

      {hasPlans && view === 'today' && <main className="mt-6">
        {subjects.length > 0 && <div className={`${card} mb-4 rounded-2xl border p-4`}><p className="font-bold [overflow-wrap:anywhere]">{subjects[0].value.name}</p><div className="mt-2 flex flex-wrap gap-2"><button onClick={openEditPlan} className={secondary}>Edit Plan</button><button onClick={openEditAvailability} className={secondary}>Edit Availability</button></div></div>}
        {showAvailability && <div className="mb-4">{renderAvailability()}</div>}
        {showChannels && <div className="mb-4">{renderChannels(true)}</div>}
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
              <label className="flex min-h-[44px] items-center gap-2 text-sm font-semibold">Custom <input aria-label="Custom break minutes" type="number" min="1" max="180" value={stopwatch.customBreak} onChange={e => { const v = maxNum(1, minNum(180, Number(e.target.value) || 1)); setStopwatch({ ...stopwatchRef.current, customBreak: v, breakPlanned: v }); }} className={`${inputCls} !w-20 !py-2`} /> min</label>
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
              {renderRecommendedRow(settings.availability)}
              <p className={`mt-1 text-sm ${muted}`}>{fmtDate(new Date())} – {fmtDate(addDays(new Date(), totalTimelineDays - 1))} • {dayDone} of {dayBlocks.length} blocks complete • All {totalTimelineDays} days, oldest first</p>
              {(() => { const totalDays = totalTimelineDays; const startD = new Date(); const endD = addDays(startD, totalDays - 1); const fmtMD = (d: Date) => d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }); const finalWeek = floorNum((totalDays - 1) / 7); const jumpTo = (id: string) => { const weekMatch = id.match(/schedule-(?:week|day)-(\d+)/); if (weekMatch) { const n = Number(weekMatch[1]); setActiveDay(id.startsWith('schedule-day-') ? n : n * 7); } if (collapsedWeeks.size) { setCollapsedWeeks(new Set()); window.setTimeout(() => { document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 80); } else { document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); } }; const allCollapsed = collapsedWeeks.size >= allWeekIndexes.length && allWeekIndexes.length > 0; return <div><div className="mt-2"><div className="flex items-center justify-between gap-2"><span className="shrink-0 text-sm font-bold">{fmtMD(startD)}</span><span className="shrink-0 text-sm font-bold">{fmtMD(endD)}</span></div></div><div className={`mt-3 flex flex-wrap items-center gap-2 rounded-xl border p-2 ${card}`}><span className="text-sm font-bold">Jump to:</span><button type="button" onClick={() => jumpTo('schedule-day-0')} className={secondary}>Today</button><button type="button" onClick={() => jumpTo('schedule-week-0')} className={secondary}>This Week</button><button type="button" onClick={() => jumpTo(`schedule-week-${finalWeek}`)} className={secondary}>Final Week</button><button type="button" onClick={() => jumpTo(`schedule-day-${totalDays - 1}`)} className={secondary}>{fmtMD(endD)}</button><button type="button" onClick={() => { if (allCollapsed) setCollapsedWeeks(new Set()); else setCollapsedWeeks(new Set(allWeekIndexes)); }} className={secondary}>{allCollapsed ? 'Show All Dates' : 'Collapse'}</button></div><p className="mt-2 font-bold">{fmtMD(startD)} - {fmtMD(endD)} • Day 1 of {totalDays}</p></div>; })()}
              {renderRefreshBar()}
              {scheduleDirty && <p className={`mt-2 text-sm ${muted}`}>Your schedule may be out of date. Use Refresh Schedule to update it.</p>}
              {flowBanner && <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-emerald-600 bg-emerald-50 px-3 py-2.5 text-sm font-bold text-emerald-900"><span className="[overflow-wrap:anywhere]">{flowBanner}</span><button onClick={() => setFlowBanner('')} aria-label="Dismiss flow message" className="shrink-0"><X size={16} /></button></div>}
              <div className="mt-4">
                <div className="space-y-3">
                  {dayBlocks.length === 0 && <div className={`${card} rounded-2xl border p-5`}><p className="font-bold">Rest day</p><p className={`mt-1 text-sm ${muted}`}>No study time is scheduled. Add hours in Availability to plan this day.</p></div>}
                  {dayBlocks.length > 0 && visibleBlocks.length === 0 && <div className={`${card} rounded-2xl border p-5`}><p className="font-bold">Weeks collapsed</p><p className={`mt-1 text-sm ${muted}`}>Use Show All Dates above to expand them again.</p></div>}
                  {Array.from({ length: ceilNum(totalTimelineDays / 7) }, (_, weekIdx) => {
                    const weekBlocks = visibleBlocks.filter(b => floorNum(b.day / 7) === weekIdx);
                    const weekStart = addDays(new Date(), weekIdx * 7);
                    const weekEnd = addDays(new Date(), minNum(totalTimelineDays - 1, weekIdx * 7 + 6));
                    const fmtW = (d: Date) => d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
                    const collapsed = collapsedWeeks.has(weekIdx);
                    const daysInWeek = Array.from({ length: 7 }, (_, i) => weekIdx * 7 + i).filter(d => d < totalTimelineDays);
                    return <section key={weekIdx} id={`schedule-week-${weekIdx}`} className={`${card} rounded-2xl border`}>
                      <button type="button" onClick={() => { const n = new Set(collapsedWeeks); if (n.has(weekIdx)) n.delete(weekIdx); else n.add(weekIdx); setCollapsedWeeks(n); }} aria-expanded={!collapsed} className="flex w-full flex-wrap items-center justify-between gap-2 px-4 py-3 text-left">
                        <span className="font-extrabold">Week {weekIdx + 1} • {fmtW(weekStart)} – {fmtW(weekEnd)}</span>
                        <span className="text-sm font-bold">{weekBlocks.filter(b => doneIds.has(b.id)).length} / {weekBlocks.length} done • {collapsed ? '▼' : '▲'}</span>
                      </button>
                      {!collapsed && <div className="space-y-4 border-t px-4 py-3" style={{ borderColor: 'var(--line)' }}>
                        {daysInWeek.map(dayIdx => {
                          const blocksForDay = weekBlocks.filter(b => b.day === dayIdx);
                          const dDate = addDays(new Date(), dayIdx);
                          return <div key={dayIdx} id={`schedule-day-${dayIdx}`} data-day-header data-day-index={dayIdx}>
                            <div className="flex flex-wrap items-baseline justify-between gap-2"><h3 className="font-bold">{dayIdx === 0 ? 'Today' : dayIdx === 1 ? 'Tomorrow' : fmtDate(dDate)} <span className={`text-sm font-normal ${muted}`}>Day {dayIdx + 1}</span></h3><button type="button" onClick={() => setActiveDay(dayIdx)} className={`${secondary} !px-2 !py-1 text-xs`}>Show in side panels</button></div>
                            {!blocksForDay.length && <p className={`mt-1 text-sm ${muted}`}>Rest day — no blocks scheduled.</p>}
                            <ul className="mt-2 space-y-2">{blocksForDay.map(b => {
                              const done = doneIds.has(b.id);
                              return <li key={b.id} id={`block-${b.id}`} className={`rounded-xl border p-3 text-sm ${inner} ${done ? 'opacity-70' : ''}`}>
                                <div className="flex flex-wrap items-start justify-between gap-2">
                                  <span className="min-w-0"><span className="font-bold [overflow-wrap:anywhere]">{b.activity}</span><span className={`mt-0.5 block text-xs ${muted}`}>{b.subject} • {fmtMin(b.start)} • {b.duration} min • {b.type} • {b.topic}</span></span>
                                  <button type="button" onClick={() => toggleBlock(b)} aria-pressed={done} className={`flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold ${done ? 'border-emerald-600 bg-emerald-600 text-white' : secondary}`}>{done && <Check size={14} />} {done ? 'Done' : 'Mark done'}</button>
                                </div>
                                {b.type === 'Video' && b.hasVideo && <div className="mt-2 flex flex-wrap gap-2"><button type="button" onClick={() => openVideo(b)} className={primary}><Play size={14} className="mr-1 inline" /> Watch Video</button><a href={b.videoExternalUrl} target="_blank" rel="noopener" className="text-xs font-bold underline">Open on YouTube</a></div>}
                                {b.type === 'Video' && !b.hasVideo && <div className="mt-2"><p className={`text-sm ${muted}`}>No video for this topic yet. Add a video link in Resources.</p><button type="button" onClick={() => { setAddVideo({ subjectId: b.subjectId, topic: b.topic }); setAddVideoUrl(''); }} className={`${secondary} mt-1`}>Add video link</button>{addVideo && addVideo.subjectId === b.subjectId && addVideo.topic === b.topic && <div className="mt-2 flex gap-2"><input value={addVideoUrl} onChange={e => setAddVideoUrl(e.target.value)} placeholder="https://www.youtube.com/watch?v=…" className={inputCls} /><button type="button" onClick={saveVideoLink} className={primary}>Save</button></div>}</div>}
                                {b.type === 'Practice' && <div className="mt-2"><p className={`text-sm ${muted}`}>Try practice problems for {b.topic} from your own materials, then check your answers.</p><button type="button" onClick={() => startStudyFor(b)} className={`${secondary} mt-1`}>Start stopwatch for this block</button></div>}
                                {b.type === 'Review' && <div className="mt-2"><p className={`text-sm ${muted}`}>Review your notes for {b.topic}. Write down one example in your own words.</p></div>}
                              </li>;
                            })}</ul>
                          </div>;
                        })}
                      </div>}
                    </section>;
                  })}
                </div>
              </div>
              {subjects.length > 0 && <section className="mt-6"><h3 className="font-bold">Practice Problems — Your Own</h3>{subjects.map(s => <div key={s.id} className="mt-3"><h4 className="font-bold [overflow-wrap:anywhere]">{(s.value as Subject).name}</h4>{renderPracticeProblems((s.value as Subject).practiceProblems || [], s.id)}</div>)}</section>}
            </div>
            {renderQuizzesPanel()}
          </div>
        </div>
      </main>}

      {selectedVideo && <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 pt-[max(1rem,var(--safe-area-inset-top))] pb-6" role="region" aria-label="Video player">
        <div className="min-h-full flex items-center justify-center px-3">
          <div className={`${card} w-full max-w-[720px] rounded-2xl border p-4`}>
            <div className="flex items-start justify-between gap-2"><h3 className="font-bold [overflow-wrap:anywhere]">{selectedVideo.title}</h3><button onClick={() => setSelectedVideo(null)} aria-label="Close video"><X size={18} /></button></div>
            <p className={`mt-1 text-sm ${muted}`}>{selectedVideo.channel}</p>
            {selectedVideo.videoId ? <div className="mt-3 aspect-video w-full overflow-hidden rounded-xl bg-black"><iframe title={selectedVideo.title} src={selectedVideo.embedUrl} className="h-full w-full" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen /></div> : <p className={`mt-3 text-sm ${muted}`}>No video for this topic yet.</p>}
            <a href={selectedVideo.watchUrl} target="_blank" rel="noopener" className="mt-3 inline-block text-sm font-bold underline">Watch on YouTube</a>
          </div>
        </div>
      </div>}

      {flash && <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 pt-[max(1rem,var(--safe-area-inset-top))] pb-6" role="region" aria-label="Flashcards">
        <div className="min-h-full flex items-center justify-center px-3">
          <div className={`${card} w-full max-w-[560px] rounded-2xl border p-4`}>
            <div className="flex items-start justify-between gap-2"><h3 className="font-bold">Flashcards — {flash.topic}</h3><button onClick={() => setFlash(null)} aria-label="Close flashcards"><X size={18} /></button></div>
            <p className={`mt-1 text-sm ${muted}`}>Card {flash.index + 1} of {flash.cards.length}</p>
            <button type="button" onClick={() => setFlash({ ...flash, flipped: !flash.flipped })} className={`mt-3 min-h-[180px] w-full rounded-2xl border p-4 text-center text-lg font-bold [overflow-wrap:anywhere] ${inner}`}>{flash.flipped ? flash.cards[flash.index].back : flash.cards[flash.index].front}<span className={`mt-3 block text-xs font-normal ${muted}`}>{flash.flipped ? 'Answer — tap to see question' : 'Question — tap to flip'}</span></button>
            <div className="mt-3 flex gap-2"><button type="button" onClick={() => setFlash({ ...flash, index: (flash.index - 1 + flash.cards.length) % flash.cards.length, flipped: false })} className={`${secondary} flex-1`}>Previous</button><button type="button" onClick={() => setFlash({ ...flash, flipped: !flash.flipped })} className={`${secondary} flex-1`}>Flip</button><button type="button" onClick={() => setFlash({ ...flash, index: (flash.index + 1) % flash.cards.length, flipped: false })} className={`${secondary} flex-1`}>Next</button></div>
            <button type="button" onClick={shuffleCards} className={`${secondary} mt-2 w-full`}><Shuffle size={15} className="mr-1 inline" /> Shuffle</button>
          </div>
        </div>
      </div>}

      {quiz && <div className="fixed inset-0 z-50 overflow-y-auto bg-black/60 pt-[max(1rem,var(--safe-area-inset-top))] pb-6" role="region" aria-label="Quiz">
        <div className="min-h-full flex items-center justify-center px-3">
          <div className={`${card} w-full max-w-[560px] rounded-2xl border p-4`}>
            <div className="flex items-start justify-between gap-2"><h3 className="font-bold">Quiz — {quiz.topic}</h3><button onClick={() => setQuiz(null)} aria-label="Close quiz"><X size={18} /></button></div>
            {quiz.index < quiz.questions.length ? <>
              <p className={`mt-1 text-sm ${muted}`}>Question {quiz.index + 1} of {quiz.questions.length}</p>
              <p className="mt-3 font-bold [overflow-wrap:anywhere]">{quiz.questions[quiz.index].q}</p>
              <div className="mt-3 space-y-2">{quiz.questions[quiz.index].options.map((opt, i) => <button key={i} type="button" disabled={quiz.feedback} onClick={() => { const correct = i === quiz.questions[quiz.index].correct; setQuiz({ ...quiz, selected: i, feedback: true, answers: [...quiz.answers, correct] }); }} className={`w-full rounded-xl border px-3 py-2.5 text-left text-sm font-semibold ${quiz.feedback && i === quiz.selected ? (i === quiz.questions[quiz.index].correct ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-red-600 bg-red-600 text-white') : inner} ${quiz.feedback && i === quiz.questions[quiz.index].correct ? 'border-emerald-600' : ''}`}>{opt}</button>)}</div>
              {quiz.feedback && <><p className="mt-3 rounded-xl border p-3 text-sm [overflow-wrap:anywhere]">{quiz.questions[quiz.index].explanation}</p><button type="button" onClick={() => setQuiz({ ...quiz, index: quiz.index + 1, selected: null, feedback: false })} className={`${primary} mt-3 w-full`}>{quiz.index + 1 >= quiz.questions.length ? 'See result' : 'Next question'}</button></>}
            </> : <>
              <p className="mt-3 font-bold">You finished the quiz for {quiz.topic}.</p>
              <p className={`mt-1 text-sm ${muted}`}>{quiz.answers.filter(Boolean).length} of {quiz.questions.length} matched the suggested answer. Use it as a self-check, not a grade.</p>
              <button type="button" onClick={() => setQuiz(null)} className={`${primary} mt-3 w-full`}>Done</button>
            </>}
          </div>
        </div>
      </div>}
    </div>
  </div>;
};

export default App;
