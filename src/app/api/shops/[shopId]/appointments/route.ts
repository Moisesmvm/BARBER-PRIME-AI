import { NextResponse } from "next/server";
import { MemberRole } from "@prisma/client";
import { z, ZodError } from "zod";
import { requireCurrentShopContext, TenantAccessError } from "@/lib/tenant-context";
import {
  AppointmentRuleError,
  createAppointment,
  listAppointments,
} from "@/modules/appointments/appointment.service";

const appointmentSchema = z.object({
  customerId: z.string().min(1),
  serviceId: z.string().min(1),
  professionalId: z.string().min(1).optional(),
  startsAt: z.string().datetime({ offset: true }),
  notes: z.string().trim().max(1000).optional()
});

const listRangeSchema = z.object({
  from: z.string().datetime({ offset: true }).optional(),
  to: z.string().datetime({ offset: true }).optional()
}).strict().superRefine((value, context) => {
  if (Boolean(value.from) !== Boolean(value.to)) {
    context.addIssue({ code: z.ZodIssueCode.custom, message: "Informe início e fim do período." });
    return;
  }
  if (value.from && value.to) {
    const from = new Date(value.from).getTime();
    const to = new Date(value.to).getTime();
    if (from >= to) {
      context.addIssue({ code: z.ZodIssueCode.custom, message: "O fim do período deve ser posterior ao início." });
    } else if (to - from > 45 * 24 * 60 * 60 * 1000) {
      context.addIssue({ code: z.ZodIssueCode.custom, message: "O período máximo de consulta é de 45 dias." });
    }
  }
});

type RouteContext = { params: Promise<{ shopId: string }> };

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
    const params = Object.fromEntries(new URL(request.url).searchParams.entries());
    const range = listRangeSchema.parse(params);
    const appointments = await listAppointments(tenant, {
      ...(range.from ? { from: new Date(range.from) } : {}),
      ...(range.to ? { to: new Date(range.to) } : {})
    });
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

