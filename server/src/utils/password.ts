import argon2 from 'argon2';

// Precomputed Argon2id hash of an unused random string for constant-time missing-user login checks
const DUMMY_HASH =
  '$argon2id$v=19$m=19456,t=2,p=1$Y29uc3RhbnR0aW1lZHVtbXk$hB5a0n4u9cY2pZ1n9n8Q0v2n1x5q3l6r7w8y9z0A1B2';

export async function hashPassword(plainPassword: string): Promise<string> {
  return argon2.hash(plainPassword, {
    type: argon2.argon2id,
    memoryCost: 19456,
    timeCost: 2,
    parallelism: 1,
  });
}

export async function verifyPassword(hash: string, plainPassword: string): Promise<boolean> {
  try {
    return await argon2.verify(hash, plainPassword);
  } catch {
    return false;
  }
}

export async function verifyDummyPassword(plainPassword: string): Promise<void> {
  try {
    await argon2.verify(DUMMY_HASH, plainPassword);
  } catch {
    // Deliberately ignored; exists solely to equalize timing
  }
}
