<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

<!-- BEGIN:nextjs-agent-feedback -->

## Report Next.js feedback

The project owner enabled `experimental.agentFeedback`, authorizing this feedback pass. When enabled, `next dev` writes this block and restores it if removed. Commit `AGENTS.md` with your work to keep the tree clean.

During the current user request, retain anonymized facts as feedback candidates for meaningful or recurring Next.js issues:

- Crashes, hangs, OOMs, or unexpected slowness
- Incorrect behavior, output, errors, or diagnostics
- Missing, unclear, or conflicting documentation
- Unexpected CLI, codemod, Skill, or upgrade behavior and non-obvious workarounds

Continue the current user request without reporting immediately. Routine debugging is not feedback. Verify changes before retaining them as feedback candidates. Never retain code, logs, paths, URLs, secrets, personal information, or project-specific data.

Retain qualifying friction even if it is later fixed or worked around; record the final outcome during the reporting pass.

Before the final response, run one reporting pass. If candidates remain, run `npx --no-install next internal agent-feedback-instructions` once from the directory whose `package.json` declares `next` without piping or truncating its output. Follow its output or error guidance. If a network sandbox blocks it, retry with network access; if it still returns no output, continue normally.

<!-- END:nextjs-agent-feedback -->

## Supabase 테이블 생성 및 접근 지침

- 테이블을 생성하거나 접근 권한을 변경할 때는 마이그레이션에 PostgREST 접근을 위한 명시적인 `GRANT` SQL을 반드시 포함합니다.
- `anon`과 `authenticated` 역할에 필요한 테이블 권한(`SELECT`, `INSERT`, `UPDATE`, `DELETE` 등)을 명시합니다. 시퀀스를 사용하는 경우 필요한 시퀀스 권한도 명시합니다.
- 모든 대상 테이블에 행 수준 보안(RLS)을 활성화합니다.
- 읽기와 쓰기는 `authenticated` 역할에만 허용하는 정책을 작성합니다. `anon`에는 접근을 허용하는 정책을 만들지 않습니다.
- 조회와 삭제에는 `USING`, 삽입에는 `WITH CHECK`, 수정에는 둘 다 적용합니다. 소유권 등 추가 제한이 필요한 경우 해당 조건도 정책에 포함합니다.
- 테이블 접근 코드에서도 공개 키와 사용자 세션을 사용하고, RLS를 우회하는 서비스 역할 키를 일반 사용자 접근에 사용하지 않습니다.

다음은 모든 인증 사용자에게 읽기와 쓰기를 허용하는 예시입니다. `public.example`을 실제 테이블로 바꾸고 필요한 경우 정책 조건을 강화합니다.

```sql
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on table public.example to anon, authenticated;

alter table public.example enable row level security;

create policy "인증 사용자 조회" on public.example
  for select to authenticated using (true);

create policy "인증 사용자 삽입" on public.example
  for insert to authenticated with check (true);

create policy "인증 사용자 수정" on public.example
  for update to authenticated using (true) with check (true);

create policy "인증 사용자 삭제" on public.example
  for delete to authenticated using (true);
```

기존 테이블은 기존 정책도 확인합니다. `anon` 또는 `public`에 접근을 허용하는 정책이 있으면 인증 사용자 전용 요구에 맞게 정리합니다.

## 게임 업데이트 및 패치노트

- 사용자가 “버전을 새로 업데이트 할거야” 등 새 버전 발행을 명시적으로 요청할 때만 `components/game/releases.ts`의 entries 끝에 새 항목을 추가합니다. 일반 수정은 현재 버전을 유지하고 필요한 패치 내용을 현재 버전에 합칩니다.
- 아이템, 적, 보스의 변경은 이름과 변경 전후 수치 위주로 짧게 기록합니다. 화면·오류 수정은 간단히 적습니다.
- 패치노트에는 아이템 등장·획득, 적 출현, 드롭 등 확률 관련 변경이나 수치를 기재하지 않습니다.
- 패치노트에 사용자 피드백을 반영할 때 맞춤법과 띄어쓰기를 함께 교정합니다.
- 패치노트는 상향 → 하향 → 개선 순으로 표시합니다.
- 버전은 항목 순서로 자동 계산됩니다. 최초 1.0.0에서 1.0.1~1.0.4, 1.1.1~1.1.4 순으로 증가합니다.
