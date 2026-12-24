import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { createSession } from "@/lib/session";
import { encryptGitHubToken } from "@/lib/token-encryption";

export async function GET(req: NextRequest) {
  const home = process.env.APP_URL!;
  const code = req.nextUrl.searchParams.get("code");
  const state = req.nextUrl.searchParams.get("state");
  if (!code || !state || state !== req.cookies.get("oauth_state")?.value) {
    return NextResponse.redirect(`${home}/?error=oauth_state`);
  }

  // 1. exchange the code for an access token
  const tokenRes = await fetch("https://github.com/login/oauth/access_token", {
    method: "POST",
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: JSON.stringify({
      client_id: process.env.GITHUB_CLIENT_ID,
      client_secret: process.env.GITHUB_CLIENT_SECRET,
      code,
    }),
  });
  const { access_token } = await tokenRes.json();
  if (!access_token) return NextResponse.redirect(`${home}/?error=oauth_token`);

  // 2. load the GitHub profile
  const profile = await (
    await fetch("https://api.github.com/user", { headers: { Authorization: `Bearer ${access_token}` } })
  ).json();

  // 3. create or update the user, then start a session
  const encryptedAccessToken = encryptGitHubToken(access_token);

  const user = await db.user.upsert({
    where: { githubId: profile.id },
    create: {
      githubId: profile.id,
      login: profile.login,
      avatarUrl: profile.avatar_url,
      accessToken: encryptedAccessToken,
  },
  update: {
    login: profile.login,
    avatarUrl: profile.avatar_url,
    accessToken: encryptedAccessToken,
  },
});

  await createSession(user.id);

  const res = NextResponse.redirect(`${home}/dashboard`);
  res.cookies.delete("oauth_state");
  return res;
}
