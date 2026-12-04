import { sql, type SQL } from "drizzle-orm";
import type { User } from "./auth";
import { database } from "./db";
import { HttpError } from "./http";
import { getUserPermissions } from "./identity";

type Reader = Pick<Awaited<ReturnType<typeof database>>, "execute">;
export type ErpTransaction = Parameters<Parameters<Awaited<ReturnType<typeof database>>["transaction"]>[0]>[0];

export async function erpRows<T>(reader:Reader, query:SQL) {
  return (await reader.execute(query) as {rows:T[]}).rows;
}

export async function requireErpVersion(version:number) {
  const [schema]=await erpRows<{ready:boolean}>(await database(),sql`
    SELECT EXISTS(SELECT 1 FROM schema_migrations WHERE version=${version}) AS ready`);
  if (!schema.ready) throw new HttpError(503,"This ERP service is awaiting its database migration.");
}

export async function erpAvailability() {
  const rows=await erpRows<{version:number}>(await database(),sql`SELECT version FROM schema_migrations WHERE version BETWEEN 9 AND 12`);
  const versions=new Set(rows.map(row=>row.version));
  return {academics:versions.has(9),admissions:versions.has(9)&&versions.has(10),attendance:versions.has(9)&&versions.has(11),
    registration:versions.has(9)&&versions.has(10)&&versions.has(11),records:versions.has(9)&&versions.has(10)&&versions.has(12)};
}

export async function erpAccess(user:User) {
  const permissions=await getUserPermissions(user.id);
  const manage=permissions.includes("academic.manage");
  const faculty=permissions.includes("academic.faculty");
  const department=permissions.includes("academic.department");
  const teaching=permissions.includes("teaching.manage");
  const [affiliation]=faculty || department || teaching ? await erpRows<{departmentId:string|null;facultyId:string|null}>(await database(),sql`
    SELECT e.department_id AS "departmentId", coalesce(e.faculty_id,d.faculty_id) AS "facultyId"
    FROM employees e LEFT JOIN departments d ON d.id=e.department_id
    WHERE e.user_id=${user.id} AND e.status='active'`) : [];
  return {manage,teaching,self:permissions.includes("student.self"),
    departmentId:department?affiliation?.departmentId:null, facultyId:faculty?affiliation?.facultyId:null};
}

export type ErpAccess = Awaited<ReturnType<typeof erpAccess>>;

export function academicScope(access:ErpAccess,department:SQL,faculty:SQL) {
  return sql`(${access.manage} OR ${department}=${access.departmentId ?? null}::uuid OR ${faculty}=${access.facultyId ?? null}::uuid)`;
}

export function requireAcademicRead(access:ErpAccess) {
  if (!access.manage && !access.departmentId && !access.facultyId) {
    throw new HttpError(403,"This account has no assigned academic records.");
  }
}

export function requireAcademicManager(access:ErpAccess) {
  if (!access.manage) throw new HttpError(403,"Academic administration is required for this action.");
}
