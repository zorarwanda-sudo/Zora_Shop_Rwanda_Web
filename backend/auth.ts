import bcrypt from 'bcryptjs';

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  if (!/^\$2[aby]\$\d{2}\$/.test(storedHash)) {
    return false;
  }

  const compatibleHash = storedHash.replace(/^\$2y\$/, '$2b$');
  return bcrypt.compare(password, compatibleHash);
}
