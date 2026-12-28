"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import GameGuide from "./game-guide";
import { PatchNotes, PatchNoteIcon } from "./patch-notes";
import { GAME_VERSION } from "./releases";
import { useAuth } from "@/lib/supabase/auth-context";
import AccountMenu from "@/components/account-menu";
import { Dashboard, TrophyIcon } from "./dashboard";
import { GameResult, type RunResult, type SaveStatus } from "./game-result";
import { BOSSES } from "./bosses";
import { drawBoss } from "./boss-art";
import { drawBossProjectile } from "./boss-effects";
import { drawPlayerFlight } from "./player-flight";
import { drawAnimatedEnemy } from "./enemy-animation";
import hudStyles from "./stage-hud.module.css";
import type { MyRecords } from "@/lib/scores";
import { canSaveScore } from "@/lib/scores-auth";
import { clamp, createTrainingWorld, ENEMIES, ENEMY_PROJECTILE_SCALE, freshWorld, HEIGHT, HIT_EFFECT_SECONDS, itemLetter, MAX_BOMBS, MAX_HEALTH, MAX_MISSILES, POWER_SECONDS, STAGES, SUPER_MOVE_MULTIPLIER, SUPER_SECONDS, stepWorld, activateBomb, WIDTH, type SoundEvent } from "./flyman-engine";
import { BossTrainingSetup } from "./boss-training-setup";
import { formatTrainingTime, TRAINING_DIFFICULTIES, type TrainingSettings } from "./training-config";

type Mode = "start" | "playing" | "paused" | "confirm-quit" | "settings" | "over" | "training-result";
type Preferences = { theme: "dark" | "light"; volume: number; sfxVolume: number };
const DEFAULT_PREFERENCES: Preferences = { theme: "dark", volume: 3, sfxVolume: 3 };
const PREFERENCES_KEY = "flyman-preferences-v2";

function VolumeControl({ label, value, onChange }: { label: string; value: number; onChange: (value: number) => void }) {
  return <div className="settings-group">
    <h3>{label}</h3>
    <div className="volume-control" role="group" aria-label={label}>
      <button type="button" className="volume-step" aria-label={`${label} 줄이기`} disabled={value === 0}
        onClick={() => onChange(Math.max(0, value - 1))}>−</button>
      <div className="volume-wave">
        {[1, 2, 3, 4, 5].map(level => <button key={level} type="button"
          aria-label={`${label} ${level * 20}%`} aria-pressed={value === level}
          className={`wave-button wave-level-${level} ${level <= value ? "wave-lit" : ""}`}
          onClick={() => onChange(level)}><span aria-hidden="true" /></button>)}
        {value === 0 && <div className="volume-mute-overlay" role="status" aria-label={`${label} 음소거`}>
          <svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor" shapeRendering="crispEdges" aria-hidden="true">
            <path d="M2 9h5V7h2V5h2V3h3v18h-3v-2H9v-2H7v-2H2z" />
            <path d="M16 8h2v2h2V8h2v2h-2v2h-2v2h-2v2h2v-2h2v-2h2v2h-2v2h-2v-2h-2v-2h2v-2h-2z" />
          </svg>
        </div>}
      </div>
      <button type="button" className="volume-step" aria-label={`${label} 높이기`} disabled={value === 5}
        onClick={() => onChange(Math.min(5, value + 1))}>+</button>
    </div>
  </div>;
}
type Loadout = { bullet: number; tracking: number; splash: number; shield: boolean };
const INITIAL_LOADOUT: Loadout = { bullet: 1, tracking: 0, splash: 0, shield: false };

function LoadoutDisplay({ loadout }: { loadout: Loadout }) {
  const rows = [
    { name: "탄환", icon: "box-bullet", level: loadout.bullet, max: 8 },
    { name: "트래커", icon: "box-T", level: loadout.tracking, max: MAX_MISSILES },
    { name: "헬파이어", icon: "box-H", level: loadout.splash, max: MAX_MISSILES },
    { name: "방어", icon: "shield", level: Number(loadout.shield), max: 1 },
  ];
  return <div className="loadout-panel" aria-label="무기 및 보호막 강화 현황">
    {rows.map(row => <div className="loadout-row" key={row.name}>
      <Image src={`/game/pixel/${row.icon}.png`} alt="" width={20} height={20} unoptimized />
      <span>{row.name}</span><strong>{row.level}/{row.max}</strong>
      <div className="loadout-segments" aria-hidden="true">
        {Array.from({ length: row.max }, (_, i) => <i key={i} className={i < row.level ? "active" : ""} />)}
      </div>
    </div>)}
  </div>;
}

