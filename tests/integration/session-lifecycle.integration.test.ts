import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import {
  createUserSession,
  destroyUserSession,
  getAuthenticatedUser
} from "@/lib/auth";

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error("DATABASE_URL is required for integration tests.");
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrl }) });
type CookieStore = NonNullable<Parameters<typeof createUserSession>[1]>;

function createCookieStore(): {
  store: CookieStore;
  values: Map<string, { value: string; options?: Record<string, unknown> }>;
} {
  const values = new Map<string, { value: string; options?: Record<string, unknown> }>();
  const store = {
    get(name: string) {
      const cookie = values.get(name);
      return cookie ? { name, value: cookie.value } : undefined;
    },
    set(name: string, value: string, options?: Record<string, unknown>) {
      values.set(name, { value, options });
    },
    delete(name: string) {
      values.delete(name);
    }
  } as unknown as CookieStore;

  return { store, values };
}

test("session lifecycle creates hashed tokens, expires sessions and revokes logout", async () => {
  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
  const email = `session-${suffix}@example.test`;
  let userId: string | undefined;

  try {
    const user = await prisma.user.create({
      data: {
        name: "Session Lifecycle Tester",
        email,
        active: true
      }
    });
    userId = user.id;

    const firstJar = createCookieStore();
    await createUserSession(user.id, firstJar.store);

    const firstCookie = firstJar.values.get("barber_prime_session");
    assert.ok(firstCookie?.value);
    assert.equal(firstCookie.options?.httpOnly, true);
    assert.equal(firstCookie.options?.sameSite, "lax");
    assert.equal(firstCookie.options?.path, "/");

    const firstTokenHash = createHash("sha256").update(firstCookie.value).digest("hex");
    const firstSession = await prisma.session.findUnique({
      where: { tokenHash: firstTokenHash }
    });
    assert.ok(firstSession, "session token must be persisted only as a hash");
    assert.notEqual(firstSession.tokenHash, firstCookie.value);

    const expectedExpiry = Date.now() + 7 * 24 * 60 * 60 * 1000;
    assert.ok(Math.abs(firstSession.expiresAt.getTime() - expectedExpiry) < 60_000);
    assert.deepEqual(await getAuthenticatedUser(firstJar.store), {
      id: user.id,
      name: user.name,
      email: user.email
    });

    await prisma.session.update({
      where: { id: firstSession.id },
      data: { expiresAt: new Date(Date.now() - 1_000) }
    });
    assert.equal(await getAuthenticatedUser(firstJar.store), null, "expired sessions must be rejected");

    const logoutJar = createCookieStore();
    await createUserSession(user.id, logoutJar.store);
    const logoutCookie = logoutJar.values.get("barber_prime_session");
    assert.ok(logoutCookie?.value);
    const logoutTokenHash = createHash("sha256").update(logoutCookie.value).digest("hex");

    assert.ok(await getAuthenticatedUser(logoutJar.store), "new session must authenticate");
    await destroyUserSession(logoutJar.store);
    assert.equal(logoutJar.values.has("barber_prime_session"), false, "logout must delete the browser cookie");

    const revokedSession = await prisma.session.findUnique({
      where: { tokenHash: logoutTokenHash }
    });
    assert.ok(revokedSession?.revokedAt, "logout must revoke the persisted session");
    assert.equal(await getAuthenticatedUser(logoutJar.store), null, "revoked sessions must be rejected");

    const inactiveJar = createCookieStore();
    await createUserSession(user.id, inactiveJar.store);
    await prisma.user.update({ where: { id: user.id }, data: { active: false } });
    assert.equal(await getAuthenticatedUser(inactiveJar.store), null, "inactive users must not retain access");
  } finally {
    if (userId) await prisma.user.deleteMany({ where: { id: userId } });
    await prisma.$disconnect();
  }
});
