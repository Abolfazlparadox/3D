// Web Audio API Synthesizer for Scrollytelling Sound Effects
// Generates dynamic mechanical scrub ticks, ambient cybernetic drone, and act transition sweeps without external MP3 files!

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.isMuted = true; // start muted per browser autoplay standards, easily unmuted
    this.ambientGain = null;
    this.ambientOsc1 = null;
    this.ambientOsc2 = null;
    this.filter = null;
    this.lastTickFrame = -1;
    this.initialized = false;
  }

  init() {
    if (this.initialized) return;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioContext();
      this.setupAmbientDrone();
      this.initialized = true;
    } catch (e) {
      console.warn('Web Audio not supported', e);
    }
  }

  setupAmbientDrone() {
    if (!this.ctx) return;
    
    // Low frequency rumbling drone
    this.ambientGain = this.ctx.createGain();
    this.ambientGain.gain.setValueAtTime(0, this.ctx.currentTime);

    this.filter = this.ctx.createBiquadFilter();
    this.filter.type = 'lowpass';
    this.filter.frequency.setValueAtTime(120, this.ctx.currentTime);

    this.ambientOsc1 = this.ctx.createOscillator();
    this.ambientOsc1.type = 'sawtooth';
    this.ambientOsc1.frequency.setValueAtTime(43.65, this.ctx.currentTime); // F1

    this.ambientOsc2 = this.ctx.createOscillator();
    this.ambientOsc2.type = 'sine';
    this.ambientOsc2.frequency.setValueAtTime(65.41, this.ctx.currentTime); // C2

    this.ambientOsc1.connect(this.filter);
    this.ambientOsc2.connect(this.filter);
    this.filter.connect(this.ambientGain);
    this.ambientGain.connect(this.ctx.destination);

    this.ambientOsc1.start();
    this.ambientOsc2.start();
  }

  toggleMute() {
    this.init();
    if (!this.ctx) return false;
    
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }

    this.isMuted = !this.isMuted;
    if (this.ambientGain) {
      const targetGain = this.isMuted ? 0 : 0.08;
      this.ambientGain.gain.setTargetAtTime(targetGain, this.ctx.currentTime, 0.1);
    }
    return !this.isMuted;
  }

  // Play a crisp tactile click when video frames advance
  playScrubTick(speed = 1) {
    if (this.isMuted || !this.ctx || this.ctx.state === 'suspended') return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    // Frequency varies slightly with scrub speed
    const baseFreq = 1600 + Math.min(Math.abs(speed) * 200, 1200);
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(baseFreq, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(180, this.ctx.currentTime + 0.018);

    const volume = Math.min(0.04 + Math.abs(speed) * 0.015, 0.09);
    gain.gain.setValueAtTime(volume, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + 0.02);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start();
    osc.stop(this.ctx.currentTime + 0.022);
  }

  // Modulate ambient drone based on core RPM / progress
  updateDrone(progress, speed) {
    if (this.isMuted || !this.filter || !this.ctx) return;
    // When near Stage 3 (overdrive 0.5 - 0.75), increase drone energy
    const overdrive = Math.sin(progress * Math.PI) * 1.5;
    const targetFreq = 110 + overdrive * 180 + Math.min(Math.abs(speed) * 40, 200);
    this.filter.frequency.setTargetAtTime(targetFreq, this.ctx.currentTime, 0.05);
  }

  // Futuristic harmonic chord when crossing chapters
  playChapterSwoosh(chapterIndex) {
    if (this.isMuted || !this.ctx || this.ctx.state === 'suspended') return;

    const chords = [
      [220, 277.18, 329.63], // A major
      [261.63, 329.63, 392.00], // C major
      [293.66, 369.99, 440.00], // D major
      [349.23, 440.00, 523.25]  // F major
    ];

    const notes = chords[chapterIndex % chords.length];
    notes.forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq * 1.5, this.ctx.currentTime + idx * 0.03);

      gain.gain.setValueAtTime(0.0001, this.ctx.currentTime + idx * 0.03);
      gain.gain.exponentialRampToValueAtTime(0.06, this.ctx.currentTime + idx * 0.03 + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + idx * 0.03 + 0.45);

      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start(this.ctx.currentTime + idx * 0.03);
      osc.stop(this.ctx.currentTime + idx * 0.03 + 0.5);
    });
  }

  // Climax sound when warp sequence / engage button clicked
  playWarpIgnition() {
    this.init();
    if (!this.ctx) return;
    if (this.ctx.state === 'suspended') this.ctx.resume();

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(80, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, this.ctx.currentTime + 1.2);

    gain.gain.setValueAtTime(0.01, this.ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.2, this.ctx.currentTime + 0.8);
    gain.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + 1.8);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start();
    osc.stop(this.ctx.currentTime + 1.8);
  }
}

export const sound = new SoundEngine();
