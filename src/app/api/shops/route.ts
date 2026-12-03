import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const user = await getAuthenticatedUser();
  if (!user) return NextResponse.json({ error: "Sua sessão expirou. Entre novamente." }, { status: 401 });

  const memberships = await prisma.membership.findMany({
    where: { userId: user.id, active: true, shop: { active: true } },
    select: {
      role: true,
      shop: { select: { id: true, name: true, timezone: true, organizationId: true } }
    },
    orderBy: { createdAt: "asc" }
  });

  const shops = memberships
    .filter((membership) => membership.shop)
    .map((membership) => ({
      ...membership.shop!,
      role: membership.role
    }));

  return NextResponse.json({ shops });
}
