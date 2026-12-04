import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error("DATABASE_URL is required for HTTP end-to-end tests.");
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrl }) });
const baseUrl = process.env.BARBER_PRIME_TEST_BASE_URL ?? "http://127.0.0.1:3000";
const bootstrapSecret = process.env.BARBER_PRIME_BOOTSTRAP_SECRET;

function cookiePair(response) {
  const setCookie = response.headers.getSetCookie().find((value) => value.startsWith("barber_prime_session="));
  assert.ok(setCookie, "response must set the session cookie");
  return setCookie.split(";", 1)[0];
}

async function postJson(path, body, cookie, authorization) {
  return fetch(`${baseUrl}${path}`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(cookie ? { cookie } : {}),
      ...(authorization ? { authorization } : {})
    },
    body: JSON.stringify(body)
  });
}

test("HTTP authentication lifecycle covers bootstrap, login, expiry, session and logout", { timeout: 45_000 }, async () => {
  assert.ok(bootstrapSecret && bootstrapSecret.length >= 32, "CI bootstrap secret must contain at least 32 characters");

  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const email = `auth-e2e-${suffix}@example.test`;
  const password = "BarberPrime-E2E-Seguro-2026!";
  let userId;

  try {
    const bootstrap = await postJson("/api/setup/owner", {
      ownerName: "E2E Owner",
      ownerEmail: email,
      ownerPassword: password,
      organizationName: `E2E Organization ${suffix}`,
      shopName: "E2E Shop"
    }, undefined, `Bearer ${bootstrapSecret}`);

    assert.equal(bootstrap.status, 201);
    const bootstrapSetCookie = bootstrap.headers.getSetCookie().find((value) => value.startsWith("barber_prime_session="));
    assert.ok(bootstrapSetCookie);
    assert.match(bootstrapSetCookie, /HttpOnly/i);
    assert.match(bootstrapSetCookie, /SameSite=Lax/i);
    assert.match(bootstrapSetCookie, /Secure/i);
    const bootstrapCookie = cookiePair(bootstrap);

    const createdUser = await prisma.user.findUnique({ where: { email } });
    assert.ok(createdUser);
    userId = createdUser.id;

    const duplicateBootstrap = await postJson("/api/setup/owner", {
      ownerName: "Second Owner",
      ownerEmail: `second-${email}`,
      ownerPassword: password,
      organizationName: "Second Organization",
      shopName: "Second Shop"
    }, undefined, `Bearer ${bootstrapSecret}`);
    assert.equal(duplicateBootstrap.status, 409, "bootstrap must be single-use");

    const activeSession = await fetch(`${baseUrl}/api/auth/session`, {
      headers: { cookie: bootstrapCookie }
    });
    assert.equal(activeSession.status, 200);
    assert.equal((await activeSession.json()).authenticated, true);

    const wrongLogin = await postJson("/api/auth/login", { email, password: "Senha-incorreta-2026!" });
    assert.equal(wrongLogin.status, 401);

    const login = await postJson("/api/auth/login", { email, password });
    assert.equal(login.status, 200);
    const loginCookie = cookiePair(login);
    const loginToken = loginCookie.slice("barber_prime_session=".length);
    const loginTokenHash = createHash("sha256").update(loginToken).digest("hex");
    const loginSession = await prisma.session.findUnique({ where: { tokenHash: loginTokenHash } });
    assert.ok(loginSession);

    await prisma.session.update({
      where: { id: loginSession.id },
      data: { expiresAt: new Date(Date.now() - 1_000) }
    });
    const expiredSession = await fetch(`${baseUrl}/api/auth/session`, {
      headers: { cookie: loginCookie }
    });
    assert.equal(expiredSession.status, 401, "expired cookie must not authenticate");

    const secondLogin = await postJson("/api/auth/login", { email, password });
    assert.equal(secondLogin.status, 200);
    const secondLoginCookie = cookiePair(secondLogin);
    const secondToken = secondLoginCookie.slice("barber_prime_session=".length);
    const secondTokenHash = createHash("sha256").update(secondToken).digest("hex");

    const logout = await fetch(`${baseUrl}/api/auth/logout`, {
      method: "POST",
      headers: { cookie: secondLoginCookie }
    });
    assert.equal(logout.status, 200);
    assert.ok(logout.headers.getSetCookie().some((value) => value.startsWith("barber_prime_session=")));

    const revokedSession = await prisma.session.findUnique({ where: { tokenHash: secondTokenHash } });
    assert.ok(revokedSession?.revokedAt, "logout must persist session revocation");

    const afterLogout = await fetch(`${baseUrl}/api/auth/session`, {
      headers: { cookie: secondLoginCookie }
    });
    assert.equal(afterLogout.status, 401, "revoked session must not authenticate");
  } finally {
    if (userId) {
      const membership = await prisma.membership.findFirst({
        where: { userId },
        select: { organizationId: true }
      });
      if (membership) {
        await prisma.organization.deleteMany({ where: { id: membership.organizationId } });
      }
      await prisma.user.deleteMany({ where: { id: userId } });
    }
    await prisma.$disconnect();
  }
});
