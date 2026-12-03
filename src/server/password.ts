import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
const derive = promisify(scrypt);
export async function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const key = await derive(password, salt, 64) as Buffer;
  return `${salt}:${key.toString("hex")}`;
}
export async function verifyPassword(password: string, encoded?: string) {
  const stored = encoded?.match(/^([a-f0-9]{32}):([a-f0-9]{128})$/i);
  const salt = stored?.[1] ?? "unused";
  const expected = stored?.[2] ?? "0".repeat(128);
  const key = await derive(password, salt, 64) as Buffer;
  return timingSafeEqual(key, Buffer.from(expected, "hex")) && Boolean(stored);
}

