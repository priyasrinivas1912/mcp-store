import React, { useCallback, useEffect, useState } from 'react';
import { Activity, CheckCircle2, Database, RefreshCw, Server, ShieldCheck, Users } from 'lucide-react';

interface BackendOverview {
  service: {
    name: string;
    status: string;
    uptimeSeconds: number;
    nodeVersion: string;
    port: number;
  };
  database: {
    engine: string;
    status: string;
    filename: string;
    sizeBytes: number;
  };
  counts: {
    users: number;
    servers: number;
    installedServers: number;
    verifiedServers: number;
  };
  users: {
    id: string;
    name: string;
    email: string;
    role: string;
    authProvider: string;
    lastLoginAt: string;
  }[];
  servers: {
    id: string;
    name: string;
    packageName: string;
    category: string;
    verified: number;
    trustScore: number;
    installedAt: string | null;
  }[];
}

const formatUptime = (seconds: number) => {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  return hours ? `${hours}h ${minutes}m` : `${minutes}m`;
};

export const BackendAdmin: React.FC = () => {
  const [overview, setOverview] = useState<BackendOverview | null>(null);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  const loadOverview = useCallback(async () => {
    setIsLoading(true);
    setError('');
    const token = localStorage.getItem('mcp_auth_token') || sessionStorage.getItem('mcp_auth_token');

    try {
      const response = await fetch('/api/admin/overview', {
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || `Backend request failed (${response.status}).`);
      }
      setOverview(data as BackendOverview);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Backend status could not be loaded.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const stats = overview ? [
    { label: 'Registry servers', value: overview.counts.servers, icon: Server, detail: `${overview.counts.verifiedServers} verified` },
    { label: 'Installed', value: overview.counts.installedServers, icon: CheckCircle2, detail: 'Persisted in SQLite' },
    { label: 'Accounts', value: overview.counts.users, icon: Users, detail: 'Registered identities' },
    { label: 'API uptime', value: formatUptime(overview.service.uptimeSeconds), icon: Activity, detail: `Node ${overview.service.nodeVersion}` }
  ] : [];

  return (
    <div className="space-y-6 pb-16">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-[#10b981]/20 bg-[#10b981]/10 px-3 py-1 text-[11px] font-medium text-[#10b981]">
            <Activity className="h-3.5 w-3.5" />
            PRIVATE ADMIN VIEW
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">Backend overview</h1>
          <p className="mt-1 text-sm text-[#888]">API health, SQLite storage, registered accounts, and the server registry.</p>
        </div>
        <button
          type="button"
          onClick={() => void loadOverview()}
          disabled={isLoading}
          className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#292e2b] bg-[#111412] px-3.5 py-2 text-sm font-medium text-[#ddd] transition hover:border-[#10b981]/40 hover:text-white disabled:opacity-60"
        >
          <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </header>

      {error && (
        <div role="alert" className="flex flex-col gap-3 rounded-xl border border-rose-500/25 bg-rose-500/10 p-4 text-sm text-rose-200 sm:flex-row sm:items-center sm:justify-between">
          <span>{error}</span>
          <button type="button" onClick={() => void loadOverview()} className="font-medium text-white underline underline-offset-4">
            Try again
          </button>
        </div>
      )}

      {overview && (
        <>
          <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {stats.map(({ label, value, icon: Icon, detail }) => (
              <article key={label} className="rounded-xl border border-[#202522] bg-[#0c0f0d] p-4">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-medium text-[#929892]">{label}</p>
                  <Icon className="h-4 w-4 text-[#10b981]" />
                </div>
                <p className="mt-3 text-2xl font-semibold tracking-tight text-white">{value}</p>
                <p className="mt-1 text-xs text-[#6f766f]">{detail}</p>
              </article>
            ))}
          </section>

          <section className="grid gap-4 lg:grid-cols-[1fr_1.4fr]">
            <article className="rounded-xl border border-[#202522] bg-[#0c0f0d] p-5">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="rounded-lg bg-[#10b981]/10 p-2.5 text-[#10b981]"><Database className="h-5 w-5" /></div>
                  <div>
                    <h2 className="font-semibold text-white">Database</h2>
                    <p className="text-xs text-[#777]">Local persistent storage</p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#10b981]/10 px-2.5 py-1 text-[11px] font-medium text-[#10b981]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#10b981]" />
                  Connected
                </span>
              </div>
              <div className="mt-5 space-y-3 border-t border-[#202522] pt-4 text-sm">
                <div className="flex justify-between gap-3"><span className="text-[#858b85]">Engine</span><span className="text-white">{overview.database.engine}</span></div>
                <div className="flex justify-between gap-3"><span className="text-[#858b85]">Database file</span><span className="font-mono text-xs text-white">{overview.database.filename}</span></div>
                <div className="flex justify-between gap-3"><span className="text-[#858b85]">File size</span><span className="text-white">{(overview.database.sizeBytes / 1024).toFixed(1)} KB</span></div>
                <div className="flex justify-between gap-3"><span className="text-[#858b85]">API port</span><span className="text-white">{overview.service.port}</span></div>
                <div className="flex justify-between gap-3"><span className="text-[#858b85]">Process uptime</span><span className="text-white">{formatUptime(overview.service.uptimeSeconds)}</span></div>
              </div>
              <p className="mt-4 rounded-lg bg-[#111512] px-3 py-2.5 text-xs leading-relaxed text-[#8d958e]">
                Accounts, registry entries, and install status are stored locally and kept when the backend restarts.
              </p>
            </article>

            <article className="overflow-hidden rounded-xl border border-[#202522] bg-[#0c0f0d]">
              <div className="flex items-center justify-between border-b border-[#202522] p-5">
                <div>
                  <h2 className="font-semibold text-white">API services</h2>
                  <p className="mt-1 text-xs text-[#777]">Express backend · {overview.service.name}</p>
                </div>
                <span className="rounded-full bg-[#10b981]/10 px-2.5 py-1 text-[11px] font-medium capitalize text-[#10b981]">{overview.service.status}</span>
              </div>
              <div className="divide-y divide-[#1b201d]">
                {[
                  ['/api/health', 'Health and service status'],
                  ['/api/servers', 'Persistent MCP registry'],
                  ['/api/auth/login', 'Identity and account sign-in'],
                  ['/api/admin/overview', 'Authenticated admin metrics']
                ].map(([route, description]) => (
                  <div key={route} className="flex items-center justify-between gap-3 px-5 py-3.5">
                    <div><p className="font-mono text-xs text-[#d9e1da]">{route}</p><p className="mt-1 text-[11px] text-[#747b75]">{description}</p></div>
                    <span className="shrink-0 rounded-md border border-[#25342b] bg-[#111713] px-2 py-1 text-[10px] font-medium text-[#10b981]">ONLINE</span>
                  </div>
                ))}
              </div>
            </article>
          </section>

          <section className="grid gap-4 xl:grid-cols-2">
            <article className="overflow-hidden rounded-xl border border-[#202522] bg-[#0c0f0d]">
              <div className="flex items-center justify-between border-b border-[#202522] px-5 py-4">
                <div><h2 className="font-semibold text-white">Server registry</h2><p className="mt-1 text-xs text-[#777]">Saved MCP servers and install state</p></div>
                <Server className="h-4 w-4 text-[#10b981]" />
              </div>
              <div className="divide-y divide-[#1b201d]">
                {overview.servers.map(server => (
                  <div key={server.id} className="flex items-center justify-between gap-4 px-5 py-3">
                    <div className="min-w-0"><p className="truncate text-sm font-medium text-white">{server.name}</p><p className="mt-1 truncate font-mono text-[11px] text-[#737b74]">{server.packageName}</p></div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="text-xs text-[#8c948d]">{server.trustScore}%</span>
                      <span className={`rounded-full px-2 py-1 text-[10px] ${server.installedAt ? 'bg-[#10b981]/10 text-[#10b981]' : 'bg-[#202321] text-[#858b85]'}`}>{server.installedAt ? 'Installed' : 'Available'}</span>
                    </div>
                  </div>
                ))}
              </div>
            </article>

            <article className="overflow-hidden rounded-xl border border-[#202522] bg-[#0c0f0d]">
              <div className="flex items-center justify-between border-b border-[#202522] px-5 py-4">
                <div><h2 className="font-semibold text-white">Registered accounts</h2><p className="mt-1 text-xs text-[#777]">Recent identities (no credentials or tokens shown)</p></div>
                <ShieldCheck className="h-4 w-4 text-[#10b981]" />
              </div>
              <div className="divide-y divide-[#1b201d]">
                {overview.users.map(user => (
                  <div key={user.id} className="flex items-center justify-between gap-3 px-5 py-3">
                    <div className="min-w-0"><p className="truncate text-sm font-medium text-white">{user.name}</p><p className="mt-1 truncate text-xs text-[#858b85]">{user.email}</p></div>
                    <span className="shrink-0 rounded-full bg-[#171b18] px-2.5 py-1 text-[10px] capitalize text-[#aeb6af]">{user.authProvider}</span>
                  </div>
                ))}
              </div>
            </article>
          </section>
        </>
      )}
    </div>
  );
};
