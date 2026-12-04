import test from "node:test";
import assert from "node:assert/strict";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const enabled = process.env.RUN_DB_INTEGRATION_TESTS === "true";
const databaseUrl = process.env.DATABASE_URL ?? "";

function assertSafeDatabaseTarget() {
  const parsed = new URL(databaseUrl);
  const databaseName = parsed.pathname.replace(/^\//, "").split("/")[0];
  if (!["localhost", "127.0.0.1", "::1", "postgres"].includes(parsed.hostname)) {
    throw new Error(`Refusing integration tests against non-local database host: ${parsed.hostname}`);
  }
  if (databaseName !== "barber_prime_ai") {
    throw new Error(`Refusing integration tests against unexpected database: ${databaseName}`);
  }
}

test("PostgreSQL persists tenant data and isolates shop-scoped reads", { skip: !enabled }, async () => {
  assertSafeDatabaseTarget();
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrl }) });
  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  let organizationA;
  let organizationB;

  try {
    await prisma.$connect();

    organizationA = await prisma.organization.create({
      data: {
        name: `Integration Org A ${suffix}`,
        slug: `integration-a-${suffix}`,
        shops: {
          create: {
            name: "Unidade A",
            services: { create: { name: "Corte A", durationMin: 30, priceCents: 4500 } },
            customers: { create: { name: "Cliente A", phone: "+5584999000001" } },
            professionals: {
              create: {
                displayName: "Profissional A",
                businessHours: { create: { weekday: 2, startMinute: 540, endMinute: 1080 } }
              }
            },
            businessHours: { create: { weekday: 2, startMinute: 540, endMinute: 1080 } }
          }
        }
      },
      include: { shops: { include: { services: true, customers: true, professionals: true } } }
    });

    organizationB = await prisma.organization.create({
      data: {
        name: `Integration Org B ${suffix}`,
        slug: `integration-b-${suffix}`,
        shops: {
          create: {
            name: "Unidade B",
            services: { create: { name: "Corte B", durationMin: 45, priceCents: 6000 } },
            customers: { create: { name: "Cliente B", phone: "+5584999000001" } }
          }
        }
      },
      include: { shops: { include: { services: true, customers: true } } }
    });

    const shopA = organizationA.shops[0];
    const shopB = organizationB.shops[0];
    const appointment = await prisma.appointment.create({
      data: {
        shopId: shopA.id,
        customerId: shopA.customers[0].id,
        serviceId: shopA.services[0].id,
        professionalId: shopA.professionals[0].id,
        startsAt: new Date("2026-12-08T12:00:00.000Z"),
        endsAt: new Date("2026-12-08T12:30:00.000Z")
      }
    });

    const [appointmentsA, appointmentsB, customersA, customersB] = await Promise.all([
      prisma.appointment.findMany({ where: { shopId: shopA.id } }),
      prisma.appointment.findMany({ where: { shopId: shopB.id } }),
      prisma.customer.findMany({ where: { shopId: shopA.id } }),
      prisma.customer.findMany({ where: { shopId: shopB.id } })
    ]);

    assert.equal(appointmentsA.length, 1);
    assert.equal(appointmentsA[0].id, appointment.id);
    assert.equal(appointmentsB.length, 0);
    assert.deepEqual(customersA.map((item) => item.name), ["Cliente A"]);
    assert.deepEqual(customersB.map((item) => item.name), ["Cliente B"]);
    assert.equal(customersA[0].phone, customersB[0].phone,
      "the same phone may exist in separate shops because uniqueness is tenant-scoped");

    const scopedLookup = await prisma.appointment.findFirst({
      where: { id: appointment.id, shopId: shopB.id }
    });
    assert.equal(scopedLookup, null);
  } finally {
    if (organizationA?.id) {
      await prisma.organization.deleteMany({ where: { id: organizationA.id } });
    }
    if (organizationB?.id) {
      await prisma.organization.deleteMany({ where: { id: organizationB.id } });
    }
    await prisma.$disconnect();
  }
});
