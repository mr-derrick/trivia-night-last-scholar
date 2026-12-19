class SoundEngine {
  private ctx: AudioContext | null = null;
  private sfxBus: GainNode | null = null;
  private musicBus: GainNode | null = null;

  // Channel 1: Sound Effects (SFX)
  private sfxMuted = false;
  private sfxVolume = 7; // 0..10
  private bellAudio: HTMLAudioElement | null = null;
  private endBellAudio: HTMLAudioElement | null = null;
  private championAudio: HTMLAudioElement | null = null;
  private killingFloorAudio: HTMLAudioElement | null = null;
  private minigameKillAudio: HTMLAudioElement | null = null;
  private finalMoveAudio: HTMLAudioElement | null = null;

  constructor() {
    if (typeof window !== 'undefined') {
      const prime = () => {
        this.getAudioContext();
        if (!this.bellAudio) {
          const audio = new Audio('/sfx/timer-bell.mp3');
          audio.preload = 'auto';
          this.bellAudio = audio;
        }
        if (!this.endBellAudio) {
          const endAudio = new Audio('/sfx/timer-end.mp3');
          endAudio.preload = 'auto';
          this.endBellAudio = endAudio;
        }
        if (!this.championAudio) {
          const champAudio = new Audio('/sfx/champion-applause.mp3');
          champAudio.preload = 'auto';
          this.championAudio = champAudio;
        }
        if (!this.killingFloorAudio) {
          const kfAudio = new Audio('/sfx/killing-floor.mp3');
          kfAudio.preload = 'auto';
          this.killingFloorAudio = kfAudio;
        }
        if (!this.minigameKillAudio) {
          const mkAudio = new Audio('/sfx/minigame-kill.mp3');
          mkAudio.preload = 'auto';
          this.minigameKillAudio = mkAudio;
        }
        if (!this.finalMoveAudio) {
          const fmAudio = new Audio('/sfx/final-move.mp3');
          fmAudio.preload = 'auto';
          this.finalMoveAudio = fmAudio;
        }
      };
      window.addEventListener('pointerdown', prime, { once: true });
      window.addEventListener('keydown', prime, { once: true });
    }
  }

  // Channel 2: Background Music (Lobby, Question, Minigame, Flicker BGM + Suspense Pulse)
  private musicMuted = false;
  private musicVolume = 7; // 0..10
  private suspenseTimer: number | null = null;
  private suspenseStep = 0;
  private finalDuckScale = 1;
  private finalDuckTimer: number | null = null;
  private bgmTracks: Record<'lobby' | 'question' | 'minigame' | 'flicker' | 'curtain' | 'final' | 'gameover' | 'finalDarkFlicker', { src: string; audio: HTMLAudioElement | null; wanted: boolean; unlockAttached: boolean; baseVolume: number; loop: boolean }> = {
    lobby: { src: '/sfx/lobby-bgm.mp3', audio: null, wanted: false, unlockAttached: false, baseVolume: 0.38, loop: true },
    question: { src: '/sfx/question-bgm.mp3', audio: null, wanted: false, unlockAttached: false, baseVolume: 0.42, loop: true },
    minigame: { src: '/sfx/minigame-bgm.mp3', audio: null, wanted: false, unlockAttached: false, baseVolume: 0.42, loop: true },
    flicker: { src: '/sfx/flicker-bgm.mp3', audio: null, wanted: false, unlockAttached: false, baseVolume: 0.48, loop: false },
    curtain: { src: '/sfx/curtain-bgm.mp3', audio: null, wanted: false, unlockAttached: false, baseVolume: 0.65, loop: false },
    final: { src: '/sfx/final-bgm.mp3', audio: null, wanted: false, unlockAttached: false, baseVolume: 0.44, loop: true },
    gameover: { src: '/sfx/gameover-bgm.mp3', audio: null, wanted: false, unlockAttached: false, baseVolume: 0.44, loop: true },
    finalDarkFlicker: { src: '/sfx/final-dark-flicker.mp3', audio: null, wanted: false, unlockAttached: false, baseVolume: 1.0, loop: false }
  };

  private getAudioContext(): AudioContext | null {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();

        // Soft limiter curve (transparent below 0.85, prevents harsh digital clipping above 1.0)
        const shaper = this.ctx.createWaveShaper();
        const curve = new Float32Array(1024);
        for (let i = 0; i < 1024; i++) {
          const x = (i * 2) / 1023 - 1;
          curve[i] = Math.abs(x) < 0.85 ? x : Math.tanh(x * 1.15);
        }
        shaper.curve = curve;
        shaper.oversample = '2x';
        shaper.connect(this.ctx.destination);

        this.sfxBus = this.ctx.createGain();
        this.sfxBus.gain.value = this.sfxMuted ? 0 : 1.65;
        this.sfxBus.connect(shaper);

        this.musicBus = this.ctx.createGain();
        this.musicBus.gain.value = 1;
        this.musicBus.connect(shaper);
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private updateMusicVolumes() {
    for (const [key, track] of Object.entries(this.bgmTracks)) {
      if (track.audio) {
        const duck = key === 'final' ? this.finalDuckScale : 1;
        track.audio.volume = Math.min(1, track.baseVolume * (this.musicVolume / 10) * duck);
      }
    }
  }

  private playTone(
    channel: 'sfx' | 'music',
    freq: number,
    duration: number,
    type: OscillatorType = 'triangle',
    gainVal = 0.14,
    delay = 0
  ) {
    if (channel === 'sfx' && (this.sfxMuted || this.sfxVolume <= 0)) return;
    if (channel === 'music' && (this.musicMuted || this.musicVolume <= 0)) return;

    const ctx = this.getAudioContext();
    if (!ctx) return;

    const level = channel === 'sfx' ? this.sfxVolume : this.musicVolume;
    const scaledGain = Math.max(0.0002, gainVal * (level / 10));
    const schedule = () => {
      if (channel === 'sfx' && (this.sfxMuted || this.sfxVolume <= 0)) return;
      if (channel === 'music' && (this.musicMuted || this.musicVolume <= 0)) return;
      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(scaledGain, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      const bus = channel === 'sfx' ? this.sfxBus : this.musicBus;
      gain.connect(bus || ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    };

    if (ctx.state === 'suspended') {
      ctx.resume().then(schedule).catch(() => {});
    } else {
      schedule();
    }
  }

  // ---------- SFX Channel Controls ----------
  isSfxMuted(): boolean {
    return this.sfxMuted;
  }

  setSfxMuted(muted: boolean) {
    this.sfxMuted = muted;
    if (this.sfxBus && this.ctx) {
      this.sfxBus.gain.setTargetAtTime(muted ? 0 : 1.65, this.ctx.currentTime, 0.015);
    }
    if (muted) {
      this.stopBell();
    }
  }

  getSfxVolume(): number {
    return this.sfxVolume;
  }

  setSfxVolume(level: number) {
    this.sfxVolume = Math.min(10, Math.max(0, Math.round(level)));
    if (this.bellAudio) {
      this.bellAudio.volume = Math.min(1, this.sfxVolume / 10);
    }
    if (this.endBellAudio) {
      this.endBellAudio.volume = Math.min(1, this.sfxVolume / 10);
    }
    if (this.championAudio) {
      this.championAudio.volume = Math.min(1, this.sfxVolume / 10);
    }
    if (this.killingFloorAudio) {
      this.killingFloorAudio.volume = Math.min(1, this.sfxVolume / 10);
    }
    if (this.minigameKillAudio) {
      this.minigameKillAudio.volume = Math.min(1, this.sfxVolume / 10);
    }
    if (this.finalMoveAudio) {
      this.finalMoveAudio.volume = Math.min(1, this.sfxVolume / 10);
    }
  }

  // ---------- Music Channel Controls ----------
  isMusicMuted(): boolean {
    return this.musicMuted;
  }

  setMusicMuted(muted: boolean) {
    this.musicMuted = muted;
    if (muted) {
      this.stopSuspense();
      this.pauseTrack('lobby');
      this.pauseTrack('question');
      this.pauseTrack('minigame');
      this.pauseTrack('flicker');
      this.pauseTrack('curtain');
      this.pauseTrack('final');
      this.pauseTrack('gameover');
      this.pauseTrack('finalDarkFlicker');
    } else {
      if (this.bgmTracks.lobby.wanted) this.tryPlayTrack('lobby');
      if (this.bgmTracks.question.wanted) this.tryPlayTrack('question');
      if (this.bgmTracks.minigame.wanted) this.tryPlayTrack('minigame');
      if (this.bgmTracks.flicker.wanted) this.tryPlayTrack('flicker');
      if (this.bgmTracks.curtain.wanted) this.tryPlayTrack('curtain');
      if (this.bgmTracks.final.wanted) this.tryPlayTrack('final');
      if (this.bgmTracks.gameover.wanted) this.tryPlayTrack('gameover');
      if (this.bgmTracks.finalDarkFlicker.wanted) this.tryPlayTrack('finalDarkFlicker');
    }
  }

  setPaused(paused: boolean) {
    if (paused) {
      this.stopSuspense();
      this.pauseTrack('lobby');
      this.pauseTrack('question');
      this.pauseTrack('minigame');
      this.pauseTrack('flicker');
      this.pauseTrack('curtain');
      this.pauseTrack('final');
      this.pauseTrack('gameover');
      this.pauseTrack('finalDarkFlicker');
      this.stopBell();
      if (this.ctx && this.ctx.state === 'running') {
        void this.ctx.suspend().catch(() => {});
      }
    } else if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
  }

  getMusicVolume(): number {
    return this.musicVolume;
  }

  setMusicVolume(level: number) {
    this.musicVolume = Math.min(10, Math.max(0, Math.round(level)));
    this.updateMusicVolumes();
  }

  // ---------- Background Music ----------
  private pauseTrack(key: 'lobby' | 'question' | 'minigame' | 'flicker' | 'curtain' | 'final' | 'gameover' | 'finalDarkFlicker') {
    const track = this.bgmTracks[key];
    if (track.audio && !track.audio.paused) {
      track.audio.pause();
    }
  }

  private stopTrack(key: 'lobby' | 'question' | 'minigame' | 'flicker' | 'curtain' | 'final' | 'gameover' | 'finalDarkFlicker', resetTime = true) {
    const track = this.bgmTracks[key];
    track.wanted = false;
    if (track.audio) {
      track.audio.pause();
      if (resetTime) {
        track.audio.currentTime = 0;
      }
    }
  }

  private tryPlayTrack(key: 'lobby' | 'question' | 'minigame' | 'flicker' | 'curtain' | 'final' | 'gameover' | 'finalDarkFlicker') {
    const track = this.bgmTracks[key];
    if (!track.wanted || this.musicMuted || this.musicVolume <= 0) return;
    if (!track.audio) {
      const audio = new Audio(track.src);
      audio.loop = track.loop;
      audio.preload = 'auto';
      audio.addEventListener('ended', () => {
        if (track.loop && track.wanted && !this.musicMuted && this.musicVolume > 0) {
          audio.currentTime = 0;
          audio.play().catch(() => {});
        } else if (!track.loop) {
          track.wanted = false;
        }
      });
      track.audio = audio;
    }
    const duck = key === 'final' ? this.finalDuckScale : 1;
    track.audio.volume = Math.min(1, track.baseVolume * (this.musicVolume / 10) * duck);
    track.audio.play().catch(() => {
      if (track.unlockAttached) return;
      track.unlockAttached = true;
      const unlock = () => {
        window.removeEventListener('pointerdown', unlock);
        window.removeEventListener('keydown', unlock);
        track.unlockAttached = false;
        if (track.wanted) this.tryPlayTrack(key);
      };
      window.addEventListener('pointerdown', unlock, { once: true });
      window.addEventListener('keydown', unlock, { once: true });
    });
  }

  startLobbyBgm() {
    this.bgmTracks.lobby.wanted = true;
    this.getAudioContext();
    this.tryPlayTrack('lobby');
  }

  pauseLobbyBgm() {
    this.bgmTracks.lobby.wanted = false;
    this.pauseTrack('lobby');
  }

  stopLobbyBgm() {
    this.stopTrack('lobby');
  }

  startQuestionBgm() {
    this.bgmTracks.question.wanted = true;
    this.getAudioContext();
    this.tryPlayTrack('question');
  }

  pauseQuestionBgm() {
    this.bgmTracks.question.wanted = false;
    this.pauseTrack('question');
  }

  stopQuestionBgm(resetTime = false) {
    this.stopTrack('question', resetTime);
  }

  startMinigameBgm() {
    this.bgmTracks.minigame.wanted = true;
    this.getAudioContext();
    this.tryPlayTrack('minigame');
  }

  pauseMinigameBgm() {
    this.bgmTracks.minigame.wanted = false;
    this.pauseTrack('minigame');
  }

  stopMinigameBgm(resetTime = false) {
    this.stopTrack('minigame', resetTime);
  }

  startFlickerBgm() {
    this.bgmTracks.flicker.wanted = true;
    this.getAudioContext();
    this.tryPlayTrack('flicker');
  }

  pauseFlickerBgm() {
    this.bgmTracks.flicker.wanted = false;
    this.pauseTrack('flicker');
  }

  stopFlickerBgm() {
    this.stopTrack('flicker');
  }

  startCurtainBgm() {
    this.bgmTracks.curtain.wanted = true;
    this.getAudioContext();
    this.tryPlayTrack('curtain');
  }

  pauseCurtainBgm() {
    this.bgmTracks.curtain.wanted = false;
    this.pauseTrack('curtain');
  }

  stopCurtainBgm() {
    this.stopTrack('curtain');
  }

  startFinalBgm() {
    this.bgmTracks.final.wanted = true;
    this.getAudioContext();
    this.tryPlayTrack('final');
  }

  pauseFinalBgm() {
    this.bgmTracks.final.wanted = false;
    this.pauseTrack('final');
  }

  stopFinalBgm(resetTime = false) {
    this.stopTrack('final', resetTime);
  }

  startGameOverBgm() {
    this.bgmTracks.gameover.wanted = true;
    this.getAudioContext();
    this.tryPlayTrack('gameover');
  }

  pauseGameOverBgm() {
    this.bgmTracks.gameover.wanted = false;
    this.pauseTrack('gameover');
  }

  stopGameOverBgm(resetTime = false) {
    this.stopTrack('gameover', resetTime);
  }

  startFinalDarkFlicker() {
    if (this.finalDuckTimer !== null) {
      window.clearTimeout(this.finalDuckTimer);
      this.finalDuckTimer = null;
    }
    this.stopTrack('finalDarkFlicker', true);
    this.finalDuckScale = 0.3;
    this.updateMusicVolumes();
    this.bgmTracks.finalDarkFlicker.wanted = true;
    this.getAudioContext();
    this.tryPlayTrack('finalDarkFlicker');
    this.finalDuckTimer = window.setTimeout(() => {
      this.finalDuckTimer = null;
      this.finalDuckScale = 1;
      this.updateMusicVolumes();
    }, 3200);
  }

  stopFinalDarkFlicker() {
    if (this.finalDuckTimer !== null) {
      window.clearTimeout(this.finalDuckTimer);
      this.finalDuckTimer = null;
    }
    this.finalDuckScale = 1;
    this.updateMusicVolumes();
    this.stopTrack('finalDarkFlicker', true);
  }

  startSuspense() {
    if (this.musicMuted || this.musicVolume <= 0 || this.suspenseTimer !== null) return;
    const bassNotes = [110, 110, 116.54, 103.83];
    this.suspenseTimer = window.setInterval(() => {
      if (this.musicMuted || this.musicVolume <= 0) return;
      const note = bassNotes[this.suspenseStep % bassNotes.length];
      this.suspenseStep += 1;
      this.playTone('music', note, 0.36, 'sine', 0.032, 0);
      this.playTone('music', note * 2, 0.14, 'triangle', 0.012, 0.22);
    }, 900);
  }

  stopSuspense() {
    if (this.suspenseTimer !== null) {
      window.clearInterval(this.suspenseTimer);
      this.suspenseTimer = null;
    }
  }

  // ---------- Sound Effects (SFX) ----------
  join() {
    this.playTone('sfx', 523.25, 0.12, 'sine', 0.1);
    this.playTone('sfx', 659.25, 0.16, 'sine', 0.1, 0.08);
  }

  questionReveal() {
    this.playTone('sfx', 330, 0.14, 'triangle', 0.12, 0);
    this.playTone('sfx', 440, 0.18, 'triangle', 0.14, 0.09);
    this.playTone('sfx', 587.33, 0.28, 'triangle', 0.14, 0.18);
  }

  tick() {
    this.playTone('sfx', 880, 0.05, 'sine', 0.05);
  }

  heartbeat() {
    this.playTone('sfx', 68, 0.12, 'sine', 0.16, 0);
    this.playTone('sfx', 54, 0.16, 'sine', 0.12, 0.13);
  }

  private stopBell() {
    for (const audio of [this.bellAudio, this.endBellAudio, this.championAudio, this.killingFloorAudio, this.minigameKillAudio, this.finalMoveAudio]) {
      if (audio) {
        audio.pause();
        if (audio.readyState >= 1) {
          audio.currentTime = 0;
        }
      }
    }
  }

  championReveal() {
    if (this.sfxMuted || this.sfxVolume <= 0) return;
    if (!this.championAudio) {
      this.championAudio = new Audio('/sfx/champion-applause.mp3');
      this.championAudio.preload = 'auto';
    }
    this.championAudio.pause();
    if (this.championAudio.readyState >= 1) {
      this.championAudio.currentTime = 0;
    }
    this.championAudio.volume = Math.min(1, this.sfxVolume / 10);
    this.championAudio.play().catch(() => {});
  }

  stopChampionReveal() {
    if (this.championAudio) {
      this.championAudio.pause();
      if (this.championAudio.readyState >= 1) {
        this.championAudio.currentTime = 0;
      }
    }
  }

  /** Uploaded timer start/end MP3s played via HTMLAudioElement, controlled by SFX volume/mute. */
  towerBell(intensity: 'start' | 'end' = 'end') {
    if (this.sfxMuted || this.sfxVolume <= 0) return;
    let audio: HTMLAudioElement;
    if (intensity === 'end') {
      if (!this.endBellAudio) {
        this.endBellAudio = new Audio('/sfx/timer-end.mp3');
        this.endBellAudio.preload = 'auto';
      }
      audio = this.endBellAudio;
    } else {
      if (!this.bellAudio) {
        this.bellAudio = new Audio('/sfx/timer-bell.mp3');
        this.bellAudio.preload = 'auto';
      }
      audio = this.bellAudio;
    }
    audio.pause();
    if (audio.readyState >= 1) {
      audio.currentTime = 0;
    }
    audio.volume = Math.min(1, (intensity === 'end' ? 1.0 : 0.7) * (this.sfxVolume / 10));
    audio.play().catch(() => {});
  }

  correct() {
    this.playTone('sfx', 523.25, 0.14, 'triangle', 0.14, 0);
    this.playTone('sfx', 659.25, 0.14, 'triangle', 0.14, 0.1);
    this.playTone('sfx', 783.99, 0.28, 'triangle', 0.16, 0.2);
  }

  wrong() {
    this.playTone('sfx', 196, 0.22, 'sawtooth', 0.09, 0);
    this.playTone('sfx', 146.83, 0.38, 'sawtooth', 0.11, 0.16);
  }

  killingFloor() {
    if (this.sfxMuted || this.sfxVolume <= 0) return;
    if (!this.killingFloorAudio) {
      this.killingFloorAudio = new Audio('/sfx/killing-floor.mp3');
      this.killingFloorAudio.preload = 'auto';
    }
    this.killingFloorAudio.pause();
    if (this.killingFloorAudio.readyState >= 1) {
      this.killingFloorAudio.currentTime = 0;
    }
    this.killingFloorAudio.volume = Math.min(1, this.sfxVolume / 10);
    this.killingFloorAudio.play().catch(() => {});
  }

  minigameKill() {
    if (this.sfxMuted || this.sfxVolume <= 0) return;
    if (!this.minigameKillAudio) {
      this.minigameKillAudio = new Audio('/sfx/minigame-kill.mp3');
      this.minigameKillAudio.preload = 'auto';
    }
    this.minigameKillAudio.pause();
    if (this.minigameKillAudio.readyState >= 1) {
      this.minigameKillAudio.currentTime = 0;
    }
    this.minigameKillAudio.volume = Math.min(1, this.sfxVolume / 10);
    this.minigameKillAudio.play().catch(() => {});
  }

  finalMove() {
    if (this.sfxMuted || this.sfxVolume <= 0) return;
    if (!this.finalMoveAudio) {
      this.finalMoveAudio = new Audio('/sfx/final-move.mp3');
      this.finalMoveAudio.preload = 'auto';
    }
    this.finalMoveAudio.pause();
    if (this.finalMoveAudio.readyState >= 1) {
      this.finalMoveAudio.currentTime = 0;
    }
    this.finalMoveAudio.volume = Math.min(1, this.sfxVolume / 10);
    this.finalMoveAudio.play().catch(() => {});
  }

  chaliceClink() {
    this.playTone('sfx', 1046.5, 0.14, 'sine', 0.09, 0);
    this.playTone('sfx', 1567.98, 0.22, 'sine', 0.07, 0.04);
  }

  chaliceReveal(safe: boolean) {
    if (safe) {
      this.playTone('sfx', 587.33, 0.14, 'sine', 0.11, 0);
      this.playTone('sfx', 880, 0.22, 'sine', 0.12, 0.09);
    } else {
      this.playTone('sfx', 164.81, 0.25, 'sawtooth', 0.09, 0);
      this.playTone('sfx', 123.47, 0.35, 'sawtooth', 0.1, 0.15);
    }
  }

  diceRoll() {
    [0, 0.06, 0.13, 0.21, 0.3].forEach((d, i) => {
      this.playTone('sfx', 360 + i * 55, 0.04, 'square', 0.05, d);
    });
  }

  mathHit(streak: number) {
    const base = 523.25 + Math.min(streak, 4) * 85;
    this.playTone('sfx', base, 0.12, 'triangle', 0.12, 0);
    this.playTone('sfx', base * 1.25, 0.16, 'triangle', 0.11, 0.07);
  }

  mathMiss() {
    this.playTone('sfx', 155, 0.16, 'sawtooth', 0.08, 0);
  }

  wordLock(safe: boolean) {
    if (safe) {
      this.playTone('sfx', 659.25, 0.1, 'triangle', 0.11, 0);
      this.playTone('sfx', 987.77, 0.18, 'triangle', 0.11, 0.08);
    } else {
      this.playTone('sfx', 185, 0.24, 'sawtooth', 0.09, 0);
      this.playTone('sfx', 138.59, 0.28, 'sawtooth', 0.1, 0.12);
    }
  }

  finalStep() {
    this.playTone('sfx', 440, 0.09, 'sine', 0.09, 0);
    this.playTone('sfx', 554.37, 0.12, 'sine', 0.09, 0.06);
  }

  victory() {
    [523.25, 659.25, 783.99, 1046.5].forEach((n, i) => this.playTone('sfx', n, 0.28, 'triangle', 0.14, i * 0.11));
  }
}

export const sfx = new SoundEngine();
