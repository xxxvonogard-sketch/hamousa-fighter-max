/**
 * Client wrapper for the server-verified Attempts & Code Recharge API.
 * No recharge codes or authoritative balances exist on the client.
 */
export interface AttemptsResponse {
  attempts: number;
  maxBaseAttempts: number;
  totalRecharges: number;
  serverVerified: boolean;
}

export interface RechargeResponse {
  ok: boolean;
  attempts?: number;
  added?: number;
  duplicate?: boolean;
  totalRecharges?: number;
  error?: string;
}

const CLIENT_HEADERS = {
  'Content-Type': 'application/json',
  'X-Requested-With': 'hamousa-client',
};

function makeNonce(): string {
  try {
    return crypto.randomUUID();
  } catch {
    return `${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
  }
}

export class AttemptsClient {
  static async fetch(): Promise<AttemptsResponse | null> {
    try {
      const res = await fetch('./api/attempts', {
        method: 'GET',
        credentials: 'include',
        headers: { 'X-Requested-With': 'hamousa-client' },
      });
      if (!res.ok) return null;
      const ct = res.headers.get('content-type') || '';
      if (!ct.includes('application/json')) return null;
      return (await res.json()) as AttemptsResponse;
    } catch {
      return null;
    }
  }

  static async consume(): Promise<AttemptsResponse | null> {
    try {
      const res = await fetch('./api/attempts/consume', {
        method: 'POST',
        credentials: 'include',
        headers: CLIENT_HEADERS,
        body: '{}',
      });
      if (!res.ok) return null;
      const ct = res.headers.get('content-type') || '';
      if (!ct.includes('application/json')) return null;
      return (await res.json()) as AttemptsResponse;
    } catch {
      return null;
    }
  }

  static async recharge(code: string): Promise<RechargeResponse> {
    try {
      const res = await fetch('./api/attempts/recharge', {
        method: 'POST',
        credentials: 'include',
        headers: CLIENT_HEADERS,
        body: JSON.stringify({
          code: code.trim(),
          nonce: makeNonce(),
        }),
      });
      const ct = res.headers.get('content-type') || '';
      if (!ct.includes('application/json')) {
        return { ok: false, error: 'static_host_no_api' };
      }
      const data = (await res.json()) as RechargeResponse;
      if (!res.ok) {
        return {
          ok: false,
          error: data.error || 'request_failed',
          attempts: data.attempts,
        };
      }
      return data;
    } catch {
      return { ok: false, error: 'network_error' };
    }
  }
}
