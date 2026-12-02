import { MemberRole } from "@prisma/client";
import { getAuthenticatedUser } from "@/lib/auth";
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


export type CurrentTenantContextInput = Omit<TenantContextInput, "authenticatedUserId">;

/**
 * Obtém a identidade diretamente da sessão HttpOnly validada no servidor.
 * Use esta função nas Server Actions e Route Handlers; nunca aceite userId
 * enviado pelo navegador para decidir o tenant ou o papel do usuário.
 */
export async function requireCurrentTenantContext(
  input: CurrentTenantContextInput
): Promise<TenantContext> {
  const user = await getAuthenticatedUser();
  if (!user) {
    throw new TenantAccessError("Sua sessão expirou. Entre novamente.");
  }

  return requireTenantContext({
    ...input,
    authenticatedUserId: user.id
  });
}


export type CurrentShopContextInput = {
  shopId: string;
  allowedRoles?: MemberRole[];
};

/** Resolve a unidade e sua organização a partir da sessão, sem confiar em organizationId enviado pelo navegador. */
export async function requireCurrentShopContext(
  input: CurrentShopContextInput
): Promise<TenantContext> {
  const user = await getAuthenticatedUser();
  if (!user) {
    throw new TenantAccessError("Sua sessão expirou. Entre novamente.");
  }

  const shop = await prisma.barberShop.findFirst({
    where: { id: input.shopId, active: true },
    select: { id: true, organizationId: true }
  });
  if (!shop) throw new TenantAccessError();

  return requireTenantContext({
    authenticatedUserId: user.id,
    organizationId: shop.organizationId,
    shopId: shop.id,
    allowedRoles: input.allowedRoles
  });
}
