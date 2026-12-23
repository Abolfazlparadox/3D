import Lenis from 'lenis';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { sound } from '../audio/soundEngine.js';

gsap.registerPlugin(ScrollTrigger);

export class VideoScroller {
  constructor(scene, uiElements) {
    this.scene = scene;
    this.ui = uiElements;

    this.totalFrames = 240; // 4 seconds of 60 FPS video
    this.currentFrame = 0;
    this.progress = 0;
    this.isPlaying = false;
    this.playSpeed = 1.0;
    this.lastFrameSound = -1;
    this.lastChapter = 0;
    this.onProgressChange = null;

    // Performance telemetry
    this.fpsCounter = 60;
    this.lastTime = performance.now();
    this.lastTickTime = performance.now();
    this.frameCount = 0;

    // Init smooth scrolling
    this.initLenis();
    this.initTimelineScrubber();
    this.initAutoPlay();
    this.updateHUD(0);
  }

  initLenis() {
    this.lenis = new Lenis({
      duration: 1.4,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)), // exponential smooth deceleration
      orientation: 'vertical',
      smoothWheel: true,
      wheelMultiplier: 1.1,
      touchMultiplier: 1.5
    });

    // Connect Lenis to GSAP ScrollTrigger
    this.lenis.on('scroll', ScrollTrigger.update);

    gsap.ticker.add((time) => {
      this.lenis.raf(time * 1000);
      this.onTick();
    });

    gsap.ticker.lagSmoothing(0);

    // Track scroll progress along the #scrollTrack
    ScrollTrigger.create({
      trigger: '#scrollTrack',
      start: 'top top',
      end: 'bottom bottom',
      scrub: 0.1,
      onUpdate: (self) => {
        this.onScrollUpdate(self.progress, self.getVelocity());
      }
    });
  }

  onScrollUpdate(progress, velocity) {
    this.progress = progress;
    const targetFrame = Math.round(progress * this.totalFrames);

    // Frame change detected -> audio click
    if (targetFrame !== this.currentFrame) {
      const frameDelta = targetFrame - this.currentFrame;
      this.currentFrame = targetFrame;
      const scrubSpeed = Math.abs(velocity) / 400;
      sound.playScrubTick(scrubSpeed);
    }

    // Update 3D scene
    this.scene.update(progress);

    // Check Chapter transition
    let currentChapter = 0;
    if (progress >= 0.25) currentChapter = 1;
    if (progress >= 0.50) currentChapter = 2;
    if (progress >= 0.75) currentChapter = 3;

    if (currentChapter !== this.lastChapter) {
      sound.playChapterSwoosh(currentChapter);
      this.lastChapter = currentChapter;
    }

    // Audio drone modulation
    sound.updateDrone(progress, velocity / 1000);

    // Update HUD & Video Scrubber UI
    this.updateHUD(velocity);

    if (typeof this.onProgressChange === 'function') {
      this.onProgressChange(progress);
    }
  }

  updateHUD(velocity = 0) {
    // 1. Timecode calculation: 240 frames = 4 seconds @ 60fps
    const totalSeconds = this.currentFrame / 60;
    const minutes = Math.floor(totalSeconds / 60).toString().padStart(2, '0');
    const seconds = Math.floor(totalSeconds % 60).toString().padStart(2, '0');
    const frames = Math.floor(this.currentFrame % 60).toString().padStart(2, '0');
    const timecode = `00:${minutes}:${seconds}:${frames}`;

    if (this.ui.timecodeDisplay) {
      this.ui.timecodeDisplay.textContent = timecode;
    }

    // 2. Frame Indicator
    if (this.ui.frameDisplay) {
      this.ui.frameDisplay.textContent = `FRAME [ ${this.currentFrame.toString().padStart(3, '0')} / ${this.totalFrames} ]`;
    }

    // 3. Scrub Progress Bar & Thumb position
    if (this.ui.scrubProgress) {
      this.ui.scrubProgress.style.width = `${this.progress * 100}%`;
    }
    if (this.ui.scrubThumb) {
      this.ui.scrubThumb.style.left = `${this.progress * 100}%`;
    }

    // 4. Scrub Velocity / Status
    if (this.ui.scrubVelocity) {
      if (Math.abs(velocity) > 50) {
        const dir = velocity > 0 ? '>> FWD' : '<< REW';
        const mult = (Math.abs(velocity) / 300).toFixed(1);
        this.ui.scrubVelocity.textContent = `${dir} ${mult}x`;
        this.ui.scrubVelocity.classList.add('active');
      } else {
        this.ui.scrubVelocity.textContent = this.isPlaying ? 'PLAYING 1.0x' : 'SCRUB READY';
        this.ui.scrubVelocity.classList.remove('active');
      }
    }

    // 5. Active Chapter in sidebar index
    if (this.ui.chapterIndicators) {
      this.ui.chapterIndicators.forEach((el, idx) => {
        if (idx === this.lastChapter) {
          el.classList.add('active');
        } else {
          el.classList.remove('active');
        }
      });
    }

    // 6. Dynamic Telemetry gauges
    if (this.ui.rpmDisplay) {
      const baseRpm = 45000;
      const boostRpm = Math.round(baseRpm + Math.sin(this.progress * Math.PI) * 75000);
      this.ui.rpmDisplay.textContent = `${boostRpm.toLocaleString()} RPM`;
    }
    if (this.ui.fluxDisplay) {
      const flux = (12.4 + Math.sin(this.progress * Math.PI) * 72.3).toFixed(1);
      this.ui.fluxDisplay.textContent = `${flux} TESLA`;
    }

    // 7. Update 3D tracking callout pins on screen
    this.update3DCalloutPins();
  }

  update3DCalloutPins() {
    // Pins are most prominent during Act 2 (Exploded view: 0.20 - 0.55)
    const isVisible = this.progress > 0.18 && this.progress < 0.65;
    const pinGroup = document.getElementById('pinsContainer');
    if (pinGroup) {
      pinGroup.style.opacity = isVisible ? '1' : '0';
      pinGroup.style.pointerEvents = isVisible ? 'all' : 'none';
    }

    if (!isVisible) return;

    // Anchor 1: Shell Quadrant
    const shellPin = document.getElementById('pinShell');
    const shellCoords = this.scene.getScreenAnchor('shell');
    if (shellPin && shellCoords && shellCoords.visible) {
      shellPin.style.transform = `translate3d(${shellCoords.x}px, ${shellCoords.y}px, 0)`;
    }

    // Anchor 2: Induction Coil
    const coilPin = document.getElementById('pinCoil');
    const coilCoords = this.scene.getScreenAnchor('coil');
    if (coilPin && coilCoords && coilCoords.visible) {
      coilPin.style.transform = `translate3d(${coilCoords.x}px, ${coilCoords.y}px, 0)`;
    }

    // Anchor 3: Singularity Core
    const corePin = document.getElementById('pinCore');
    const coreCoords = this.scene.getScreenAnchor('core');
    if (corePin && coreCoords && coreCoords.visible) {
      corePin.style.transform = `translate3d(${coreCoords.x}px, ${coreCoords.y}px, 0)`;
    }
  }

  onTick() {
    // Calculate live FPS
    this.frameCount++;
    const now = performance.now();
    if (now - this.lastTime >= 500) {
      this.fpsCounter = Math.round((this.frameCount * 1000) / (now - this.lastTime));
      this.frameCount = 0;
      this.lastTime = now;
      if (this.ui.fpsDisplay) {
        this.ui.fpsDisplay.textContent = `${this.fpsCounter} FPS`;
      }
    }

    // Handle auto-play video mode
    const tickNow = performance.now();
    const dt = Math.min((tickNow - this.lastTickTime) / 1000, 0.1);
    this.lastTickTime = tickNow;

    if (this.isPlaying) {
      const scrollMax = document.documentElement.scrollHeight - window.innerHeight;
      const durationSec = 10 / this.playSpeed;
      const step = (scrollMax / durationSec) * dt;
      const nextScroll = window.scrollY + step;

      if (nextScroll >= scrollMax) {
        this.lenis.scrollTo(0, { immediate: true });
      } else {
        this.lenis.scrollTo(nextScroll, { immediate: true });
      }
    }
  }

  initTimelineScrubber() {
    const track = document.getElementById('scrubTrack');
    if (!track) return;

    let isScrubbing = false;

    const seekToPosition = (clientX) => {
      const rect = track.getBoundingClientRect();
      const clickRatio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      const scrollMax = document.documentElement.scrollHeight - window.innerHeight;
      const targetScroll = clickRatio * scrollMax;
      this.lenis.scrollTo(targetScroll, { duration: 0.6 });
    };

    track.addEventListener('mousedown', (e) => {
      isScrubbing = true;
      if (this.isPlaying) this.togglePlay();
      seekToPosition(e.clientX);
    });

    window.addEventListener('mousemove', (e) => {
      if (isScrubbing) {
        seekToPosition(e.clientX);
      }
    });

    window.addEventListener('mouseup', () => {
      isScrubbing = false;
    });

    // Touch support for scrubber
    track.addEventListener('touchstart', (e) => {
      isScrubbing = true;
      if (this.isPlaying) this.togglePlay();
      seekToPosition(e.touches[0].clientX);
    }, { passive: true });

    window.addEventListener('touchmove', (e) => {
      if (isScrubbing && e.touches.length > 0) {
        seekToPosition(e.touches[0].clientX);
      }
    }, { passive: true });

    window.addEventListener('touchend', () => {
      isScrubbing = false;
    });
  }

  initAutoPlay() {
    const playBtn = document.getElementById('playPauseBtn');
    if (playBtn) {
      playBtn.addEventListener('click', () => {
        this.togglePlay();
      });
    }

    // Keyboard controls
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Space') {
        e.preventDefault();
        this.togglePlay();
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        this.stepFrame(1);
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        this.stepFrame(-1);
      }
    });
  }

  togglePlay() {
    this.isPlaying = !this.isPlaying;
    const playBtn = document.getElementById('playPauseBtn');
    if (playBtn) {
      playBtn.innerHTML = this.isPlaying
        ? `<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg> <span>PAUSE</span>`
        : `<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><polygon points="5 3 19 12 5 21 5 3"/></svg> <span>PLAY</span>`;
      playBtn.classList.toggle('playing', this.isPlaying);
    }
  }

  stepFrame(direction) {
    const scrollMax = document.documentElement.scrollHeight - window.innerHeight;
    const frameStepScroll = scrollMax / this.totalFrames;
    const targetScroll = Math.max(0, Math.min(scrollMax, window.scrollY + direction * frameStepScroll * 2));
    this.lenis.scrollTo(targetScroll, { duration: 0.25 });
  }

  jumpToChapter(chapterIndex) {
    const targets = [0.05, 0.35, 0.62, 0.88];
    const targetRatio = targets[chapterIndex] || 0;
    const scrollMax = document.documentElement.scrollHeight - window.innerHeight;
    this.lenis.scrollTo(targetRatio * scrollMax, { duration: 1.2 });
  }
}
