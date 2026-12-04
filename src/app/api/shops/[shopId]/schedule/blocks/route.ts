import { NextResponse } from "next/server";
import { MemberRole, Prisma, ScheduleBlockType } from "@prisma/client";
import { z, ZodError } from "zod";
import { prisma } from "@/lib/prisma";
import { requireCurrentShopContext, TenantAccessError } from "@/lib/tenant-context";

type RouteContext = { params: Promise<{ shopId: string }> };
const roles = [MemberRole.PLATFORM_ADMIN, MemberRole.OWNER, MemberRole.MANAGER];
const createSchema = z.object({
  professionalId: z.string().min(1).nullable().optional(),
  startsAt: z.string().datetime({ offset: true }),
  endsAt: z.string().datetime({ offset: true }),
  type: z.nativeEnum(ScheduleBlockType),
  title: z.string().trim().max(100).optional(),
  description: z.string().trim().max(500).optional()
}).refine((value) => new Date(value.startsAt) < new Date(value.endsAt), {
  message: "O início do bloqueio deve ser anterior ao fim."
});

export async function GET(request: Request, context: RouteContext) {
  try {
    const { shopId } = await context.params;
    await requireCurrentShopContext({ shopId, allowedRoles: roles });
    const url = new URL(request.url);
    const from = url.searchParams.get("from");
    const to = url.searchParams.get("to");
    const blocks = await prisma.scheduleBlock.findMany({
      where: {
        shopId,
        ...(from || to ? {
          startsAt: {
            ...(from ? { gte: new Date(from) } : {}),
            ...(to ? { lte: new Date(to) } : {})
          }
        } : {})
      },
      orderBy: { startsAt: "asc" },
      take: 200,
      include: { professional: { select: { id: true, displayName: true } } }
    });
    return NextResponse.json({ blocks });
  } catch (error) {
    if (error instanceof TenantAccessError) return NextResponse.json({ error: error.message }, { status: 403 });
    throw error;
  }
}

export async function POST(request: Request, context: RouteContext) {
  try {
    const { shopId } = await context.params;
    const tenant = await requireCurrentShopContext({ shopId, allowedRoles: roles });
    const input = createSchema.parse(await request.json());
    if (input.professionalId) {
      const professional = await prisma.professional.findFirst({
        where: { id: input.professionalId, shopId, active: true },
        select: { id: true }
      });
      if (!professional) return NextResponse.json({ error: "Profissional inválido nesta unidade." }, { status: 400 });
    }

    const block = await prisma.$transaction(async (tx) => {
      const created = await tx.scheduleBlock.create({
        data: {
          shopId,
          professionalId: input.professionalId ?? null,
          startsAt: new Date(input.startsAt),
          endsAt: new Date(input.endsAt),
          type: input.type,
          title: input.title,
          description: input.description
        }
      });
      await tx.auditEvent.create({
        data: {
          organizationId: tenant.organizationId,
          shopId,
          actorUserId: tenant.userId,
          action: "SCHEDULE_BLOCK_CREATED",
          resourceType: "ScheduleBlock",
          resourceId: created.id,
          metadata: { type: input.type, professionalId: input.professionalId ?? null }
        }
      });
      return created;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    return NextResponse.json({ block }, { status: 201 });
  } catch (error) {
    if (error instanceof TenantAccessError) return NextResponse.json({ error: error.message }, { status: 403 });
    if (error instanceof ZodError) return NextResponse.json({ error: "Dados do bloqueio inválidos.", details: error.flatten().fieldErrors }, { status: 400 });
    throw error;
  }
}
