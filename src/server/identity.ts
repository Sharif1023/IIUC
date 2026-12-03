import { eq } from "drizzle-orm";
import { cookies } from "next/headers";
import type { NextRequest } from "next/server";
import { currentUser, currentUserFromToken, requireUser, type User } from "./auth";
import { database } from "./db";
import { capabilities } from "./identity-store";
import { HttpError } from "./http";
import { users } from "./schema";

export async function getUserPermissions(userId:string):Promise<string[]> {
  const [user]=await (await database()).select({id:users.id,name:users.name,email:users.email,role:users.role})
    .from(users).where(eq(users.id,userId)).limit(1);
  return user ? (await capabilities(user)).permissions : [];
}

export async function hasPermission(user:User,permission:string):Promise<boolean> {
  return (await capabilities(user)).permissions.includes(permission);
}

export async function requirePermission(request:NextRequest,permission:string) {
  const user=await requireUser(request);
  if (!await hasPermission(user,permission)) throw new HttpError(403,"Your role does not have permission to perform this action.");
  return user;
}

export async function currentAdministrativeUser(request?:NextRequest) {
  const user=request ? await currentUser(request) : await currentUserFromToken((await cookies()).get("university_session")?.value);
  if (!user) return null;
  return {...user,permissions:await getUserPermissions(user.id)};
}
