import { AppointmentStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import type { TenantContext } from "@/lib/tenant-context";

export class AvailabilityRuleError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AvailabilityRuleError";
  }
}

function localDateParts(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) throw new AvailabilityRuleError("Informe a data no formato AAAA-MM-DD.");
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const check = new Date(Date.UTC(year, month - 1, day));
  if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) {
    throw new AvailabilityRuleError("A data informada não existe.");
  }
  return { year, month, day, weekday: check.getUTCDay() };
}

function localMinuteToUtc(
  parts: { year: number; month: number; day: number },
  minute: number,
  timeZone: string
) {
  const target = Date.UTC(parts.year, parts.month - 1, parts.day, Math.floor(minute / 60), minute % 60);
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23"
  });
  let candidate = target;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const values = Object.fromEntries(formatter.formatToParts(new Date(candidate)).map((part) => [part.type, part.value]));
    const represented = Date.UTC(
      Number(values.year), Number(values.month) - 1, Number(values.day),
      Number(values.hour), Number(values.minute), Number(values.second)
    );
    candidate += target - represented;
  }
  return new Date(candidate);
}

function overlaps(startA: Date, endA: Date, startB: Date, endB: Date) {
  return startA < endB && endA > startB;
}

export type AvailabilityQuery = {
  date: string;
  serviceId: string;
  professionalId: string;
};

export async function getAvailableSlots(context: TenantContext, query: AvailabilityQuery) {
  const date = localDateParts(query.date);
  const [shop, service, professional] = await Promise.all([
    prisma.barberShop.findFirst({
      where: { id: context.shopId, active: true },
      select: { timezone: true }
    }),
    prisma.service.findFirst({
      where: { id: query.serviceId, shopId: context.shopId, active: true },
      select: { id: true, durationMin: true }
    }),
    prisma.professional.findFirst({
      where: { id: query.professionalId, shopId: context.shopId, active: true },
      select: { id: true }
    })
  ]);

  if (!shop) throw new AvailabilityRuleError("Unidade indisponível.");
  if (!service || service.durationMin < 1 || service.durationMin > 600) {
    throw new AvailabilityRuleError("Serviço inválido ou indisponível nesta unidade.");
  }
  if (!professional) throw new AvailabilityRuleError("Profissional inválido ou indisponível nesta unidade.");

  let dayStart: Date;
  let nextDate: { year: number; month: number; day: number };
  try {
    dayStart = localMinuteToUtc(date, 0, shop.timezone);
    const next = new Date(Date.UTC(date.year, date.month - 1, date.day + 1));
    nextDate = { year: next.getUTCFullYear(), month: next.getUTCMonth() + 1, day: next.getUTCDate() };
  } catch {
    throw new AvailabilityRuleError("Fuso horário da unidade inválido.");
  }
  const dayEnd = localMinuteToUtc(nextDate, 0, shop.timezone);

  const [shopHours, professionalHours, shopBreaks, professionalBreaks, blocks, appointments] = await Promise.all([
    prisma.shopBusinessHour.findMany({ where: { shopId: context.shopId, weekday: date.weekday, isClosed: false } }),
    prisma.professionalBusinessHour.findMany({ where: { professionalId: professional.id, weekday: date.weekday, isDayOff: false } }),
    prisma.shopBreak.findMany({ where: { shopId: context.shopId, weekday: date.weekday } }),
    prisma.professionalBreak.findMany({ where: { professionalId: professional.id, weekday: date.weekday } }),
    prisma.scheduleBlock.findMany({
      where: {
        shopId: context.shopId,
        startsAt: { lt: dayEnd },
        endsAt: { gt: dayStart },
        OR: [{ professionalId: null }, { professionalId: professional.id }]
      },
      select: { startsAt: true, endsAt: true, type: true }
    }),
    prisma.appointment.findMany({
      where: {
        shopId: context.shopId,
        professionalId: professional.id,
        status: { notIn: [AppointmentStatus.CANCELLED, AppointmentStatus.NO_SHOW] },
        startsAt: { lt: dayEnd },
        endsAt: { gt: dayStart }
      },
      select: { startsAt: true, endsAt: true }
    })
  ]);

  if (shopHours.length === 0 || professionalHours.length === 0) return [];
  const blockedIntervals = [
    ...shopBreaks,
    ...professionalBreaks
  ].map((item) => ({ startMinute: item.startMinute, endMinute: item.endMinute }));

  for (const interval of [...shopHours, ...professionalHours, ...blockedIntervals]) {
    if (interval.startMinute < 0 || interval.endMinute > 1440 || interval.startMinute >= interval.endMinute) {
      throw new AvailabilityRuleError("A configuração de expediente contém horários inválidos.");
    }
  }

  const slots: Array<{ startsAt: string; endsAt: string; professionalId: string }> = [];
  const stepMinutes = 15;
  for (const shopWindow of shopHours) {
    for (const professionalWindow of professionalHours) {
      const start = Math.max(shopWindow.startMinute, professionalWindow.startMinute);
      const end = Math.min(shopWindow.endMinute, professionalWindow.endMinute);
      for (let minute = start; minute + service.durationMin <= end; minute += stepMinutes) {
        const startsAt = localMinuteToUtc(date, minute, shop.timezone);
        const endsAt = new Date(startsAt.getTime() + service.durationMin * 60_000);
        const hitsBreak = blockedIntervals.some((item) =>
          minute < item.endMinute && minute + service.durationMin > item.startMinute
        );
        const hitsBlock = blocks.some((item) => overlaps(startsAt, endsAt, item.startsAt, item.endsAt));
        const hitsAppointment = appointments.some((item) => overlaps(startsAt, endsAt, item.startsAt, item.endsAt));
        if (!hitsBreak && !hitsBlock && !hitsAppointment) {
          slots.push({ startsAt: startsAt.toISOString(), endsAt: endsAt.toISOString(), professionalId: professional.id });
        }
      }
    }
  }

  return slots.sort((a, b) => a.startsAt.localeCompare(b.startsAt));
}
