import { NextResponse } from "next/server";
import { MemberRole, Prisma } from "@prisma/client";
import { ZodError } from "zod";
import { requireCurrentShopContext, TenantAccessError } from "@/lib/tenant-context";
import { createService, listActiveServices } from "@/modules/services/service.service";

type RouteContext = { params: Promise<{ shopId: string }> };

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { shopId } = await context.params;
    const tenant = await requireCurrentShopContext({ shopId });
    const services = await listActiveServices(tenant);
    return NextResponse.json({ services });
  } catch (error) {
    if (error instanceof TenantAccessError) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    throw error;
  }
}

export async function POST(request: Request, context: RouteContext) {
  try {
    const { shopId } = await context.params;
    const tenant = await requireCurrentShopContext({
      shopId,
      allowedRoles: [MemberRole.PLATFORM_ADMIN, MemberRole.OWNER, MemberRole.MANAGER]
    });
    const body: unknown = await request.json();
    const service = await createService(tenant, body as Parameters<typeof createService>[1]);
    return NextResponse.json({ service }, { status: 201 });
  } catch (error) {
    if (error instanceof TenantAccessError) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    if (error instanceof ZodError) {
      return NextResponse.json({ error: "Dados do serviço inválidos.", details: error.flatten().fieldErrors }, { status: 400 });
    }
    if (error instanceof SyntaxError) {
      return NextResponse.json({ error: "Envie um JSON válido." }, { status: 400 });
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return NextResponse.json({ error: "Conflito ao cadastrar o serviço." }, { status: 409 });
    }
    throw error;
  }
}
