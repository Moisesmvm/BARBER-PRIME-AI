import test from "node:test";
import assert from "node:assert/strict";
import { MemberRole, PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { requireTenantContext, TenantAccessError } from "@/lib/tenant-context";

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error("DATABASE_URL is required for integration tests.");
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: databaseUrl }) });

test("tenant authorization rejects cross-shop, cross-organization and unauthorized roles", async () => {
  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
  let organizationAId: string | undefined;
  let organizationBId: string | undefined;
  let userId: string | undefined;

  try {
    const user = await prisma.user.create({
      data: { name: "Tenant Access Tester", email: `tenant-${suffix}@example.test` }
    });
    userId = user.id;

    const [organizationA, organizationB] = await Promise.all([
      prisma.organization.create({
        data: {
          name: `Tenant A ${suffix}`,
          slug: `tenant-a-${suffix}`,
          shops: { create: [{ name: "Unidade Permitida" }, { name: "Unidade Não Permitida" }] }
        },
        include: { shops: true }
      }),
      prisma.organization.create({
        data: {
          name: `Tenant B ${suffix}`,
          slug: `tenant-b-${suffix}`,
          shops: { create: { name: "Outra Organização" } }
        },
        include: { shops: true }
      })
    ]);
    organizationAId = organizationA.id;
    organizationBId = organizationB.id;

    const allowedShop = organizationA.shops[0];
    const otherShopSameOrganization = organizationA.shops[1];
    const foreignShop = organizationB.shops[0];

    await prisma.membership.create({
      data: {
        userId: user.id,
        organizationId: organizationA.id,
        shopId: allowedShop.id,
        role: MemberRole.RECEPTIONIST
      }
    });

    const authorized = await requireTenantContext({
      authenticatedUserId: user.id,
      organizationId: organizationA.id,
      shopId: allowedShop.id,
      allowedRoles: [MemberRole.RECEPTIONIST]
    });
    assert.equal(authorized.shopId, allowedShop.id);
    assert.equal(authorized.role, MemberRole.RECEPTIONIST);

    const managementRoles: MemberRole[] = [MemberRole.PLATFORM_ADMIN, MemberRole.OWNER, MemberRole.MANAGER];
    const operationalRoles = [MemberRole.BARBER, MemberRole.RECEPTIONIST];

    for (const role of [...managementRoles, ...operationalRoles]) {
      await prisma.membership.updateMany({
        where: { userId: user.id, organizationId: organizationA.id },
        data: { role }
      });

      if (managementRoles.includes(role)) {
        const roleContext = await requireTenantContext({
          authenticatedUserId: user.id,
          organizationId: organizationA.id,
          shopId: allowedShop.id,
          allowedRoles: managementRoles
        });
        assert.equal(roleContext.role, role);
      } else {
        await assert.rejects(
          requireTenantContext({
            authenticatedUserId: user.id,
            organizationId: organizationA.id,
            shopId: allowedShop.id,
            allowedRoles: managementRoles
          }),
          TenantAccessError,
          `${role} must not perform management-only operations`
        );
      }
    }

    await prisma.membership.updateMany({
      where: { userId: user.id, organizationId: organizationA.id },
      data: { role: MemberRole.RECEPTIONIST }
    });

    await assert.rejects(
      requireTenantContext({
        authenticatedUserId: user.id,
        organizationId: organizationA.id,
        shopId: otherShopSameOrganization.id
      }),
      TenantAccessError,
      "a shop-scoped membership must not access another shop in the same organization"
    );

    await assert.rejects(
      requireTenantContext({
        authenticatedUserId: user.id,
        organizationId: organizationB.id,
        shopId: foreignShop.id
      }),
      TenantAccessError,
      "a membership in one organization must not access another organization"
    );

    await assert.rejects(
      requireTenantContext({
        authenticatedUserId: user.id,
        organizationId: organizationA.id,
        shopId: allowedShop.id,
        allowedRoles: [MemberRole.OWNER, MemberRole.MANAGER]
      }),
      (error: unknown) => error instanceof TenantAccessError && /perfil não permite/.test(error.message),
      "a role outside the allowed list must be rejected"
    );

    await prisma.membership.updateMany({
      where: { userId: user.id, organizationId: organizationA.id },
      data: { active: false }
    });
    await assert.rejects(
      requireTenantContext({
        authenticatedUserId: user.id,
        organizationId: organizationA.id,
        shopId: allowedShop.id
      }),
      TenantAccessError,
      "inactive membership must be rejected"
    );

    await prisma.barberShop.update({
      where: { id: allowedShop.id },
      data: { active: false }
    });
    await assert.rejects(
      requireTenantContext({
        authenticatedUserId: user.id,
        organizationId: organizationA.id,
        shopId: allowedShop.id
      }),
      TenantAccessError,
      "inactive shop must be rejected"
    );
  } finally {
    if (organizationAId) {
      await prisma.organization.deleteMany({ where: { id: organizationAId } });
    }
    if (organizationBId) {
      await prisma.organization.deleteMany({ where: { id: organizationBId } });
    }
    if (userId) {
      await prisma.user.deleteMany({ where: { id: userId } });
    }
  }
});
