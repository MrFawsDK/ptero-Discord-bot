import axios, { AxiosError, type AxiosInstance } from 'axios';
import crypto from 'node:crypto';

import { getConfig } from '../config/env.ts';
import { ExternalServiceError } from '../domain/errors.ts';
import type { PteroServer, PteroServerResources, PteroUser } from '../domain/types.ts';

function getErrorDetail(error: unknown): string | undefined {
  const axiosError = error as AxiosError<{ errors?: Array<{ detail?: string }> }>;
  return axiosError.response?.data?.errors?.[0]?.detail;
}

export interface CreatePteroServerInput {
  name: string;
  userId: number;
}

export interface PterodactylClient {
  getUserByExternalId(discordId: string): Promise<PteroUser>;
  createUser(input: {
    email: string;
    username: string;
    firstName: string;
    lastName: string;
    externalId: string;
  }): Promise<PteroUser & { password: string }>;
  getServer(serverId: number): Promise<PteroServer>;
  getUserServers(pteroUserId: number): Promise<PteroServer[]>;
  createServer(input: CreatePteroServerInput): Promise<PteroServer>;
  deleteServer(serverId: number): Promise<void>;
  suspendServer(serverId: number): Promise<void>;
  unsuspendServer(serverId: number): Promise<void>;
  getServerResources(serverUuid: string): Promise<PteroServerResources>;
  powerAction(serverUuid: string, signal: 'start' | 'stop' | 'restart'): Promise<void>;
}

class AxiosPterodactylClient implements PterodactylClient {
  private readonly applicationClient: AxiosInstance;
  private readonly clientApi: AxiosInstance;

  constructor() {
    const config = getConfig();

    this.applicationClient = axios.create({
      baseURL: `${config.pterodactylUrl}/api/application`,
      timeout: 20_000,
      headers: {
        Authorization: `Bearer ${config.pterodactylApiKey}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
    });

    this.clientApi = axios.create({
      baseURL: `${config.pterodactylUrl}/api/client`,
      timeout: 20_000,
      headers: {
        Authorization: `Bearer ${config.pterodactylClientApiKey}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
    });
  }

  async getUserByExternalId(discordId: string): Promise<PteroUser> {
    try {
      const response = await this.applicationClient.get(
        `/users/external/${encodeURIComponent(discordId)}`,
      );
      return response.data.attributes as PteroUser;
    } catch (error) {
      throw new ExternalServiceError(
        getErrorDetail(error) ?? 'Failed to fetch Pterodactyl user.',
        error,
      );
    }
  }

  async createUser(input: {
    email: string;
    username: string;
    firstName: string;
    lastName: string;
    externalId: string;
  }): Promise<PteroUser & { password: string }> {
    const password = crypto.randomBytes(24).toString('base64url');

    try {
      const response = await this.applicationClient.post('/users', {
        email: input.email,
        username: input.username,
        first_name: input.firstName,
        last_name: input.lastName,
        external_id: input.externalId,
        password,
      });

      return { ...(response.data.attributes as PteroUser), password };
    } catch (error) {
      throw new ExternalServiceError(
        getErrorDetail(error) ?? 'Failed to create Pterodactyl user.',
        error,
      );
    }
  }

  async getServer(serverId: number): Promise<PteroServer> {
    const response = await this.applicationClient.get(`/servers/${serverId}`);
    return response.data.attributes as PteroServer;
  }

  async getUserServers(pteroUserId: number): Promise<PteroServer[]> {
    const response = await this.applicationClient.get(`/users/${pteroUserId}?include[]=servers`);
    const servers = response.data.attributes.relationships?.servers?.data ?? [];
    return servers.map((server: { attributes: PteroServer }) => server.attributes);
  }

  async createServer(input: CreatePteroServerInput): Promise<PteroServer> {
    const config = getConfig();
    const allocationId = await this.getFreeAllocation();

    const response = await this.applicationClient.post('/servers', {
      name: input.name,
      user: input.userId,
      egg: config.pteroEggId,
      docker_image: config.pteroDockerImage,
      startup: config.pteroStartup,
      environment: config.pteroEggEnvironment,
      limits: {
        memory: config.serverResources.memoryMb,
        swap: 0,
        disk: config.serverResources.diskMb,
        io: config.serverResources.ioWeight,
        cpu: config.serverResources.cpuPercent,
      },
      feature_limits: {
        databases: 0,
        backups: config.serverResources.backupLimit,
        allocations: config.serverResources.allocationLimit,
      },
      allocation: { default: allocationId },
      start_on_completion: false,
      skip_scripts: false,
    });

    return response.data.attributes as PteroServer;
  }

  async deleteServer(serverId: number): Promise<void> {
    await this.applicationClient.delete(`/servers/${serverId}`);
  }

  async suspendServer(serverId: number): Promise<void> {
    await this.applicationClient.post(`/servers/${serverId}/suspend`);
  }

  async unsuspendServer(serverId: number): Promise<void> {
    await this.applicationClient.post(`/servers/${serverId}/unsuspend`);
  }

  async getServerResources(serverUuid: string): Promise<PteroServerResources> {
    const response = await this.clientApi.get(`/servers/${serverUuid}/resources`);
    return response.data.attributes as PteroServerResources;
  }

  async powerAction(serverUuid: string, signal: 'start' | 'stop' | 'restart'): Promise<void> {
    await this.clientApi.post(`/servers/${serverUuid}/power`, { signal });
  }

  private async getFreeAllocation(): Promise<number> {
    const config = getConfig();
    let page = 1;

    while (true) {
      const response = await this.applicationClient.get(
        `/nodes/${config.pteroNodeId}/allocations?page=${page}&per_page=100`,
      );
      const payload = response.data as {
        data: Array<{ attributes: { id: number; assigned: boolean } }>;
        meta: { pagination: { total_pages: number } };
      };

      const freeAllocation = payload.data.find((allocation) => !allocation.attributes.assigned);
      if (freeAllocation) {
        return freeAllocation.attributes.id;
      }

      if (page >= payload.meta.pagination.total_pages) {
        break;
      }

      page++;
    }

    throw new ExternalServiceError(`No free allocations found on node ${config.pteroNodeId}.`);
  }
}

export const pterodactylClient = new AxiosPterodactylClient();
