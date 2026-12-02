import { NextResponse } from "next/server";
import { MemberRole } from "@prisma/client";
import { z, ZodError } from "zod";
import { requireCurrentShopContext, TenantAccessError } from "@/lib/tenant-context";
import {
  AppointmentRuleError,
  cancelAppointment,
  createAppointment,
  listAppointments,
  updateAppointment
} from "@/modules/appointments/appointment.service";

const appointmentSchema = z.object({
  customerId: z.string().min(1),
  serviceId: z.string().min(1),
  professionalId: z.string().min(1).optional(),
  startsAt: z.string().datetime({ offset: true }),
  notes: z.string().trim().max(1000).optional()
});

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
  if (error instanceof TenantAccessError) {
    return NextResponse.json({ error: error.message }, { status: 403 });
  }
  if (error instanceof ZodError) {
    return NextResponse.json({ error: "Dados do agendamento inválidos.", details: error.flatten().fieldErrors }, { status: 400 });
  }
  if (error instanceof AppointmentRuleError) {
    return NextResponse.json({ error: error.message }, { status: 409 });
  }
  if (error instanceof SyntaxError) {
    return NextResponse.json({ error: "Envie um JSON válido." }, { status: 400 });
  }
  throw error;
}

export async function GET(request: Request, context: RouteContext) {
  try {
    const { shopId } = await context.params;
    const tenant = await requireCurrentShopContext({ shopId, allowedRoles: appointmentRoles });
    const params = new URL(request.url).searchParams;
    const fromValue = params.get("from");
    const toValue = params.get("to");
    const from = fromValue ? new Date(fromValue) : undefined;
    const to = toValue ? new Date(toValue) : undefined;
    if ((from && Number.isNaN(from.getTime())) || (to && Number.isNaN(to.getTime())) || (from && to && from > to)) {
      return NextResponse.json({ error: "Período de consulta inválido." }, { status: 400 });
    }
    const appointments = await listAppointments(tenant, { from, to });
    return NextResponse.json({ appointments });
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(request: Request, context: RouteContext) {
  try {
    const { shopId } = await context.params;
    const tenant = await requireCurrentShopContext({ shopId, allowedRoles: appointmentRoles });
    const input = appointmentSchema.parse(await request.json());
    const appointment = await createAppointment(tenant, {
      ...input,
      startsAt: new Date(input.startsAt)
    });
    return NextResponse.json({ appointment }, { status: 201 });
  } catch (error) {
    return handleError(error);
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const { shopId, appointmentId } = await context.params;
    const tenant = await requireCurrentShopContext({ shopId, allowedRoles: appointmentRoles });
    const input = updateSchema.parse(await request.json());
    const appointment = await updateAppointment(tenant, appointmentId, {
      ...input,
      ...(input.startsAt ? { startsAt: new Date(input.startsAt) } : {})
    });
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
