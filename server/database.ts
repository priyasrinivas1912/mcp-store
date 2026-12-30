import Database from 'better-sqlite3';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { MCPServer } from '../src/types';

export interface PersistedUser {
  id: string;
  name: string;
  email: string;
  role: string;
  organization: string;
  authProvider: 'github' | 'google' | 'anthropic' | 'enterprise' | 'password';
  scopes: string[];
  verifiedInstallAllowed: boolean;
  createdAt: string;
  lastLoginAt: string;
}

const databasePath = path.resolve(
  process.env.MCP_STORE_DB_PATH || path.join(process.cwd(), 'data', 'mcp-store.sqlite')
);

fs.mkdirSync(path.dirname(databasePath), { recursive: true });

const database = new Database(databasePath);
database.pragma('journal_mode = WAL');
database.pragma('foreign_keys = ON');
database.exec(`
  CREATE TABLE IF NOT EXISTS users (
    email TEXT PRIMARY KEY,
    id TEXT NOT NULL,
    name TEXT NOT NULL,
    role TEXT NOT NULL,
    organization TEXT NOT NULL,
    auth_provider TEXT NOT NULL,
    scopes_json TEXT NOT NULL,
    verified_install_allowed INTEGER NOT NULL,
    created_at TEXT NOT NULL,
    last_login_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS servers (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    package_name TEXT NOT NULL,
    category TEXT NOT NULL,
    verified INTEGER NOT NULL,
    trust_score INTEGER NOT NULL,
    data_json TEXT NOT NULL,
    installed_at TEXT,
    updated_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_email TEXT NOT NULL REFERENCES users(email) ON DELETE CASCADE,
    created_at TEXT NOT NULL
  );
`);

const insertUser = database.prepare(`
  INSERT OR IGNORE INTO users (
    email, id, name, role, organization, auth_provider, scopes_json,
    verified_install_allowed, created_at, last_login_at
  ) VALUES (
    @email, @id, @name, @role, @organization, @authProvider, @scopes,
    @verifiedInstallAllowed, @createdAt, @lastLoginAt
  )
`);

function userParams(user: PersistedUser) {
  return {
    ...user,
    scopes: JSON.stringify(user.scopes),
    verifiedInstallAllowed: Number(user.verifiedInstallAllowed)
  };
}

export function loadUsers(seedUsers: PersistedUser[]): PersistedUser[] {
  const seed = database.transaction((users: PersistedUser[]) => {
    for (const user of users) insertUser.run(userParams(user));
  });
  seed(seedUsers);

  const rows = database.prepare(`
    SELECT id, name, email, role, organization, auth_provider AS authProvider,
      scopes_json AS scopes, verified_install_allowed AS verifiedInstallAllowed,
      created_at AS createdAt, last_login_at AS lastLoginAt
    FROM users ORDER BY created_at DESC
  `).all() as Array<Omit<PersistedUser, 'scopes' | 'verifiedInstallAllowed'> & {
    scopes: string;
    verifiedInstallAllowed: number;
  }>;
  return rows.map((user) => {
    return {
      ...user,
      scopes: JSON.parse(user.scopes) as string[],
      verifiedInstallAllowed: Boolean(user.verifiedInstallAllowed)
    };
  });
}

export function saveUser(user: PersistedUser): void {
  database.prepare(`
    INSERT INTO users (
      email, id, name, role, organization, auth_provider, scopes_json,
      verified_install_allowed, created_at, last_login_at
    ) VALUES (
      @email, @id, @name, @role, @organization, @authProvider, @scopes,
      @verifiedInstallAllowed, @createdAt, @lastLoginAt
    )
    ON CONFLICT(email) DO UPDATE SET
      id = excluded.id,
      name = excluded.name,
      role = excluded.role,
      organization = excluded.organization,
      auth_provider = excluded.auth_provider,
      scopes_json = excluded.scopes_json,
      verified_install_allowed = excluded.verified_install_allowed,
      last_login_at = excluded.last_login_at
  `).run(userParams(user));
}

function hashSessionToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export function saveSession(token: string, email: string): void {
  database.prepare(`
    INSERT OR REPLACE INTO sessions (token_hash, user_email, created_at)
    VALUES (?, ?, ?)
  `).run(hashSessionToken(token), email, new Date().toISOString());
}

