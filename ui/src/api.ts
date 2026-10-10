import {
  MeResponse,
  Account,
  TradeComposite,
  Refusal,
  CorridorRules,
  ReserveBalance,
  SupplyBalance,
  HistoryEntry,
} from './types';

export const CONSORTIUM_NODES = [
  { id: 'rega', label: '🏛️ RegA', sublabel: '(RBI :3001)', port: 3001, type: 'regulator', color: 'hover:border-amber-400/60' },
  { id: 'regb', label: '🏛️ RegB', sublabel: '(MAS :3002)', port: 3002, type: 'regulator', color: 'hover:border-cyan-400/60' },
  { id: 'banka1', label: '🏦 Bank A1', sublabel: '(Mumbai :3003)', port: 3003, type: 'bank', color: 'hover:border-blue-400/60' },
  { id: 'bankb1', label: '🏦 Bank B1', sublabel: '(SG :3004)', port: 3004, type: 'bank', color: 'hover:border-teal-400/60' },
  { id: 'auditor', label: '🔍 Auditor', sublabel: '(:3005)', port: 3005, type: 'auditor', color: 'hover:border-purple-400/60' },
] as const;

export function formatMinorUnits(minorStr: string | number | bigint | undefined, ccy: 'INR' | 'SGD' | string): string {
  if (minorStr === undefined || minorStr === null || minorStr === '') return `${ccy} 0.00`;
  try {
    const bi = BigInt(String(minorStr));
    const isNeg = bi < 0n;
    const abs = isNeg ? -bi : bi;
    const units = abs / 100n;
    const rem = abs % 100n;
    const dec = rem.toString().padStart(2, '0');
    const unitsFormatted = Number(units).toLocaleString('en-US');
    const sign = isNeg ? '-' : '';
    const symbol = ccy === 'INR' ? '₹ ' : ccy === 'SGD' ? 'S$ ' : `${ccy} `;
    return `${sign}${symbol}${unitsFormatted}.${dec}`;
  } catch {
    return `${ccy} ${minorStr}`;
  }
}

export function formatMinorUnitsPlain(minorStr: string | number | bigint | undefined): string {
  if (!minorStr) return '0.00';
  try {
    const bi = BigInt(String(minorStr));
    const units = bi / 100n;
    const rem = bi % 100n;
    return `${Number(units).toLocaleString('en-US')}.${rem.toString().padStart(2, '0')}`;
  } catch {
    return String(minorStr);
  }
}

export class ApiClient {
  private baseUrl: string;
  private operator: string;

  constructor(port = 3003, operator = '') {
    // If running Vite on dev port (e.g. 5173), point to explicit localhost port.
    // If running in production container on same port, use relative or exact port.
    if (typeof window !== 'undefined' && window.location.port && parseInt(window.location.port) === port) {
      this.baseUrl = '';
    } else {
      this.baseUrl = `http://localhost:${port}`;
    }
    this.operator = operator;
  }

  setPort(port: number) {
    if (typeof window !== 'undefined' && window.location.port && parseInt(window.location.port) === port) {
      this.baseUrl = '';
    } else {
      this.baseUrl = `http://localhost:${port}`;
    }
    this.operator = ''; // Reset operator so previous node's identity does not leak
  }

  setOperator(operator: string) {
    this.operator = operator;
  }

  getOperator(): string {
    return this.operator;
  }

  private async request<T>(path: string, options: RequestInit = {}): Promise<T> {
    const headers: Record<string, string> = {
      ...(options.headers as Record<string, string>),
    };

    if (this.operator) {
      headers['X-Operator'] = this.operator;
    }

    if (options.body && typeof options.body === 'string' && !headers['Content-Type']) {
      headers['Content-Type'] = 'application/json';
    }

    const url = `${this.baseUrl}${path}`;
    const res = await fetch(url, { ...options, headers });
    const text = await res.text();
    let data: any;
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }

    if (!res.ok) {
      const err: any = new Error(data?.error || data?.message || `HTTP ${res.status}: ${text}`);
      err.status = res.status;
      err.data = data;
      throw err;
    }

