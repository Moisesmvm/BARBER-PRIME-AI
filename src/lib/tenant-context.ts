import { MemberRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export class TenantAccessError extends Error {
  constructor(message = "Acesso não autorizado ao estabelecimento.") {
    super(message);
    this.name = "TenantAccessError";
  }
}

export type TenantContextInput = {
  /** ID obtido da sessão autenticada no servidor. Nunca receber diretamente do navegador. */
  authenticatedUserId: string;
  organizationId: string;
  shopId: string;
  allowedRoles?: MemberRole[];
};

export type TenantContext = {
  userId: string;
  organizationId: string;
  shopId: string;
  role: MemberRole;
};

/**
 * Confirma que o usuário autenticado pertence à organização e pode acessar
 * a unidade solicitada. O chamador deve obter authenticatedUserId de uma
 * sessão validada no servidor, nunca de body, query string ou cabeçalho livre.
 */
export async function requireTenantContext(
  input: TenantContextInput
): Promise<TenantContext> {
  const { authenticatedUserId, organizationId, shopId, allowedRoles } = input;

  if (!authenticatedUserId || !organizationId || !shopId) {
    throw new TenantAccessError();
  }

  const shop = await prisma.barberShop.findFirst({
    where: {
      id: shopId,
      organizationId,
      active: true
    },
    select: { id: true }
  });

  if (!shop) {
    throw new TenantAccessError();
  }

  const membership = await prisma.membership.findFirst({
    where: {
      userId: authenticatedUserId,
      organizationId,
      active: true,
      OR: [{ shopId: null }, { shopId }]
    },
    select: { role: true }
  });

  if (!membership) {
    throw new TenantAccessError();
  }

  if (allowedRoles && !allowedRoles.includes(membership.role)) {
    throw new TenantAccessError("Seu perfil não permite esta operação.");
  }

  return {
    userId: authenticatedUserId,
    organizationId,
    shopId,
    role: membership.role
  };
}

export const MANAGEMENT_ROLES: MemberRole[] = [
  MemberRole.PLATFORM_ADMIN,
  MemberRole.OWNER,
  MemberRole.MANAGER
];