export function loadSessions(): Array<{ tokenHash: string; email: string }> {
  return database.prepare(`
    SELECT token_hash AS tokenHash, user_email AS email FROM sessions
  `).all() as Array<{ tokenHash: string; email: string }>;
}

export function removeSession(token: string): void {
  database.prepare('DELETE FROM sessions WHERE token_hash = ?').run(hashSessionToken(token));
}

export function getSessionTokenHash(token: string): string {
  return hashSessionToken(token);
}

export function loadServers(seedServers: MCPServer[]): MCPServer[] {
  const upsert = database.prepare(`
    INSERT INTO servers (
      id, name, package_name, category, verified, trust_score, data_json,
      installed_at, updated_at
    ) VALUES (
      @id, @name, @packageName, @category, @verified, @trustScore, @data,
      @installedAt, @updatedAt
    )
    ON CONFLICT(id) DO UPDATE SET
      name = excluded.name,
      package_name = excluded.package_name,
      category = excluded.category,
      verified = excluded.verified,
      trust_score = excluded.trust_score,
      data_json = excluded.data_json,
      updated_at = excluded.updated_at
  `);
  const seed = database.transaction((servers: MCPServer[]) => {
    for (const server of servers) {
      upsert.run({
        id: server.id,
        name: server.name,
        packageName: server.packageName,
        category: server.category,
        verified: Number(server.verified),
        trustScore: server.trustScore,
        data: JSON.stringify(server),
        installedAt: server.id === 'github' ? new Date().toISOString() : null,
        updatedAt: new Date().toISOString()
      });
    }
  });
  seed(seedServers);

  return database.prepare('SELECT data_json AS data, installed_at AS installedAt FROM servers')
    .all()
    .map((row) => {
      const serverRow = row as { data: string; installedAt: string | null };
      const server = JSON.parse(serverRow.data) as MCPServer;
      const installed = Boolean(serverRow.installedAt);
      return {
        ...server,
        installed,
        installedAt: serverRow.installedAt || undefined,
        status: installed ? 'CONNECTED' : 'DISCONNECTED'
      };
    });
}

export function saveServer(server: MCPServer): void {
  database.prepare(`
    INSERT INTO servers (
      id, name, package_name, category, verified, trust_score, data_json,
      installed_at, updated_at
    ) VALUES (
      @id, @name, @packageName, @category, @verified, @trustScore, @data,
      NULL, @updatedAt
    )
    ON CONFLICT(id) DO UPDATE SET
      name = excluded.name,
      package_name = excluded.package_name,
      category = excluded.category,
      verified = excluded.verified,
      trust_score = excluded.trust_score,
      data_json = excluded.data_json,
      updated_at = excluded.updated_at
  `).run({
    id: server.id,
    name: server.name,
    packageName: server.packageName,
    category: server.category,
    verified: Number(server.verified),
    trustScore: server.trustScore,
    data: JSON.stringify(server),
    updatedAt: new Date().toISOString()
  });
}

export function setServerInstalled(serverId: string, installed: boolean): void {
  database.prepare('UPDATE servers SET installed_at = ?, updated_at = ? WHERE id = ?')
    .run(installed ? new Date().toISOString() : null, new Date().toISOString(), serverId);
}

export function getAdminOverview() {
  const counts = database.prepare(`
    SELECT
      (SELECT COUNT(*) FROM users) AS users,
      (SELECT COUNT(*) FROM servers) AS servers,
      (SELECT COUNT(*) FROM servers WHERE installed_at IS NOT NULL) AS installedServers,
      (SELECT COUNT(*) FROM servers WHERE verified = 1) AS verifiedServers
  `).get() as {
    users: number;
    servers: number;
    installedServers: number;
    verifiedServers: number;
  };
  const users = database.prepare(`
    SELECT id, name, email, role, auth_provider AS authProvider, last_login_at AS lastLoginAt
    FROM users ORDER BY last_login_at DESC LIMIT 8
  `).all();
  const servers = database.prepare(`
    SELECT id, name, package_name AS packageName, category, verified, trust_score AS trustScore,
      installed_at AS installedAt
    FROM servers ORDER BY name
  `).all();

  return {
    database: {
      engine: 'SQLite',
      status: 'connected',
      filename: path.basename(databasePath),
      sizeBytes: fs.statSync(databasePath).size
    },
    counts,
    users,
    servers
  };
}
