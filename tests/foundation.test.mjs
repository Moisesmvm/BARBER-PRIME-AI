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


test("weekly shop and professional schedules, recurring breaks and exceptional blocks are modeled", () => {
  assert.match(prismaSchema, /enum ScheduleBlockType/);
  assert.match(prismaSchema, /model ShopBusinessHour/);
  assert.match(prismaSchema, /model ProfessionalBusinessHour/);
  assert.match(prismaSchema, /model ShopBreak/);
  assert.match(prismaSchema, /model ProfessionalBreak/);
  assert.match(prismaSchema, /model ScheduleBlock/);
  assert.match(prismaSchema, /timezone\s+String\s+@default\("America\/Fortaleza"\)/);
  const migration = readFileSync(
    new URL("../prisma/migrations/20261202223000_add_schedule_availability/migration.sql", import.meta.url),
    "utf8"
  );
  assert.match(migration, /CREATE TABLE "ShopBusinessHour"/);
  assert.match(migration, /CREATE TABLE "ProfessionalBusinessHour"/);
  assert.match(migration, /CREATE TABLE "ScheduleBlock"/);
});

test("availability lookup is tenant-scoped and considers hours, breaks, blocks and appointments", () => {
  const service = readFileSync(
    new URL("../src/modules/availability/availability.service.ts", import.meta.url),
    "utf8"
  );
  assert.match(service, /shopId:\s*context\.shopId/);
  assert.match(service, /professionalId:\s*professional\.id/);
  assert.match(service, /shopBusinessHour\.findMany/);
  assert.match(service, /professionalBusinessHour\.findMany/);
  assert.match(service, /shopBreak\.findMany/);
  assert.match(service, /professionalBreak\.findMany/);
  assert.match(service, /scheduleBlock\.findMany/);
  assert.match(service, /appointment\.findMany/);
  assert.match(service, /timeZone/);
});

test("schedule configuration is restricted to managers and appointments enforce configured hours", () => {
  const scheduleRoute = readFileSync(
    new URL("../src/app/api/shops/[shopId]/schedule/route.ts", import.meta.url),
    "utf8"
  );
  const availabilityRoute = readFileSync(
    new URL("../src/app/api/shops/[shopId]/availability/route.ts", import.meta.url),
    "utf8"
  );
  const appointmentService = readFileSync(
    new URL("../src/modules/appointments/appointment.service.ts", import.meta.url),
    "utf8"
  );
  assert.match(scheduleRoute, /MemberRole\.OWNER/);
  assert.match(scheduleRoute, /MemberRole\.MANAGER/);
  assert.match(scheduleRoute, /SCHEDULE_RULES_REPLACED/);
  assert.match(availabilityRoute, /requireCurrentShopContext/);
  assert.match(availabilityRoute, /getAvailableSlots/);
  const blockRoute = readFileSync(new URL("../src/app/api/shops/[shopId]/schedule/blocks/route.ts", import.meta.url), "utf8");
  const deleteBlockRoute = readFileSync(new URL("../src/app/api/shops/[shopId]/schedule/blocks/[blockId]/route.ts", import.meta.url), "utf8");
  assert.match(blockRoute, /export async function POST/);
  assert.match(blockRoute, /export async function GET/);
  assert.match(blockRoute, /requireCurrentShopContext/);
  assert.match(blockRoute, /SCHEDULE_BLOCK_CREATED/);
  assert.match(deleteBlockRoute, /export async function DELETE/);
  assert.match(deleteBlockRoute, /SCHEDULE_BLOCK_DELETED/);
  assert.match(appointmentService, /assertWithinConfiguredSchedule/);
  assert.match(appointmentService, /Horário fora do expediente/);
  assert.match(appointmentService, /Horário fora da jornada/);
});


test("schedule administration UI is connected to authenticated tenant APIs", () => {
  const shopsRoute = readFileSync(new URL("../src/app/api/shops/route.ts", import.meta.url), "utf8");
  const scheduleRoute = readFileSync(new URL("../src/app/api/shops/[shopId]/schedule/route.ts", import.meta.url), "utf8");
  const page = readFileSync(new URL("../src/app/agenda/configuracao/page.tsx", import.meta.url), "utf8");
  const sidebar = readFileSync(new URL("../src/components/sidebar.tsx", import.meta.url), "utf8");
  assert.match(shopsRoute, /getAuthenticatedUser/);
  assert.match(shopsRoute, /prisma\.membership\.findMany/);
  assert.match(scheduleRoute, /export async function GET/);
  assert.match(scheduleRoute, /export async function PUT/);
  assert.match(scheduleRoute, /professionalId: \{ in: professionalIds \}/);
  assert.match(page, /\/api\/shops/);
  assert.match(page, /Salvar expediente/);
  assert.match(page, /Cadastrar bloqueio/);
  assert.match(page, /Remover/);
  assert.match(sidebar, /\/agenda\/configuracao/);
});

test("appointment collection route uses only shopId route params", () => {
  const route = readFileSync(new URL("../src/app/api/shops/[shopId]/appointments/route.ts", import.meta.url), "utf8");
  assert.match(route, /type RouteContext = \{ params: Promise<\{ shopId: string \}> \}/);
  assert.doesNotMatch(route, /appointmentId/);
});


test("visual calendar uses tenant APIs for calendar data, availability and appointment mutations", () => {
  const page = readFileSync(new URL("../src/app/agenda/page.tsx", import.meta.url), "utf8");
  assert.match(page, /type ViewMode = "day" \| "week" \| "month"/);
  assert.match(page, /\/api\/shops\/" \+ currentShopId \+ "\/appointments/);
  assert.match(page, /\/availability\?/);
  assert.match(page, /method: editing \? "PATCH" : "POST"/);
  assert.match(page, /method: "DELETE"/);
  assert.match(page, /setInterval/);
  assert.match(page, /Todos os barbeiros/);
  assert.match(page, /Horários disponíveis/);
  assert.match(page, /role="dialog"/);
});


