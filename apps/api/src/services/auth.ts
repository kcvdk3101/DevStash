import { Prisma } from "@prisma/client";
import bcrypt from "bcryptjs";
import { AppError } from "../lib/errors.js";
import { prisma } from "../lib/prisma.js";
import { signAuthToken } from "../middleware/auth.js";
import type { LoginInput, RegisterInput } from "../schemas/auth.js";

export interface SerializedUser {
  id: string;
  email: string;
  name: string;
  createdAt: string;
}

export interface AuthResult {
  user: SerializedUser;
  token: string;
}

function normalizeEmail(email: string): string {
  return email.toLowerCase().trim();
}

/**
 * Strip sensitive columns (such as passwordHash) and format dates as ISO strings.
 */
export function serializeUser(user: {
  id: string;
  email: string;
  name: string;
  createdAt: Date;
}): SerializedUser {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    createdAt: user.createdAt.toISOString(),
  };
}

/**
 * Register a new user with a bcrypt-hashed password and return a signed session token.
 */
export async function registerUser(input: RegisterInput): Promise<AuthResult> {
  const email = normalizeEmail(input.email);

  const existing = await prisma.user.findUnique({
    where: { email },
    select: { id: true },
  });
  if (existing) {
    throw new AppError(409, "EMAIL_EXISTS", "An account with this email already exists");
  }

  const passwordHash = await bcrypt.hash(input.password, 10);
  try {
    const user = await prisma.user.create({
      data: {
        email,
        name: input.name.trim(),
        passwordHash,
      },
      select: {
        id: true,
        email: true,
        name: true,
        createdAt: true,
      },
    });

    const token = signAuthToken({ userId: user.id, email: user.email });
    return { user: serializeUser(user), token };
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      throw new AppError(409, "EMAIL_EXISTS", "An account with this email already exists");
    }
    throw err;
  }
}

/**
 * Verify email/password credentials and return the serialized user and signed JWT.
 */
export async function loginUser(input: LoginInput): Promise<AuthResult> {
  const email = normalizeEmail(input.email);

  const user = await prisma.user.findUnique({
    where: { email },
    select: {
      id: true,
      email: true,
      name: true,
      passwordHash: true,
      createdAt: true,
    },
  });
  if (!user) {
    throw new AppError(401, "INVALID_CREDENTIALS", "Invalid email or password");
  }

  const valid = await bcrypt.compare(input.password, user.passwordHash);
  if (!valid) {
    throw new AppError(401, "INVALID_CREDENTIALS", "Invalid email or password");
  }

  const token = signAuthToken({ userId: user.id, email: user.email });
  return { user: serializeUser(user), token };
}

/**
 * Fetch the currently authenticated user without selecting credential hashes.
 */
export async function getCurrentUser(userId: string): Promise<SerializedUser> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      name: true,
      createdAt: true,
    },
  });

  if (!user) {
    throw new AppError(401, "UNAUTHORIZED", "User not found");
  }

  return serializeUser(user);
}
