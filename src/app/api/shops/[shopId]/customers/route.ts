import { NextResponse } from "next/server";
import { MemberRole, Prisma } from "@prisma/client";
import { ZodError } from "zod";
import { requireCurrentShopContext, TenantAccessError } from "@/lib/tenant-context";
import { createCustomer, listCustomers } from "@/modules/customers/customer.service";

type RouteContext = { params: Promise<{ shopId: string }> };

export async function GET(request: Request, context: RouteContext) {
  try {
    const { shopId } = await context.params;
    const tenant = await requireCurrentShopContext({ shopId });
    const search = new URL(request.url).searchParams.get("q") ?? undefined;
    const customers = await listCustomers(tenant, search);
    return NextResponse.json({ customers });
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
      allowedRoles: [MemberRole.PLATFORM_ADMIN, MemberRole.OWNER, MemberRole.MANAGER, MemberRole.RECEPTIONIST]
    });
    const body: unknown = await request.json();
    const customer = await createCustomer(tenant, body as Parameters<typeof createCustomer>[1]);
    return NextResponse.json({ customer }, { status: 201 });
  } catch (error) {
    if (error instanceof TenantAccessError) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    if (error instanceof ZodError) {
      return NextResponse.json({ error: "Dados do cliente inválidos.", details: error.flatten().fieldErrors }, { status: 400 });
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return NextResponse.json({ error: "Já existe um cliente com este telefone nesta unidade." }, { status: 409 });
    }
    if (error instanceof SyntaxError) {
      return NextResponse.json({ error: "Envie um JSON válido." }, { status: 400 });
    }
    throw error;
  }
}
