const words: Record<string, number> = {
  en: 1, ett: 1, 'ett par': 2, två: 2, tre: 3, fyra: 4, fem: 5,
  sex: 6, sju: 7, åtta: 8, nio: 9, tio: 10, halv: 0.5,
};
const quantity = '(?:\\d+(?:[,.]\\d+)?|ett par|en|ett|två|tre|fyra|fem|sex|sju|åtta|nio|tio|halv)';
const unit = '(?:timmarna|timmar|timmen|timme|tim|h|minuterna|minuter|minuten|minut|min|sekunderna|sekunder|sekunden|sekund|sek|s)';
const range = '(?:\\s*(?:[-–—]|till)\\s*)';
const duration = `(${quantity})(?:${range}(${quantity}))?\\s*(${unit})`;
const matcher = new RegExp(
  `(?<![\\p{L}\\p{N}.,+−-])(?:${duration}|(?:en\\s+)?(?:halvtimme|kvart))(?![\\p{L}\\p{N}])`, 'giu',
);
export const MAX_TIMER_MS = (99 * 3600 + 59 * 60 + 59) * 1000;

export type InstructionDuration = { text: string; seconds: number; offset: number };

function secondsFor(amount: string, units: string) {
  const value = words[amount.toLowerCase()] ?? Number(amount.replace(',', '.'));
  const normalized = units.toLowerCase();
  return value * (normalized.startsWith('tim') || normalized === 'h' ? 3600 : normalized.startsWith('min') ? 60 : 1);
}

export function parseInstructionDurations(instruction: string): InstructionDuration[] {
  const parsed = Array.from(instruction.matchAll(matcher)).flatMap(match => {
    const [text, first, upper, firstUnit] = match;
    // Intervall börjar på det lägre värdet, sammansatta tider summeras.
    const lower = (a: string, b: string | undefined, u: string) =>
      Math.min(secondsFor(a, u), b === undefined ? Infinity : secondsFor(b, u));
    const seconds = Math.round(first
      ? lower(first, upper, firstUnit)
      : /halvtimme/i.test(text) ? 1800 : 900);
    return Number.isSafeInteger(seconds) && seconds > 0 && seconds * 1000 <= MAX_TIMER_MS
      ? [{ text, seconds, offset: match.index, unitSeconds: firstUnit ? secondsFor('1', firstUnit) : 0 }] : [];
  });
  const result: InstructionDuration[] = [];
  for (let index = 0; index < parsed.length; index++) {
    const current = parsed[index];
    let end = current.offset + current.text.length;
    let seconds = current.seconds;
    let unitSeconds = current.unitSeconds;
    while (parsed[index + 1] && unitSeconds > parsed[index + 1].unitSeconds && parsed[index + 1].unitSeconds > 0 &&
      /^(?:\s+|\s+och\s+)$/i.test(instruction.slice(end, parsed[index + 1].offset))) {
      const next = parsed[++index];
      seconds += next.seconds;
      end = next.offset + next.text.length;
      unitSeconds = next.unitSeconds;
    }
    if (seconds * 1000 <= MAX_TIMER_MS) result.push({ text: instruction.slice(current.offset, end), seconds, offset: current.offset });
  }
  return result;
}

// Föreslå bara längre, tydliga tillagnings- och väntemoment.
const cookingOrWaiting = /(?<![\p{L}])(?:förgrädd(?:a|as|ning)|grädd(?:a|as|ning)|bak(?:a|as|ning)|gratinera(?:s)?|kok(?:a|as|ning)|sjud(?:a|as|ning)?|puttra(?:s)?|stek(?:a|as|ning|s)?|fräs(?:a|as|ning)?|grill(?:a|as|ning)|rosta(?:s)?|jäs(?:a|as|ning)?|vila(?:r|s)?|vilotid|kyl(?:a|as|ning|s)?|frys(?:a|as|ning|s)?|marinera(?:s)?|marinering|svalna|vänta|blötlägg(?:a|as|ning)?|i\s+blöt|låt\s+(?:den\s+)?stå|i\s+(?:ugnen|ugn|kylen|kylskåpet|frysen))(?![\p{L}])/iu;