    return data as T;
  }

  async getMe(): Promise<MeResponse> {
    // /me is for node discovery and must never be blocked by a stale identity header
    const url = `${this.baseUrl}/me`;
    const res = await fetch(url);
    const text = await res.text();
    let data: any;
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
    if (!res.ok) {
      const err: any = new Error(data?.error || data?.message || `HTTP ${res.status}: ${text}`);
      err.status = res.status;
      err.data = data;
      throw err;
    }
    return data as MeResponse;
  }

  async getAccounts(): Promise<Account[]> {
    return this.request<Account[]>('/accounts');
  }

  async getTrades(): Promise<TradeComposite[]> {
    return this.request<TradeComposite[]>('/trades');
  }

  async getTrade(id: string): Promise<TradeComposite> {
    return this.request<TradeComposite>(`/trades/${encodeURIComponent(id)}`);
  }

  async getTradeHistory(id: string): Promise<HistoryEntry[]> {
    if (!id || id === 'T-1042') return [];
    try {
      const hist = await this.request<HistoryEntry[]>(`/trades/${encodeURIComponent(id)}/history`);
      if (Array.isArray(hist)) {
        const mapped = hist.map((h) => ({ ...h, tradeId: id }));
        const keyOrder = (k: string) => {
          if (!k) return 5;
          if (k.startsWith('TRADE~')) return 1;
          if (k.startsWith('TRADESETTLE~')) return 2;
          if (k.endsWith('~A')) return 3;
          if (k.endsWith('~B')) return 4;
          return 5;
        };
        mapped.sort((a, b) => {
          const tA = Number(a.ts || a.timestamp || 0);
          const tB = Number(b.ts || b.timestamp || 0);
          if (tA !== tB) return tA - tB;
          return keyOrder(a.key) - keyOrder(b.key);
        });
        return mapped;
      }
      return [];
    } catch {
      return [];
    }
  }

  async getAllTradesHistory(): Promise<HistoryEntry[]> {
    try {
      const trades = await this.getTrades();
      if (!Array.isArray(trades) || trades.length === 0) return [];
      const historyPromises = trades.map(async (t) => {
        const tId = t.trade?.tradeId;
        if (!tId) return [];
        try {
          const hist = await this.request<HistoryEntry[]>(`/trades/${encodeURIComponent(tId)}/history`);
          return Array.isArray(hist) ? hist.map((h) => ({ ...h, tradeId: tId })) : [];
        } catch {
          return [];
        }
      });
      const results = await Promise.all(historyPromises);
      const combined = results.flat();
      combined.sort((a, b) => (Number(b.ts || 0) - Number(a.ts || 0)));
      return combined;
    } catch {
      return [];
    }
  }

  async getRefusals(): Promise<Refusal[]> {
    return this.request<Refusal[]>('/refusals');
  }

  async getRules(jur: string): Promise<CorridorRules> {
    return this.request<CorridorRules>(`/rules/${encodeURIComponent(jur)}`);
  }

  async getReserve(ccy: string): Promise<ReserveBalance> {
    return this.request<ReserveBalance>(`/reserve/${encodeURIComponent(ccy)}`);
  }

  async getSupply(ccy: string): Promise<SupplyBalance> {
    return this.request<SupplyBalance>(`/supply/${encodeURIComponent(ccy)}`);
  }

  async proposeTrade(body: {
    ccyA: string;
    amountA: string;
    ccyB: string;
    amountB: string;
    cparty: string;
    acceptBySec: string | number;
    cutoffSec: string | number;
    fxRate: string;
    reference: string;
  }): Promise<{ result: any; tradeId: string; details: any }> {
    return this.request('/trades', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  async acceptTrade(id: string, details: any): Promise<any> {
    return this.request(`/trades/${encodeURIComponent(id)}/accept`, {
      method: 'POST',
      body: JSON.stringify(details),
    });
  }

  async settleTrade(id: string): Promise<any> {
    return this.request(`/trades/${encodeURIComponent(id)}/settle`, {
      method: 'POST',
      body: JSON.stringify({}),
    });
  }

  async expireTrade(id: string): Promise<any> {
    return this.request(`/trades/${encodeURIComponent(id)}/expire`, {
      method: 'POST',
      body: JSON.stringify({}),
    });
  }

  async cancelTrade(id: string): Promise<any> {
    return this.request(`/trades/${encodeURIComponent(id)}/cancel`, {
      method: 'POST',
      body: JSON.stringify({}),
    });
  }

  async legAction(id: string, leg: 'A' | 'B', action: 'debit' | 'credit' | 'return'): Promise<any> {
    return this.request(`/trades/${encodeURIComponent(id)}/legs/${leg}/${action}`, {
      method: 'POST',
      body: JSON.stringify({}),
    });
  }

  async attestReserve(body: { ccy: string; balance: string | number; statementRef: string }): Promise<any> {
    return this.request('/regulator/reserve', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  async updateRules(jur: string, body: Partial<CorridorRules>): Promise<any> {
    return this.request(`/regulator/rules/${encodeURIComponent(jur)}`, {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  async freezeBank(body: { ccy: string; bank: string; frozen: boolean }): Promise<any> {
    return this.request('/regulator/freeze', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  async mintTokens(body: { ccy: string; bank: string; amount: string | number; rtgsRef: string }): Promise<any> {
    return this.request('/regulator/mint', {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }
}

export const api = new ApiClient(3003);
