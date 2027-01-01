import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  adjustTimer, createRecipeTimer, formatTimerDuration, formatTimerTime, MAX_TIMER_MS,
  getInstructionTimerSuggestions, parseInstructionDurations, refreshTimer, resetTimer, timerProgress, toggleTimer,
} from '../src/utils/recipeTimerUtils.ts';

const seconds = text => parseInstructionDurations(text).map(item => item.seconds);

test('Svenska tidsangivelser, decimaler, intervall och sammansatta tider', () => {
  for (const [text, expected] of [
    ['30 sekunder', [30]], ['ca 15 minuter', [900]], ['10 min', [600]],
    ['5–7 minuter', [300]], ['2 till 2,5 timmar', [7200]],
    ['1 timme och 30 minuter', [5400]], ['1 h 30 min', [5400]],
    ['2,5 timmar', [9000]], ['En halvtimme', [1800]], ['En kvart', [900]],
    ['ett par minuter', [120]], ['halv timme', [1800]], ['TVÅ MINUTER', [120]],
  ]) assert.deepEqual(seconds(text), expected, text);
});

test('Flera separata tidsangivelser kan väljas utan att recepttexten ändras', () => {
  const text = 'Koka 5 minuter och stek 10 minuter. Låt vila 1 timme och 30 minuter.';
  const parsed = parseInstructionDurations(text);
  assert.deepEqual(parsed.map(item => item.seconds), [300, 600, 5400]);
  for (const item of parsed) assert.equal(text.slice(item.offset, item.offset + item.text.length), item.text);
  assert.deepEqual(seconds('5 minuter och 10 minuter'), [300, 600]);
});

test('Temperaturer, mängder, otydliga uttryck, negativa och nolltider ignoreras', () => {
  assert.deepEqual(seconds('200°C, 2 dl, 4 portioner, några minuter, -5 minuter, 0 min, 2 kg, 24 cm'), []);
  assert.deepEqual(seconds('Grädda på 225°C i 8–10 minuter.'), [480]);
  assert.deepEqual(seconds('123456 timmar'), []);
});

test('Timerförslag kräver relevanta tillagnings- eller väntetider på minst fem minuter', () => {
  for (const [text, expected] of [
    ['Grädda i 25–30 minuter.', [1500]],
    ['Rör om i 10 sekunder och låt vila i 1 minut.', []],
    ['Låt sjuda i 1 timme och 30 minuter.', [5400]],
    ['Koka i 5 minuter.', [300]],
    ['Låt vila i 4–6 minuter.', []],
    ['Låt jäsa i en halvtimme.', [1800]],
    ['Ställ i kylen i 20 minuter. Frys i 10 minuter.', [1200, 600]],
    ['Marinera i 2,5 timmar.', [9000]],
    ['Hacka grönsakerna i 10 minuter.', []],
    ['Rör om i 10 minuter. Låt puttra i 15 minuter.', [900]],
    ['Grädda i 25 minuter, rör om i 10 minuter och låt vila i 5 minuter.', [1500, 300]],
    ['20 minuter i ugnen.', [1200]],
  ]) assert.deepEqual(getInstructionTimerSuggestions(text).map(item => item.seconds), expected, text);
  assert.deepEqual(seconds('Rör om i 10 sekunder och låt vila i 1 minut.'), [10, 60]);
});

test('Fast tidsformat och läsbara svenska varaktigheter', () => {
  assert.equal(formatTimerTime(1), '00:00:01');
  assert.equal(formatTimerTime(5400000), '01:30:00');
  assert.equal(formatTimerTime(-1), '00:00:00');
  assert.equal(formatTimerDuration(5430), '1 tim 30 min 30 sek');
});

test('Manuell starttid justeras före start, nedräkning använder faktisk sluttid', () => {
  let timer = createRecipeTimer('a', 'Timer 1');
  assert.equal(timer.remainingMs, 300000);
  timer = adjustTimer(timer, 1, 0);
  assert.equal(timer.startMs, 360000);
  timer = toggleTimer(timer, 1000);
  assert.equal(timer.deadline, 361000);
  timer = refreshTimer(timer, 121000);
  assert.equal(timer.remainingMs, 240000);
  assert.ok(Math.abs(timerProgress(timer) - 100 / 3) < 0.000001);
});

test('Paus, återuppta, justering och återställning bevarar inställd starttid', () => {
  let timer = toggleTimer(createRecipeTimer('a', 'Steg 1', 300), 0);
  timer = toggleTimer(timer, 60000);
  assert.equal(timer.status, 'paused');
  assert.equal(refreshTimer(timer, 500000).remainingMs, 240000);
  timer = adjustTimer(timer, 1, 500000);
  assert.equal(timer.remainingMs, 300000);
  assert.equal(timer.startMs, 300000);
  timer = toggleTimer(timer, 600000);
  assert.equal(timer.deadline, 900000);
  timer = adjustTimer(timer, -1, 660000);
  assert.equal(timer.deadline, 840000);
  assert.equal(timer.startMs, 300000);
  timer = resetTimer(timer);
  assert.equal(timer.status, 'ready');
  assert.equal(timer.remainingMs, 300000);
  assert.equal(timerProgress(timer), 0);
});

test('Förloppet bevarar passerad tid när återstående tid justeras', () => {
  const running = toggleTimer(createRecipeTimer('a', 'Steg 1', 300), 0);
  const longer = adjustTimer(running, 1, 60000);
  assert.equal(longer.totalMs - longer.remainingMs, 60000);
  const shorter = adjustTimer(longer, -1, 60000);
  assert.equal(shorter.totalMs - shorter.remainingMs, 60000);
  assert.equal(timerProgress(shorter), 20);
});

test('Nollgräns, försenad uppdatering och övre visningsgräns', () => {
  const running = toggleTimer(createRecipeTimer('a', 'Steg 1', 30), 0);
  const finished = refreshTimer(running, 60000);
  assert.equal(finished.status, 'done');
  assert.equal(finished.remainingMs, 0);
  assert.equal(timerProgress(finished), 100);
  assert.equal(refreshTimer(finished, 999999), finished);
  const reduced = adjustTimer(running, -1, 100);
  assert.equal(reduced.status, 'done');
  assert.equal(reduced.remainingMs, 0);
  const ready = adjustTimer(createRecipeTimer('b', 'Timer 2', 30), -1, 0);
  assert.equal(ready.remainingMs, 0);
  assert.equal(ready.status, 'ready');
  assert.equal(adjustTimer(createRecipeTimer('c', 'Timer 3', MAX_TIMER_MS / 1000), 1, 0).remainingMs, MAX_TIMER_MS);
});

test('Samtidiga timers har separata sluttider och tillstånd', () => {
  const a = toggleTimer(createRecipeTimer('a', 'Steg 1', 60), 1000);
  const b = toggleTimer(createRecipeTimer('b', 'Steg 2', 120), 1000);
  assert.equal(refreshTimer(a, 61000).status, 'done');
  assert.equal(refreshTimer(b, 61000).remainingMs, 60000);
  assert.equal(b.deadline, 121000);
});
