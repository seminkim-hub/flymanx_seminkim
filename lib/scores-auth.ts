import type { User } from "@supabase/supabase-js";

/** 게임 점수는 Google 계정으로 로그인한 사용자에게만 저장합니다. */
export function canSaveScore(user: User | null | undefined): boolean {
  return !!user && !user.is_anonymous &&
    !!user.identities?.some(identity => identity.provider === "google");
}
