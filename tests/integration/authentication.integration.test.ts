import test from "node:test";
import assert from "node:assert/strict";
import { hashPassword, verifyPassword } from "@/lib/auth";

test("password hashing uses salted scrypt and rejects incorrect or malformed credentials", async () => {
  const password = "BarberPrime-Seguranca-2026!";
  const storedHash = await hashPassword(password);

  assert.match(storedHash, /^scrypt\$[a-f0-9]{32}\$[a-f0-9]{128}$/);
  assert.equal(await verifyPassword(password, storedHash), true);
  assert.equal(await verifyPassword("Senha-errada-2026!", storedHash), false);
  assert.equal(await verifyPassword(password, "plain-text-password"), false);
  assert.equal(await verifyPassword(password, "scrypt$salt$invalid"), false);
  await assert.rejects(hashPassword("curta"), /12 e 128 caracteres/);
  await assert.rejects(hashPassword("x".repeat(129)), /12 e 128 caracteres/);
});