function GameDialog({ title, onClose, children }: {
  title: string; onClose: () => void; children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return <dialog ref={ref} className={title === "서바이벌 모드" ? "game-dialog notice-dialog" : title === "게임 가이드" || title === "패치노트" || title === "CREDITS" ? "game-dialog guide-dialog" : title === "대시보드" ? "game-dialog guide-dialog dashboard-dialog" : title === "환경설정" ? "game-dialog settings-dialog" : "game-dialog"} aria-label={title}
    onCancel={(event) => { event.preventDefault(); onClose(); }}>
    <button className="dialog-close" type="button" onClick={onClose} aria-label="닫기">×</button>
    <h2>{title}</h2>
    {children}
  </dialog>;
}

const spriteNames = [
  "player", "bee", "butterfly", "beetle", "fly", "mosquito", "spider", "mini-spider", "deermon",
  "bullet-shot", "sting", "radial", "poison", "tracking", "splash", "shield-ring",
  "medal", "box-bullet", "box-T", "box-H", "shield", "heal-pack", "bomb", "super-star", "power",
  "boss-1", "boss-2", "boss-2-body", "boss-2-tail", "boss-3", "boss-4", "boss-5", "boss-6",
];

function drawExplosion(ctx: CanvasRenderingContext2D, x: number, y: number, age: number, radius: number, hit?: boolean, pickup?: boolean) {
  const progress = clamp(age / (hit ? 0.16 : 0.42), 0, 1);
  const pixel = hit ? 3 : 5;
  const colors = pickup ? ["#e7fbff", "#a9edff", "#64cfff", "#429fef"] : ["#fff5b5", "#ffcc42", "#ff7530", "#c83b25"];
  const count = hit ? 8 : 16;
  const reach = radius * (0.25 + progress * 0.85);
  for (let i = 0; i < count; i++) {
    const angle = i * Math.PI * 2 / count;
    const distance = reach * (i % 2 ? 0.7 : 1);
    const px = Math.round((x + Math.cos(angle) * distance) / pixel) * pixel;
    const py = Math.round((y + Math.sin(angle) * distance) / pixel) * pixel;
    ctx.fillStyle = colors[Math.min(3, Math.floor(progress * 3) + i % 2)];
    const size = progress > 0.7 ? pixel : pixel * 2;
    ctx.fillRect(px, py, size, size);
  }
  if (progress < 0.55) {
    const size = Math.max(pixel, Math.round(radius * (1 - progress) / pixel / 2) * pixel);
    ctx.fillStyle = pickup ? "#d5f8ff" : "#fff2ae";
    ctx.fillRect(x - size / 2, y - pixel / 2, size, pixel);
    ctx.fillRect(x - pixel / 2, y - size / 2, pixel, size);
  }
}

function drawSuperShot(ctx: CanvasRenderingContext2D, x: number, y: number, vx: number, vy: number) {
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.rotate(Math.atan2(vy, vx) + Math.PI / 2);
  ctx.fillStyle = "#8439e6";
  ctx.fillRect(-10, -13, 20, 30);
  ctx.fillRect(-6, -20, 12, 40);
  ctx.fillStyle = "#d581ff";
  ctx.fillRect(-7, -13, 14, 27);
  ctx.fillStyle = "#f8d8ff";
  ctx.fillRect(-3, -16, 6, 27);
  ctx.restore();
}

function drawBombEffect(ctx: CanvasRenderingContext2D, remaining: number) {
  const elapsed = 1.8 - remaining;
  if (elapsed < 0.7) {
    const y = HEIGHT + 260 - elapsed / 0.7 * (HEIGHT + 520);
    ctx.save();
    ctx.translate(WIDTH / 2, y);
    ctx.fillStyle = "#101b20a8";
    const wing = [[0,-160],[42,-55],[260,38],[260,65],[150,28],[116,64],[70,38],[38,76],[0,48],[-38,76],[-70,38],[-116,64],[-150,28],[-260,65],[-260,38],[-42,-55]];
    ctx.beginPath();
    wing.forEach(([x, py], i) => { if (i === 0) ctx.moveTo(x, py); else ctx.lineTo(x, py); });
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  } else {
    const age = elapsed - 0.7;
    const progress = Math.min(1, age / 1.1);
    ctx.fillStyle = `rgba(255, 225, 157, ${Math.max(0, 0.7 - progress * 1.7)})`;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    for (let i = 0; i < 16; i++) {
      const x = 55 + ((i * 197) % (WIDTH - 90));
      const y = 70 + ((i * 283) % (HEIGHT - 140));
      const localAge = age - (i % 4) * 0.075;
      if (localAge >= 0 && localAge < 0.8) drawExplosion(ctx, x, y, localAge / 2, 100 + (i % 3) * 30);
    }
  }
}

export default function FlymanGame() {
  const { user, loading: authLoading } = useAuth();
  const authUserId = user?.id ?? null;
  const userId = canSaveScore(user) ? user!.id : null;
  const run = useRef<{ id: string; userId: string | null } | null>(null);
  const saveAttempted = useRef(false);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
  const [result, setResult] = useState<RunResult | null>(null);
  const [endedEarly, setEndedEarly] = useState(false);
  const [records, setRecords] = useState<MyRecords | null>(null);
  const [playedSignedIn, setPlayedSignedIn] = useState(false);
  const saving = useRef(false);
  const [dashboardOpen, setDashboardOpen] = useState(false);
  const [patchNotesOpen, setPatchNotesOpen] = useState(false);
  const [creditsOpen, setCreditsOpen] = useState(false);
  const [mode, setMode] = useState<Mode>("start");
  const [titlePage, setTitlePage] = useState<"main" | "modes" | "practice">("main");
  const [survivalNotice, setSurvivalNotice] = useState(false);
  const [practiceStage, setPracticeStage] = useState<number | null>(null);
  const trainingRun = useRef<{ settings: TrainingSettings; id: string; userId: string | null; attempted: boolean } | null>(null);
  const [trainingActive, setTrainingActive] = useState(false);
  const [trainingMs, setTrainingMs] = useState(0);
  const [trainingResult, setTrainingResult] = useState<{ completed: boolean; timeMs: number } | null>(null);
  const [trainingSaveStatus, setTrainingSaveStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [guideOpen, setGuideOpen] = useState(false);
  const [homeSettings, setHomeSettings] = useState(false);
  const [score, setScore] = useState(0);
  const [health, setHealth] = useState(MAX_HEALTH);
  const [bombs, setBombs] = useState(3);
  const [stage, setStage] = useState(1);
  const [freeMode, setFreeMode] = useState(false);
  const [freeLevel, setFreeLevel] = useState(1);
  const [bossActive, setBossActive] = useState(false);
  const [victory, setVictory] = useState(false);
  const bossGauge = useRef<HTMLDivElement>(null);
  const [lightning, setLightning] = useState(0);
  const [slowed, setSlowed] = useState(false);
  const [poisoned, setPoisoned] = useState(false);
  const [superSeconds, setSuperSeconds] = useState(0);
  const [powerSeconds, setPowerSeconds] = useState(0);
  const superActive = superSeconds > 0;
  const [loadout, setLoadout] = useState<Loadout>(INITIAL_LOADOUT);
  const [preferences, setPreferences] = useState<Preferences>(DEFAULT_PREFERENCES);
  const preferencesRef = useRef(DEFAULT_PREFERENCES);
  const audioRef = useRef<HTMLAudioElement>(null);
  const superAudioRef = useRef<HTMLAudioElement>(null);
  const musicUrls = useRef<{ normal?: string; super?: string }>({});
  const titleAudioRef = useRef<HTMLAudioElement>(null);
  const titleEnabled = useRef(true);
  const titleGraph = useRef<{ context: AudioContext; gain: GainNode } | null>(null);
  const lastAuthUser = useRef<string | null | undefined>(undefined);
  const [spaceTransition, setSpaceTransition] = useState(false);
  const superTrack = useRef(false);
  const trackChangeId = useRef(0);
  const musicWanted = useRef(false);
  const audioGraph = useRef<{ context: AudioContext; gain: GainNode } | null>(null);
  const boomBuffer = useRef<AudioBuffer | null>(null);
  const boomSources = useRef<AudioBufferSourceNode[]>([]);
  const boomTimers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const boomAudio = useRef<HTMLAudioElement[]>([]);
  const soundBuffers = useRef<Partial<Record<SoundEvent, AudioBuffer>>>({});
  const soundSources = useRef<AudioBufferSourceNode[]>([]);
  const soundAudio = useRef<HTMLAudioElement[]>([]);
  const soundsLoaded = useRef(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const superGauge = useRef<HTMLDivElement>(null);
  const powerGauge = useRef<HTMLDivElement>(null);
  const world = useRef(freshWorld());
  const keys = useRef(new Set<string>());
  const dragging = useRef<number | null>(null);
  const lastDragPosition = useRef<{ x: number; y: number } | null>(null);
  const sprites = useRef<Record<string, HTMLImageElement>>({});

  useEffect(() => {
    if (authLoading) return;
    const id = authUserId;
    const firstEntry = lastAuthUser.current === undefined;
    const signedIn = !!id && lastAuthUser.current !== id;
    if (!firstEntry && !signedIn) { lastAuthUser.current = id; return; }
    let timer: ReturnType<typeof setTimeout>;
    const frame = requestAnimationFrame(() => {
      lastAuthUser.current = id;
      setSpaceTransition(true);
      timer = setTimeout(() => setSpaceTransition(false), 1000);
    });
    return () => { cancelAnimationFrame(frame); clearTimeout(timer); };
  }, [authLoading, authUserId]);

  useEffect(() => {
    const audio = titleAudioRef.current;
    if (!audio) return;
    if (mode !== "start") { audio.pause(); return; }
    const syncTitleVolume = () => {
      const volume = preferencesRef.current.volume / 5 * 0.8;
      if (titleGraph.current) titleGraph.current.gain.gain.value = volume;
      else audio.volume = volume;
    };
    syncTitleVolume();
    const playTitle = () => {
      if (titleEnabled.current && audio.paused && !document.hidden) {
        void audio.play().then(() => {
          if (!titleEnabled.current) audio.pause();
        }).catch(() => {});
      }
    };
    const onVisible = () => { if (!document.hidden) playTitle(); };
    const onGesture = () => {
      if (!titleEnabled.current) return;
      if (!titleGraph.current) {
        try {
          const AudioContextClass = window.AudioContext ||
            (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
          if (AudioContextClass) {
            const context = audioGraph.current?.context ?? new AudioContextClass();
            const gain = context.createGain();
            gain.gain.value = preferencesRef.current.volume / 5 * 0.8;
            context.createMediaElementSource(audio).connect(gain);
            gain.connect(context.destination);
            audio.volume = 1;
            titleGraph.current = { context, gain };
          }
        } catch { /* 기본 오디오 볼륨을 사용합니다. */ }
      }
      if (titleGraph.current) void titleGraph.current.context.resume().catch(() => {});
      playTitle();
    };
    playTitle();
    // 로그인 복귀와 페이지 복원 시 재시도하고, 자동 재생 차단 시 사용자 입력을 기다립니다.
    audio.addEventListener("canplay", playTitle);
    window.addEventListener("pageshow", playTitle);
    window.addEventListener("focus", playTitle);
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("pointerdown", onGesture);
    window.addEventListener("click", onGesture);
    window.addEventListener("touchend", onGesture);
    window.addEventListener("keydown", onGesture);
    return () => {
      audio.removeEventListener("canplay", playTitle);
      window.removeEventListener("pageshow", playTitle);
      window.removeEventListener("focus", playTitle);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("pointerdown", onGesture);
      window.removeEventListener("click", onGesture);
      window.removeEventListener("touchend", onGesture);
      window.removeEventListener("keydown", onGesture);
      audio.pause();
    };
  }, [mode]);

  useEffect(() => {
    const images: Record<string, HTMLImageElement> = {};
    for (const id of spriteNames) {
      const image = new window.Image();
      image.src = `/game/pixel/${id}.png`;
      images[id] = image;
    }
    for (const map of ["jungle", "desert", "coast", "city", "fairy", "inferno"]) {
      const image = new window.Image();
      image.src = `/game/pixel/${map}.png`;
    }
    sprites.current = images;
  }, []);

  useEffect(() => {
    try {
      const current = localStorage.getItem(PREFERENCES_KEY);
      const saved = JSON.parse(current || localStorage.getItem("flyman-preferences") || "null");
      const maxLevel = current ? 5 : 4;
      if (saved && (saved.theme === "dark" || saved.theme === "light") &&
          Number.isInteger(saved.volume) && saved.volume >= 0 && saved.volume <= maxLevel) {
        const convert = (level: number) => current ? level : Math.round(level * 1.25);
        const sfxVolume = Number.isInteger(saved.sfxVolume) && saved.sfxVolume >= 0 && saved.sfxVolume <= maxLevel
          ? convert(saved.sfxVolume) : DEFAULT_PREFERENCES.sfxVolume;
        const next: Preferences = { theme: saved.theme, volume: convert(saved.volume), sfxVolume };
        preferencesRef.current = next;
        if (titleGraph.current) titleGraph.current.gain.gain.value = next.volume / 5 * 0.8;
        else if (titleAudioRef.current) titleAudioRef.current.volume = next.volume / 5 * 0.8;
        const frame = requestAnimationFrame(() => setPreferences(next));
        return () => cancelAnimationFrame(frame);
      }
    } catch { /* 저장소를 사용할 수 없으면 기본 설정을 유지합니다. */ }
  }, []);

  const updatePreferences = (next: Preferences) => {
    preferencesRef.current = next;
    setPreferences(next);
    if (titleGraph.current) titleGraph.current.gain.gain.value = next.volume / 5 * 0.8;
    else if (titleAudioRef.current) titleAudioRef.current.volume = next.volume / 5 * 0.8;
    const volume = next.volume / 5 * 0.8 * (superTrack.current ? 0.8 : 1);
    if (audioGraph.current) audioGraph.current.gain.gain.value = volume;
    else {
      if (audioRef.current) audioRef.current.volume = next.volume / 5 * 0.8;
      if (superAudioRef.current) superAudioRef.current.volume = next.volume / 5 * 0.8 * 0.8;
    }
    try { localStorage.setItem(PREFERENCES_KEY, JSON.stringify(next)); } catch { /* 저장소 제한 */ }
  };

  // 일부 모바일 브라우저는 preload를 무시하므로 파일을 미리 받아 둡니다.
  useEffect(() => {
    const controller = new AbortController();
    const urls = musicUrls.current;
    const preload = async (kind: "normal" | "super", path: string, audio: HTMLAudioElement | null) => {
      try {
        const response = await fetch(path, { signal: controller.signal });
        if (!response.ok) return;
        const blob = await response.blob();
        if (controller.signal.aborted) return;
        const url = URL.createObjectURL(blob);
        urls[kind] = url;
        // 재생 중인 요소는 유지하고, 대기 중인 요소는 다운로드한 파일로 준비합니다.
        const active = kind === "super" ? superTrack.current : !superTrack.current;
        if (audio && (!audio.getAttribute("src") || (audio.paused && !active) ||
          (audio.paused && audio.readyState === 0))) {
          audio.src = url;
          audio.load();
          if (kind === "super") { try { audio.currentTime = 60; } catch { /* 메타데이터 대기 */ } }
        }
      } catch { /* 재생 시 네트워크 주소로 다시 시도합니다. */ }
    };
    void preload("normal", "/audio/flyman-bgm.mp3", audioRef.current);
    void preload("super", "/audio/super-mode.mp3", superAudioRef.current);
    return () => {
      controller.abort();
      for (const key of ["normal", "super"] as const) {
        if (urls[key]) URL.revokeObjectURL(urls[key]!);
        delete urls[key];
      }
    };
  }, []);

  const ensureTrack = useCallback((superMode: boolean) => {
    const audio = superMode ? superAudioRef.current : audioRef.current;
    if (audio && !audio.getAttribute("src")) {
      audio.src = (superMode ? musicUrls.current.super : musicUrls.current.normal) ??
        (superMode ? "/audio/super-mode.mp3" : "/audio/flyman-bgm.mp3");
    }
    return audio;
  }, []);

  const changeTrack = useCallback((superMode: boolean, play = true) => {
    if (superTrack.current === superMode) return;
    const changeId = ++trackChangeId.current;
    const previous = superMode ? audioRef.current : superAudioRef.current;
    superTrack.current = superMode;
    const audio = ensureTrack(superMode);
    if (!audio) return;
    if (superMode) { try { audio.currentTime = 60; } catch { /* 메타데이터 대기 */ } }
    const volume = preferencesRef.current.volume / 5 * 0.8 * (superMode ? 0.8 : 1);
    if (audioGraph.current) audioGraph.current.gain.gain.value = volume;
    else audio.volume = volume;
    if (play) {
      musicWanted.current = true;
      if (audioGraph.current) void audioGraph.current.context.resume().catch(() => {});
      // 새 음원이 실제로 재생될 때까지 이전 음악을 유지합니다.
      void audio.play().then(() => {
        if (!musicWanted.current) audio.pause();
        else if (trackChangeId.current === changeId) previous?.pause();
        else if (superTrack.current !== superMode) audio.pause();
      }).catch(() => {});
    } else {
      musicWanted.current = false;
      previous?.pause();
      audio.pause();
    }
  }, [ensureTrack]);

  const playMusic = useCallback((restart: boolean) => {
    musicWanted.current = true;
    const audio = ensureTrack(superTrack.current);
    if (!audio) return;
    if (!audioGraph.current) {
      try {
        const AudioContextClass = window.AudioContext ||
          (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (AudioContextClass) {
          const context = titleGraph.current?.context ?? new AudioContextClass();
          const gain = context.createGain();
          const normal = ensureTrack(false);
          const special = ensureTrack(true);
          if (normal) context.createMediaElementSource(normal).connect(gain);
          if (special) context.createMediaElementSource(special).connect(gain);
          gain.connect(context.destination);
          if (normal) normal.volume = 1;
          if (special) special.volume = 1;
          audioGraph.current = { context, gain };
        }
      } catch { /* 웹 오디오 미지원 환경은 기본 오디오 음량을 사용합니다. */ }
    }
    if (audioGraph.current) {
      audioGraph.current.gain.gain.value = preferencesRef.current.volume / 5 * 0.8 * (superTrack.current ? 0.8 : 1);
      void audioGraph.current.context.resume().catch(() => {});
      const context = audioGraph.current.context;
      if (!soundsLoaded.current) {
        soundsLoaded.current = true;
        const files = [
          fetch("/audio/distant-boom.wav").then(response => response.arrayBuffer())
            .then(data => context.decodeAudioData(data)).then(buffer => { boomBuffer.current = buffer; }),
          fetch("/audio/laser-shot.wav").then(response => response.arrayBuffer())
            .then(data => context.decodeAudioData(data)).then(buffer => { soundBuffers.current.shot = buffer; }),
          fetch("/audio/enemy-die.wav").then(response => response.arrayBuffer())
            .then(data => context.decodeAudioData(data)).then(buffer => { soundBuffers.current.enemyDie = buffer; }),
        ];
        void Promise.allSettled(files);
      }
    } else {
      if (audioRef.current) audioRef.current.volume = preferencesRef.current.volume / 5 * 0.8;
      if (superAudioRef.current) superAudioRef.current.volume = preferencesRef.current.volume / 5 * 0.8 * 0.8;
    }
    if (restart) { try { audio.currentTime = superTrack.current ? 60 : 0; } catch { /* 메타데이터 대기 */ } }
    const selectedSuper = superTrack.current;
    void audio.play().then(() => {
      if (!musicWanted.current) audio.pause();
      else if (superTrack.current === selectedSuper) {
        (selectedSuper ? audioRef.current : superAudioRef.current)?.pause();
      } else audio.pause();
    }).catch(() => { /* 브라우저가 재생을 차단할 수 있습니다. */ });
  }, [ensureTrack]);

  useEffect(() => {
    if (mode !== "playing") return;
    const retryMusic = () => {
      if (document.hidden) return;
      const audio = superTrack.current ? superAudioRef.current : audioRef.current;
      if (audio && (audio.paused || audioGraph.current?.context.state === "suspended")) {
        titleAudioRef.current?.pause();
        playMusic(false);
      }
    };
    window.addEventListener("touchend", retryMusic);
    window.addEventListener("click", retryMusic);
    document.addEventListener("visibilitychange", retryMusic);
    return () => {
      window.removeEventListener("touchend", retryMusic);
      window.removeEventListener("click", retryMusic);
      document.removeEventListener("visibilitychange", retryMusic);
    };
  }, [mode, playMusic]);

  const playSound = useCallback((kind: SoundEvent, overlapScale = 1) => {
    const level = preferencesRef.current.sfxVolume / 5;
    if (level <= 0) return;
    const base = kind === "shot" ? 0.64 : 0.765 * 1.1;
    const context = audioGraph.current?.context;
    const buffer = soundBuffers.current[kind];
    if (context && buffer) {
      const source = context.createBufferSource();
      const gain = context.createGain();
      source.buffer = buffer;
      gain.gain.value = base * level * overlapScale;
      source.connect(gain).connect(context.destination);
      source.onended = () => {
        source.disconnect();
        gain.disconnect();
        soundSources.current = soundSources.current.filter(item => item !== source);
      };
      source.start();
      soundSources.current.push(source);
      return;
    }
    const audio = new Audio(kind === "shot" ? "/audio/laser-shot.wav" : "/audio/enemy-die.wav");
    audio.volume = base * level * overlapScale;
    audio.onended = () => {
      soundAudio.current = soundAudio.current.filter(item => item !== audio);
    };
    soundAudio.current.push(audio);
    void audio.play().catch(() => {});
  }, []);

  const stopSounds = useCallback(() => {
    soundSources.current.forEach(source => { try { source.stop(); } catch { /* 재생 종료 */ } });
    soundSources.current = [];
    soundAudio.current.forEach(audio => audio.pause());
    soundAudio.current = [];
  }, []);

  const stopBoom = useCallback(() => {
    boomTimers.current.forEach(clearTimeout);
    boomTimers.current = [];
    boomSources.current.forEach(source => { try { source.stop(); } catch { /* 재생 종료 */ } });
    boomSources.current = [];
    boomAudio.current.forEach(audio => audio.pause());
    boomAudio.current = [];
  }, []);

  useEffect(() => {
    if (mode !== "playing" || stage !== 4 || superActive) return;
    let timer: ReturnType<typeof setTimeout>;
    const sounds: AudioBufferSourceNode[] = [];
    const strike = () => {
      setLightning(n => n + 1);
      const context = audioGraph.current?.context;
      if (context && preferencesRef.current.sfxVolume > 0) {
        const length = Math.floor(context.sampleRate * 1.6);
        const buffer = context.createBuffer(1, length, context.sampleRate);
        const samples = buffer.getChannelData(0);
        for (let i = 0; i < length; i++) samples[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 2;
        const source = context.createBufferSource();
        const filter = context.createBiquadFilter();
        const gain = context.createGain();
        filter.type = "lowpass";
        filter.frequency.value = 180;
        gain.gain.value = 0.35 * preferencesRef.current.sfxVolume / 5;
        source.buffer = buffer;
        source.connect(filter).connect(gain).connect(context.destination);
        source.onended = () => { source.disconnect(); filter.disconnect(); gain.disconnect(); };
        source.start();
        sounds.push(source);
      }
      timer = setTimeout(strike, 7000 + Math.random() * 7000);
    };
    timer = setTimeout(strike, 1800);
    return () => {
      clearTimeout(timer);
      sounds.forEach(source => { try { source.stop(); } catch { /* 재생 종료 */ } });
    };
  }, [mode, stage, superActive]);

  const detonate = useCallback(() => {
    if (mode !== "playing" || !activateBomb(world.current)) return;
    setBombs(world.current.bombs);
    stopBoom();
    const delays = [0.7, 0.9, 1.12, 1.38];
    const context = audioGraph.current?.context;
    if (context && boomBuffer.current) {
      const gain = context.createGain();
      gain.gain.value = 0.5 * preferencesRef.current.sfxVolume / 5;
      gain.connect(context.destination);
      delays.forEach((delay, index) => {
        const source = context.createBufferSource();
        source.buffer = boomBuffer.current;
        source.connect(gain);
        source.start(context.currentTime + delay);
        source.onended = () => {
          source.disconnect();
          if (index === delays.length - 1) gain.disconnect();
        };
        boomSources.current.push(source);
      });
    } else {
      boomTimers.current = delays.map(delay => setTimeout(() => {
        const audio = new Audio("/audio/distant-boom.wav");
        audio.volume = 0.5 * preferencesRef.current.sfxVolume / 5;
        boomAudio.current.push(audio);
        void audio.play().catch(() => {});
      }, delay * 1000));
    }
  }, [mode, stopBoom]);

  useEffect(() => () => {
    stopBoom();
    stopSounds();
    const graph = audioGraph.current;
    if (graph) {
      if (graph.context !== titleGraph.current?.context) void graph.context.close().catch(() => {});
      audioGraph.current = null;
    }
    if (titleGraph.current) {
      void titleGraph.current.context.close().catch(() => {});
      titleGraph.current = null;
    }
  }, [stopBoom, stopSounds]);

  const saveScore = useCallback(async () => {
    const current = run.current;
    if (!current || !current.userId || current.userId !== user?.id || !result || saving.current) return;
    saving.current = true;
    setSaveStatus("saving");
    try {
      const response = await fetch("/api/scores", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ run_id: current.id, ...result }),
      });
      if (!response.ok) throw new Error("점수 저장 실패");
      const data = await response.json();
      if (run.current === current) { setRecords(data.records ?? null); setSaveStatus("saved"); }
    } catch {
      if (run.current === current) setSaveStatus("error");
    } finally { if (run.current === current) saving.current = false; }
  }, [result, user?.id]);

  useEffect(() => {
    if (mode === "over" && run.current?.userId && !saveAttempted.current) {
      saveAttempted.current = true;
      if (run.current.userId === user?.id) void saveScore();
      else setSaveStatus("session-error");
    }
  }, [mode, user?.id, saveScore]);

  const start = useCallback(() => {
    trainingRun.current = null;
    setTrainingActive(false);
    setTrainingMs(0);
    setTrainingResult(null);
    setTrainingSaveStatus("idle");
    setTitlePage("main");
    setPracticeStage(null);
    // 클릭이 window의 타이틀 재생 핸들러까지 전달되어도 다시 재생하지 않습니다.
    titleEnabled.current = false;
    titleAudioRef.current?.pause();
    run.current = { id: crypto.randomUUID(), userId };
    setPlayedSignedIn(!!userId);
    saveAttempted.current = false;
    saving.current = false;
    setResult(null);
    setEndedEarly(false);
    setBossActive(false);
    setVictory(false);
    setRecords(null);
    setSaveStatus("idle");
    stopBoom();
    stopSounds();
    changeTrack(false, false);
    world.current = freshWorld();
    keys.current.clear();
    dragging.current = null;
    setScore(0);
    setHealth(MAX_HEALTH);
    setBombs(3);
    setStage(1);
    setFreeMode(false);
    setFreeLevel(1);
    setSlowed(false);
    setPoisoned(false);
    setSuperSeconds(0);
    setPowerSeconds(0);
    setLoadout(INITIAL_LOADOUT);
    setMode("playing");
    playMusic(true);
  }, [changeTrack, playMusic, stopBoom, stopSounds, userId]);

  const startTraining = useCallback((settings: TrainingSettings) => {
    start();
    run.current = null;
    trainingRun.current = { settings, id: crypto.randomUUID(), userId, attempted: false };
    const difficulty = TRAINING_DIFFICULTIES.find(item => item.id === settings.difficulty)!;
    world.current = createTrainingWorld(settings.stage, difficulty.multiplier, settings.loadout);
    setTrainingActive(true);
    setStage(settings.stage);
    setHealth(settings.loadout.health);
    setBombs(settings.loadout.bombs);
    setLoadout({ bullet: settings.loadout.bullet, tracking: settings.loadout.tracking,
      splash: settings.loadout.splash, shield: settings.loadout.shield });
    setBossActive(true);
  }, [start, userId]);

  const restartGame = () => {
    const settings = trainingRun.current?.settings;
    if (settings) startTraining(settings);
    else start();
  };

  const saveTraining = useCallback(async () => {
    const session = trainingRun.current;
    if (!session || !trainingResult?.completed || !session.userId || session.userId !== userId) return;
    session.attempted = true;
    setTrainingSaveStatus("saving");
    try {
      const response = await fetch("/api/boss-training", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ run_id: session.id, boss_stage: session.settings.stage,
          difficulty: session.settings.difficulty, clear_time_ms: trainingResult.timeMs }),
      });
      if (!response.ok) throw new Error("연습 시간 저장 실패");
      if (trainingRun.current === session) setTrainingSaveStatus("saved");
    } catch {
      if (trainingRun.current === session) setTrainingSaveStatus("error");
    }
  }, [trainingResult, userId]);

  useEffect(() => {
    if (mode === "training-result" && trainingResult?.completed && trainingRun.current &&
      !trainingRun.current.attempted && trainingRun.current.userId && trainingRun.current.userId === userId)
      void saveTraining();
  }, [mode, trainingResult, userId, saveTraining]);

  const pause = useCallback(() => {
    musicWanted.current = false;
    trackChangeId.current++;
    stopBoom();
    stopSounds();
    keys.current.clear();
    dragging.current = null;
    audioRef.current?.pause();
    superAudioRef.current?.pause();
    setMode("paused");
  }, [stopBoom, stopSounds]);

  const confirmQuit = () => {
    const w = world.current;
    if (trainingRun.current) {
      setTrainingResult({ completed: false, timeMs: Math.round(w.elapsed * 1000) });
      setMode("training-result");
      return;
    }
    setEndedEarly(true);
    setResult({ score: w.score, stage: w.stage, play_time_seconds: Math.max(1, Math.ceil(w.elapsed)) });
    setMode("over");
  };

  const resume = useCallback(() => {
    setMode("playing");
    playMusic(false);
  }, [playMusic]);

  const goHome = () => {
    musicWanted.current = false;
    trackChangeId.current++;
    trainingRun.current = null;
    setTrainingActive(false);
    setTrainingResult(null);
    setTitlePage("main");
    setPracticeStage(null);
    stopBoom();
    stopSounds();
    audioRef.current?.pause();
    superAudioRef.current?.pause();
    changeTrack(false, false);
    if (audioRef.current) audioRef.current.currentTime = 0;
    if (superAudioRef.current) { try { superAudioRef.current.currentTime = 60; } catch { /* 메타데이터 대기 */ } }
    titleEnabled.current = true;
    setMode("start");
  };

  const restartFromPause = () => {
    const stage = trainingRun.current?.settings.stage;
    if (stage === undefined) {
      restartGame();
      return;
    }
    goHome();
    setTitlePage("practice");
    setPracticeStage(stage);
  };

  useEffect(() => {
    if (mode !== "playing") return;
    const pressedKeys = keys.current;
    const keydown = (event: KeyboardEvent) => {
      if (event.key === "Escape") { event.preventDefault(); pause(); return; }
      if (event.code === "KeyZ") {
        event.preventDefault();
        if (!event.repeat) detonate();
        return;
      }
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(event.key)) {
        event.preventDefault();
        pressedKeys.add(event.key);
      }
    };
    const keyup = (event: KeyboardEvent) => pressedKeys.delete(event.key);
    const blur = () => { pressedKeys.clear(); dragging.current = null; };
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    ctx.imageSmoothingEnabled = false;
    window.addEventListener("keydown", keydown);
    window.addEventListener("keyup", keyup);
    window.addEventListener("blur", blur);
    const visibility = () => { if (document.hidden) pause(); };
    document.addEventListener("visibilitychange", visibility);
    let frame = 0;
    let previous = 0;
    let lastScore = 0;
    let lastHealth = MAX_HEALTH;
    let lastBombs = world.current.bombs;
    let lastStage = world.current.stage;
    let lastFreeLevel = world.current.freeLevel ?? 1;
    let lastSlow = false;
    let lastPoison = false;
    let lastSuper = 0;
    let lastPower = 0;
    let lastLoadout = "";
    let lastBoss = !!world.current.boss;
    let impactActive = false;
    const stageElement = canvas.parentElement;
    const clearImpact = () => {
      stageElement?.style.removeProperty("--impact-x");
      stageElement?.style.removeProperty("--impact-y");
      stageElement?.style.removeProperty("--impact-scale");
      impactActive = false;
    };
    const draw = (id: string, x: number, y: number, w: number, h: number) => {
      const image = sprites.current[id];
      if (image?.complete && image.naturalWidth) {
        ctx.drawImage(image, Math.round(x - w / 2), Math.round(y - h / 2), w, h);
      }
    };
    const tick = (time: number) => {
      const dt = previous ? Math.min((time - previous) / 1000, 0.04) : 0;
      previous = time;
      const w = world.current;
      w.soundEvents.length = 0;
      const input = {
        dx: Number(pressedKeys.has("ArrowRight")) - Number(pressedKeys.has("ArrowLeft")),
        dy: Number(pressedKeys.has("ArrowDown")) - Number(pressedKeys.has("ArrowUp")),
      };
      let remaining = dt;
      do {
        const slice = Math.min(remaining, 1 / 60);
        stepWorld(w, slice, input);
        remaining -= slice;
      } while (remaining > 0);
      if (trainingRun.current) setTrainingMs(previous => {
        const current = Math.floor(w.elapsed * 10) * 100;
        return previous === current ? previous : current;
      });
      const enemyDeaths = w.soundEvents.filter(event => event === "enemyDie").length;
      const enemyDeathScale = enemyDeaths > 3 ? Math.sqrt(3 / enemyDeaths) : 1;
      let playedEnemyDeaths = 0;
      for (const event of w.soundEvents) {
        if (event === "enemyDie") {
          // 한 프레임에 겹쳐 발생한 처치음은 합산 음량이 튀지 않도록 낮춥니다.
          if (playedEnemyDeaths < 3) playSound(event, enemyDeathScale);
          playedEnemyDeaths++;
        } else playSound(event);
      }
      w.soundEvents.length = 0;
      if (w.score !== lastScore) { lastScore = w.score; setScore(w.score); }
      if (w.health !== lastHealth) { lastHealth = w.health; setHealth(w.health); }
      if (w.bombs !== lastBombs) { lastBombs = w.bombs; setBombs(w.bombs); }
      if (w.stage !== lastStage) { lastStage = w.stage; setStage(w.stage); }
      if (w.freeMode) setFreeMode(true);
      if (w.freeMode && w.freeLevel !== lastFreeLevel) {
        lastFreeLevel = w.freeLevel;
        setFreeLevel(w.freeLevel);
      }
      if (!!w.boss !== lastBoss) { lastBoss = !!w.boss; setBossActive(lastBoss); }
      if (bossGauge.current && w.boss) bossGauge.current.style.transform = `scaleX(${w.boss.hp / w.boss.maxHp})`;
      if ((w.slow > 0) !== lastSlow) { lastSlow = w.slow > 0; setSlowed(lastSlow); }
      if ((w.poison > 0) !== lastPoison) { lastPoison = w.poison > 0; setPoisoned(lastPoison); }
      const seconds = Math.ceil(w.superTime);
      const power = Math.ceil(w.powerTime);
      if (power !== lastPower) { lastPower = power; setPowerSeconds(power); }
      if (superGauge.current) superGauge.current.style.transform = `scaleX(${w.superTime / SUPER_SECONDS})`;
      if (powerGauge.current) powerGauge.current.style.transform = `scaleX(${w.powerTime / POWER_SECONDS})`;
      if (seconds !== lastSuper) {
        if ((seconds > 0) !== (lastSuper > 0)) changeTrack(seconds > 0);
        lastSuper = seconds;
        setSuperSeconds(seconds);
      }
      const loadoutKey = `${w.bulletCount},${w.tracking},${w.splash},${w.shield}`;
      if (loadoutKey !== lastLoadout) {
        lastLoadout = loadoutKey;
        setLoadout({ bullet: w.bulletCount, tracking: w.tracking, splash: w.splash, shield: w.shield });
      }

      const impact = w.boss?.bounce?.shake ?? 0;
      if (impact > 0 && stageElement) {
        const strength = Math.min(1, impact / .2);
        stageElement.style.setProperty("--impact-x", `${Math.sin(impact * 130) * 4 * strength}px`);
        stageElement.style.setProperty("--impact-y", `${Math.cos(impact * 115) * 4 * strength}px`);
        stageElement.style.setProperty("--impact-scale", "1.02");
        impactActive = true;
      } else if (impactActive) clearImpact();
      ctx.clearRect(0, 0, WIDTH, HEIGHT);
      for (const bullet of w.bullets) {
        if (bullet.super) { drawSuperShot(ctx, bullet.x, bullet.y, bullet.vx, bullet.vy); continue; }
        ctx.save();
        ctx.translate(Math.round(bullet.x), Math.round(bullet.y));
        ctx.rotate(Math.atan2(bullet.vy, bullet.vx) + Math.PI / 2);
        draw("bullet-shot", 0, 0, 12, 24);
        ctx.restore();
      }
      for (const bullet of w.enemyBullets) {
        if (bullet.kind === "boss" || bullet.kind === "hunter" || bullet.kind === "dust" ||
          bullet.kind === "slash" || bullet.kind === "drill") {
          ctx.save();
          ctx.translate(bullet.x, bullet.y);
          ctx.scale(bullet.sizeScale ?? 1, bullet.sizeScale ?? 1);
          drawBossProjectile(ctx, { ...bullet, x: 0, y: 0 }, w.stage, w.elapsed);
          ctx.restore();
          continue;
        }
        const sprite = bullet.kind === "sting" ? "sting" : bullet.kind === "poison" ? "poison" : "radial";
        draw(sprite, bullet.x, bullet.y, (bullet.kind === "sting" ? 15 : 18) * ENEMY_PROJECTILE_SCALE,
          (bullet.kind === "sting" ? 22 : 24) * ENEMY_PROJECTILE_SCALE);
      }
      for (const enemy of w.enemies) {
        const size = (enemy.type === 6 ? 36 : enemy.type === 7 ? 100 : 70) * .85;
        const id = ENEMIES[enemy.type].id;
        drawAnimatedEnemy(ctx, sprites.current[id], id, enemy.x, enemy.y, size, w.elapsed, enemy.phase);
      }
      for (const item of w.items) {
        if (item.kind === "super") {
          const pulse = (Math.sin(item.age * 7) + 1) / 2;
          ctx.save();
          const radius = 32 + pulse * 5;
          const glow = ctx.createRadialGradient(item.x, item.y, 8, item.x, item.y, radius);
          glow.addColorStop(0, "#fff4a6bb");
          glow.addColorStop(0.55, "#ffdc5977");
          glow.addColorStop(1, "#ffc43800");
          ctx.fillStyle = glow;
          ctx.beginPath();
          for (let i = 0; i <= 40; i++) {
            const angle = i * Math.PI * 2 / 40;
            const edge = radius * (0.88 + 0.08 * Math.sin(angle * 5 + item.age * 3) + 0.04 * Math.cos(angle * 9 - item.age * 4));
            const x = item.x + Math.cos(angle) * edge;
            const y = item.y + Math.sin(angle) * edge;
            if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
          }
          ctx.closePath();
          ctx.fill();
          for (let i = 0; i < 6; i++) {
            const angle = item.age * 2 + i * Math.PI / 3;
            const distance = 26 + Math.sin(item.age * 4 + i * 2) * 4;
            ctx.fillStyle = "#fff1a1";
            ctx.fillRect(item.x + Math.cos(angle) * distance - 2, item.y + Math.sin(angle) * distance - 2, 4, 4);
          }
          ctx.restore();
          draw("super-star", item.x, item.y, 43, 43);
          continue;
        }
        const id = item.kind === "bullet" ? "box-bullet"
          : item.kind === "missile" ? `box-${itemLetter(item)}`
          : item.kind === "heart" ? "heal-pack" : item.kind;
        draw(id, item.x, item.y, 40, 40);
      }
      for (const missile of w.missiles) {
        ctx.save();
        ctx.translate(Math.round(missile.x), Math.round(missile.y));
        ctx.rotate(Math.atan2(missile.vy, missile.vx) + Math.PI / 2);
        draw(missile.kind === "T" ? "tracking" : "splash", 0, 0, 18, 30);
        ctx.restore();
      }
      for (const burst of w.bursts) drawExplosion(ctx, burst.x, burst.y, burst.age, burst.radius, burst.hit, burst.pickup);
      if (w.superTime > 0) {
        ctx.save();
        const glow = ctx.createRadialGradient(w.x, w.y, 20, w.x, w.y, 70);
        glow.addColorStop(0, "#fff6aabb");
        glow.addColorStop(0.55, "#ffd64577");
        glow.addColorStop(1, "#ffdc4500");
        ctx.fillStyle = glow;
        ctx.fillRect(w.x - 70, w.y - 70, 140, 140);
        for (let i = 0; i < 8; i++) {
          const angle = w.elapsed * 3 + i * Math.PI / 4;
          ctx.fillStyle = "#fff29a";
          ctx.fillRect(w.x + Math.cos(angle) * 46 - 2, w.y + Math.sin(angle) * 54 - 2, 5, 5);
        }
        ctx.restore();
      }
      ctx.save();
      ctx.translate(w.x, w.y);
      const hitStrength = clamp((w.hitEffect ?? 0) / HIT_EFFECT_SECONDS, 0, 1);
      const shake = hitStrength > 0 ? Math.sin((HIT_EFFECT_SECONDS - w.hitEffect) * 95) * 6 * hitStrength : 0;
      drawPlayerFlight(ctx, sprites.current.player, {
        age: w.elapsed, neonShield: w.shield,
        neonImage: sprites.current["shield-ring"], angelShield: w.invulnerable > 0,
        opacity: w.invulnerable > 0 || w.hitInvulnerable > 0 ? (Math.sin(w.elapsed * 18) > 0 ? 1 : .3) : 1,
        shake, hitStrength,
      });
      ctx.restore();
      if (w.boss) drawBoss(ctx, w.boss, w.stage, w.x, w.y,
        sprites.current[`boss-${w.stage}`], sprites.current["boss-2-body"], sprites.current["boss-2-tail"]);
      if (w.bombEffect > 0) drawBombEffect(ctx, w.bombEffect);
      if (w.health <= 0 || w.victory) {
        musicWanted.current = false;
        trackChangeId.current++;
        stopBoom();
        stopSounds();
        pressedKeys.clear();
        dragging.current = null;
        audioRef.current?.pause();
        superAudioRef.current?.pause();
        if (trainingRun.current) {
          const timeMs = Math.max(1, Math.round(w.elapsed * 1000));
          setTrainingMs(timeMs);
          setTrainingResult({ completed: w.victory, timeMs });
          setMode("training-result");
          return;
        }
        setResult({ score: w.score, stage: w.stage, play_time_seconds: Math.max(1, Math.ceil(w.elapsed)) });
        setVictory(w.victory);
        setMode("over");
        return;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      if (impactActive) clearImpact();
      window.removeEventListener("keydown", keydown);
      window.removeEventListener("keyup", keyup);
      window.removeEventListener("blur", blur);
      document.removeEventListener("visibilitychange", visibility);
      pressedKeys.clear();
    };
  }, [mode, pause, detonate, stopBoom, stopSounds, playSound, changeTrack]);

  function position(event: React.PointerEvent<HTMLCanvasElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    return { x: (event.clientX - rect.left) / rect.width * WIDTH,
      y: (event.clientY - rect.top) / rect.height * HEIGHT };
  }

  return (
    <main className={`arcade-shell theme-${preferences.theme}`}>
      <audio ref={audioRef} loop preload="auto" />
      <audio ref={superAudioRef} loop preload="auto" onLoadedMetadata={event => {
        const audio = event.currentTarget;
        if (audio.currentTime < 60) { try { audio.currentTime = Math.min(60, Math.max(0, audio.duration - 0.1)); } catch { /* 재생 시 재시도 */ } }
      }} />
      <audio ref={titleAudioRef} src="/audio/main-title.mp3" loop preload="auto" />
      <section className={`game-stage ${mode === "start" ? "title-stage" : "play-stage"} ${mode === "playing" ? "" : "is-paused"}` } data-stage={mode === "start" ? 1 : stage} aria-label="플라이맨 엑스 게임 화면">
        {(freeMode && mode !== "start" ? [6, 7] : stage > 1 && mode !== "start" ? [stage - 1, stage] : [1]).map(map =>
          <div key={map} className={`terrain-map ${((freeMode && map === 7) || (map === stage && stage > 1 && !freeMode)) && mode !== "start" ? "terrain-fade-in" : ""}`}
            data-map={map} aria-hidden="true"><div className="terrain" /></div>)}
        <div className={`super-terrain ${superSeconds > 0 && mode !== "start" ? "is-active" : ""}`} aria-hidden="true"><div className="terrain" /></div>
        {mode === "start" && spaceTransition && <>
          <div className="title-space-transition" aria-hidden="true"><div className="terrain" /></div>
          <div className="title-entry-flash" aria-hidden="true" />
        </>}
        {mode !== "start" && stage === 4 && !superActive && lightning > 0 && <div className="lightning-effect" key={lightning} aria-hidden="true">
          <svg viewBox="0 0 100 160" preserveAspectRatio="none"><path d="M65 0 28 70 47 70 16 145 79 52 55 52 85 0Z" fill="#d5eeff" /></svg>
        </div>}
        {mode === "start" ? <>
          <div className="title-content">
            <h1 className="pixel-title">
              <span className="sr-only">FLYMAN X</span>
              <Image src="/game/pixel/title.png" alt="" width={49} height={11} priority unoptimized />
            </h1>
            {titlePage === "main" && <>
            <Image className="title-plane" src="/game/pixel/player.png" alt="플라이맨 전투기" width={32} height={40} priority unoptimized />
            <div className="title-actions">
              <button className="start-button" type="button" disabled={authLoading} onClick={() => setTitlePage("modes")}>게임 플레이</button>
              <button className="guide-button" type="button" onClick={() => setGuideOpen(true)}>게임 가이드</button>
              <button className="guide-button" type="button" onClick={() => setHomeSettings(true)}>환경설정</button>
              <AccountMenu />
            </div>
            </>}
            {titlePage === "modes" && <div className="title-selection">
              <h2>게임 모드 선택</h2>
              <button type="button" onClick={start} disabled={authLoading}>스토리 모드</button>
              <button type="button" onClick={() => setSurvivalNotice(true)}>서바이벌 모드</button>
              <button type="button" onClick={() => { setPracticeStage(null); setTitlePage("practice"); }}>연습 모드</button>
              <button className="selection-back" type="button" onClick={() => setTitlePage("main")}>돌아가기</button>
            </div>}
            {titlePage === "practice" && <div className="title-selection practice-selection">
              <h2>연습 모드</h2>
              <p>연습할 보스를 선택하세요.</p>
              <div className="practice-grid">
                {BOSSES.map((boss, index) => <button key={boss.name} type="button"
                  aria-pressed={practiceStage === index + 1} onClick={() => setPracticeStage(index + 1)}>
                  <Image src={`/game/pixel/boss-${index + 1}.png`} width={64} height={64} alt="" unoptimized />
                  <span>{index + 1}단계</span><strong>{boss.name}</strong>
                </button>)}
              </div>
              <button className="selection-back" type="button" onClick={() => setTitlePage("modes")}>돌아가기</button>
            </div>}
          </div>
          {titlePage === "main" && <>
          <button className="dashboard-tab" type="button" onClick={() => setDashboardOpen(true)} aria-label="대시보드 열기">
            <TrophyIcon /><span>대시보드</span>
          </button>
          <div className="left-title-tabs">
            <button className="dashboard-tab patch-notes-tab" type="button" onClick={() => setPatchNotesOpen(true)} aria-label="패치노트 열기">
              <PatchNoteIcon /><span>패치노트</span>
            </button>
          </div>
            <button className="dashboard-tab credits-tab" type="button" onClick={() => setCreditsOpen(true)} aria-label="크레딧 열기">
              <svg viewBox="0 0 16 16" width="16" height="16" shapeRendering="crispEdges" aria-hidden="true">
                <path fill="#ffca64" d="M5 1h6v2h2v5h-2v2h3v5H2v-5h3V8H3V3h2z" />
                <path fill="#8b4c27" d="M5 4h6v3H5z M5 11h6v2H5z" />
              </svg><strong>크레딧</strong>
            </button>
          </>}
          <footer className="title-footer">
            <span>FLYMAN X Ver.{GAME_VERSION}</span>
            <span>Copyright &amp; Powered by Semin Kim</span>
          </footer>
        </> : <>
          <div className="stage-hud">
            <button className="hud-pause" type="button" onClick={pause} disabled={mode !== "playing"} aria-label="일시정지">Ⅱ</button>
            <div className={hudStyles.scoreArea}>
              <div className={`hud-score ${hudStyles.scoreBox}`}><span>{trainingActive ? "TIME" : "Score"}</span><strong>{trainingActive ? formatTrainingTime(trainingMs) : String(score).padStart(6, "0")}</strong></div>
              <LoadoutDisplay loadout={loadout} />
            </div>
          <div className={hudStyles.center}>
            <div className="stage-indicator">{freeMode ? `자유 모드 · 우주 Lv.${freeLevel}` : `스테이지 ${stage} · ${STAGES[stage - 1]}`}</div>
            {bossActive && <div className="boss-hud">
              <span>{BOSSES[stage - 1].name}</span>
              <div className="boss-track" role="progressbar" aria-label="보스 체력">
                <div ref={bossGauge} className="boss-fill" />
              </div>
            </div>}
            <div className="hud-status" aria-live="polite">
              {superSeconds > 0 && <div className="super-status" role="progressbar" aria-label="슈퍼모드 남은 시간"
                aria-valuemin={0} aria-valuemax={SUPER_SECONDS} aria-valuenow={superSeconds}>
                <span>슈퍼모드</span><div className="super-gauge"><div ref={superGauge} /></div>
              </div>}
              {slowed && <div className="slow-indicator">연사 속도 감소</div>}
              {poisoned && <div className="poison-indicator">독 피해</div>}
              {powerSeconds > 0 && <div className="super-status power-status" role="progressbar" aria-label="파워 업 남은 시간"
                aria-valuemin={0} aria-valuemax={POWER_SECONDS} aria-valuenow={powerSeconds}>
                <span>공격력 ×2</span><div className="super-gauge power-gauge"><div ref={powerGauge} /></div>
              </div>}
            </div>
          </div>
          </div>
          {(stage > 1 || freeMode) && <div className="stage-announcement" key={freeMode ? "space" : stage} aria-live="polite">
            {freeMode ? "자유 모드" : `스테이지 ${stage}`}<strong>{freeMode ? "우주" : STAGES[stage - 1]}</strong>
          </div>}
          <canvas ref={canvasRef} width={WIDTH} height={HEIGHT} className="game-canvas"
            aria-label="방향키로 전투기를 조종하거나 전투기를 드래그하세요"
            onPointerDown={(event) => {
              if (mode !== "playing" || dragging.current !== null) return;
              const p = position(event);
              const w = world.current;
              const touch = event.pointerType === "touch";
              if (!touch && Math.hypot(p.x - w.x, p.y - w.y) > 65) return;
              // 손가락이 전투기를 가린 경우 위로 살짝 띄워 상대 이동을 시작합니다.
              if (touch && Math.abs(p.x - w.x) < 40 && Math.abs(p.y - w.y) < 45) {
                w.y = clamp(p.y - 75, 145, HEIGHT - 48);
              }
              dragging.current = event.pointerId;
              lastDragPosition.current = p;
              event.currentTarget.setPointerCapture(event.pointerId);
            }}
            onPointerMove={(event) => {
              if (dragging.current !== event.pointerId) return;
              const p = position(event);
              const w = world.current;
              const previous = lastDragPosition.current;
              if (previous) {
                const multiplier = w.superTime > 0 ? SUPER_MOVE_MULTIPLIER : 1;
                w.x = clamp(w.x + (p.x - previous.x) * multiplier, 38, WIDTH - 38);
                w.y = clamp(w.y + (p.y - previous.y) * multiplier, 145, HEIGHT - 48);
              } else {
                w.x = clamp(p.x, 38, WIDTH - 38);
                w.y = clamp(p.y, 145, HEIGHT - 48);
              }
              lastDragPosition.current = p;
            }}
            onPointerUp={event => { if (dragging.current === event.pointerId) { dragging.current = null; lastDragPosition.current = null; } }}
            onPointerCancel={event => { if (dragging.current === event.pointerId) { dragging.current = null; lastDragPosition.current = null; } }}
            onLostPointerCapture={event => { if (dragging.current === event.pointerId) { dragging.current = null; lastDragPosition.current = null; } }}
          />
          <div className="health-display" aria-label={`플레이어 체력 ${health} / ${MAX_HEALTH}`}>
            {Array.from({ length: MAX_HEALTH }, (_, i) =>
              <Image key={i} src="/game/pixel/heart.png" alt="" width={24} height={24} unoptimized
                className={i >= Math.ceil(health) ? "health-lost" : i >= Math.floor(health) && health % 1 !== 0 ? "health-half" : ""} />)}
          </div>
          <button className="bomb-control" type="button"
            onPointerDown={event => {
              if (event.button !== 0) return;
              event.preventDefault();
              detonate();
            }}
            onClick={event => {
              // 키보드와 보조 기술의 클릭도 지원합니다.
              if (event.detail === 0 && !(event.nativeEvent as PointerEvent).pointerType) detonate();
            }} disabled={mode !== "playing" || bombs === 0}
            aria-label={`봄버 사용, 남은 봄버 ${bombs} / ${MAX_BOMBS}개`} title="봄버 사용 (Z)">
            <span className="bomb-icons" aria-hidden="true">
              {Array.from({ length: MAX_BOMBS }, (_, order) => {
                const slot = MAX_BOMBS - order - 1;
                return <Image key={slot} src="/game/pixel/bomb.png" alt="" width={24} height={24}
                  unoptimized className={slot >= bombs ? "health-lost" : ""} />;
              })}
            </span>
          </button>
          {mode === "over" && result && <GameResult result={result} signedIn={playedSignedIn} endedEarly={endedEarly} victory={victory}
            status={saveStatus} records={records} retry={() => void saveScore()} restart={start} home={goHome} />}
          {mode === "training-result" && trainingResult && <div className="training-result-overlay">
            <section className="training-result-card" aria-label="보스 연습 결과">
              <h2>{trainingResult.completed ? "보스 처치 완료" : "연습 종료"}</h2>
              {trainingRun.current && <div className="training-result-boss">
                <Image src={`/game/pixel/boss-${trainingRun.current.settings.stage}.png`} alt="" width={40} height={40} unoptimized />
                <span>{BOSSES[trainingRun.current.settings.stage - 1].name}</span>
              </div>}
              <strong className="training-result-time">{formatTrainingTime(trainingResult.timeMs)}</strong>
              {trainingResult.completed && <p role="status">{!trainingRun.current?.userId ? "로그인하면 연습 시간이 저장됩니다." :
                trainingSaveStatus === "saving" ? "저장 중" : trainingSaveStatus === "saved" ? "저장 완료" :
                trainingSaveStatus === "error" ? "저장 실패" : "저장 대기 중"}</p>}
              {trainingSaveStatus === "error" && <button onClick={() => void saveTraining()}>다시 저장</button>}
              <div className="training-actions"><button onClick={restartGame}>다시하기</button><button onClick={goHome}>메인화면</button></div>
            </section>
          </div>}
        </>}
      </section>
      {practiceStage !== null && <BossTrainingSetup key={practiceStage} stage={practiceStage}
        onClose={() => setPracticeStage(null)} onStart={startTraining} />}
      {survivalNotice && <GameDialog title="서바이벌 모드" onClose={() => setSurvivalNotice(false)}>
        <p className="notice-description">준비 중입니다.</p>
        <button className="notice-confirm" type="button" onClick={() => setSurvivalNotice(false)}>확인</button>
      </GameDialog>}
      {guideOpen && <GameDialog title="게임 가이드" onClose={() => setGuideOpen(false)}>
        <GameGuide />
      </GameDialog>}
      {dashboardOpen && <GameDialog title="대시보드" onClose={() => setDashboardOpen(false)}>
        <Dashboard key={user?.id ?? "guest"} />
      </GameDialog>}
      {patchNotesOpen && <GameDialog title="패치노트" onClose={() => setPatchNotesOpen(false)}>
        <PatchNotes />
      </GameDialog>}
      {creditsOpen && <GameDialog title="CREDITS" onClose={() => setCreditsOpen(false)}>
        <div className="credits-content">
          <div className="patch-entry">
            <div className="patch-entry-image"><Image src="/game/pixel/player.png" width={64} height={64} alt="" unoptimized /></div>
            <div className="patch-entry-text"><h4>Game Development</h4><p>Semin Kim</p></div>
          </div>
          <div className="patch-entry">
            <div className="patch-entry-image credits-audio-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" shapeRendering="crispEdges"><path fill="#ffbe50" d="M9 4h12v4H12v10H9z M5 16h5v5H3v-3h2z M15 13h5v5h-7v-3h2z M18 7h3v9h-3z" /></svg>
            </div>
            <div className="patch-entry-text">
              <h4>Music &amp; SFX Integration</h4>
              <p>Semin Kim</p>
              <p>Main Title SoundTrack : 김세민 - &lt;To The FUTURE&gt;</p>
              <p>In-Game SoundTrack : 김세민 - &lt;Whole Lotta Bad&gt;</p>
              <p>Super Mode SoundTrack : CURRY THE FREEMAN - Bands (Instrumental)</p>
            </div>
          </div>
          <div className="patch-entry">
            <div className="patch-entry-image credits-audio-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" shapeRendering="crispEdges">
                <path fill="#372354" d="M8 3h8v1h3v2h2v3h2v8h-2v3h-4v2H7v-1H3v-3H1v-7h2V7h3V5h2z" />
                <path fill="#8050c9" d="M8 4h8v1h3v2h2v3h1v6h-2v3h-4v2H8v-1H4v-3H2v-6h2V8h3V6h1z" />
                <path fill="#ac80fa" d="M8 5h8v1h3v2h2v4h-3v3h-4v3H7v-2H3v-5h2V8h3z" />
                <path fill="#d3baff" d="M9 5h6v1H9z M7 7h2v1H7z M4 10h2v2H4z" />
                <path fill="#f5eaff" d="M7 9h2v1h2v2h2v2h-2v2H9v1H7v-2h2v-2h2v-1H9v-1H7z M14 16h5v2h-5z" />
              </svg>
            </div>
            <div className="patch-entry-text"><h4>AI Development Assistance</h4><p>OpenAI Codex</p></div>
          </div>
        </div>
      </GameDialog>}
      {mode === "paused" && <GameDialog key="pause" title="일시정지" onClose={resume}>
        <div className="dialog-actions">
          <button onClick={resume}>계속하기</button>
          <button onClick={() => setMode("confirm-quit")}>그만하기</button>
          <button onClick={restartFromPause}>다시하기</button>
          <button onClick={goHome}>메인 화면으로</button>
          <button onClick={() => setMode("settings")}>환경설정</button>
        </div>
      </GameDialog>}
      {mode === "confirm-quit" && <GameDialog key="quit" title="정말 그만하시겠습니까?"
        onClose={() => setMode("paused")}>
        <div className="quit-actions">
          <button className="quit-yes" onClick={confirmQuit}>네</button>
          <button className="quit-no" onClick={() => setMode("paused")}>아니오</button>
        </div>
      </GameDialog>}
      {(mode === "settings" || homeSettings) && <GameDialog key="settings" title="환경설정"
        onClose={() => homeSettings ? setHomeSettings(false) : setMode("paused")}>
        <div className="settings-group">
          <h3>화면 모드</h3>
          <div className="settings-options">
            {(["dark", "light"] as const).map(theme => <button key={theme}
              aria-pressed={preferences.theme === theme}
              onClick={() => updatePreferences({ ...preferences, theme })}>
              {theme === "dark" ? "다크 모드" : "라이트 모드"}
            </button>)}
          </div>
        </div>
        <VolumeControl label="배경음악 음량" value={preferences.volume}
          onChange={volume => updatePreferences({ ...preferences, volume })} />
        <VolumeControl label="효과음 음량" value={preferences.sfxVolume}
          onChange={sfxVolume => updatePreferences({ ...preferences, sfxVolume })} />
        <button className="settings-back" onClick={() => homeSettings ? setHomeSettings(false) : setMode("paused")}>돌아가기</button>
      </GameDialog>}
    </main>
  );
}
