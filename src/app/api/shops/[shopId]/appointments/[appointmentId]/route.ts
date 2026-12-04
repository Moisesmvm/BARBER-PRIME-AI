import { NextResponse } from "next/server";
import { MemberRole } from "@prisma/client";
import { z, ZodError } from "zod";
import { requireCurrentShopContext, TenantAccessError } from "@/lib/tenant-context";
import { AppointmentRuleError, cancelAppointment, updateAppointment } from "@/modules/appointments/appointment.service";
import type { UpdateAppointmentInput } from "@/modules/appointments/appointment.service";

const updateSchema = z.object({
  serviceId: z.string().min(1).optional(),
  professionalId: z.string().min(1).nullable().optional(),
  startsAt: z.string().datetime({ offset: true }).optional(),
  notes: z.string().trim().max(1000).nullable().optional()
}).refine((value) => Object.keys(value).length > 0, "Informe ao menos um campo para alterar.");

type RouteContext = { params: Promise<{ shopId: string; appointmentId: string }> };
const appointmentRoles = [
  MemberRole.PLATFORM_ADMIN,
  MemberRole.OWNER,
  MemberRole.MANAGER,
  MemberRole.RECEPTIONIST,
  MemberRole.BARBER
];

function handleError(error: unknown) {
  if (error instanceof TenantAccessError) return NextResponse.json({ error: error.message }, { status: 403 });
  if (error instanceof ZodError) return NextResponse.json({ error: "Dados do agendamento inválidos.", details: error.flatten().fieldErrors }, { status: 400 });
  if (error instanceof AppointmentRuleError) return NextResponse.json({ error: error.message }, { status: 409 });
  if (error instanceof SyntaxError) return NextResponse.json({ error: "Envie um JSON válido." }, { status: 400 });
  throw error;
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const { shopId, appointmentId } = await context.params;
    const tenant = await requireCurrentShopContext({ shopId, allowedRoles: appointmentRoles });
    const input = updateSchema.parse(await request.json());
    const updateInput: UpdateAppointmentInput = {
      ...(input.serviceId !== undefined ? { serviceId: input.serviceId } : {}),
      ...(input.professionalId !== undefined ? { professionalId: input.professionalId } : {}),
      ...(input.startsAt !== undefined ? { startsAt: new Date(input.startsAt) } : {}),
      ...(input.notes !== undefined ? { notes: input.notes } : {})
    };
    const appointment = await updateAppointment(tenant, appointmentId, updateInput);
    return NextResponse.json({ appointment });
  } catch (error) {
    return handleError(error);
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const { shopId, appointmentId } = await context.params;
    const tenant = await requireCurrentShopContext({ shopId, allowedRoles: appointmentRoles });
    const appointment = await cancelAppointment(tenant, appointmentId);
    return NextResponse.json({ appointment });
  } catch (error) {
    return handleError(error);
  }
}
