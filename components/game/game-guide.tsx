"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { BOSSES } from "./bosses";
import { ENEMIES, MISSILE_SWITCH_SECONDS } from "./flyman-engine";

const sections = ["플레이 방법", "적 정보", "아이템 설명"] as const;
const bossPatterns: readonly (readonly string[])[] = [
  [
    "입에서 거대한 탄환을 부채꼴로 연속 발사합니다.",
    "입에서 전방으로 레이저를 쏘며 주변에 탄환을 흩뿌립니다.",
    "플레이어를 추적하는 호넷 30마리를 소환합니다. 호넷이 남아 있는 동안 와스퍼는 무적 보호막을 얻습니다.",
  ],
  [
    "플레이어를 추적하는 독침 미사일을 연속으로 발사합니다.",
    "양쪽 집게발에서 레이저를 쏘며 좌우로 훑습니다.",
    "꼬리를 길게 뻗어 플레이어를 연속으로 찌릅니다.",
  ],
  [
    "사방에 나선형으로 수많은 탄환을 발사합니다.",
    "피해 감소 효과가 있는 보호막을 두르고 화면을 튕기며 공격합니다. 이후 잠시 기절합니다.",
    "플레이어 주변에 물폭탄을 떨어뜨려 범위 피해를 줍니다.",
  ],
  [
    "상공으로 날아가 잠시 사라진 뒤, 플레이어 주변을 폭격하는 미사일을 떨어뜨립니다.",
    "여러 방향으로 매우 강력한 레이저를 펼쳐 회전시킵니다.",
    "플레이어에게 빠르게 돌진하며 충돌 공격을 합니다.",
  ],
  [
    "플레이어가 움직이는 방향으로 빠르게 강력한 검기를 불규칙적으로 발사합니다.",
    "플레이어의 주변 시야를 어둡게 하고 탄환을 흩뿌립니다.",
    "넓은 전방에 수많은 요정가루를 연속으로 뿌립니다. 요정가루에 맞으면 잠시 느려지고 공격할 수 없게 됩니다.",
  ],
  [
    "다른 보스들의 공격을 무작위로 모방합니다. 이 공격은 더욱 강력합니다.",
    "꼬리에서 즉사 레이저를 발사하며 좌우로 움직입니다.",
  ],
];
const items = [
  { image: "super-star", name: "슈퍼스타", detail: "적 처치 시 드물게 등장합니다. 획득시 체력을 모두 회복하고 15초동안 무적이 됩니다. 이동속도가 증가하며 슈퍼 탄환을 빠르게 발사합니다.\n이 동안 적 출몰량이 증가하고 얻는 점수가 2배가 됩니다. 또한 근처 아이템이 자동으로 끌려오며 점수를 부여합니다. 종료 후 잠시 무적 상태가 되며 한동안 다시 획득할 수 없습니다." },
  { image: "medal", name: "금메달", detail: "적 처치 후 확률적으로 등장합니다. 획득하면 1,500점을 얻습니다." },
  { image: "box-bullet", name: "탄환 수 증가", detail: "최대 8단계까지 탄환 수와 발사 속도가 증가합니다. 5단계부터 대각선으로도 발사합니다." },
  { image: "box-T", name: "트래커 미사일", detail: "적을 추적하는 미사일을 발사합니다. 업그레이드 시 발사 수 및 피해가 증가하고 발사 간격이 감소합니다." },
  { image: "box-H", name: "헬파이어 미사일", detail: "주변 적들에게 피해를 주는 미사일을 발사합니다. 업그레이드 시 발사 수 및 피해가 증가하고 발사 간격이 감소합니다." },
  { image: "shield", name: "네온 쉴드", detail: "다음 피격을 한 번 막아줍니다. 피격 후 보호막은 사라집니다." },
  { image: "power", name: "파워 업", detail: "획득하면 10초 동안 공격 피해가 2배 증가합니다. 폭탄에는 적용되지 않습니다. 효과 중에는 지속 시간이 갱신되지 않으며, 종료 후 10초간 다시 등장하지 않습니다." },
  { image: "heal-pack", name: "힐팩", detail: "하트스틸을 처치하면 등장하며, 체력을 회복하고 최대 체력에서는 점수를 얻습니다." },
  { image: "bomb", name: "봄버", detail: "비틀즈 처치 시 낮은 확률로 획득합니다. Z키 혹은 봄버 영역을 클릭하여 사용하세요." },
];

function Sprite({ name, className = "" }: { name: string; className?: string }) {
  return <Image className={`guide-sprite ${className}`} src={`/game/pixel/${name}.png`}
    width={48} height={48} alt="" unoptimized />;
}

function BossPortrait({ stage }: { stage: number }) {
  return <Image src={`/game/pixel/boss-${stage}.png`} width={160} height={100}
    className="guide-boss-portrait" alt="" unoptimized />;
}

