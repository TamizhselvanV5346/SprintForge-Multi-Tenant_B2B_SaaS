import { useQuery } from '@tanstack/react-query';
import {
  fetchGatewayHealth,
  type ApiHealthResponse,
  type GatewayHealthResponse,
} from '@sprintforge/api-client';
import { Activity, Database, Layers, Moon, RefreshCw, Server, ShieldCheck, Sun } from 'lucide-react';
import { useThemeStore } from '../stores/themeStore';

function StatusPill({ status }: { status: string }) {
  const isOk = status === 'ok';
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
        isOk
          ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:ring-emerald-800'
          : 'bg-amber-50 text-amber-700 ring-1 ring-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:ring-amber-800'
      }`}
    >
      {status.toUpperCase()}
    </span>
  );
}

function isApiHealth(
  value: GatewayHealthResponse['upstream_api'],
): value is ApiHealthResponse {
  return 'dependencies' in value;
}

export function FoundationPage() {
  const { theme, toggleTheme } = useThemeStore();

  const healthQuery = useQuery({
    queryKey: ['gateway-health'],
    queryFn: () => fetchGatewayHealth(),
    retry: false,
  });

  const upstream = healthQuery.data?.upstream_api;
  const apiDeps = upstream && isApiHealth(upstream) ? upstream.dependencies : null;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-50">
      <header className="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-600 text-white shadow-sm">
              <Layers className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <span className="text-base font-semibold tracking-tight">SprintForge</span>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Plan Together. Execute Smarter.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
            className="inline-flex items-center gap-2 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            {theme === 'light' ? (
              <>
                <Moon className="h-4 w-4" aria-hidden="true" />
                <span>Dark</span>
              </>
            ) : (
              <>
                <Sun className="h-4 w-4" aria-hidden="true" />
                <span>Light</span>
              </>
            )}
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-6 px-6 py-10">
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <div className="inline-flex items-center gap-2 rounded-md bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                <span>FS-04 Foundation Milestone</span>
              </div>
              <h1 className="mt-3 text-xl font-semibold tracking-tight">
                Multi-Tenant SaaS Project Management Platform
              </h1>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                React SPA communicating with the Express API Gateway and Django Modular Monolith.
              </p>
            </div>

            <button
              type="button"
              onClick={() => healthQuery.refetch()}
              disabled={healthQuery.isFetching}
              className="inline-flex items-center justify-center gap-2 rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-60"
            >
              <RefreshCw
                className={`h-4 w-4 ${healthQuery.isFetching ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>Refresh Health</span>
            </button>
          </div>
        </section>

        <section
          aria-labelledby="system-health-heading"
          className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-teal-600 dark:text-teal-400" aria-hidden="true" />
              <h2 id="system-health-heading" className="text-sm font-semibold">
                Live Service Readiness
              </h2>
            </div>
            {healthQuery.data && <StatusPill status={healthQuery.data.status} />}
          </div>

          {healthQuery.isLoading && (
            <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">
              Checking Express Gateway and Django API readiness...
            </p>
          )}

          {healthQuery.isError && (
            <div
              role="alert"
              className="mt-4 rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200"
            >
              Unable to reach gateway health endpoint (<code>/health</code>). Start the Express
              gateway and Django API to inspect live service status.
            </div>
          )}

          {healthQuery.data && (
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-lg border border-slate-200 p-4 dark:border-slate-800">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Gateway DB (Prisma)
                  </span>
                  <Database className="h-4 w-4 text-slate-400" aria-hidden="true" />
                </div>
                <div className="mt-2">
                  <StatusPill status={healthQuery.data.gateway_db.status} />
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 p-4 dark:border-slate-800">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Django Core API
                  </span>
                  <Server className="h-4 w-4 text-slate-400" aria-hidden="true" />
                </div>
                <div className="mt-2">
                  <StatusPill status={upstream?.status ?? 'unavailable'} />
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 p-4 dark:border-slate-800">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Core PostgreSQL
                  </span>
                  <Database className="h-4 w-4 text-slate-400" aria-hidden="true" />
                </div>
                <div className="mt-2">
                  <StatusPill status={apiDeps?.database.status ?? 'unavailable'} />
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 p-4 dark:border-slate-800">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Redis Broker / Cache
                  </span>
                  <Activity className="h-4 w-4 text-slate-400" aria-hidden="true" />
                </div>
                <div className="mt-2">
                  <StatusPill status={apiDeps?.redis.status ?? 'unavailable'} />
                </div>
              </div>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
