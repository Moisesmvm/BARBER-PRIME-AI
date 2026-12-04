import { NextResponse } from "next/server";
import { MemberRole, Prisma } from "@prisma/client";
import { z, ZodError } from "zod";
import { prisma } from "@/lib/prisma";
import { requireCurrentShopContext, TenantAccessError } from "@/lib/tenant-context";

type RouteContext = { params: Promise<{ shopId: string }> };
const intervalShape = z.object({
  weekday: z.number().int().min(0).max(6),
  startMinute: z.number().int().min(0).max(1439),
  endMinute: z.number().int().min(1).max(1440)
});
const intervalSchema = intervalShape.refine((value) => value.startMinute < value.endMinute, "O início deve ser anterior ao fim.");
const professionalIntervalSchema = intervalShape.extend({ professionalId: z.string().min(1) }).refine((value) => value.startMinute < value.endMinute, "O início deve ser anterior ao fim.");
const shopBreakSchema = intervalShape.extend({ title: z.string().trim().max(80).optional() }).refine((value) => value.startMinute < value.endMinute, "O início deve ser anterior ao fim.");
const professionalBreakSchema = intervalShape.extend({ professionalId: z.string().min(1), title: z.string().trim().max(80).optional() }).refine((value) => value.startMinute < value.endMinute, "O início deve ser anterior ao fim.");

const bodySchema = z.object({
  businessHours: z.array(intervalSchema).max(70),
  professionalHours: z.array(professionalIntervalSchema).max(350),
  shopBreaks: z.array(shopBreakSchema).max(140),
  professionalBreaks: z.array(professionalBreakSchema).max(700)
});

const managerRoles = [MemberRole.PLATFORM_ADMIN, MemberRole.OWNER, MemberRole.MANAGER];


export async function GET(_request: Request, context: RouteContext) {
  try {
    const { shopId } = await context.params;
    await requireCurrentShopContext({ shopId, allowedRoles: [MemberRole.PLATFORM_ADMIN, MemberRole.OWNER, MemberRole.MANAGER, MemberRole.RECEPTIONIST, MemberRole.BARBER] });
    const [businessHours, professionalHours, shopBreaks, professionalBreaks, professionals] = await Promise.all([
      prisma.shopBusinessHour.findMany({ where: { shopId }, orderBy: [{ weekday: "asc" }, { startMinute: "asc" }] }),
      prisma.professionalBusinessHour.findMany({
        where: { professional: { shopId } },
        orderBy: [{ weekday: "asc" }, { startMinute: "asc" }],
        include: { professional: { select: { id: true, displayName: true } } }
      }),
      prisma.shopBreak.findMany({ where: { shopId }, orderBy: [{ weekday: "asc" }, { startMinute: "asc" }] }),
      prisma.professionalBreak.findMany({
        where: { professional: { shopId } },
        orderBy: [{ weekday: "asc" }, { startMinute: "asc" }],
        include: { professional: { select: { id: true, displayName: true } } }
      }),
      prisma.professional.findMany({
        where: { shopId, active: true },
        select: { id: true, displayName: true },
        orderBy: { displayName: "asc" }
      })
    ]);
    return NextResponse.json({ businessHours, professionalHours, shopBreaks, professionalBreaks, professionals });
  } catch (error) {
    if (error instanceof TenantAccessError) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    throw error;
  }
}

export async function PUT(request: Request, context: RouteContext) {
  try {
    const { shopId } = await context.params;
    const tenant = await requireCurrentShopContext({ shopId, allowedRoles: managerRoles });
    const body = bodySchema.parse(await request.json());
    const professionalIds = [...new Set([
      ...body.professionalHours.map((item) => item.professionalId),
      ...body.professionalBreaks.map((item) => item.professionalId)
    ])];

    await prisma.$transaction(async (tx) => {
      if (professionalIds.length > 0) {
        const count = await tx.professional.count({
          where: { id: { in: professionalIds }, shopId, active: true }
        });
        if (count !== professionalIds.length) {
          throw new Error("Um ou mais profissionais não pertencem a esta unidade ou estão inativos.");
        }
      }

      await tx.shopBusinessHour.deleteMany({ where: { shopId } });
      await tx.shopBreak.deleteMany({ where: { shopId } });
      if (professionalIds.length > 0) {
        await tx.professionalBusinessHour.deleteMany({ where: { professionalId: { in: professionalIds } } });
      }
      if (professionalIds.length > 0) {
        await tx.professionalBreak.deleteMany({ where: { professionalId: { in: professionalIds } } });
      }

      if (body.businessHours.length) {
        await tx.shopBusinessHour.createMany({ data: body.businessHours.map((item) => ({ ...item, shopId })) });
      }
      if (body.professionalHours.length) {
        await tx.professionalBusinessHour.createMany({ data: body.professionalHours });
      }
      if (body.shopBreaks.length) {
        await tx.shopBreak.createMany({ data: body.shopBreaks.map((item) => ({ ...item, shopId })) });
      }
      if (body.professionalBreaks.length) {
        await tx.professionalBreak.createMany({ data: body.professionalBreaks });
      }

      await tx.auditEvent.create({
        data: {
          organizationId: tenant.organizationId,
          shopId,
          actorUserId: tenant.userId,
          action: "SCHEDULE_RULES_REPLACED",
          resourceType: "Schedule",
          metadata: {
            businessHours: body.businessHours.length,
            professionalHours: body.professionalHours.length,
            shopBreaks: body.shopBreaks.length,
            professionalBreaks: body.professionalBreaks.length
          }
        }
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

    return NextResponse.json({ success: true, message: "Expedientes e pausas atualizados." });
  } catch (error) {
    if (error instanceof TenantAccessError) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    if (error instanceof ZodError) {
      return NextResponse.json({ error: "Configuração de expediente inválida.", details: error.flatten().fieldErrors }, { status: 400 });
    }
    if (error instanceof Error && error.message.includes("profissionais não pertencem")) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    throw error;
  }
}
