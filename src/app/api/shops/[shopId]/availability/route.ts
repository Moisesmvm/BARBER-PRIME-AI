import { NextResponse } from "next/server";
import { MemberRole } from "@prisma/client";
import { z, ZodError } from "zod";
import { requireCurrentShopContext, TenantAccessError } from "@/lib/tenant-context";
import { AvailabilityRuleError, getAvailableSlots } from "@/modules/availability/availability.service";

type RouteContext = { params: Promise<{ shopId: string }> };
const querySchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  serviceId: z.string().min(1),
  professionalId: z.string().min(1)
});

const allowedRoles = [
  MemberRole.PLATFORM_ADMIN,
  MemberRole.OWNER,
  MemberRole.MANAGER,
  MemberRole.BARBER,
  MemberRole.RECEPTIONIST
];

export async function GET(request: Request, context: RouteContext) {
  try {
    const { shopId } = await context.params;
    const tenant = await requireCurrentShopContext({ shopId, allowedRoles });
    const params = Object.fromEntries(new URL(request.url).searchParams.entries());
    const query = querySchema.parse(params);
    const slots = await getAvailableSlots(tenant, query);
    return NextResponse.json({ date: query.date, slots });
  } catch (error) {
    if (error instanceof TenantAccessError) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    if (error instanceof ZodError) {
      return NextResponse.json({ error: "Informe data, serviço e profissional válidos.", details: error.flatten().fieldErrors }, { status: 400 });
    }
    if (error instanceof AvailabilityRuleError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    throw error;
  }
}
