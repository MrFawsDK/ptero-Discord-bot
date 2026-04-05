import {
  AlreadyRegisteredError,
  ExternalServiceError,
  LockUnavailableError,
} from '../domain/errors.ts';
import type { PteroUser } from '../domain/types.ts';
import { repository } from '../database/repository.ts';
import { pterodactylClient } from '../pterodactyl/client.ts';
import { logAudit } from '../utils/logger.ts';

export interface RegisterUserResult {
  user: PteroUser;
  plainPassword: string | null;
}

export class UserService {
  async registerUser(discordId: string, username: string): Promise<RegisterUserResult> {
    const lockKey = `register:${discordId}`;

    if (repository.getUser(discordId)) {
      throw new AlreadyRegisteredError();
    }

    if (!repository.acquireLock(lockKey)) {
      throw new LockUnavailableError(
        'A registration is already in progress for your account. Please wait a moment and try again.',
      );
    }

    try {
      let user: PteroUser;
      let plainPassword: string | null = null;

      try {
        user = await pterodactylClient.getUserByExternalId(discordId);
      } catch (error) {
        const status = (
          error as ExternalServiceError & { cause?: { response?: { status?: number } } }
        ).cause;
        if (status?.response?.status !== 404) {
          throw error;
        }

        const created = await pterodactylClient.createUser({
          email: `${discordId}@discord.local`,
          username: `discord_${discordId}`,
          firstName: username.slice(0, 50),
          lastName: 'User',
          externalId: discordId,
        });

        user = created;
        plainPassword = created.password;
      }

      repository.createUser(discordId, user.id);

      await logAudit(
        'User Registered',
        `**User:** <@${discordId}> (\`${username}\`)\n**Pterodactyl ID:** \`${user.id}\``,
        0x57f287,
      );

      return { user, plainPassword };
    } finally {
      repository.releaseLock(lockKey);
    }
  }
}

export const userService = new UserService();
