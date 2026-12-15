/**
 * Töne. Das Original benutzte den PC-Lautsprecher (SOUND-Befehl); wir erzeugen
 * Rechteckwellen mit der Web-Audio-API.
 */
export interface Sound {
  /** Spielt einen Ton: Frequenz in Hz, Dauer und Verzögerung in Sekunden. */
  beep(frequency: number, seconds?: number, delay?: number): void;
}

/** Stummer Ersatz, z.B. für die Simulation ohne Browser. */
export class NullSound implements Sound {
  beep(): void {
    // absichtlich leer
  }
}

/** Reicht Töne durch oder schluckt sie, z.B. beim Vorspulen und Zeitraffer. */
export class SwitchableSound implements Sound {
  muted = false;

  constructor(private readonly inner: Sound) {}

  beep(frequency: number, seconds?: number, delay?: number): void {
    if (!this.muted) this.inner.beep(frequency, seconds, delay);
  }
}

/** Echter Ton im Browser. Der AudioContext entsteht erst beim ersten Ton. */
export class SquareWaveSound implements Sound {
  private context: AudioContext | null = null;

  beep(frequency: number, seconds = 0.08, delay = 0): void {
    this.context ??= new AudioContext();
    const osc = this.context.createOscillator();
    const gain = this.context.createGain();
    const start = this.context.currentTime + delay;
    osc.type = "square";
    osc.frequency.value = frequency;
    gain.gain.value = 0.04;
    osc.connect(gain).connect(this.context.destination);
    osc.start(start);
    osc.stop(start + seconds);
  }
}
