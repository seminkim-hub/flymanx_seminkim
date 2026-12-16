# FLYMAN X 로그인 및 점수 설정

## 환경변수

`.env.local`에 다음 값을 설정합니다.

```dotenv
NEXT_PUBLIC_SUPABASE_URL=https://프로젝트_REF.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=공개_키
```

기존 `NEXT_PUBLIC_SUPABASE_ANON_KEY`도 공개 키 대신 사용할 수 있습니다. 서비스 역할 키는 이 기능에 필요하지 않습니다.

## 데이터베이스

Supabase SQL Editor에서 `supabase/migrations/202612160001_flyman_users_scores.sql`과 이어서 `supabase/migrations/202612160002_scores_ranking.sql`을 실행하거나, 연결된 Supabase CLI에서 마이그레이션을 적용합니다. 기존에 같은 이름의 테이블이 있다면 스키마와 정책을 먼저 확인합니다.

`auth.users` 가입 시 트리거가 `public.users`에 프로필을 생성합니다. 점수는 게임마다 별도 행으로 저장됩니다. 인증되지 않은 사용자는 게임을 플레이할 수 있습니다.

## Google OAuth

1. Google Cloud Console에서 OAuth 웹 클라이언트를 만들고 승인된 리디렉션 URI에 `https://프로젝트_REF.supabase.co/auth/v1/callback`을 등록합니다.
2. Supabase 대시보드의 Authentication → Providers → Google에서 Google 클라이언트 ID와 시크릿을 설정하고 활성화합니다.
3. Authentication → URL Configuration에서 Site URL을 서비스 주소로 지정하고 Redirect URLs에 `http://localhost:3000/auth/callback`과 운영 주소의 `/auth/callback`을 추가합니다.
4. 개발 서버를 다시 시작하고 Google 로그인, 재로그인, 로그아웃 및 게임 종료 후 `public.scores` 저장을 확인합니다.

## 점수 검증 범위

서버는 인증된 사용자와 점수 형식 및 범위를 확인합니다. 게임 실행은 브라우저에서 이루어지므로 점수의 진위를 완전히 보장할 수 없습니다. 경쟁 순위가 필요하면 서버 주도 게임 검증과 요청 제한을 별도로 설계해야 합니다.
