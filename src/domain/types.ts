export type DiscordUserId = string;
export type PteroUserId = number;
export type PteroServerId = number;
export type PteroServerUuid = string;

export interface UserRecord {
  discordId: DiscordUserId;
  pteroUserId: PteroUserId;
  registeredAt: number;
}

export interface ServerRecord {
  id: number;
  discordId: DiscordUserId;
  pteroServerId: PteroServerId;
  pteroServerUuid: PteroServerUuid;
  createdAt: number;
  lastActiveAt: number | null;
}

export interface PteroUser {
  id: PteroUserId;
  email?: string;
  username: string;
  first_name?: string;
  last_name?: string;
  external_id?: string;
}

export interface PteroServer {
  id: PteroServerId;
  uuid: PteroServerUuid;
  name: string;
  suspended: boolean;
  limits: {
    memory: number;
    swap: number;
    disk: number;
    io: number;
    cpu: number;
  };
}

export interface PteroServerResources {
  current_state: string;
  resources?: {
    memory_bytes: number;
    disk_bytes: number;
    cpu_absolute: number;
    network_rx_bytes: number;
    network_tx_bytes: number;
    uptime: number;
  };
}

export interface ManagedServerSummary {
  server: PteroServer;
  resources: PteroServerResources | null;
  canManage: boolean;
}