export function getInstructionTimerSuggestions(instruction: string): InstructionDuration[] {
  let previousEnd = 0;
  return parseInstructionDurations(instruction).filter(duration => {
    // Avgränsa sammanhanget till aktuell mening och föregående tidsangivelse.
    const preceding = instruction.slice(previousEnd, duration.offset).split(/[!?;\n]|\.(?=\s)/).at(-1) ?? '';
    previousEnd = duration.offset + duration.text.length;
    const following = instruction.slice(previousEnd);
    return duration.seconds >= 300 && (cookingOrWaiting.test(preceding) ||
      /^\s+i\s+(?:ugnen|ugn|kylen|kylskåpet|frysen)(?![\p{L}])/iu.test(following));
  });
}

export function formatTimerTime(ms: number) {
  const seconds = Math.ceil(Math.max(0, ms) / 1000);
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map(value => String(value).padStart(2, '0')).join(':');
}

export function formatTimerDuration(seconds: number) {
  return [
    Math.floor(seconds / 3600) ? `${Math.floor(seconds / 3600)} tim` : '',
    Math.floor(seconds / 60) % 60 ? `${Math.floor(seconds / 60) % 60} min` : '',
    seconds % 60 ? `${seconds % 60} sek` : '',
  ].filter(Boolean).join(' ');
}

export interface RecipeTimer {
  id: string;
  label: string;
  source?: string;
  startMs: number;
  totalMs: number;
  remainingMs: number;
  deadline: number | null;
  status: 'ready' | 'running' | 'paused' | 'done';
}

export function createRecipeTimer(id: string, label: string, seconds = 300, source?: string): RecipeTimer {
  const ms = seconds * 1000;
  return { id, label, source, startMs: ms, totalMs: ms, remainingMs: ms, deadline: null, status: 'ready' };
}

export function refreshTimer(timer: RecipeTimer, now: number): RecipeTimer {
  if (timer.status !== 'running' || timer.deadline === null) return timer;
  const remainingMs = Math.max(0, Math.min(timer.remainingMs, timer.deadline - now));
  if (remainingMs === timer.remainingMs) return timer;
  return { ...timer, remainingMs, deadline: remainingMs ? timer.deadline : null, status: remainingMs ? 'running' : 'done' };
}

export function toggleTimer(timer: RecipeTimer, now: number): RecipeTimer {
  const current = refreshTimer(timer, now);
  if (current.status === 'running') return { ...current, status: 'paused', deadline: null };
  if (!current.remainingMs) return current;
  return { ...current, status: 'running', deadline: now + current.remainingMs };
}

export function resetTimer(timer: RecipeTimer): RecipeTimer {
  return { ...timer, totalMs: timer.startMs, remainingMs: timer.startMs, status: 'ready', deadline: null };
}

export function adjustTimer(timer: RecipeTimer, minutes: -1 | 1, now: number): RecipeTimer {
  const current = refreshTimer(timer, now);
  const remainingMs = Math.max(0, Math.min(MAX_TIMER_MS, current.remainingMs + minutes * 60_000));
  if (remainingMs === current.remainingMs || (timer.status === 'running' && current.status === 'done')) return current;
  if (current.status === 'ready') return { ...current, startMs: remainingMs, totalMs: remainingMs, remainingMs };
  if (current.status === 'done') return { ...current, status: 'ready', totalMs: remainingMs, remainingMs };
  const elapsedMs = Math.max(0, current.totalMs - current.remainingMs);
  const running = current.status === 'running';
  return { ...current, remainingMs, totalMs: elapsedMs + remainingMs,
    deadline: running && remainingMs ? now + remainingMs : null,
    status: running && !remainingMs ? 'done' : current.status };
}

export function timerProgress(timer: RecipeTimer) {
  return timer.status === 'done' ? 100 : timer.totalMs > 0
    ? Math.max(0, Math.min(100, (timer.totalMs - timer.remainingMs) / timer.totalMs * 100)) : 0;
}
