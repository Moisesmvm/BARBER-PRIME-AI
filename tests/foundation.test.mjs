import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const packageJson = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
const prismaSchema = readFileSync(new URL("../prisma/schema.prisma", import.meta.url), "utf8");

test("project exposes the required validation scripts", () => {
  assert.equal(typeof packageJson.scripts.typecheck, "string");
  assert.equal(typeof packageJson.scripts.lint, "string");
  assert.equal(typeof packageJson.scripts.build, "string");
  assert.equal(typeof packageJson.scripts["db:validate"], "string");
});

test("tenant data model scopes shops to an organization", () => {
  assert.match(prismaSchema, /model Organization/);
  assert.match(prismaSchema, /model BarberShop/);
  assert.match(prismaSchema, /organizationId\s+String/);
  assert.match(prismaSchema, /@@index\(\[organizationId\]\)/);
});

test("customer and appointment records are scoped to a shop", () => {
  assert.match(prismaSchema, /model Customer/);
  assert.match(prismaSchema, /@@unique\(\[shopId, phone\]\)/);
  assert.match(prismaSchema, /model Appointment/);
  assert.match(prismaSchema, /@@index\(\[shopId, startsAt\]\)/);
});
