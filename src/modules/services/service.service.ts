import { z } from "zod";
import { prisma } from "@/lib/prisma";
import type { TenantContext } from "@/lib/tenant-context";

const serviceInputSchema = z.object({
  name: z.string().trim().min(2).max(100),
  description: z.string().trim().max(500).optional(),
  durationMin: z.number().int().min(1).max(600),
  priceCents: z.number().int().min(0).max(100_000_000)
});

export type CreateServiceInput = z.infer<typeof serviceInputSchema>;

export async function createService(context: TenantContext, input: CreateServiceInput) {
  const data = serviceInputSchema.parse(input);

  return prisma.service.create({
    data: {
      shopId: context.shopId,
      name: data.name,
      description: data.description || null,
      durationMin: data.durationMin,
      priceCents: data.priceCents
    },
    select: { id: true, shopId: true, name: true, durationMin: true, priceCents: true, active: true }
  });
}

export async function listActiveServices(context: TenantContext) {
  return prisma.service.findMany({
    where: { shopId: context.shopId, active: true },
    orderBy: { name: "asc" },
    select: { id: true, name: true, description: true, durationMin: true, priceCents: true }
  });
}
