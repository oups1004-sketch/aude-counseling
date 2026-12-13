import { pbkdf2, randomBytes, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const derive = promisify(pbkdf2);

export async function encodePassword(
  password: string,
  salt = randomBytes(16).toString("hex"),
) {
  const key = await derive(password, salt, 600000, 32, "sha256");
  return salt + ":" + key.toString("hex");
}

export async function passwordMatches(password: string, stored?: string) {
  // Missing and locked accounts perform the same password derivation.
  const actual = await encodePassword(password, stored?.split(":")[0]);
  return (
    !!stored &&
    actual.length === stored.length &&
    timingSafeEqual(Buffer.from(actual), Buffer.from(stored))
  );
}