test("calendar month loads all six visible weeks and preserves current slot while editing", () => {
  const page = readFileSync(new URL("../src/app/agenda/page.tsx", import.meta.url), "utf8");
  assert.match(page, /startOfWeek\(monthFirst\)/);
  assert.match(page, /addDays\(first, 42\)/);
  assert.match(page, /currentStillMatches/);
  assert.match(page, /available\.push\(\{ startsAt: current\.startsAt/);
});


test("calendar renders and groups appointments using the shop timezone", () => {
  const page = readFileSync(new URL("../src/app/agenda/page.tsx", import.meta.url), "utf8");
  assert.match(page, /dateKeyInTimezone/);
  assert.match(page, /formatTime = \(value: string, timeZone = "America\/Fortaleza"\)/);
  assert.match(page, /dateKeyInTimezone\(appointment\.startsAt, shop\?\.timezone/);
  assert.match(page, /dateKeyInTimezone\(item\.startsAt, shop\?\.timezone/);
  assert.match(page, /formatTime\(item\.startsAt, shop\?\.timezone/);
});


test("appointment calendar range requires a valid bounded half-open interval", () => {
  const route = readFileSync(new URL("../src/app/api/shops/[shopId]/appointments/route.ts", import.meta.url), "utf8");
  const service = readFileSync(new URL("../src/modules/appointments/appointment.service.ts", import.meta.url), "utf8");
  assert.match(route, /listRangeSchema/);
  assert.match(route, /Informe início e fim do período/);
  assert.match(route, /from >= to/);
  assert.match(route, /45 \* 24 \* 60 \* 60 \* 1000/);
  assert.match(service, /filters\.to \? \{ lt: filters\.to \}/);
});


test("CI provisions an isolated PostgreSQL database and applies migrations before validation", () => {
  const workflow = readFileSync(new URL("../.github/workflows/ci.yml", import.meta.url), "utf8");
  assert.match(workflow, /services:/);
  assert.match(workflow, /image: postgres:16/);
  assert.match(workflow, /pg_isready -U ci -d barber_prime_ai/);
  assert.match(workflow, /npx prisma migrate deploy/);
  assert.match(workflow, /DATABASE_URL: postgresql:\/\/ci:ci@localhost:5432\/barber_prime_ai/);
});


test("PostgreSQL integration suite is guarded and covers cross-shop data isolation", () => {
  const integration = readFileSync(
    new URL("./integration/postgres.integration.test.mjs", import.meta.url),
    "utf8"
  );
  assert.match(integration, /RUN_DB_INTEGRATION_TESTS/);
  assert.match(integration, /assertSafeDatabaseTarget/);
  assert.match(integration, /shopId: shopA\.id/);
  assert.match(integration, /shopId: shopB\.id/);
  assert.match(integration, /scopedLookup/);
  const workflow = readFileSync(new URL("../.github/workflows/ci.yml", import.meta.url), "utf8");
  assert.match(workflow, /Run PostgreSQL integration tests/);
  assert.match(workflow, /node --test tests\/integration\/\*\.test\.mjs/);
});


test("every tenant API route derives identity from the server session before accessing shop data", () => {
  const protectedRoutes = [
    "../src/app/api/shops/[shopId]/appointments/route.ts",
    "../src/app/api/shops/[shopId]/appointments/[appointmentId]/route.ts",
    "../src/app/api/shops/[shopId]/availability/route.ts",
    "../src/app/api/shops/[shopId]/customers/route.ts",
    "../src/app/api/shops/[shopId]/schedule/route.ts",
    "../src/app/api/shops/[shopId]/schedule/blocks/route.ts",
    "../src/app/api/shops/[shopId]/schedule/blocks/[blockId]/route.ts",
    "../src/app/api/shops/[shopId]/services/route.ts"
  ];
  for (const relativePath of protectedRoutes) {
    const source = readFileSync(new URL(relativePath, import.meta.url), "utf8");
    assert.match(source, /requireCurrentShopContext/, relativePath + " must enforce current session and tenant");
  }

  const shops = readFileSync(new URL("../src/app/api/shops/route.ts", import.meta.url), "utf8");
  assert.match(shops, /getAuthenticatedUser/);
  assert.match(shops, /active:\s*true/);
});

test("tenant API role boundaries distinguish management from operational actions", () => {
  const services = readFileSync(new URL("../src/app/api/shops/[shopId]/services/route.ts", import.meta.url), "utf8");
  const schedule = readFileSync(new URL("../src/app/api/shops/[shopId]/schedule/route.ts", import.meta.url), "utf8");
  const blocks = readFileSync(new URL("../src/app/api/shops/[shopId]/schedule/blocks/route.ts", import.meta.url), "utf8");
  const appointments = readFileSync(new URL("../src/app/api/shops/[shopId]/appointments/route.ts", import.meta.url), "utf8");

  for (const source of [services, schedule, blocks]) {
    assert.match(source, /MemberRole\.OWNER/);
    assert.match(source, /MemberRole\.MANAGER/);
    assert.doesNotMatch(source, /allowedRoles:\s*\[[^\]]*MemberRole\.BARBER/);
  }
  assert.match(appointments, /MemberRole\.BARBER/);
  assert.match(appointments, /MemberRole\.RECEPTIONIST/);
});
