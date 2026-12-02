import { AppointmentStatus, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import type { TenantContext } from "@/lib/tenant-context";

export class AppointmentRuleError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AppointmentRuleError";
  }
}

export type CreateAppointmentInput = {
  customerId: string;
  serviceId: string;
  professionalId?: string;
  startsAt: Date;
  notes?: string;
};

/**
 * Cria um agendamento dentro da unidade já autorizada no servidor.
 * O TenantContext deve ter sido obtido por requireTenantContext usando
 * a identidade da sessão autenticada. IDs enviados pelo cliente nunca
 * substituem a validação de pertencimento feita nesta transação.
 */
export async function createAppointment(
  context: TenantContext,
  input: CreateAppointmentInput
) {
  if (!(input.startsAt instanceof Date) || Number.isNaN(input.startsAt.getTime())) {
    throw new AppointmentRuleError("Informe uma data e horário válidos.");
  }

  return prisma.$transaction(
    async (tx) => {
      const [customer, service, professional] = await Promise.all([
        tx.customer.findFirst({
          where: { id: input.customerId, shopId: context.shopId },
          select: { id: true }
        }),
        tx.service.findFirst({
          where: { id: input.serviceId, shopId: context.shopId, active: true },
          select: { id: true, durationMin: true }
        }),
        input.professionalId
          ? tx.professional.findFirst({
              where: { id: input.professionalId, shopId: context.shopId, active: true },
              select: { id: true }
            })
          : Promise.resolve(null)
      ]);

      if (!customer) throw new AppointmentRuleError("Cliente não pertence a esta unidade.");
      if (!service) throw new AppointmentRuleError("Serviço indisponível nesta unidade.");
      if (input.professionalId && !professional) {
        throw new AppointmentRuleError("Profissional não pertence a esta unidade ou está inativo.");
      }

      if (service.durationMin < 1 || service.durationMin > 600) {
        throw new AppointmentRuleError("A duração cadastrada para o serviço é inválida.");
      }

      const endsAt = new Date(input.startsAt.getTime() + service.durationMin * 60_000);
      const conflict = await tx.appointment.findFirst({
        where: {
          shopId: context.shopId,
          status: { notIn: [AppointmentStatus.CANCELLED, AppointmentStatus.NO_SHOW] },
          startsAt: { lt: endsAt },
          endsAt: { gt: input.startsAt },
          OR: [
            { customerId: input.customerId },
            ...(input.professionalId ? [{ professionalId: input.professionalId }] : [])
          ]
        },
        select: { id: true }
      });

      if (conflict) {
        throw new AppointmentRuleError("Já existe um atendimento neste horário para o cliente ou profissional.");
      }

      return tx.appointment.create({
        data: {
          shopId: context.shopId,
          customerId: input.customerId,
          serviceId: input.serviceId,
          professionalId: input.professionalId,
          startsAt: input.startsAt,
          endsAt,
          notes: input.notes?.trim() || null
        }
      });
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
  ).catch((error: unknown) => {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") {
      throw new AppointmentRuleError("Conflito de agenda. Atualize os horários e tente novamente.");
    }
    throw error;
  });
}


export type UpdateAppointmentInput = {
  startsAt?: Date;
  serviceId?: string;
  professionalId?: string | null;
  notes?: string | null;
};

const ACTIVE_APPOINTMENT_STATUSES: AppointmentStatus[] = [
  AppointmentStatus.SCHEDULED,
  AppointmentStatus.CONFIRMED
];

export async function listAppointments(
  context: TenantContext,
  filters: { from?: Date; to?: Date } = {}
) {
  return prisma.appointment.findMany({
    where: {
      shopId: context.shopId,
      ...(filters.from || filters.to
        ? { startsAt: { ...(filters.from ? { gte: filters.from } : {}), ...(filters.to ? { lte: filters.to } : {}) } }
        : {})
    },
    orderBy: { startsAt: "asc" },
    take: 100,
    include: {
      customer: { select: { id: true, name: true, phone: true } },
      service: { select: { id: true, name: true, durationMin: true, priceCents: true } },
      professional: { select: { id: true, displayName: true } }
    }
  });
}

