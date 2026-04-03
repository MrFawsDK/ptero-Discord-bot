'use strict';

const axios  = require('axios');
const crypto = require('crypto');

/** Build an axios client using the current env (evaluated lazily). */
function buildClient() {
  return axios.create({
    baseURL: `${process.env.PTERODACTYL_URL}/api/application`,
    headers: {
      Authorization: `Bearer ${process.env.PTERODACTYL_API_KEY}`,
      'Content-Type': 'application/json',
      Accept:         'application/json',
    },
    timeout: 20_000,
  });
}

/**
 * Fetch a Pterodactyl user by their Discord ID (stored as external_id).
 * Throws an axios error with status 404 when no user is found.
 */
async function getUserByExternalId(discordId) {
  const res = await buildClient().get(`/users/external/${encodeURIComponent(discordId)}`);
  return res.data.attributes;
}

/**
 * Create a new Pterodactyl user.
 * @param {{ email: string, username: string, firstName: string, lastName: string, externalId: string }} opts
 */
async function createUser({ email, username, firstName, lastName, externalId }) {
  const password = generatePassword();
  const res = await buildClient().post('/users', {
    email,
    username,
    first_name:  firstName,
    last_name:   lastName,
    external_id: String(externalId),
    password,
  });
  // Return the plaintext password alongside the attributes so the caller can
  // deliver it to the user — it is not stored anywhere after this point.
  return { ...res.data.attributes, password };
}

/** Fetch a single server by its numeric Pterodactyl ID. */
async function getServer(serverId) {
  const res = await buildClient().get(`/servers/${serverId}`);
  return res.data.attributes;
}

/**
 * Return the first unassigned allocation on the configured node.
 * Throws if no free allocation is available.
 */
async function getFreeAllocation() {
  const nodeId = parseInt(process.env.PTERO_NODE_ID, 10);
  if (!nodeId) throw new Error('PTERO_NODE_ID is not set in .env');

  let page = 1;
  // eslint-disable-next-line no-constant-condition
  while (true) {
    const res = await buildClient().get(
      `/nodes/${nodeId}/allocations?page=${page}&per_page=100`,
    );
    const { data, meta } = res.data;

    const free = data.find(a => !a.attributes.assigned);
    if (free) return free.attributes.id;

    if (page >= meta.pagination.total_pages) break;
    page++;
  }

  throw new Error(`No free allocations found on node ${nodeId}. Add more ports in the panel.`);
}

/**
 * Create a Node.js server for the given Pterodactyl user on the configured node.
 * @param {{ name: string, userId: number }} opts
 */
async function createServer({ name, userId }) {
  const allocationId = await getFreeAllocation();

  const res = await buildClient().post('/servers', {
    name,
    user:         userId,
    egg:          parseInt(process.env.PTERO_EGG_ID, 10),
    docker_image: process.env.PTERO_DOCKER_IMAGE,
    startup:      process.env.PTERO_STARTUP,
    environment:  parseEggEnvironment(),
    limits: {
      memory: parseInt(process.env.SERVER_RAM_MB, 10) || 256,  // MB — set via SERVER_RAM_MB in .env
      swap:   0,
      disk:   1024,  // MB
      io:     500,
      cpu:    25,    // percent
    },
    feature_limits: {
      databases:   0,
      backups:     1,
      allocations: 1,
    },
    // Pin to the specific node via its first free allocation
    allocation: { default: allocationId },
    start_on_completion: false,
    skip_scripts:        false,
  });
  return res.data.attributes;
}

/** Build a client-API axios instance (uses PTERODACTYL_CLIENT_API_KEY). */
function buildClientApi() {
  return axios.create({
    baseURL: `${process.env.PTERODACTYL_URL}/api/client`,
    headers: {
      Authorization: `Bearer ${process.env.PTERODACTYL_CLIENT_API_KEY}`,
      'Content-Type': 'application/json',
      Accept:         'application/json',
    },
    timeout: 20_000,
  });
}

/**
 * Send a power signal to a server via the Client API.
 * @param {string} serverUuid
 * @param {'start'|'stop'|'restart'|'kill'} signal
 */
async function powerAction(serverUuid, signal) {
  await buildClientApi().post(`/servers/${serverUuid}/power`, { signal });
}

/** Suspend a server by its numeric Pterodactyl ID. */
async function suspendServer(serverId) {
  await buildClient().post(`/servers/${serverId}/suspend`);
}

/** Unsuspend a server by its numeric Pterodactyl ID. */
async function unsuspendServer(serverId) {
  await buildClient().post(`/servers/${serverId}/unsuspend`);
}

/**
 * Get live resource stats for a server via the Client API.
 * Returns `attributes.current_state`: 'running' | 'starting' | 'stopping' | 'stopped' | 'offline'
 * Also returns `attributes.is_suspended`.
 */
async function getServerResources(serverUuid) {
  const res = await buildClientApi().get(`/servers/${serverUuid}/resources`);
  return res.data.attributes;
}

// ── Helpers ────────────────────────────────────────────────────────────────

/**
 * Parse PTERO_EGG_ENVIRONMENT JSON, falling back to sensible defaults for
 * the standard Pterodactyl generic Node.js egg.
 */
function parseEggEnvironment() {
  const raw = process.env.PTERO_EGG_ENVIRONMENT;
  if (raw) {
    try {
      return JSON.parse(raw);
    } catch {
      console.warn('[Pterodactyl] PTERO_EGG_ENVIRONMENT is not valid JSON — using defaults.');
    }
  }
  return {
    JS_FILE:      'index.js',
    AUTO_UPDATE:  '0',
    GIT_ADDRESS:  '',
    USERNAME:     '',
    ACCESS_TOKEN: '',
  };
}

/** Generate a cryptographically random 32-character password. */
function generatePassword() {
  return crypto.randomBytes(24).toString('base64url');
}

module.exports = { getUserByExternalId, createUser, getServer, createServer, suspendServer, unsuspendServer, getServerResources, getFreeAllocation, powerAction };