function Preview({ type }: { type: "combat" | "items" }) {
  return <div className={`guide-preview preview-${type}`} aria-hidden="true">
    <Sprite name="player" className="preview-player" />
    {type === "combat" ? <>
      <Sprite name="bee" className="preview-enemy enemy-one" />
      <Sprite name="butterfly" className="preview-enemy enemy-two" />
      <Sprite name="spider" className="preview-enemy enemy-three" />
      {[0, 1, 2].map(i => <Sprite key={i} name="bullet-shot" className={`preview-shot shot-${i}`} />)}
      <span className="preview-impact" />
    </> : <>
      <Sprite name="box-bullet" className="preview-item item-one" />
      <Sprite name="shield" className="preview-item item-two" />
      <Sprite name="medal" className="preview-item item-three" />
    </>}
  </div>;
}

export default function GameGuide() {
  const [section, setSection] = useState(0);
  const content = useRef<HTMLDivElement>(null);
  return <div className="guide-body">
    <nav className="guide-sections" aria-label="게임 가이드 항목">
      {sections.map((label, i) => <button key={label} type="button" aria-pressed={section === i}
        onClick={() => { setSection(i); if (content.current) content.current.scrollTop = 0; }}>{label}</button>)}
    </nav>
    <div className="guide-scroll" ref={content} tabIndex={0} aria-label={sections[section]}>
      {section === 0 && <>
        <div className="guide-intro">
          <p className="guide-kicker">FLYMAN X</p>
          <p>FLYMAN X는 지구에 침공한 버그몬들을 처치하며 지구의 평화를 지키는 탄막 슈팅게임입니다. 세상을 구할 용사가 되어보세요!</p>
        </div>
        <article className="guide-lesson">
          <Preview type="combat" />
          <h3>버그몬 격파</h3>
          <p>랜덤하게 날아오는 버그몬들을 공격하여 물리치세요. 전투기는 자동으로 발사합니다. PC에서는 방향키로, 모바일에서는 게임 화면 어디서든 드래그해 이동하세요.</p>
        </article>
        <article className="guide-lesson">
          <Preview type="items" />
          <h3>전투기 강화</h3>
          <p>적을 처치하면 나오는 아이템을 통해 전투기를 강화할 수 있습니다.</p>
        </article>
        <article className="guide-lesson">
          <h3>스테이지 도전</h3>
          <p>각 스테이지에서 90초가 지나면 보스가 등장합니다. 슈퍼모드가 진행 중이면 종료 후 등장합니다. 6스테이지 보스를 처치하면 우주 자유 모드에서 계속 생존하며 점수를 쌓을 수 있습니다.</p>
        </article>
      </>}
      {section === 1 && ENEMIES.map((enemy, i) => <article className="guide-entry" key={enemy.name}>
        <Sprite name={enemy.id} />
        <div><h3 className="guide-enemy-name">{enemy.name}</h3>
          <p>{i === 0 ? "천천히 내려오며 5초마다 벌침 탄환을 직선으로 발사합니다." :
            i === 1 ? "8마리가 연속으로 넓게 8자 비행을 합니다. 충돌하면 체력이 감소합니다." :
            i === 2 ? "4초마다 멈춰 전방향으로 탄환을 발사합니다." :
            i === 3 ? "빠르고 불규칙하게 비행합니다. 충돌하면 사라지며 2초간 연사 속도가 느려집니다." :
            i === 4 ? "빠르게 이동하고 충돌 시 체력을 깎습니다. 처치하면 힐팩을 떨어뜨립니다." :
            i === 5 ? "상단에서 멈춰 초록 독침을 직선으로 발사합니다. 독에 맞으면 잠시 초당 체력이 감소합니다. 처치하면 미니 스파이리 10마리로 분리됩니다." :
            i === 6 ? "스파이리에서 한 마리씩 나와 반쪽 하트 궤적을 그리며 플레이어를 추적합니다." :
            "3스테이지부터 등장합니다. 전방으로 6초간 빠르게 연사하며, 처치하면 파워 업 아이템을 떨어뜨릴 수 있습니다."}</p>
          <span className="guide-points">처치 시 {enemy.score}점</span>
        </div>
      </article>)}
      {section === 1 && BOSSES.map((boss, i) => <article className="guide-entry" key={boss.name}>
        <BossPortrait stage={i + 1} />
        <div><h3 className="guide-enemy-name">{boss.name}</h3><p>스테이지 {i + 1}의 보스입니다. 처치해야 다음 단계로 진행합니다.</p>
          <span className="guide-points">처치 시 {boss.score.toLocaleString("ko-KR")}점</span>
          <ol className="guide-boss-patterns">
            {bossPatterns[i].map((description, pattern) => <li key={pattern}>
              <strong>공격 패턴 {pattern + 1}</strong> {description}
            </li>)}
          </ol>
        </div>
      </article>)}
      {section === 2 && items.map(item => <article className="guide-entry" key={item.name}>
        <Sprite name={item.image} />
        <div><h3>{item.name}</h3><p style={{ whiteSpace: "pre-line" }}>{item.detail}</p></div>
      </article>)}
      {section === 2 && <p className="guide-note">미사일 상자의 글자는 {MISSILE_SWITCH_SECONDS}초마다 T와 H로 바뀝니다. 획득 순간의 글자에 따라 미사일 종류가 결정됩니다.</p>}
    </div>
  </div>;
}
