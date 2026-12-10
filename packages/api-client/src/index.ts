export interface ApiErrorDetail {
  code: string;
  message: string;
  details?: Record<string, unknown>;
  correlation_id?: string;
}

export interface ApiErrorResponse {
  error: ApiErrorDetail;
}

export interface HealthDependencyStatus {
  status: 'ok' | 'degraded' | 'unavailable';
  detail?: string;
}

export interface ApiHealthResponse {
  status: 'ok' | 'degraded';
  service: string;
  version: string;
  timestamp: string;
  dependencies: {
    database: HealthDependencyStatus;
    redis: HealthDependencyStatus;
  };
}

export interface GatewayHealthResponse {
  status: 'ok' | 'degraded';
  service: string;
  correlation_id: string;
  timestamp: string;
  gateway_db: HealthDependencyStatus;
  upstream_api: ApiHealthResponse | HealthDependencyStatus;
}

export type WorkspaceRole =
  | 'OWNER'
  | 'ADMIN'
  | 'PROJECT_MANAGER'
  | 'MEMBER'
  | 'VIEWER';

export async function fetchGatewayHealth(baseUrl = ''): Promise<GatewayHealthResponse> {
  const response = await fetch(`${baseUrl}/health`, {
    method: 'GET',
    credentials: 'include',
    headers: {
      Accept: 'application/json',
    },
  });

  if (!response.ok) {
    throw new Error(`Health check failed with status ${response.status}`);
  }

  return (await response.json()) as GatewayHealthResponse;
}
