import { sql, type SQL } from "drizzle-orm";
import type { User } from "./auth";
import { database } from "./db";
import { erpAccess, erpRows as academicRows, type ErpTransaction } from "./erp-scope";
import { field, HttpError, uuid } from "./http";

export type AcademicReader = Pick<Awaited<ReturnType<typeof database>>, "execute">;
export type AcademicTransaction = ErpTransaction;
export type AcademicScope = {
  userId: string;
  global: boolean;
  facultyId: string | null;
  departmentId: string | null;
  teacher: boolean;
  student: boolean;
};

export {academicRows};

export async function academicScope(user:User):Promise<AcademicScope> {
  const {manage,facultyId,departmentId,teaching,self} = await erpAccess(user);
  if (!(manage || facultyId || departmentId || teaching || self)) throw new HttpError(403,"Your account has no assigned academic workspace.");
  return {userId:user.id,global:manage,facultyId:facultyId??null,departmentId:departmentId??null,teacher:teaching,student:self};
}

export function academicManager(scope:AcademicScope) {
  return scope.global || Boolean(scope.facultyId || scope.departmentId);
}

export function requireAcademicManager(scope:AcademicScope, global = false) {
  if (global ? !scope.global : !academicManager(scope)) throw new HttpError(403,"Academic management is outside your assigned scope.");
}

export function departmentScope(scope:AcademicScope, department:SQL, faculty:SQL) {
  return sql`(${scope.global} OR ${department}=${scope.departmentId}::uuid OR ${faculty}=${scope.facultyId}::uuid)`;
}

export async function requireAcademicDepartment(reader:AcademicReader,scope:AcademicScope,id:string) {
  const [result] = await academicRows(reader,sql`
    SELECT d.id FROM departments d WHERE d.id=${id} AND ${departmentScope(scope,sql`d.id`,sql`d.faculty_id`)}
  `);
  if (!result) throw new HttpError(404,"Department unavailable in your academic scope.");
}

export async function requireAcademicProgram(reader:AcademicReader,scope:AcademicScope,id:string) {
  const [result] = await academicRows(reader,sql`
    SELECT p.id,p.department_id FROM academic_programs p LEFT JOIN departments d ON d.id=p.department_id
    WHERE p.id=${id} AND ${departmentScope(scope,sql`d.id`,sql`d.faculty_id`)}
  `);
  if (!result) throw new HttpError(404,"Program unavailable in your academic scope.");
}

export type AcademicInput = Record<string,unknown>;
export function academicId(values:AcademicInput,key:string) {
  return uuid(field(values,key,36));
}
export function optionalAcademicId(values:AcademicInput,key:string) {
  return values[key] == null || values[key] === "" ? null : academicId(values,key);
}
export function academicCode(values:AcademicInput,key="code") {
  const value = field(values,key,32).toUpperCase();
  if (!/^[A-Z0-9][A-Z0-9._-]*$/.test(value)) throw new HttpError(400,"Codes use letters, digits, periods, underscores or hyphens.");
  return value;
}
export function academicDate(values:AcademicInput,key:string) {
  const value = field(values,key,10);
  const date = new Date(value+"T00:00:00Z");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(date.getTime()) || date.toISOString().slice(0,10)!==value || value.startsWith("0000")) {
    throw new HttpError(400,`Enter a valid ${key}.`);
  }
  return value;
}
export function academicInstant(values:AcademicInput,key:string) {
  const value = field(values,key,40);
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})$/.test(value)) {
    throw new HttpError(400,`Include the time zone for ${key}.`);
  }
  academicDate({[key]:value.slice(0,10)},key);
  const time = new Date(value);
  if (!Number.isFinite(time.getTime())) throw new HttpError(400,`Enter a valid ${key}.`);
  return time.toISOString();
}

export function academicNumber(values:AcademicInput,key:string,min:number,max:number,increment=1) {
  const raw = values[key];
  if (typeof raw !== "number" && (typeof raw !== "string" || !/^\d+(?:\.\d)?$/.test(raw))) throw new HttpError(400,`Enter a valid ${key}.`);
  const value = Number(raw);
  if (!Number.isFinite(value) || value < min || value > max || !Number.isInteger(value*increment)) {
    throw new HttpError(400,`Enter ${key} between ${min} and ${max}.`);
  }
  return value;
}

export function academicChoice<T extends string>(values:AcademicInput,key:string,choices:readonly T[]) {
  const value = field(values,key,40) as T;
  if (!choices.includes(value)) throw new HttpError(400,`Choose a valid ${key}.`);
  return value;
}

export async function recordAcademicChange(tx:AcademicTransaction,scope:AcademicScope,action:string,id:string) {
  await tx.execute(sql`INSERT INTO audit_events(id,actor_id,action,resource_id) VALUES (gen_random_uuid(),${scope.userId},${`academic.${action}`},${id})`);
}
