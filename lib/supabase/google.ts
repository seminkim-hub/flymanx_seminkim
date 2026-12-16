"use client";

import { createClient } from "./client";

export async function signInWithGoogle(selectAccount = false) {
  const { error } = await createClient().auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: `${window.location.origin}/auth/callback`,
      ...(selectAccount ? { queryParams: { prompt: "select_account" } } : {}),
    },
  });
  if (error) throw error;
}
