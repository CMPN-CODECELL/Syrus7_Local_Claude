export interface MeResponse {
  org: string;
  msp: string;
  identities: string[];
  default: string;
  ready: boolean;
  orgType: 'bank' | 'regulator' | 'auditor';
  jurisdiction: string | null;
}

export interface Account {
  ccy: 'INR' | 'SGD';
  bank: string;
  available: string;
  held: string;
  status: 'ACTIVE' | 'FROZEN';
}

export interface Trade {
  tradeId: string;
  proposer?: string;
  proposerMsp?: string;
  cparty?: string;
  counterpartyMsp?: string;
  ccyA: string;
  amountA?: string | number;
  ccyB: string;
  amountB?: string | number;
  fxRate?: string;
  reference?: string;
  status: 'PROPOSED' | 'ACCEPTED' | 'SETTLED' | 'EXPIRED' | 'CANCELLED';
  acceptBy?: string | number;
  cutoffAt?: string | number;
  createdAt?: string | number;
  proposedAt?: string | number;
  acceptedAt?: string | number;
  settledAt?: string | number;
  detailHash?: string;
}

export interface LegState {
  tradeId: string;
  leg: 'A' | 'B';
  ccy: string;
  amount?: string;
  payer?: string;
  payee?: string;
  senderMsp?: string;
  receiverMsp?: string;
  holdStatus: 'NONE' | 'HELD' | 'RELEASED' | 'RETURNED' | 'DEBITED';
  creditStatus: 'NONE' | 'CREDITED';
}

export interface TradeComposite {
  trade: Trade;
  legA: LegState;
  legB: LegState;
  settle: {
    status: string;
    txId?: string;
    settledAt?: string;
  };
}

export interface Refusal {
  refusalId?: string;
  tradeId: string;
  jurisdiction: string;
  ruleVersion: number | string;
  reasonCode: string;
  invokerMsp: string;
  timestamp: string;
}

export interface CorridorRules {
  jurisdiction: string;
  version: number;
  opStartMin: number;
  opEndMin: number;
  utcOffsetMin: number;
  maxTxAmount: string;
  maxDailyMint: string;
  halted: boolean;
}

export interface ReserveBalance {
  ccy: string;
  rtgsBalance: string;
  statementRef: string;
  attestedAt: string;
}

export interface SupplyBalance {
  ccy: string;
  total: string;
}

export interface HistoryEntry {
  txId: string;
  ts?: number;
  timestamp?: string | number;
  key: string;
  isDelete: boolean;
  value: any;
  tradeId?: string;
}

export interface ConsortiumNode {
  id: string;
  label: string;
  sublabel: string;
  port: number;
  type: 'regulator' | 'bank' | 'auditor';
  color: string;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'refused' | 'error' | 'info';
  title: string;
  message: string;
  txId?: string;
  reasonCode?: string;
  ruleVersion?: number | string;
  timestamp: number;
}
