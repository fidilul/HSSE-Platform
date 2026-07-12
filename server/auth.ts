import { randomBytes, scryptSync, timingSafeEqual } from "crypto";

const PASSWORD_PREFIX = "scrypt";
const KEY_LENGTH = 64;

export function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, KEY_LENGTH).toString("hex");
  return `${PASSWORD_PREFIX}$${salt}$${hash}`;
}

export function verifyPassword(password: string, storedPassword: string) {
  const [scheme, salt, storedHash] = storedPassword.split("$");

  if (scheme !== PASSWORD_PREFIX || !salt || !storedHash) {
    return password === storedPassword;
  }

  const candidateHash = scryptSync(password, salt, KEY_LENGTH);
  const storedHashBuffer = Buffer.from(storedHash, "hex");

  if (candidateHash.length !== storedHashBuffer.length) {
    return false;
  }

  return timingSafeEqual(candidateHash, storedHashBuffer);
}
