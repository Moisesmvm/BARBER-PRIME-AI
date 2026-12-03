import { NextResponse } from "next/server";
import { MemberRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireCurrentShopContext, TenantAccessError } from "@/lib/tenant-context";

type RouteContext = { params: Promise<{ shopId: string; blockId: string }> };
const roles = [MemberRole.PLATFORM_ADMIN, MemberRole.OWNER, MemberRole.MANAGER];

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const { shopId, blockId } = await context.params;
    const tenant = await requireCurrentShopContext({ shopId, allowedRoles: roles });
    const block = await prisma.scheduleBlock.findFirst({
      where: { id: blockId, shopId },
      select: { id: true, type: true, professionalId: true }
    });
    if (!block) return NextResponse.json({ error: "Bloqueio não encontrado nesta unidade." }, { status: 404 });

    await prisma.$transaction([
      prisma.scheduleBlock.delete({ where: { id: block.id } }),
      prisma.auditEvent.create({
        data: {
          organizationId: tenant.organizationId,
          shopId,
          actorUserId: tenant.userId,
          action: "SCHEDULE_BLOCK_DELETED",
          resourceType: "ScheduleBlock",
          resourceId: block.id,
          metadata: { type: block.type, professionalId: block.professionalId }
        }
      })
    ]);
    return NextResponse.json({ success: true });
  } catch (error) {
    if (error instanceof TenantAccessError) return NextResponse.json({ error: error.message }, { status: 403 });
    throw error;
  }
}
