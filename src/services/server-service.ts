import {
  AlreadyHasServerError,
  LockUnavailableError,
  NotRegisteredError,
  OwnershipError,
} from '../domain/errors.ts';
import type { ManagedServerSummary } from '../domain/types.ts';
import { repository } from '../database/repository.ts';
import { pterodactylClient } from '../pterodactyl/client.ts';
import { logAudit, logError, logWarn } from '../utils/logger.ts';
import { abuseService } from './abuse-service.ts';

function safeServerName(username: string): string {
  return (
    username
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, '-')
      .replace(/-{2,}/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 28) || 'myserver'
  );
}

export class ServerService {
  private requireUser(discordId: string) {
    const user = repository.getUser(discordId);
    if (!user) {
      throw new NotRegisteredError();
    }
    return user;
  }

  async createServerForUser(discordId: string, username: string) {
    const user = this.requireUser(discordId);
    const lockKey = `create:${discordId}`;

    if (!repository.acquireLock(lockKey)) {
      throw new LockUnavailableError(
        'A server deployment is already in progress for your account. Please wait for it to finish.',
      );
    }

    try {
      if (repository.getServers(discordId).length > 0) {
        throw new AlreadyHasServerError();
      }

      const server = await pterodactylClient.createServer({
        name: `${safeServerName(username)}-bot`,
        userId: user.pteroUserId,
      });

      try {
        repository.createServer(discordId, server.id, server.uuid);
      } catch (error) {
        await pterodactylClient.deleteServer(server.id).catch((cleanupError) => {
          logError('Failed to delete orphaned Pterodactyl server', cleanupError, {
            serverId: server.id,
            uuid: server.uuid,
          });
        });
        throw error;
      }

      await logAudit(
        'Server Created',
        `**User:** <@${discordId}> (\`${username}\`)\n**Server:** \`${server.name}\` (ID \`${server.id}\`)`,
        0x57f287,
      );

      return server;
    } finally {
      repository.releaseLock(lockKey);
    }
  }

  async listServers(discordId: string): Promise<ManagedServerSummary[]> {
    const user = this.requireUser(discordId);
    const remoteServers = await pterodactylClient.getUserServers(user.pteroUserId);
    const manageable = new Set(
      repository.getServers(discordId).map((server) => server.pteroServerUuid),
    );

    return Promise.all(
      remoteServers.map(async (server) => ({
        server,
        resources: await pterodactylClient.getServerResources(server.uuid).catch(() => null),
        canManage: manageable.has(server.uuid),
      })),
    );
  }

  async getManagedServer(discordId: string, uuid: string): Promise<ManagedServerSummary> {
    const servers = await this.listServers(discordId);
    const match = servers.find((server) => server.server.uuid === uuid && server.canManage);
    if (!match) {
      throw new OwnershipError();
    }
    return match;
  }

  async powerAction(
    discordId: string,
    username: string,
    uuid: string,
    signal: 'start' | 'stop' | 'restart',
  ): Promise<{ rateLimited: boolean }> {
    const server = await this.getManagedServer(discordId, uuid);

    if (abuseService.hitPowerAction(discordId)) {
      await logAudit(
        '⚠️ Rate Limit Hit — Server Auto-Suspended',
        `**User:** <@${discordId}> (\`${username}\`)\n**Reason:** Too many power actions in a short time.\n**UUID:** \`${uuid}\``,
        0xed4245,
      );

      const servers = repository.getServers(discordId);
      for (const item of servers) {
        const remoteServer = await pterodactylClient
          .getServer(item.pteroServerId)
          .catch(() => null);
        if (remoteServer && !remoteServer.suspended) {
          await pterodactylClient.suspendServer(item.pteroServerId).catch(() => null);
        }
      }

      abuseService.resetUser(discordId);
      return { rateLimited: true };
    }

    await pterodactylClient.powerAction(server.server.uuid, signal);
    if (signal === 'start' || signal === 'restart') {
      repository.touchServer(server.server.uuid);
    }

    return { rateLimited: false };
  }

  async setSuspendedState(discordId: string, suspend: boolean) {
    this.requireUser(discordId);
    const servers = repository.getServers(discordId);
    const changed: string[] = [];
    const unchanged: string[] = [];

    for (const item of servers) {
      const server = await pterodactylClient.getServer(item.pteroServerId);
      if (server.suspended === suspend) {
        unchanged.push(server.name);
        continue;
      }

      if (suspend) {
        await pterodactylClient.suspendServer(item.pteroServerId);
      } else {
        await pterodactylClient.unsuspendServer(item.pteroServerId);
      }

      changed.push(server.name);
    }

    return { changed, unchanged };
  }

  async runInactivityCheck(now = Date.now()): Promise<void> {
    const cutoff = abuseService.getInactiveCutoff(now);
    const records = repository.getAllServers();

    for (const record of records) {
      try {
        const server = await pterodactylClient.getServer(record.pteroServerId);
        if (server.suspended) {
          continue;
        }

        let resources;
        try {
          resources = await pterodactylClient.getServerResources(server.uuid);
        } catch (error) {
          logWarn('Skipping inactivity check because resources failed to load', {
            serverId: record.pteroServerId,
            uuid: record.pteroServerUuid,
          });
          continue;
        }

        if (resources.current_state === 'running' || resources.current_state === 'starting') {
          repository.touchServer(record.pteroServerUuid);
          continue;
        }

        const reference = record.lastActiveAt ?? record.createdAt;
        if (reference > cutoff) {
          continue;
        }

        await pterodactylClient.suspendServer(record.pteroServerId);
        await logAudit(
          '🚫 Server Auto-Suspended (Inactivity)',
          `**User:** <@${record.discordId}>\n**Server:** \`${server.name}\`\n**Reason:** No activity detected for over the configured inactivity window.`,
          0xfee75c,
        );
      } catch (error) {
        logError('Inactivity checker failed for server', error, {
          serverId: record.pteroServerId,
          uuid: record.pteroServerUuid,
        });
      }
    }
  }
}

export const serverService = new ServerService();
