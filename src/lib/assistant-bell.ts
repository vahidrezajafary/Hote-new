export const BELL_STRIKES = [0, .3, .6] as const;
/** Three user-initiated hotel desk-bell strikes; never asks for microphone access. */
export async function ringHotelBell() {
  try {
    const context = new AudioContext();
    await context.resume();
    const now = context.currentTime;
    for (const offset of BELL_STRIKES) {
    const start = now + offset;
    for (const [frequency, level] of [[1760, .17], [3520, .07], [4928, .035]] as const) {
      const oscillator = context.createOscillator(); const gain = context.createGain();
      oscillator.type = "sine"; oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(.0001, start); gain.gain.exponentialRampToValueAtTime(level, start + .006);
      gain.gain.exponentialRampToValueAtTime(.0001, start + 1.2);
      oscillator.connect(gain); gain.connect(context.destination); oscillator.start(start); oscillator.stop(start + 1.25);
    }
    }
    setTimeout(() => { void context.close(); }, 2200);
  } catch { /* An unavailable audio device must not prevent opening the assistant. */ }
}