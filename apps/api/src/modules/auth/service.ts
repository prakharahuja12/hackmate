import crypto from 'node:crypto';
import argon2 from 'argon2';
import jwt from 'jsonwebtoken';
import { AVATAR_COLORS, type LoginInput, type SignupInput } from '@hackmate/shared';
import { getEnv } from '../../config/env.js';
import { RefreshToken, User } from '../../db/models/index.js';
import { AppError } from '../../middleware/error.js';

const ACCESS_TTL_SECONDS = 15 * 60; // 15 minutes
const REFRESH_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

function hashRefreshToken(rawToken: string): string {
  const env = getEnv();
  return crypto
    .createHmac('sha256', env.REFRESH_TOKEN_PEPPER)
    .update(rawToken)
    .digest('hex');
}

export function signAccessToken(userId: string): string {
  const env = getEnv();
  return jwt.sign({ sub: userId }, env.JWT_ACCESS_SECRET, {
    expiresIn: ACCESS_TTL_SECONDS,
  });
}

async function issueSessionTokens(userId: string, familyId?: string) {
  const rawRefresh = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashRefreshToken(rawRefresh);
  const fId = familyId ?? crypto.randomUUID();

  await RefreshToken.create({
    userId,
    familyId: fId,
    tokenHash,
    expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
  });

  return {
    accessToken: signAccessToken(userId),
    refreshToken: rawRefresh,
    tokenHash,
  };
}

export function serializeUser(user: InstanceType<typeof User>) {
  return {
    id: user._id.toString(),
    email: user.email,
    displayName: user.displayName,
    avatarColor: user.avatarColor,
    bio: user.bio,
    timezone: user.timezone,
    skills: user.skills,
    themePref: user.themePref,
    notificationPrefs: user.notificationPrefs,
    lastActiveGroupId: user.lastActiveGroupId ? user.lastActiveGroupId.toString() : null,
  };
}

export async function signup(input: SignupInput) {
  const existing = await User.findOne({ email: input.email });
  if (existing) {
    throw new AppError(409, 'EMAIL_IN_USE', 'An account with this email already exists');
  }

  const passwordHash = await argon2.hash(input.password, { type: argon2.argon2id });
  const color = AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)] ?? AVATAR_COLORS[0];

  const user = await User.create({
    email: input.email,
    passwordHash,
    displayName: input.displayName,
    avatarColor: color,
    timezone: input.timezone || 'UTC',
  });

  const tokens = await issueSessionTokens(user._id.toString());
  return { user: serializeUser(user), ...tokens };
}

export async function login(input: LoginInput) {
  const user = await User.findOne({ email: input.email, deletedAt: null });
  if (!user) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  }

  const valid = await argon2.verify(user.passwordHash, input.password);
  if (!valid) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  }

  const tokens = await issueSessionTokens(user._id.toString());
  return { user: serializeUser(user), ...tokens };
}

export async function rotateRefreshToken(rawToken: string | undefined) {
  if (!rawToken) {
    throw new AppError(401, 'UNAUTHENTICATED', 'Refresh token missing');
  }

  const tokenHash = hashRefreshToken(rawToken);
  const existing = await RefreshToken.findOne({ tokenHash });
  if (!existing) {
    throw new AppError(401, 'UNAUTHENTICATED', 'Invalid refresh token');
  }

  // Reuse detection: if token was already revoked/rotated, revoke entire family
  if (existing.revokedAt !== null) {
    await RefreshToken.updateMany(
      { familyId: existing.familyId, revokedAt: null },
      { $set: { revokedAt: new Date() } },
    );
    throw new AppError(401, 'REFRESH_REUSE', 'Refresh token reuse detected');
  }

  if (existing.expiresAt.getTime() < Date.now()) {
    throw new AppError(401, 'UNAUTHENTICATED', 'Refresh token expired');
  }

  const user = await User.findOne({ _id: existing.userId, deletedAt: null });
  if (!user) {
    throw new AppError(401, 'UNAUTHENTICATED', 'User not found');
  }

  const nextTokens = await issueSessionTokens(user._id.toString(), existing.familyId);
  existing.revokedAt = new Date();
  existing.replacedBy = nextTokens.tokenHash;
  await existing.save();

  return { user: serializeUser(user), ...nextTokens };
}

export async function logout(rawToken: string | undefined) {
  if (!rawToken) return;
  const tokenHash = hashRefreshToken(rawToken);
  await RefreshToken.updateOne(
    { tokenHash, revokedAt: null },
    { $set: { revokedAt: new Date() } },
  );
}
