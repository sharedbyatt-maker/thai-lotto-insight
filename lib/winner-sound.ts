/** Small, opt-in winner tones generated locally with Web Audio; no remote audio assets. */
export type WinnerSound = (jackpot: boolean) => void;

export function beginWinnerSound(): WinnerSound {
  if (typeof window === "undefined" || typeof window.AudioContext === "undefined") return () => {};
  let context: AudioContext;
  try {
    context = new window.AudioContext();
    void context.resume().catch(() => undefined);
  } catch {
    return () => {};
  }

  let played = false;
  return (jackpot: boolean) => {
    if (played || context.state === "closed") return;
    played = true;
    const now = context.currentTime;
    const notes = jackpot
      ? [{f:523.25,t:0,d:.2},{f:659.25,t:.16,d:.2},{f:783.99,t:.32,d:.22},{f:1046.5,t:.52,d:.48},{f:1318.51,t:.72,d:.55}]
      : [{f:659.25,t:0,d:.16},{f:783.99,t:.14,d:.18},{f:987.77,t:.3,d:.28}];

    for (const note of notes) {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = jackpot ? "sine" : "triangle";
      oscillator.frequency.setValueAtTime(note.f, now + note.t);
      gain.gain.setValueAtTime(0.0001, now + note.t);
      gain.gain.exponentialRampToValueAtTime(jackpot ? 0.105 : 0.075, now + note.t + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + note.t + note.d);
      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.start(now + note.t);
      oscillator.stop(now + note.t + note.d + 0.03);
    }
    if (jackpot) {
      const shimmer = context.createOscillator();
      const shimmerGain = context.createGain();
      shimmer.type = "sine";
      shimmer.frequency.setValueAtTime(2093, now + .85);
      shimmerGain.gain.setValueAtTime(.0001, now + .85);
      shimmerGain.gain.exponentialRampToValueAtTime(.035, now + .95);
      shimmerGain.gain.exponentialRampToValueAtTime(.0001, now + 1.55);
      shimmer.connect(shimmerGain);
      shimmerGain.connect(context.destination);
      shimmer.start(now + .85);
      shimmer.stop(now + 1.58);
    }
    window.setTimeout(() => { void context.close().catch(() => undefined); }, 2600);
  };
}
