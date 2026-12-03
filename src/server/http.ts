import { NextRequest, NextResponse } from "next/server";

export class HttpError extends Error {
  constructor(public status:number, message:string) { super(message); }
}
type JsonObject = Record<string,unknown>;
const maxBodyBytes = 128 * 1024;
export function sameOrigin(request:NextRequest) {
  const origin = request.headers.get("origin");
  if (!origin) return;
  const requestUrl = new URL(request.url);
  const allowedOrigin = process.env.APP_ORIGIN || requestUrl.origin;
  if (origin === allowedOrigin) return;
  if (!process.env.APP_ORIGIN && origin === requestUrl.protocol + "//" + request.headers.get("host")) return;
  throw new HttpError(403,"This request originated outside the university website.");
}
export async function readBody(request:NextRequest): Promise<JsonObject> {
  const mediaType = request.headers.get("content-type")?.split(";", 1)[0].trim().toLowerCase();
  if (mediaType !== "application/json") {
    throw new HttpError(415,"Send the form as JSON.");
  }
  sameOrigin(request);
  if (Number(request.headers.get("content-length")) > maxBodyBytes) throw new HttpError(413,"The form is too large.");
  const reader = request.body?.getReader();
  if (!reader) throw new HttpError(400,"The request contains invalid JSON.");

  const decoder = new TextDecoder("utf-8", { fatal: true });
  let source = "";
  let length = 0;
  let body: unknown;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > maxBodyBytes) throw new HttpError(413,"The form is too large.");
      source += decoder.decode(value, { stream: true });
    }
    body = JSON.parse(source + decoder.decode());
  } catch (error) {
    void reader.cancel().catch(() => undefined);
    if (error instanceof HttpError) throw error;
    throw new HttpError(400,"The request contains invalid JSON.");
  } finally {
    reader.releaseLock();
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) throw new HttpError(400,"Provide a form object.");
  return body as JsonObject;
}
export function field(input:JsonObject, key:string, max:number, min = 1, trim = true) {
  const raw = input[key];
  if (typeof raw !== "string") throw new HttpError(400,`Provide a valid ${key}.`);
  if (raw.includes("\0") || !raw.isWellFormed()) throw new HttpError(400,`Provide a valid ${key}.`);
  const value = trim ? raw.trim() : raw;
  if (value.length < min || value.length > max) throw new HttpError(400,`The ${key} field must contain ${min}–${max} characters.`);
  return value;
}
export function emailField(input:JsonObject) {
  const email = field(input,"email",254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400,"Enter a valid email address.");
  return email;
}
export function uuid(value:string) {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)) throw new HttpError(404,"Record not found.");
  return value;
}
export function json(data:unknown,status = 200) {
  return NextResponse.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
}
function dbCode(error:unknown):string|undefined {
  if (!error || typeof error !== "object") return;
  if ("code" in error && typeof error.code === "string") return error.code;
  if ("cause" in error) return dbCode(error.cause);
}
export async function handle(action:()=>Promise<Response>) {
  try { return await action(); } catch(error) {
    if (error instanceof HttpError) return json({error:error.message},error.status);
    if (dbCode(error) === "23505") return json({error:"A record with these details already exists."},409);
    // Database errors can include bound parameter values. Avoid logging personal data.
    console.error("University API request failed", {type: error instanceof Error ? error.name : "Unknown", code:dbCode(error)});
    return json({error:"The university service could not complete your request. Please try again."},500);
  }
}

