import { z } from "zod";
import { prisma } from "@/lib/prisma";
import type { TenantContext } from "@/lib/tenant-context";

const customerInputSchema = z.object({
  name: z.string().trim().min(2).max(120),
  phone: z.string().trim().regex(/^\+?[0-9 ()-]{10,20}$/),
  email: z.string().trim().email().max(254).optional().or(z.literal("")),
  notes: z.string().trim().max(1000).optional()
});

export type CreateCustomerInput = z.infer<typeof customerInputSchema>;

export async function createCustomer(context: TenantContext, input: CreateCustomerInput) {
  const data = customerInputSchema.parse(input);
  const phone = data.phone.replace(/[^0-9+]/g, "");

  return prisma.customer.create({
    data: {
      shopId: context.shopId,
      name: data.name,
      phone,
      email: data.email || null,
      notes: data.notes || null
    },
    select: { id: true, shopId: true, name: true, phone: true, email: true, createdAt: true }
  });
}

export async function listCustomers(context: TenantContext, search?: string) {
  const term = search?.trim();

  return prisma.customer.findMany({
    where: {
      shopId: context.shopId,
      ...(term ? {
        OR: [
          { name: { contains: term, mode: "insensitive" } },
          { phone: { contains: term } }
        ]
      } : {})
    },
    orderBy: { name: "asc" },
    take: 100,
    select: { id: true, name: true, phone: true, email: true, createdAt: true }
  });
}
