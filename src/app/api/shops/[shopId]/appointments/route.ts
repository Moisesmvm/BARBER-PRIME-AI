import { NextResponse } from "next/server";
import { MemberRole } from "@prisma/client";
import { z, ZodError } from "zod";
import { requireCurrentShopContext, TenantAccessError } from "@/lib/tenant-context";
import { AppointmentRuleError, createAppointment } from "@/modules/appointments/appointment.service";

const appointmentSchema = z.object({
  customerId: z.string().min(1),
  serviceId: z.string().min(1),
  professionalId: z.string().min(1).optional(),
  startsAt: z.string().datetime({ offset: true }),
  notes: z.string().trim().max(1000).optional()
});

type RouteContext = { params: Promise<{ shopId: string }> };

export async function POST(request: Request, context: RouteContext) {
  try {
    const { shopId } = await context.params;
    const tenant = await requireCurrentShopContext({
      shopId,
      allowedRoles: [
        MemberRole.PLATFORM_ADMIN,
        MemberRole.OWNER,
        MemberRole.MANAGER,
        MemberRole.RECEPTIONIST,
        MemberRole.BARBER
      ]
    });

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Envie um JSON válido." }, { status: 400 });
    }

    const input = appointmentSchema.parse(body);
    const appointment = await createAppointment(tenant, {
      ...input,
      startsAt: new Date(input.startsAt)
    });

    return NextResponse.json({ appointment }, { status: 201 });
  } catch (error) {
    if (error instanceof TenantAccessError) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    if (error instanceof ZodError) {
      return NextResponse.json({ error: "Dados do agendamento inválidos.", details: error.flatten().fieldErrors }, { status: 400 });
    }
    if (error instanceof AppointmentRuleError) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    throw error;
  }
}
