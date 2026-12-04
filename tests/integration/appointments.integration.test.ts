import test from "node:test";
import assert from "node:assert/strict";
import { MemberRole, PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import {
  AppointmentRuleError,
  createAppointment,
  updateAppointment,
  cancelAppointment
} from "@/modules/appointments/appointment.service";
import { getAvailableSlots } from "@/modules/availability/availability.service";
import { requireTenantContext } from "@/lib/tenant-context";

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error("DATABASE_URL is required for integration tests.");
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrl }) });

test("appointment services enforce schedule, conflicts, rescheduling and cancellation", async () => {
  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
  let organizationId: string | undefined;
  let userId: string | undefined;

  try {
    const user = await prisma.user.create({
      data: { name: "Integration Owner", email: `owner-${suffix}@example.test` }
    });
    userId = user.id;

    const organization = await prisma.organization.create({
      data: {
        name: `Appointment Integration ${suffix}`,
        slug: `appointment-integration-${suffix}`,
        shops: {
          create: {
            name: "Unidade de Teste",
            timezone: "America/Fortaleza",
            services: {
              create: { name: "Corte de teste", durationMin: 30, priceCents: 5000 }
            },
            customers: {
              create: [
                { name: "Cliente Um", phone: "+5584999111001" },
                { name: "Cliente Dois", phone: "+5584999111002" }
              ]
            },
            professionals: {
              create: {
                displayName: "Profissional Teste",
                businessHours: {
                  create: { weekday: 2, startMinute: 540, endMinute: 1080 }
                }
              }
            },
            businessHours: {
              create: { weekday: 2, startMinute: 540, endMinute: 1080 }
            },
            breaks: {
              create: { weekday: 2, startMinute: 600, endMinute: 630, title: "Pausa de teste" }
            }
          }
        }
      },
      include: {
        shops: {
          include: { services: true, customers: true, professionals: true }
        }
      }
    });
    organizationId = organization.id;
    const shop = organization.shops[0];

    await prisma.membership.create({
      data: {
        userId: user.id,
        organizationId: organization.id,
        shopId: shop.id,
        role: MemberRole.OWNER
      }
    });

    const context = await requireTenantContext({
      authenticatedUserId: user.id,
      organizationId: organization.id,
      shopId: shop.id,
      allowedRoles: [MemberRole.OWNER]
    });

    const [customerOne, customerTwo] = shop.customers;
    const service = shop.services[0];
    const professional = shop.professionals[0];

    const first = await createAppointment(context, {
      customerId: customerOne.id,
      serviceId: service.id,
      professionalId: professional.id,
      startsAt: new Date("2026-12-08T12:00:00.000Z")
    });
    assert.equal(first.endsAt.toISOString(), "2026-12-08T12:30:00.000Z");

    await assert.rejects(
      createAppointment(context, {
        customerId: customerTwo.id,
        serviceId: service.id,
        professionalId: professional.id,
        startsAt: new Date("2026-12-08T12:15:00.000Z")
      }),
      (error: unknown) => error instanceof AppointmentRuleError && /Já existe/.test(error.message)
    );

    await assert.rejects(
      createAppointment(context, {
        customerId: customerTwo.id,
        serviceId: service.id,
        professionalId: professional.id,
        startsAt: new Date("2026-12-08T13:00:00.000Z")
      }),
      (error: unknown) => error instanceof AppointmentRuleError && /pausa/.test(error.message)
    );

    await assert.rejects(
      createAppointment(context, {
        customerId: customerTwo.id,
        serviceId: service.id,
        professionalId: professional.id,
        startsAt: new Date("2026-12-08T23:00:00.000Z")
      }),
      (error: unknown) => error instanceof AppointmentRuleError && /expediente/.test(error.message)
    );

    const slots = await getAvailableSlots(context, {
      date: "2026-12-08",
      serviceId: service.id,
      professionalId: professional.id
    });
    assert.ok(!slots.some((slot) => slot.startsAt === "2026-12-08T12:00:00.000Z"));
    assert.ok(!slots.some((slot) => slot.startsAt === "2026-12-08T13:00:00.000Z"));

    const moved = await updateAppointment(context, first.id, {
      startsAt: new Date("2026-12-08T14:00:00.000Z")
    });
    assert.equal(moved.startsAt.toISOString(), "2026-12-08T14:00:00.000Z");

    const concurrentResults = await Promise.allSettled([
      createAppointment(context, {
        customerId: customerOne.id,
        serviceId: service.id,
        professionalId: professional.id,
        startsAt: new Date("2026-12-08T15:00:00.000Z")
      }),
      createAppointment(context, {
        customerId: customerTwo.id,
        serviceId: service.id,
        professionalId: professional.id,
        startsAt: new Date("2026-12-08T15:00:00.000Z")
      })
    ]);
    assert.equal(
      concurrentResults.filter((result) => result.status === "fulfilled").length,
      1,
      "exactly one concurrent booking may reserve the same professional and time"
    );
    assert.equal(
      concurrentResults.filter((result) => result.status === "rejected").length,
      1,
      "the competing concurrent booking must be rejected"
    );
    const rejectedConcurrent = concurrentResults.find((result) => result.status === "rejected");
    assert.ok(
      rejectedConcurrent?.status === "rejected" &&
      rejectedConcurrent.reason instanceof AppointmentRuleError,
      "concurrent conflicts must be reported as a domain scheduling conflict"
    );

    const cancelled = await cancelAppointment(context, first.id);
    assert.equal(cancelled.status, "CANCELLED");

    const audit = await prisma.auditEvent.findMany({
      where: { shopId: shop.id, resourceId: first.id },
      orderBy: { createdAt: "asc" }
    });
    assert.deepEqual(audit.map((event) => event.action), [
      "APPOINTMENT_UPDATED",
      "APPOINTMENT_CANCELLED"
    ]);
  } finally {
    if (organizationId) {
      await prisma.organization.deleteMany({ where: { id: organizationId } });
    }
    if (userId) {
      await prisma.user.deleteMany({ where: { id: userId } });
    }
  }
});
