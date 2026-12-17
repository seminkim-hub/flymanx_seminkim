type ReleaseCard = {
  image?: string;
  title: string;
  status?: "상향" | "하향" | "개선";
  description: string;
};

// 새 버전을 요청받을 때만 항목을 뒤에 추가합니다.
const entries = [
  {
    title: "오픈 베타",
    cards: [{ title: "오픈 베타", description: "FLYMAN X 오픈 베타 버전입니다. 추후 업데이트를 지속할 예정입니다. 재밌게 즐겨주세요!" }] as ReleaseCard[],
  },
  {
    title: "밸런스 및 모바일 조정",
    cards: [
      { image: "boss-1", title: "모든 보스", status: "상향", description: "모든 보스의 기본 체력이 50% 증가했습니다." },
      { image: "beetle", title: "비틀즈", status: "상향", description: "기본 체력이 30에서 50으로 증가했습니다." },
      { image: "deermon", title: "디어몬", status: "하향", description: "첫 등장 스테이지인 3단계의 체력을 300으로 조정했습니다. 이후 스테이지마다 37%씩 증가합니다." },
      { image: "boss-1", title: "와스퍼", status: "상향", description: "첫 번째 공격이 입에서 탄환 5발을 부채꼴로 발사하며, 이를 5회 연속 반복합니다. 레이저의 폭이 20% 넓어졌습니다." },
      { image: "boss-3", title: "트릴로보", status: "상향", description: "보호막의 피해 감소율이 25%에서 35%로 증가했습니다." },
      { image: "boss-2", title: "엠퍼러", status: "상향", description: "발사하는 독침의 체력이 150으로 증가했습니다. 꼬리 휘두르기 공격 모션을 추가하고 공격 범위를 대폭 넓혔습니다." },
      { image: "radial", title: "일반 적 탄환", status: "상향", description: "일반 적이 발사하는 탄환의 크기가 25% 커졌습니다. 더 잘 피해 보세요!" },
      { image: "super-star", title: "슈퍼모드", status: "상향", description: "적 출몰 배율이 9배에서 12배로 증가했습니다. 이제 더 많은 점수를 획득할 수 있습니다." },
      { image: "power", title: "파워 업", status: "하향", description: "파워 업 효과 중 동일한 아이템을 획득해도 지속 시간이 갱신되지 않습니다. 아이템 효과가 종료된 후 10초간 다시 등장하지 않습니다." },
      { image: "player", title: "모바일 환경", status: "개선", description: "모바일 환경에서 메인 화면의 음량이 조절되지 않는 문제를 수정했습니다. 전투기의 터치 이동 범위를 넓혔습니다. 이제 한 손으로 전투기를 조종하면서 다른 손으로 봄버를 사용할 수 있습니다." },
      { image: "box-T", title: "미사일 상자", status: "개선", description: "T와 H 전환 시간이 3초에서 2초로 줄었습니다." },
      { image: "box-bullet", title: "탄환 증가 및 미사일 상자", status: "개선", description: "화면 경계에 튕기며 무작위 방향으로 이동하면서 내려옵니다." },
      { image: "box-bullet", title: "기본 탄환", status: "하향", description: "업그레이드당 발당 피해 증가량을 1.5에서 0.9로 줄였습니다." },
      { image: "tracking", title: "트래커 미사일", status: "개선", description: "추적할 적이 사라지면 마지막 비행 방향으로 곧게 날아가 화면 밖으로 사라집니다." },
      { image: "box-H", title: "헬파이어 미사일", status: "개선", description: "미사일과 아이템 상자를 빨간색과 노란색 계열로 변경했습니다." },
      { image: "space", title: "자유 모드", status: "개선", description: "자유 모드는 1분마다 최대 10레벨까지 진행됩니다. 레벨이 오를 때마다 적 출몰량, 체력, 피해량과 플레이어 공격력이 10%씩 증가합니다." },
    ] as ReleaseCard[],
  },
];

function nextVersion(version: string) {
  const [major, minor, patch] = version.split(".").map(Number);
  return patch >= 4 ? `${major}.${minor + 1}.1` : `${major}.${minor}.${patch + 1}`;
}

let version = "1.0.0";
export const RELEASES = entries.map((entry, index) => {
  if (index > 0) version = nextVersion(version);
  return { ...entry, version };
}).reverse();
export const GAME_VERSION = RELEASES[0].version;
