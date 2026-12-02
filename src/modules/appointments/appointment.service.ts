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
