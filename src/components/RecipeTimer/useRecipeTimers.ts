import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { adjustTimer, createRecipeTimer, refreshTimer, resetTimer, toggleTimer, type RecipeTimer } from '../../utils/recipeTimerUtils';

export function useRecipeTimers() {
  const [timers, setTimers] = useState<RecipeTimer[]>([]);
  const [announcement, setAnnouncement] = useState('');
  const current = useRef<RecipeTimer[]>([]);
  const counter = useRef(0);
  const audio = useRef<AudioContext | null>(null);
  const sounds = useRef(new Map<string, OscillatorNode>());

  function prepareAudio() {
    try {
      audio.current ??= new AudioContext();
      if (audio.current.state === 'suspended') void audio.current.resume().catch(() => undefined);
    } catch { /* Visuell status fungerar även utan ljudstöd. */ }
  }

  function stopSound(id: string) {
    const sound = sounds.current.get(id);
    if (sound) {
      try { sound.stop(); } catch { /* Signalen kan redan vara avslutad. */ }
      sound.disconnect();
      sounds.current.delete(id);
    }
  }

  function playSound(id: string) {
    const context = audio.current;
    if (context?.state !== 'running') return;
    stopSound(id);
    try {
      const tone = context.createOscillator();
      const volume = context.createGain();
      const now = context.currentTime;
      // Tre mjuka toner schemaläggs som en enda avslutningssignal.
      const frequencies = [587, 740, 880];
      frequencies.forEach((frequency, index) => {
        const start = now + index * 0.32;
        tone.frequency.setValueAtTime(frequency, start);
        volume.gain.setValueAtTime(0, start);
        volume.gain.linearRampToValueAtTime(0.16, start + 0.035);
        volume.gain.linearRampToValueAtTime(0, start + 0.27);
      });
      tone.connect(volume).connect(context.destination);
      sounds.current.set(id, tone);
      tone.onended = () => {
        tone.disconnect();
        volume.disconnect();
        if (sounds.current.get(id) === tone) sounds.current.delete(id);
      };
      tone.start(now);
      tone.stop(now + 0.96);
    } catch { /* En utebliven ljudsignal får inte påverka timern. */ }
  }

  function publish(next: RecipeTimer[]) {
    const finished = next.filter(timer => timer.status === 'done' &&
      current.current.some(previous => previous.id === timer.id && previous.status === 'running'));
    current.current = next;
    setTimers(next);
    if (finished.length) {
      setAnnouncement(finished.map(timer => `${timer.label}: Klar!`).join(' '));
      finished.forEach(timer => playSound(timer.id));
    }
  }

  const tick = useEffectEvent(() => {
    const now = Date.now();
    const next = current.current.map(timer => refreshTimer(timer, now));
    if (next.some((timer, index) => timer !== current.current[index])) publish(next);
  });
  const running = timers.some(timer => timer.status === 'running');

  useEffect(() => {
    if (!running) return;
    const interval = window.setInterval(tick, 250);
    document.addEventListener('visibilitychange', tick);
    window.addEventListener('pageshow', tick);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', tick);
      window.removeEventListener('pageshow', tick);
    };
  }, [running]);

  useEffect(() => () => {
    for (const sound of sounds.current.values()) {
      try { sound.stop(); } catch { /* Redan avslutad. */ }
      sound.disconnect();
    }
    sounds.current.clear();
    if (audio.current) void audio.current.close().catch(() => undefined);
    audio.current = null;
  }, []);

  function addManual() {
    const number = ++counter.current;
    const timer = createRecipeTimer(String(number), `Timer ${number}`);
    publish([...current.current, timer]);
    setAnnouncement(`${timer.label} skapad.`);
  }

  function startFromInstruction(source: string, label: string, seconds: number) {
    if (current.current.some(timer => timer.source === source)) {
      setAnnouncement(`${label}: Timern finns redan.`);
      return;
    }
    prepareAudio();
    const timer = toggleTimer(createRecipeTimer(String(++counter.current), label, seconds, source), Date.now());
    publish([...current.current, timer]);
    setAnnouncement(`${label}: Timer startad.`);
  }

  function update(id: string, change: (timer: RecipeTimer, now: number) => RecipeTimer) {
    const now = Date.now();
    publish(current.current.map(timer => timer.id === id ? change(timer, now) : refreshTimer(timer, now)));
  }

  function toggle(id: string) {
    const timer = current.current.find(item => item.id === id);
    if (!timer) return;
    if (timer.status !== 'running') prepareAudio();
    update(id, toggleTimer);
  }

  function reset(id: string) {
    stopSound(id);
    update(id, resetTimer);
  }

  function remove(id: string) {
    stopSound(id);
    publish(current.current.filter(timer => timer.id !== id));
    setAnnouncement('Timern har tagits bort.');
  }

  return { timers, announcement, addManual, startFromInstruction, toggle, reset, remove,
    adjust: (id: string, minutes: -1 | 1) => update(id, (timer, now) => adjustTimer(timer, minutes, now)) };
}
