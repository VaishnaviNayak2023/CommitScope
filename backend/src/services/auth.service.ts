import bcrypt from 'bcryptjs';
import { isDatabaseConnected } from '../config/database.js';
import { User, type IUser } from '../models/User.js';
import { ApiError } from '../utils/apiError.js';
import { signToken } from '../utils/authToken.js';

const BCRYPT_ROUNDS = 12;
// Used to keep timing roughly constant for unknown emails.
const DUMMY_HASH = '$2a$12$C6UzMDM.H6dfI/f/IKcEe.3r5f8b7JtY6o8G6z1rJ0X9m9Y9qF8yW';

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  githubLogin: string | null;
  createdAt: string;
}

export function assertDatabaseAvailable(): void {
  if (!isDatabaseConnected()) {
    throw ApiError.serviceUnavailable(
      'Account features are temporarily unavailable because the database is not connected.',
      'DATABASE_UNAVAILABLE',
    );
  }
}

export function toPublicUser(user: IUser): PublicUser {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    githubLogin: user.githubLogin ?? null,
    createdAt: user.createdAt.toISOString(),
  };
}

export interface GithubProfileIdentity {
  githubId: number;
  login: string;
  name: string | null;
  email: string;
}

/**
 * Finds or creates the local account for a verified GitHub identity.
 * An existing account with the same verified email is linked to the GitHub
 * identity instead of creating a duplicate.
 */
export async function findOrCreateGithubUser(
  identity: GithubProfileIdentity,
): Promise<{ user: PublicUser; token: string }> {
  assertDatabaseAvailable();

  const displayName = identity.name?.trim() ? identity.name.trim() : identity.login;

  const byGithubId = await User.findOne({ githubId: identity.githubId });
  if (byGithubId) {
    byGithubId.githubLogin = identity.login;
    byGithubId.name = displayName;
    await byGithubId.save();
    return { user: toPublicUser(byGithubId), token: signToken(byGithubId._id.toString()) };
  }

  const byEmail = await User.findOne({ email: identity.email.toLowerCase() });
  if (byEmail) {
    byEmail.githubId = identity.githubId;
    byEmail.githubLogin = identity.login;
    await byEmail.save();
    return { user: toPublicUser(byEmail), token: signToken(byEmail._id.toString()) };
  }

  try {
    const user = await User.create({
      name: displayName,
      email: identity.email.toLowerCase(),
      githubId: identity.githubId,
      githubLogin: identity.login,
    });
    return { user: toPublicUser(user), token: signToken(user._id.toString()) };
  } catch (error) {
    const mongoError = error as { code?: number };
    if (mongoError.code === 11000) {
      const existing = await User.findOne({ githubId: identity.githubId });
      if (existing) {
        return { user: toPublicUser(existing), token: signToken(existing._id.toString()) };
      }
    }
    throw error;
  }
}

export async function registerUser(input: {
  name: string;
  email: string;
  password: string;
}): Promise<{ user: PublicUser; token: string }> {
  assertDatabaseAvailable();

  const existing = await User.exists({ email: input.email });
  if (existing) {
    throw ApiError.conflict('An account with that email already exists. Try signing in instead.');
  }

  const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);

  try {
    const user = await User.create({ name: input.name, email: input.email, passwordHash });
    return { user: toPublicUser(user), token: signToken(user._id.toString()) };
  } catch (error) {
    const mongoError = error as { code?: number };
    if (mongoError.code === 11000) {
      throw ApiError.conflict('An account with that email already exists. Try signing in instead.');
    }
    throw error;
  }
}

export async function loginUser(input: {
  email: string;
  password: string;
}): Promise<{ user: PublicUser; token: string }> {
  assertDatabaseAvailable();

  const user = await User.findOne({ email: input.email }).select('+passwordHash');
  const hash = user?.passwordHash ?? DUMMY_HASH;
  const valid = await bcrypt.compare(input.password, hash);

  if (!user || !valid) {
    throw new ApiError(401, 'Invalid email or password.', 'INVALID_CREDENTIALS');
  }

  return { user: toPublicUser(user), token: signToken(user._id.toString()) };
}

export async function getUserById(userId: string): Promise<PublicUser> {
  assertDatabaseAvailable();
  const user = await User.findById(userId);
  if (!user) throw ApiError.unauthorized('Your session is no longer valid. Please sign in again.');
  return toPublicUser(user);
}

export async function updateUserName(userId: string, name: string): Promise<PublicUser> {
  assertDatabaseAvailable();
  const user = await User.findByIdAndUpdate(userId, { name }, { returnDocument: 'after', runValidators: true });
  if (!user) throw ApiError.unauthorized('Your session is no longer valid. Please sign in again.');
  return toPublicUser(user);
}

export async function changeUserPassword(
  userId: string,
  currentPassword: string,
  newPassword: string,
): Promise<void> {
  assertDatabaseAvailable();

  const user = await User.findById(userId).select('+passwordHash');
  if (!user) throw ApiError.unauthorized('Your session is no longer valid. Please sign in again.');

  if (!user.passwordHash) {
    throw ApiError.badRequest(
      'This account signs in with GitHub and has no local password to change. Manage it in your GitHub security settings.',
    );
  }

  const valid = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!valid) throw new ApiError(401, 'Current password is incorrect.', 'INVALID_CREDENTIALS');

  if (await bcrypt.compare(newPassword, user.passwordHash)) {
    throw ApiError.badRequest('The new password must be different from the current password.');
  }

  user.passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
  await user.save();
}