export async function updateAppointment(
  context: TenantContext,
  appointmentId: string,
  input: UpdateAppointmentInput
) {
  return prisma.$transaction(async (tx) => {
    const current = await tx.appointment.findFirst({
      where: { id: appointmentId, shopId: context.shopId },
      include: { service: { select: { durationMin: true } } }
    });
    if (!current) throw new AppointmentRuleError("Agendamento não encontrado nesta unidade.");
    if (!ACTIVE_APPOINTMENT_STATUSES.includes(current.status)) {
      throw new AppointmentRuleError("Somente agendamentos ativos podem ser alterados.");
    }

    const serviceId = input.serviceId ?? current.serviceId;
    const professionalId = input.professionalId === undefined ? current.professionalId : input.professionalId;
    const startsAt = input.startsAt ?? current.startsAt;

    const [service, professional] = await Promise.all([
      tx.service.findFirst({
        where: { id: serviceId, shopId: context.shopId, active: true },
        select: { id: true, durationMin: true }
      }),
      professionalId
        ? tx.professional.findFirst({
            where: { id: professionalId, shopId: context.shopId, active: true },
            select: { id: true }
          })
        : Promise.resolve(null)
    ]);
    if (!service || service.durationMin < 1 || service.durationMin > 600) {
      throw new AppointmentRuleError("Serviço inválido ou indisponível nesta unidade.");
    }
    if (professionalId && !professional) {
      throw new AppointmentRuleError("Profissional não pertence a esta unidade ou está inativo.");
    }
    if (!(startsAt instanceof Date) || Number.isNaN(startsAt.getTime())) {
      throw new AppointmentRuleError("Informe uma data e horário válidos.");
    }

    const endsAt = new Date(startsAt.getTime() + service.durationMin * 60_000);
    const conflict = await tx.appointment.findFirst({
      where: {
        id: { not: current.id },
        shopId: context.shopId,
        status: { notIn: [AppointmentStatus.CANCELLED, AppointmentStatus.NO_SHOW] },
        startsAt: { lt: endsAt },
        endsAt: { gt: startsAt },
        OR: [
          { customerId: current.customerId },
          ...(professionalId ? [{ professionalId }] : [])
        ]
      },
      select: { id: true }
    });
    if (conflict) throw new AppointmentRuleError("Já existe um atendimento neste horário para o cliente ou profissional.");

    const updated = await tx.appointment.update({
      where: { id: current.id },
      data: {
        serviceId,
        professionalId,
        startsAt,
        endsAt,
        ...(input.notes !== undefined ? { notes: input.notes?.trim() || null } : {})
      },
      include: {
        customer: { select: { id: true, name: true, phone: true } },
        service: { select: { id: true, name: true, durationMin: true, priceCents: true } },
        professional: { select: { id: true, displayName: true } }
      }
    });
    await tx.auditEvent.create({
      data: {
        organizationId: context.organizationId,
        shopId: context.shopId,
        actorUserId: context.userId,
        action: "APPOINTMENT_UPDATED",
        resourceType: "Appointment",
        resourceId: current.id,
        metadata: { startsAt: startsAt.toISOString(), serviceId, professionalId }
      }
    });
    return updated;
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }).catch((error: unknown) => {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") {
      throw new AppointmentRuleError("Conflito de agenda. Atualize os horários e tente novamente.");
    }
    throw error;
  });
}

export async function cancelAppointment(context: TenantContext, appointmentId: string) {
  return prisma.$transaction(async (tx) => {
    const current = await tx.appointment.findFirst({
      where: { id: appointmentId, shopId: context.shopId },
      select: { id: true, status: true }
    });
    if (!current) throw new AppointmentRuleError("Agendamento não encontrado nesta unidade.");
    if (!ACTIVE_APPOINTMENT_STATUSES.includes(current.status)) {
      throw new AppointmentRuleError("Este agendamento não pode mais ser cancelado.");
    }
    const cancelled = await tx.appointment.update({
      where: { id: current.id },
      data: { status: AppointmentStatus.CANCELLED }
    });
    await tx.auditEvent.create({
      data: {
        organizationId: context.organizationId,
        shopId: context.shopId,
        actorUserId: context.userId,
        action: "APPOINTMENT_CANCELLED",
        resourceType: "Appointment",
        resourceId: current.id
      }
    });
    return cancelled;
  });
}
