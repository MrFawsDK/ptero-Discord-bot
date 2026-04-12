'use strict';

const axios  = require('axios');
const crypto = require('crypto');
const { parseEggEnvironment } = require('../config');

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

async function getUserByExternalId(discordId) {
  const res = await buildClient().get(`/users/external/${encodeURIComponent(discordId)}`);
  return res.data.attributes;
}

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
  return { ...res.data.attributes, password };
}

async function getServer(serverId) {
  const res = await buildClient().get(`/servers/${serverId}`);
  return res.data.attributes;
}

async function getFreeAllocation() {
  const nodeId = parseInt(process.env.PTERO_NODE_ID, 10);
  if (!nodeId) throw new Error('PTERO_NODE_ID is not set in .env');

  let page = 1;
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

async function createServer({ name, userId }) {
  const allocationId = await getFreeAllocation();

  const res = await buildClient().post('/servers', {
    name,
    user:         userId,
    egg:          parseInt(process.env.PTERO_EGG_ID, 10),
    docker_image: process.env.PTERO_DOCKER_IMAGE,
    startup:      process.env.PTERO_STARTUP,
    environment:  parseEggEnvironment(process.env.PTERO_EGG_ENVIRONMENT),
    limits: {
      memory: parseInt(process.env.SERVER_RAM_MB, 10) || 256,
      swap:   0,
      disk:   1024,
      io:     500,
      cpu:    25,
    },
    feature_limits: {
      databases:   0,
      backups:     1,
      allocations: 1,
    },
    allocation: { default: allocationId },
    start_on_completion: false,
    skip_scripts:        false,
  });
  return res.data.attributes;
}

async function deleteUser(pteroUserId) {
  await buildClient().delete(`/users/${pteroUserId}`);
}

async function deleteServer(serverId) {
  try {
    await buildClient().delete(`/servers/${serverId}`);
  } catch (err) {
    // If normal delete fails (e.g. server stuck in installing/transferring state), force-delete
    if (err?.response?.status === 409 || err?.response?.status === 500) {
      await buildClient().delete(`/servers/${serverId}/force`);
    } else {
      throw err;
    }
  }
}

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

async function powerAction(serverUuid, signal) {
  await buildClientApi().post(`/servers/${serverUuid}/power`, { signal });
}

async function suspendServer(serverId) {
  await buildClient().post(`/servers/${serverId}/suspend`);
}

async function unsuspendServer(serverId) {
  await buildClient().post(`/servers/${serverId}/unsuspend`);
}

async function getServerResources(serverUuid) {
  const res = await buildClientApi().get(`/servers/${serverUuid}/resources`);
  return res.data.attributes;
}

async function getUserServers(pteroUserId) {
  const res = await buildClient().get(`/users/${pteroUserId}?include[]=servers`);
  const servers = res.data.attributes.relationships?.servers?.data;
  if (!servers) return [];
  return servers.map(s => s.attributes);
}

function generatePassword() {
  return crypto.randomBytes(24).toString('base64url');
}

module.exports = { getUserByExternalId, createUser, deleteUser, getServer, getUserServers, createServer, deleteServer, suspendServer, unsuspendServer, getServerResources, getFreeAllocation, powerAction };
