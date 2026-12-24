import { randomUUID } from "crypto";
import { NextResponse } from "next/server";

export async function GET() {
  const state = randomUUID();
  const url = new URL("https://github.com/login/oauth/authorize");
  url.searchParams.set("client_id", process.env.GITHUB_CLIENT_ID!);
  url.searchParams.set("redirect_uri", `${process.env.APP_URL}/api/auth/github/callback`);
  url.searchParams.set("scope", "read:user repo admin:repo_hook");
  url.searchParams.set("state", state);

  const res = NextResponse.redirect(url);
  res.cookies.set("oauth_state", state, { httpOnly: true, sameSite: "lax", maxAge: 600, path: "/" });
  return res;
}
