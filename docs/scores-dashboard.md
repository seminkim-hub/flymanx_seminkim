# 점수 기록과 대시보드

## 적용 상태

기존 프로젝트에서 Supabase REST 조회 시 `users`는 존재했지만 `scores`는 없어 저장이 실패했습니다. 승인된 공개 랭킹과 점수 SQL을 Supabase SQL Editor에서 실행했습니다. 공개 랭킹 RPC의 실제 응답은 HTTP 200으로 확인했습니다.

## 파일과 동작

- `supabase/migrations/202612160001_flyman_users_scores.sql`은 사용자 테이블과 가입 트리거를 준비합니다.
- `supabase/migrations/202612160002_scores_ranking.sql`은 점수 테이블, 중복 방지 제약, RLS 및 저장·랭킹·내 기록 함수를 준비합니다.
- `app/api/scores/route.ts`는 서버 세션을 확인하고 점수를 저장합니다. 같은 판의 재시도에는 같은 UUID를 사용합니다.
- `app/api/leaderboard/route.ts`와 `components/game/dashboard.tsx`는 공개 순위와 본인 기록을 표시합니다.
- `components/game/game-result.tsx`는 게임 오버 결과와 저장 상태를 표시합니다.

점수 테이블 직접 쓰기는 차단하고 인증된 사용자는 검증 함수로 저장합니다. 공개 순위는 이름, 프로필 이미지, 점수, 해당 점수의 스테이지, 날짜와 순위만 반환합니다. 점수 검증은 범위 검사이며 브라우저에서 계산한 점수의 진위까지 보장하지 않습니다.

## 다른 환경에 적용

SQL Editor에서 위 두 마이그레이션을 순서대로 실행합니다. 기존 테이블이나 정책이 있는 환경에서는 적용 전 확인하세요. 수동 실행한 SQL은 CLI 마이그레이션 이력에 자동 등록되지 않습니다. CLI를 사용한다면 실제 적용 상태와 이력을 확인하고 동기화하세요.

Google OAuth 설정은 [로그인 설정](./supabase-auth.md)을 참고하세요. 서비스 역할 키는 이 기능에 필요하지 않습니다.

## 검증

`npm run lint`, `npx tsc --noEmit`, `node --test tests/scores.test.mjs`, `npx next build --webpack`을 실행했습니다. SQL 테스트는 로컬 PostgreSQL 환경에서 두 계정, 본인 접근, 중복 저장, 익명 권한을 검증합니다. 실제 Google 계정 두 개의 로그인과 게임 종료 흐름은 사용자 계정으로 별도 확인해야 합니다.
