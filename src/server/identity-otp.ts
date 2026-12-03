import { createCipheriv, createDecipheriv, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { authenticatorKey } from "./identity-store";
import { HttpError } from "./http";

const alphabet="ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export function newAuthenticatorSecret() {
  return randomBytes(20);
}

export function base32(secret:Buffer) {
  let bits=0, value=0, output="";
  for (const octet of secret) {
    value=(value << 8) | octet;
    bits+=8;
    while (bits >= 5) {
      bits-=5;
      output+=alphabet[(value >>> bits) & 31];
    }
  }
  return output+(bits ? alphabet[(value << (5-bits)) & 31] : "");
}

export function encryptAuthenticatorSecret(secret:Buffer) {
  const key=authenticatorKey();
  if (!key) throw new HttpError(503,"Authenticator setup is unavailable.");
  const iv=randomBytes(12);
  const cipher=createCipheriv("aes-256-gcm",key,iv);
  const ciphertext=Buffer.concat([cipher.update(secret),cipher.final()]);
  return [iv,cipher.getAuthTag(),ciphertext].map(part=>part.toString("base64url")).join(".");
}

function decrypt(encoded:string) {
  const key=authenticatorKey();
  if (!key) throw new HttpError(503,"Authenticator verification is unavailable.");
  try {
    const [iv,tag,ciphertext]=encoded.split(".").map(value=>Buffer.from(value,"base64url"));
    const decipher=createDecipheriv("aes-256-gcm",key,iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(ciphertext),decipher.final()]);
  } catch {
    throw new HttpError(503,"Authenticator verification is unavailable.");
  }
}

function codeFor(secret:Buffer,step:number) {
  const counter=Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const mac=createHmac("sha1",secret).update(counter).digest();
  const offset=mac[mac.length-1]&15;
  return String((mac.readUInt32BE(offset)&0x7fffffff)%1000000).padStart(6,"0");
}

export function verifyAuthenticator(encrypted:string,code:unknown,usedStep:number|null) {
  if (typeof code !== "string" || !/^[0-9]{6}$/.test(code)) return null;
  const secret=decrypt(encrypted);
  const step=Math.floor(Date.now()/30_000);
  for (const next of [step,step-1,step+1]) {
    if (next>(usedStep ?? -1) && timingSafeEqual(Buffer.from(code),Buffer.from(codeFor(secret,next)))) return next;
  }
  return null;
}
