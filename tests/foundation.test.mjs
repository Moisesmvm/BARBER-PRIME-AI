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

test("membership, staff and audit records exist in the SaaS model", () => {
  assert.match(prismaSchema, /enum MemberRole/);
  assert.match(prismaSchema, /model Membership/);
  assert.match(prismaSchema, /model Professional/);
  assert.match(prismaSchema, /model AuditEvent/);
});

test("tenant guard derives access from an authenticated server identity", () => {
  const tenantGuard = readFileSync(new URL("../src/lib/tenant-context.ts", import.meta.url), "utf8");
  assert.match(tenantGuard, /authenticatedUserId/);
  assert.match(tenantGuard, /userId:\s*authenticatedUserId/);
  assert.match(tenantGuard, /organizationId/);
  assert.match(tenantGuard, /shopId/);
  assert.match(tenantGuard, /active:\s*true/);
});

test("appointment service checks tenant ownership and overlapping bookings", () => {
  const appointmentService = readFileSync(
    new URL("../src/modules/appointments/appointment.service.ts", import.meta.url),
    "utf8"
  );
  assert.match(appointmentService, /shopId:\s*context\.shopId/);
  assert.match(appointmentService, /customerId:\s*input\.customerId/);
  assert.match(appointmentService, /professionalId:\s*input\.professionalId/);
  assert.match(appointmentService, /TransactionIsolationLevel\.Serializable/);
});

test("customer and service data access always uses the authorized shop scope", () => {
  const customerService = readFileSync(
    new URL("../src/modules/customers/customer.service.ts", import.meta.url),
    "utf8"
  );
  const serviceService = readFileSync(
    new URL("../src/modules/services/service.service.ts", import.meta.url),
    "utf8"
  );
  assert.match(customerService, /shopId:\s*context\.shopId/);
  assert.match(customerService, /take:\s*100/);
  assert.match(serviceService, /shopId:\s*context\.shopId/);
  assert.match(serviceService, /durationMin/);
  assert.match(serviceService, /priceCents/);
});


test("authentication persists only hashed session tokens and supports revocation", () => {
  const auth = readFileSync(new URL("../src/lib/auth.ts", import.meta.url), "utf8");
  assert.match(auth, /scrypt/);
  assert.match(auth, /createHash\("sha256"\)/);
  assert.match(auth, /httpOnly:\s*true/);
  assert.match(auth, /sameSite:\s*"lax"/);
  assert.match(auth, /revokedAt/);
  assert.match(prismaSchema, /model Session/);
  assert.match(prismaSchema, /tokenHash\s+String\s+@unique/);
});

test("authentication API exposes login, logout and session inspection", () => {
  const login = readFileSync(new URL("../src/app/api/auth/login/route.ts", import.meta.url), "utf8");
  const logout = readFileSync(new URL("../src/app/api/auth/logout/route.ts", import.meta.url), "utf8");
  const session = readFileSync(new URL("../src/app/api/auth/session/route.ts", import.meta.url), "utf8");
  assert.match(login, /verifyPassword/);
  assert.match(login, /createUserSession/);
  assert.match(logout, /destroyUserSession/);
  assert.match(session, /getAuthenticatedUser/);
});


test("first-owner bootstrap is secret-protected and one-time", () => {
  const bootstrap = readFileSync(
    new URL("../src/app/api/setup/owner/route.ts", import.meta.url),
    "utf8"
  );
  assert.match(bootstrap, /BARBER_PRIME_BOOTSTRAP_SECRET/);
  assert.match(bootstrap, /timingSafeEqual/);
  assert.match(bootstrap, /tx\.user\.count\(\)/);
  assert.match(bootstrap, /role:\s*"OWNER"/);
  assert.match(bootstrap, /TransactionIsolationLevel\.Serializable/);
  assert.match(bootstrap, /OWNER_BOOTSTRAPPED/);
});


test("database migrations define the baseline schema before sessions", () => {
  const initialMigration = readFileSync(
    new URL("../prisma/migrations/20261202190000_init/migration.sql", import.meta.url),
    "utf8"
  );
  const sessionsMigration = readFileSync(
    new URL("../prisma/migrations/20261202210000_add_sessions/migration.sql", import.meta.url),
    "utf8"
  );
  assert.match(initialMigration, /CREATE TABLE "User"/);
  assert.match(initialMigration, /CREATE TABLE "Organization"/);
  assert.match(initialMigration, /CREATE TABLE "Appointment"/);
  assert.match(initialMigration, /CREATE TYPE "MemberRole"/);
  assert.match(sessionsMigration, /CREATE TABLE "Session"/);
  assert.match(sessionsMigration, /REFERENCES "User"\("id"\)/);
});


test("tenant context can derive identity directly from the authenticated server session", () => {
  const tenantGuard = readFileSync(new URL("../src/lib/tenant-context.ts", import.meta.url), "utf8");
  assert.match(tenantGuard, /getAuthenticatedUser/);
  assert.match(tenantGuard, /requireCurrentTenantContext/);
  assert.match(tenantGuard, /authenticatedUserId:\s*user\.id/);
});


test("tenant-scoped customer, service and appointment routes require the server session", () => {
  const customers = readFileSync(new URL("../src/app/api/shops/[shopId]/customers/route.ts", import.meta.url), "utf8");
  const services = readFileSync(new URL("../src/app/api/shops/[shopId]/services/route.ts", import.meta.url), "utf8");
  const appointments = readFileSync(new URL("../src/app/api/shops/[shopId]/appointments/route.ts", import.meta.url), "utf8");
  for (const route of [customers, services, appointments]) {
    assert.match(route, /requireCurrentShopContext/);
    assert.match(route, /params: Promise/);
  }
  assert.match(customers, /createCustomer/);
  assert.match(services, /createService/);
  assert.match(appointments, /createAppointment/);
  assert.match(appointments, /startsAt: z\.string\(\)\.datetime/);
});


test("appointment operations expose tenant-scoped listing, rescheduling and cancellation with audit events", () => {
  const service = readFileSync(new URL("../src/modules/appointments/appointment.service.ts", import.meta.url), "utf8");
  const route = readFileSync(new URL("../src/app/api/shops/[shopId]/appointments/route.ts", import.meta.url), "utf8");
  assert.match(service, /export async function listAppointments/);
  assert.match(service, /export async function updateAppointment/);
  assert.match(service, /export async function cancelAppointment/);
  assert.match(service, /shopId:\s*context\.shopId/);
  assert.match(service, /APPOINTMENT_UPDATED/);
  assert.match(service, /APPOINTMENT_CANCELLED/);
  assert.match(route, /export async function GET/);
  const itemRoute = readFileSync(new URL("../src/app/api/shops/[shopId]/appointments/[appointmentId]/route.ts", import.meta.url), "utf8");
  assert.match(itemRoute, /export async function PATCH/);
  assert.match(itemRoute, /export async function DELETE/);
  assert.match(route, /requireCurrentShopContext/);
});
