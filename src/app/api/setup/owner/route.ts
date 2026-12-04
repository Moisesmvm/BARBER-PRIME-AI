import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { createUserSession, hashPassword } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const setupSchema = z.object({
  ownerName: z.string().trim().min(2).max(100),
  ownerEmail: z.string().trim().email().max(254),
  ownerPassword: z.string().min(12).max(128),
  organizationName: z.string().trim().min(2).max(120),
  shopName: z.string().trim().min(2).max(120),
  phone: z.string().trim().max(30).optional()
});

function safeSecretMatch(received: string | null, expected: string): boolean {
  if (!received || received.length > 512) return false;
  const receivedHash = createHash("sha256").update(received).digest();
  const expectedHash = createHash("sha256").update(expected).digest();
  return timingSafeEqual(receivedHash, expectedHash);
}

function toSlug(value: string): string {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);
}

export async function POST(request: Request) {
  const bootstrapSecret = process.env.BARBER_PRIME_BOOTSTRAP_SECRET;
  if (!bootstrapSecret || bootstrapSecret.length < 32) {
    return NextResponse.json({ error: "Configuração inicial indisponível." }, { status: 404 });
  }

  if (!safeSecretMatch(request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? null, bootstrapSecret)) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Envie um JSON válido." }, { status: 400 });
  }

  const parsed = setupSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Dados de configuração inválidos.", details: parsed.error.flatten().fieldErrors }, { status: 400 });
  }

  const input = parsed.data;
  const email = input.ownerEmail.toLowerCase();
  const passwordHash = await hashPassword(input.ownerPassword);
  const slug = toSlug(input.organizationName);

  if (!slug) return NextResponse.json({ error: "Nome da organização inválido." }, { status: 400 });

  try {
    const user = await prisma.$transaction(async (tx) => {
      if (await tx.user.count() !== 0) {
        throw new Error("BOOTSTRAP_ALREADY_USED");
      }

      const organization = await tx.organization.create({
        data: { name: input.organizationName, slug }
      });
      const shop = await tx.barberShop.create({
        data: {
          organizationId: organization.id,
          name: input.shopName,
          phone: input.phone || null
        }
      });
      const owner = await tx.user.create({
        data: { name: input.ownerName, email, passwordHash }
      });
      await tx.membership.create({
        data: {
          userId: owner.id,
          organizationId: organization.id,
          shopId: shop.id,
          role: "OWNER"
        }
      });
      await tx.auditEvent.create({
        data: {
          organizationId: organization.id,
          shopId: shop.id,
          actorUserId: owner.id,
          action: "OWNER_BOOTSTRAPPED",
          resourceType: "Organization",
          resourceId: organization.id
        }
      });

      return owner;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

    await createUserSession(user.id);
    return NextResponse.json({ created: true }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.message === "BOOTSTRAP_ALREADY_USED") {
      return NextResponse.json({ error: "A configuração inicial já foi utilizada." }, { status: 409 });
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError && ["P2002", "P2034"].includes(error.code)) {
      return NextResponse.json({ error: "Conflito ao criar a conta inicial. Verifique os dados e tente novamente." }, { status: 409 });
    }
    throw error;
  }
}
