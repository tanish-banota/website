import type { NoteKey } from './townEntry';

// Original synthesized approximation: no recordings, samples, or audio dependency.
let context: AudioContext | null = null;
let voice: { oscillator: OscillatorNode; gain: GainNode } | null = null;
export function stopOcarina() {
  if (!voice || !context) return;
  const previous = voice;
  voice = null;
  previous.gain.gain.cancelScheduledValues(context.currentTime);
  previous.gain.gain.setTargetAtTime(0, context.currentTime, 0.008);
  previous.oscillator.stop(context.currentTime + 0.04);
}
export function pauseOcarina() {
  if (voice) {
    voice.oscillator.stop();
    voice.oscillator.disconnect();
    voice.gain.disconnect();
    voice = null;
  }
  void context?.suspend().catch(() => {});
}
export async function playOcarina(key: NoteKey) {
  try {
    context ??= new AudioContext();
    // Called only by a key or pointer gesture. Schedule before awaiting resume
    // so a later navigation/mute can always stop the voice.
    stopOcarina();
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.value = { ArrowRight: 440, ArrowUp: 587.33, ArrowLeft: 698.46 }[key];
    const now = context.currentTime;
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.2, now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
    oscillator.connect(gain).connect(context.destination);
    voice = { oscillator, gain };
    oscillator.onended = () => {
      oscillator.disconnect(); gain.disconnect();
      if (voice?.oscillator === oscillator) {
        voice = null;
        void context?.suspend().catch(() => {});
      }
    };
    oscillator.start(); oscillator.stop(now + 0.5);
    await context.resume();
  } catch { /* Visual interaction stays usable when audio is unavailable. */ }
}
