"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { BOSSES } from "./bosses";
import { TRAINING_DIFFICULTIES, TRAINING_PRESETS, type TrainingDifficulty, type TrainingLoadout, type TrainingSettings } from "./training-config";

type Preset = keyof typeof TRAINING_PRESETS | "custom";
const presets: { id: Preset; label: string }[] = [
  { id: "basic", label: "기본" }, { id: "intermediate", label: "중급" },
  { id: "max", label: "최대 강화" }, { id: "custom", label: "직접 설정" },
];
const numericFields = [
  { key: "bullet", label: "기본 탄환", icon: "box-bullet", min: 1, max: 8 },
  { key: "tracking", label: "트래커 미사일", icon: "box-T", min: 0, max: 6 },
  { key: "splash", label: "헬파이어 미사일", icon: "box-H", min: 0, max: 6 },
  { key: "bombs", label: "봄버", icon: "bomb", min: 0, max: 5 },
  { key: "health", label: "플레이어 체력", icon: "heal-pack", min: 1, max: 5 },
] as const;

export function BossTrainingSetup({ stage, onClose, onStart }: {
  stage: number; onClose: () => void; onStart: (settings: TrainingSettings) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [difficulty, setDifficulty] = useState<TrainingDifficulty | null>(null);
  const [preset, setPreset] = useState<Preset>("basic");
  const [loadout, setLoadout] = useState<TrainingLoadout>({ ...TRAINING_PRESETS.basic });
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);
  function choosePreset(value: Preset) {
    setPreset(value);
    if (value !== "custom") setLoadout({ ...TRAINING_PRESETS[value] });
  }
  function change<K extends keyof TrainingLoadout>(key: K, value: TrainingLoadout[K]) {
    setPreset("custom");
    setLoadout(previous => ({ ...previous, [key]: value }));
  }
  return <dialog ref={dialog} className="game-dialog guide-dialog training-setup" aria-label="보스 연습 설정"
    onCancel={event => { event.preventDefault(); onClose(); }}>
    <button className="dialog-close" type="button" onClick={onClose} aria-label="닫기">×</button>
    <h2>{stage}단계 · {BOSSES[stage - 1].name}</h2>
    {!difficulty ? <>
      <p className="training-subtitle">연습할 난이도를 선택하세요.</p>
      <div className="training-difficulties">
        {TRAINING_DIFFICULTIES.map(item => <button key={item.id} type="button" onClick={() => setDifficulty(item.id)}>
          <strong>{item.label}</strong><span>보스 체력 {item.multiplier * 100}%</span>
        </button>)}
      </div>
    </> : <>
      <p className="training-subtitle">난이도 · {TRAINING_DIFFICULTIES.find(item => item.id === difficulty)?.label} — 출격 장비 설정</p>
      <div className="training-presets" role="group" aria-label="장비 프리셋">
        {presets.map(item => <button key={item.id} type="button" aria-pressed={preset === item.id} onClick={() => choosePreset(item.id)}>{item.label}</button>)}
      </div>
      <div className="training-fields">
        {numericFields.map(field => <label className="training-field" key={field.key}>
          <Image src={`/game/pixel/${field.icon}.png`} alt="" width={28} height={28} unoptimized />
          <span>{field.label}</span>
          <select value={loadout[field.key]} onChange={event => change(field.key, Number(event.target.value))}>
            {Array.from({ length: field.max - field.min + 1 }, (_, index) => index + field.min).map(value =>
              <option key={value} value={value}>{value}{field.key === "bombs" || field.key === "health" ? "개" : "단계"}</option>)}
          </select>
        </label>)}
        <label className="training-field">
          <Image src="/game/pixel/shield.png" alt="" width={28} height={28} unoptimized />
          <span>네온 쉴드</span>
          <input type="checkbox" checked={loadout.shield} onChange={event => change("shield", event.target.checked)} />
        </label>
      </div>
      <div className="training-actions">
        <button type="button" onClick={() => setDifficulty(null)}>난이도 선택</button>
        <button type="button" className="training-start" onClick={() => onStart({ stage, difficulty, loadout })}>연습 시작</button>
      </div>
    </>}
  </dialog>;
}
