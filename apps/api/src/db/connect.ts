import dns from 'node:dns';
import mongoose from 'mongoose';
import { env } from '../config/env.js';

const LOOPBACK_DNS_SERVERS = new Set(['127.0.0.1', '::1']);
const FALLBACK_DNS_SERVERS = ['8.8.8.8', '1.1.1.1'];

/**
 * Node c-ares uses `dns.getServers()`. Some Windows setups point that at
 * loopback with no DNS listener, which breaks Atlas `mongodb+srv://` lookups.
 * `dns.lookup()` still works because it uses the OS resolver.
 */
const ensureDnsServers = (): void => {
  const servers = dns.getServers();
  const usesOnlyLoopback =
    servers.length > 0 &&
    servers.every((server) => LOOPBACK_DNS_SERVERS.has(server));

  if (usesOnlyLoopback) {
    dns.setServers(FALLBACK_DNS_SERVERS);
  }
};

/**
 * Opens a Mongoose connection to MongoDB Atlas (or any MongoDB URI).
 *
 * @returns The active Mongoose connection.
 */
export const connectDatabase = async (): Promise<typeof mongoose> => {
  ensureDnsServers();
  mongoose.set('strictQuery', true);
  await mongoose.connect(env.MONGODB_URI);
  return mongoose;
};

/**
 * Returns a short connection status for health checks.
 */
export const getDatabaseStatus = (): 'connected' | 'disconnected' => {
  return mongoose.connection.readyState === 1 ? 'connected' : 'disconnected';
};

/**
 * Closes the Mongoose connection.
 */
export const disconnectDatabase = async (): Promise<void> => {
  await mongoose.disconnect();
};
