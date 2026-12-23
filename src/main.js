import './styles/main.css';
import { ChronoScene } from './scene/ChronoScene.js';
import { VideoScroller } from './ui/VideoScroller.js';
import { sound } from './audio/soundEngine.js';

window.addEventListener('DOMContentLoaded', () => {
  const canvas = document.getElementById('webglCanvas');
  if (!canvas) return;

  // Initialize 3D Engine
  const scene = new ChronoScene(canvas);

  // Collect HUD and Scrubber UI elements
  const ui = {
    timecodeDisplay: document.getElementById('timecodeDisplay'),
    frameDisplay: document.getElementById('frameDisplay'),
    scrubProgress: document.getElementById('scrubProgress'),
    scrubThumb: document.getElementById('scrubThumb'),
    scrubVelocity: document.getElementById('scrubVelocity'),
    fpsDisplay: document.getElementById('fpsDisplay'),
    rpmDisplay: document.getElementById('rpmDisplay'),
    fluxDisplay: document.getElementById('fluxDisplay'),
    chapterIndicators: document.querySelectorAll('.chapter-item')
  };

  // Initialize Video Scroller Engine
  const scroller = new VideoScroller(scene, ui);

  // Expose to window for testing and external controllers
  window.scroller = scroller;
  window.scene = scene;

  // ----------------------------------------------------
  // STORY CHAPTER VISIBILITY OBSERVER
  // ----------------------------------------------------
  const storySections = document.querySelectorAll('.story-section');
  const updateActiveStory = () => {
    const p = scroller.progress;
    storySections.forEach((sec, idx) => {
      let isActive = false;
      if (idx === 0 && p < 0.22) isActive = true;
      if (idx === 1 && p >= 0.22 && p < 0.48) isActive = true;
      if (idx === 2 && p >= 0.48 && p < 0.74) isActive = true;
      if (idx === 3 && p >= 0.74) isActive = true;

      sec.classList.toggle('active', isActive);
    });
  };

  updateActiveStory();
  scroller.onProgressChange = updateActiveStory;

  // ----------------------------------------------------
  // RENDER MODE SELECTOR
  // ----------------------------------------------------
  const modeButtons = document.querySelectorAll('.mode-btn');
  const setMode = (modeName) => {
    scene.setRenderMode(modeName);
    modeButtons.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.mode === modeName);
    });
    sound.playScrubTick(2.0);
  };

  modeButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      setMode(btn.dataset.mode);
    });
  });

  // ----------------------------------------------------
  // AUDIO TOGGLE BUTTON
  // ----------------------------------------------------
  const audioBtn = document.getElementById('audioToggleBtn');
  const audioLabel = document.getElementById('audioLabel');
  if (audioBtn) {
    audioBtn.addEventListener('click', () => {
      const isAudible = sound.toggleMute();
      audioBtn.classList.toggle('active', isAudible);
      audioLabel.textContent = isAudible ? 'AUDIO ON' : 'MUTED';
    });
  }

  // ----------------------------------------------------
  // FULLSCREEN TOGGLE
  // ----------------------------------------------------
  const fsBtn = document.getElementById('fullscreenBtn');
  if (fsBtn) {
    fsBtn.addEventListener('click', () => {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen().catch(() => {});
      } else {
        document.exitFullscreen().catch(() => {});
      }
    });
  }

  // ----------------------------------------------------
  // FRAME STEP BUTTONS
  // ----------------------------------------------------
  const prevBtn = document.getElementById('prevFrameBtn');
  const nextBtn = document.getElementById('nextFrameBtn');
  if (prevBtn) prevBtn.addEventListener('click', () => scroller.stepFrame(-1));
  if (nextBtn) nextBtn.addEventListener('click', () => scroller.stepFrame(1));

  // ----------------------------------------------------
  // CHAPTER JUMP CHIPS & SIDEBAR
  // ----------------------------------------------------
  const jumpChips = document.querySelectorAll('.jump-chip');
  jumpChips.forEach((chip) => {
    chip.addEventListener('click', () => {
      const chapIdx = parseInt(chip.dataset.chap, 10);
      scroller.jumpToChapter(chapIdx);
    });
  });

  ui.chapterIndicators.forEach((item) => {
    item.addEventListener('click', () => {
      const chapIdx = parseInt(item.dataset.chapter, 10);
      scroller.jumpToChapter(chapIdx);
    });
  });

  // ----------------------------------------------------
  // WARP IGNITION BUTTON (CLIMAX ACTION)
  // ----------------------------------------------------
  const warpBtn = document.getElementById('warpBtn');
  const warpStatus = document.getElementById('warpStatus');
  if (warpBtn) {
    warpBtn.addEventListener('click', () => {
      scene.triggerWarp();
      sound.playWarpIgnition();
      warpStatus.textContent = 'WARP DRIVE ENGAGED // TRAJECTORY NOMINAL';
      warpStatus.style.color = '#00f0ff';
      warpBtn.style.transform = 'scale(1.1)';
      setTimeout(() => {
        warpBtn.style.transform = 'scale(1)';
      }, 500);
    });
  }

  // ----------------------------------------------------
  // KEYBOARD SHORTCUTS
  // ----------------------------------------------------
  window.addEventListener('keydown', (e) => {
    if (e.key === '1') setMode('titanium');
    if (e.key === '2') setMode('wireframe');
    if (e.key === '3') setMode('xray');
    if (e.key === '4') setMode('overdrive');
    if (e.key.toLowerCase() === 'm' && audioBtn) audioBtn.click();
    if (e.key.toLowerCase() === 'f' && fsBtn) fsBtn.click();
  });

  console.log('%c CHRONO-X QUANTUM CORE INITIALIZED ', 'background: #00f0ff; color: #000; font-weight: bold; padding: 4px;');
});
