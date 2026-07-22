import { Prisma, type UserRole, type UserStatus } from "@prisma/client";

export class LastActiveSuperAdminError extends Error {
  constructor() {
    super("last_super_admin");
    this.name = "LastActiveSuperAdminError";
  }
}

export async function lockActiveSuperAdmins(client: Prisma.TransactionClient) {
  return client.$queryRaw<Array<{ id: string }>>(Prisma.sql`
    SELECT id
    FROM users
    WHERE role = 'super_admin' AND status = 'active'
    ORDER BY id
    FOR UPDATE
  `);
}

export async function assertActiveSuperAdminRemains(
  client: Prisma.TransactionClient,
  target: { id: string; role: UserRole; status: UserStatus },
  next?: { role?: UserRole; status?: UserStatus; deleted?: boolean }
) {
  const activeAdmins = await lockActiveSuperAdmins(client);
  const removesTarget =
    target.role === "super_admin" &&
    target.status === "active" &&
    (next?.deleted || next?.role === "customer" || next?.status === "disabled");

  if (removesTarget && activeAdmins.length <= 1) {
    throw new LastActiveSuperAdminError();
  }
}
