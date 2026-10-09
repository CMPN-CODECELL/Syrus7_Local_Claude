/**
 * AtomicBridge PvP Sovereign Settlement Rail — Frontend Application Logic
 * Shared vanilla ES module across all 5 screens (Desk, New Trade, Trade Detail, Regulator, Auditor).
 * Strictly complies with docs/UI_INTEGRATION.md, docs/API.md, and AGENTS.md rules.
 */

// --- STATE MANAGEMENT ---
let currentOperator = localStorage.getItem('atomic_operator') || '';
let currentOrg = null;
let currentMsp = null;
let currentJur = 'JUR-A';
let currentCcy = 'INR';
let isPaused = false;
let tradeIdFromUrl = new URLSearchParams(window.location.search).get('id') || '';

// Balance tracking for live micro-animations
const prevBalances = new Map();

// --- CURRENCY & NUMBER FORMATTING (Minor units only, BigInt division, no parseFloat) ---
export function formatMinor(amountStr, ccy) {
  if (amountStr === null || amountStr === undefined || amountStr === '') return '-';
  try {
    const bi = BigInt(String(amountStr));
    const negative = bi < 0n;
    const abs = negative ? -bi : bi;
    const whole = abs / 100n;
    const fraction = abs % 100n;
    const fracStr = fraction.toString().padStart(2, '0');
    const wholeStr = whole.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    const sign = negative ? '-' : '';
    const prefix = ccy === 'INR' ? '₹ ' : (ccy === 'SGD' ? 'S$ ' : `${ccy} `);
    return `${sign}${prefix}${wholeStr}.${fracStr}`;
  } catch (e) {
    return String(amountStr);
  }
}

// Format Unix seconds to readable time
function formatTimestamp(sec) {
  if (!sec) return '-';
  try {
    const date = new Date(Number(sec) * 1000);
    return date.toLocaleTimeString('en-US', { hour12: false }) + ' UTC';
  } catch {
    return String(sec);
  }
}

// Calculate countdown string
function getCountdown(sec) {
  if (!sec) return { text: '--', isExpired: false };
  const now = Math.floor(Date.now() / 1000);
  const diff = Number(sec) - now;
  if (diff <= 0) return { text: 'Past cutoff', isExpired: true };
  const m = Math.floor(diff / 60);
  const s = diff % 60;
  return { text: `${m}m ${s.toString().padStart(2, '0')}s`, isExpired: false };
}

// --- HIGH-VISIBILITY STATUS BADGES ---
export function renderStatusBadge(el, status) {
  if (!el) return;
  const s = String(status || '').toUpperCase();
  el.textContent = s;

  if (s === 'SETTLED') {
    el.className = 'inline-flex items-center gap-1 font-mono font-bold text-xs px-3 py-1 rounded-full bg-emerald-100 text-emerald-950 border-2 border-emerald-500 shadow-xs';
    el.innerHTML = '<span class="material-symbols-outlined text-[15px] text-emerald-700">verified</span> SETTLED';
  } else if (s === 'PROPOSED') {
    el.className = 'inline-flex items-center gap-1 font-mono font-bold text-xs px-3 py-1 rounded-full bg-blue-100 text-blue-950 border-2 border-blue-500 shadow-xs';
    el.innerHTML = '<span class="material-symbols-outlined text-[15px] text-blue-700">hourglass_top</span> PROPOSED';
  } else if (s === 'ACCEPTED') {
    el.className = 'inline-flex items-center gap-1 font-mono font-bold text-xs px-3 py-1 rounded-full bg-amber-100 text-amber-950 border-2 border-amber-500 shadow-xs';
    el.innerHTML = '<span class="material-symbols-outlined text-[15px] text-amber-700">handshake</span> ACCEPTED';
  } else if (s === 'EXPIRED') {
    el.className = 'inline-flex items-center gap-1 font-mono font-bold text-xs px-3 py-1 rounded-full bg-slate-200 text-slate-800 border-2 border-slate-500 shadow-xs';
    el.innerHTML = '<span class="material-symbols-outlined text-[15px]">timer_off</span> EXPIRED';
  } else if (s === 'CANCELLED') {
    el.className = 'inline-flex items-center gap-1 font-mono font-bold text-xs px-3 py-1 rounded-full bg-rose-100 text-rose-950 border-2 border-rose-500 shadow-xs';
    el.innerHTML = '<span class="material-symbols-outlined text-[15px]">cancel</span> CANCELLED';
  } else {
    el.className = 'inline-flex items-center gap-1 font-mono font-bold text-xs px-3 py-1 rounded-full bg-slate-100 text-slate-700 border border-slate-300';
  }
}

// --- UNIFIED TOAST NOTIFICATION SYSTEM ---
export function showToast(message, type = 'ok') {
  const toast = document.querySelector('[data-toast]');
  if (!toast) return;

  toast.classList.remove('hidden', 'bg-[#0F5560]', 'bg-[#8A5A0B]', 'bg-[#B5413A]');
  if (type === 'ok') {
    toast.className = 'fixed bottom-6 right-6 z-50 max-w-md p-4 rounded-lg shadow-xl text-white font-medium bg-[#0F5560] border border-[#167C8B] flex items-center gap-2';
    toast.innerHTML = `<span class="material-symbols-outlined text-[20px]">check_circle</span> <div>${message}</div>`;
  } else if (type === 'refused') {
    toast.className = 'fixed bottom-6 right-6 z-50 max-w-md p-4 rounded-lg shadow-xl text-white font-medium bg-[#8A5A0B] border border-[#D9922B] flex items-center gap-2';
    toast.innerHTML = `<span class="material-symbols-outlined text-[20px]">warning</span> <div>${message}</div>`;
  } else {
    toast.className = 'fixed bottom-6 right-6 z-50 max-w-md p-4 rounded-lg shadow-xl text-white font-medium bg-[#B5413A] border border-red-400 flex items-center gap-2';
    toast.innerHTML = `<span class="material-symbols-outlined text-[20px]">error</span> <div>${message}</div>`;
  }

  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => {
    toast.classList.add('hidden');
  }, 6000);
}

// --- UNIFIED API CLIENT ---
export async function apiFetch(url, options = {}) {
  const headers = { ...(options.headers || {}) };
  if (currentOperator) {
    headers['X-Operator'] = currentOperator;
  }
  if (options.body && typeof options.body === 'object' && !(options.body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(options.body);
  }

  const res = await fetch(url, { ...options, headers });
  const data = await res.json().catch(() => null);

  if (!res.ok) {
    const errorMsg = data?.error || (typeof data === 'string' ? data : res.statusText);
    const shortErr = String(errorMsg).substring(0, 200);
    showToast(`Request failed (${res.status}): ${shortErr}`, 'error');
    throw new Error(shortErr);
  }

  // Handle chaincode REFUSED vs OK outcomes
  if (data?.result) {
    if (data.result.status === 'REFUSED') {
      showToast(`Policy Refusal: ${data.result.reasonCode || 'VIOLATION'} (Rule v${data.result.ruleVersion || '?'})`, 'refused');
    } else if (data.result.status === 'OK') {
      const shortTx = (data.result.txId || '').substring(0, 16);
      showToast(`Committed to Ledger! Tx: ${shortTx}...`, 'ok');
    }
  } else if (data?.status === 'REFUSED') {
    showToast(`Policy Refusal: ${data.reasonCode || 'VIOLATION'} (Rule v${data.ruleVersion || '?'})`, 'refused');
  } else if (data?.status === 'OK') {
    const shortTx = (data.txId || '').substring(0, 16);
    showToast(`Committed to Ledger! Tx: ${shortTx}...`, 'ok');
  }

  return data;
}

// --- HIGHLIGHT ACTIVE NODE IN CONSORTIUM BAR ---
function highlightActiveNode() {
  const currentPort = window.location.port;
  const currentHost = window.location.hostname;
  document.querySelectorAll('#consortium-node-pills a').forEach(a => {
    const port = a.getAttribute('data-port');
    if (port && currentHost) {
      try {
        a.href = `${window.location.protocol}//${currentHost}:${port}/`;
      } catch {}
    }
    if (port === currentPort) {
      a.className = 'node-pill px-3 py-0.5 rounded font-bold text-xs bg-amber-400 text-slate-950 border border-amber-300 shadow-sm flex items-center gap-1.5';
      const indicator = document.createElement('span');
      indicator.className = 'w-1.5 h-1.5 rounded-full bg-emerald-800 animate-ping';
      a.appendChild(indicator);
    }
  });
}

// --- INITIALIZATION & IDENTITY ---
async function initSession() {
  try {
    highlightActiveNode();

    const me = await apiFetch('/me');
    currentOrg = me.org;
    currentMsp = me.msp;
    
    if (currentOrg === 'rega' || currentMsp === 'RegAMSP') {
      currentJur = 'JUR-A';
      currentCcy = 'INR';
    } else if (currentOrg === 'regb' || currentMsp === 'RegBMSP') {
      currentJur = 'JUR-B';
      currentCcy = 'SGD';
    }

    // Populate Org names and MSPs
    document.querySelectorAll('[data-bind="org-name"]').forEach(el => {
      const orgLabels = {
        banka1: 'Bank A1 (Mumbai)',
        bankb1: 'Bank B1 (Singapore)',
        rega: 'Regulator A (RBI)',
        regb: 'Regulator B (MAS)',
        auditor: 'Auditor (Consortium)'
      };
      el.textContent = orgLabels[me.org] || me.org;
    });

    document.querySelectorAll('[data-bind="msp"]').forEach(el => {
      el.textContent = me.msp;
    });

    document.querySelectorAll('[data-bind="jur-name"], [data-bind="jur-badge"]').forEach(el => {
      el.textContent = currentJur;
    });

    document.querySelectorAll('[data-bind="reserve-ccy"]').forEach(el => {
      el.textContent = currentCcy;
    });

    document.querySelectorAll('[data-bind="reg-title"]').forEach(el => {
      el.textContent = currentOrg === 'regb'
        ? 'Regulator B supervisory console • Singapore dollar (SGD) currency issuer'
        : 'Regulator A supervisory console • Indian rupee (INR) currency issuer';
    });

    // Populate Identity selectors
    const savedOp = localStorage.getItem('atomic_operator');
    if (savedOp && me.identities.includes(savedOp)) {
      currentOperator = savedOp;
    } else {
      currentOperator = me.default;
      localStorage.setItem('atomic_operator', currentOperator);
    }

    document.querySelectorAll('select[data-role="identity"]').forEach(sel => {
      sel.innerHTML = '';
      me.identities.forEach(id => {
        const opt = document.createElement('option');
        opt.value = id;
        opt.textContent = id;
        if (id === currentOperator) opt.selected = true;
        sel.appendChild(opt);
      sel.addEventListener('change', (e) => {
        currentOperator = e.target.value;
        localStorage.setItem('atomic_operator', currentOperator);
        showToast(`Active Operator switched to: ${currentOperator}`, 'ok');
        refreshAllData();
      });
    });

    // --- ROLE-BASED NAVIGATION ISOLATION ---
    const navEl = document.querySelector('header nav');
    if (navEl) {
      const p = window.location.pathname;
      if (currentOrg === 'banka1' || currentOrg === 'bankb1') {
        const isDesk = p === '/' || p.endsWith('index.html');
        const isNew = p.includes('new-trade');
        const isTrade = p.includes('trade.html');
        navEl.innerHTML = `
          <a class="px-space-md py-1.5 rounded transition-colors ${isDesk ? 'bg-primary text-on-primary font-bold' : 'text-on-primary-container hover:text-on-primary font-medium'} font-label-md" href="/">Treasury Desk</a>
          <a class="px-space-md py-1.5 rounded transition-colors ${isNew ? 'bg-primary text-on-primary font-bold' : 'text-on-primary-container hover:text-on-primary font-medium'} font-label-md" href="/new-trade.html">+ New Propose</a>
          <a class="px-space-md py-1.5 rounded transition-colors ${isTrade ? 'bg-primary text-on-primary font-bold' : 'text-on-primary-container hover:text-on-primary font-medium'} font-label-md" href="/trade.html">Trade Detail</a>
        `;
      } else if (currentOrg === 'rega' || currentOrg === 'regb') {
        const isReg = p.includes('regulator') || p === '/';
        const isAudit = p.includes('trade.html');
        navEl.innerHTML = `
          <a class="px-space-md py-1.5 rounded transition-colors ${isReg ? 'bg-primary text-on-primary font-bold' : 'text-on-primary-container hover:text-on-primary font-medium'} font-label-md" href="/regulator.html">Regulator Console</a>
          <a class="px-space-md py-1.5 rounded transition-colors ${isAudit ? 'bg-primary text-on-primary font-bold' : 'text-on-primary-container hover:text-on-primary font-medium'} font-label-md" href="/trade.html">Ledger Audit</a>
        `;
      } else if (currentOrg === 'auditor') {
        const isAuditor = p.includes('auditor') || p === '/';
        const isAudit = p.includes('trade.html');
        navEl.innerHTML = `
          <a class="px-space-md py-1.5 rounded transition-colors ${isAuditor ? 'bg-primary text-on-primary font-bold' : 'text-on-primary-container hover:text-on-primary font-medium'} font-label-md" href="/auditor.html">Auditor Portal</a>
          <a class="px-space-md py-1.5 rounded transition-colors ${isAudit ? 'bg-primary text-on-primary font-bold' : 'text-on-primary-container hover:text-on-primary font-medium'} font-label-md" href="/trade.html">Trade Reconstruction</a>
        `;
      }
    }

    // Role-tailored New Trade ticket defaults
    if (window.location.pathname.includes('new-trade.html')) {
      const proposeForm = document.querySelector('form[data-action="propose"]');
      if (proposeForm && !proposeForm.hasAttribute('data-initialized')) {
        proposeForm.setAttribute('data-initialized', 'true');
        if (currentOrg === 'bankb1') {
          if (proposeForm.elements['ccyA']) proposeForm.elements['ccyA'].value = 'SGD';
          if (proposeForm.elements['amountA']) proposeForm.elements['amountA'].value = '1600000';
          if (proposeForm.elements['ccyB']) proposeForm.elements['ccyB'].value = 'INR';
          if (proposeForm.elements['amountB']) proposeForm.elements['amountB'].value = '100000000';
          if (proposeForm.elements['cparty']) proposeForm.elements['cparty'].value = 'BankA1MSP';
        } else if (currentOrg === 'banka1') {
          if (proposeForm.elements['ccyA']) proposeForm.elements['ccyA'].value = 'INR';
          if (proposeForm.elements['amountA']) proposeForm.elements['amountA'].value = '100000000';
          if (proposeForm.elements['ccyB']) proposeForm.elements['ccyB'].value = 'SGD';
          if (proposeForm.elements['amountB']) proposeForm.elements['amountB'].value = '1600000';
          if (proposeForm.elements['cparty']) proposeForm.elements['cparty'].value = 'BankB1MSP';
        }
      }
    }

    // If on new-trade.html and connected to a non-bank supervisory node, render helpful banner
    if (window.location.pathname.includes('new-trade.html')) {
      const form = document.querySelector('form[data-action="propose"]');
      if (form && currentOrg !== 'banka1' && currentOrg !== 'bankb1') {
        let banner = document.getElementById('node-role-warning');
        if (!banner) {
          banner = document.createElement('div');
          banner.id = 'node-role-warning';
          banner.className = 'mb-6 p-4 bg-amber-500/15 border border-amber-500/40 rounded-xl text-amber-950 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs';
          form.parentNode.insertBefore(banner, form);
        }
        const bankPort = currentOrg === 'regb' ? '3004' : '3003';
        const bankName = currentOrg === 'regb' ? 'Bank B1 (Singapore Desk :3004)' : 'Bank A1 (Mumbai Desk :3003)';
        banner.innerHTML = `
          <div class="flex items-start sm:items-center gap-3">
            <span class="material-symbols-outlined text-[24px] text-amber-600 mt-0.5 sm:mt-0">info</span>
            <div>
              <div class="font-bold text-sm text-amber-900">Connected to Supervisory Node: ${orgLabels[me.org] || me.org}</div>
              <p class="text-xs text-amber-800/90 mt-0.5">Central banks and auditors oversee reserves and rules; they do not trade commercial liquidity. Please switch to a commercial trading desk.</p>
            </div>
          </div>
          <a href="${window.location.protocol}//${window.location.hostname}:${bankPort}/new-trade.html" class="px-4 py-2 bg-[#12263F] hover:bg-primary text-white text-xs font-bold rounded-lg shadow-xs whitespace-nowrap transition-all flex items-center justify-center gap-1.5 active:scale-95">
            <span>Switch to ${bankName}</span>
            <span class="material-symbols-outlined text-[16px]">arrow_forward</span>
          </a>
        `;
      }
    }

  } catch (err) {
    console.error('Session init failed:', err);
  }
}

// --- DATA REFRESHERS ---

// 1. Accounts list with live credit/debit pulse micro-animations
async function refreshAccounts() {
  const container = document.querySelector('[data-list="accounts"]');
  if (!container) return;

  const tbody = container.querySelector('tbody') || container;
  const template = container.querySelector('template');
  if (!template) return;

  try {
    const accounts = await apiFetch('/accounts');
    const rows = tbody.querySelectorAll('tr:not(template), div:not(template):not([data-empty])');
    rows.forEach(r => r.remove());

    accounts.forEach(acc => {
      const key = `${acc.bank}~${acc.ccy}`;
      const prev = prevBalances.get(key);

      const clone = template.content.cloneNode(true);
      const root = clone.querySelector('tr') || clone.querySelector('div');
      if (!root) return;

      const bankEl = root.querySelector('[data-bind="account-bank"]');
      if (bankEl) bankEl.textContent = acc.bank;

      const ccyEl = root.querySelector('[data-bind="account-ccy"]') || root.querySelector('[data-bind="ccy"]');
      if (ccyEl) ccyEl.textContent = acc.ccy;

      const availEl = root.querySelector('[data-bind="account-available"]') || root.querySelector('[data-bind="available"]');
      if (availEl) {
        availEl.textContent = formatMinor(acc.available, acc.ccy);
        if (prev !== undefined) {
          if (BigInt(acc.available) > BigInt(prev.available)) {
            availEl.classList.remove('animate-balance-credit', 'animate-balance-debit');
            void availEl.offsetWidth; // trigger reflow
            availEl.classList.add('animate-balance-credit');
          } else if (BigInt(acc.available) < BigInt(prev.available)) {
            availEl.classList.remove('animate-balance-credit', 'animate-balance-debit');
            void availEl.offsetWidth;
            availEl.classList.add('animate-balance-debit');
          }
        }
      }

      const heldEl = root.querySelector('[data-bind="account-held"]') || root.querySelector('[data-bind="held"]');
      if (heldEl) {
        heldEl.textContent = formatMinor(acc.held, acc.ccy);
        if (prev !== undefined && BigInt(acc.held) !== BigInt(prev.held)) {
          heldEl.classList.remove('animate-balance-debit');
          void heldEl.offsetWidth;
          heldEl.classList.add('animate-balance-debit');
        }
      }

      const totalEl = root.querySelector('[data-bind="account-total"]') || root.querySelector('[data-bind="balance"]');
      if (totalEl) totalEl.textContent = formatMinor(acc.balance, acc.ccy);

      const statusEl = root.querySelector('[data-bind="account-status"]') || root.querySelector('[data-bind="status"]');
      if (statusEl) {
        if (acc.status === 'FROZEN') {
          statusEl.textContent = 'FROZEN';
          statusEl.className = 'px-2.5 py-0.5 rounded font-mono font-bold text-xs bg-rose-100 text-rose-900 border border-rose-400';
        } else {
          statusEl.textContent = 'ACTIVE';
          statusEl.className = 'px-2.5 py-0.5 rounded font-mono font-bold text-xs bg-emerald-100 text-emerald-900 border border-emerald-400';
        }
      }

      prevBalances.set(key, { available: acc.available, held: acc.held, balance: acc.balance });
      tbody.appendChild(root);
    });
  } catch (err) {
    console.debug('Error refreshing accounts:', err.message);
  }
}

// 2. Trades list with rich status badges and twin-lane elements
let currentTradesFilter = 'all';

async function refreshTrades() {
  const container = document.querySelector('[data-list="trades"]');
  if (!container) return;

  const tbody = container.querySelector('tbody') || container;
  const template = container.querySelector('template');
  if (!template) return;

  try {
    const trades = await apiFetch('/trades');

    // Sort newest-first by creation timestamp and ULID
    const sorted = [...(trades || [])].sort((a, b) => {
      const tsA = Number(a.trade?.createdAt || 0);
      const tsB = Number(b.trade?.createdAt || 0);
      if (tsB !== tsA) return tsB - tsA;
      return (b.trade?.tradeId || '').localeCompare(a.trade?.tradeId || '');
    });

    // Update active count pill in header
    const countEl = document.querySelector('[data-bind="open-trades-count"]') || document.querySelector('h1 + span');
    if (countEl) {
      const activeCount = sorted.filter(x => x.trade?.status === 'PROPOSED' || x.trade?.status === 'ACCEPTED').length;
      countEl.textContent = `${activeCount} pending commit • ${sorted.length} total`;
    }

    // Filter trades based on active filter button
    const filtered = sorted.filter(item => {
      const s = String(item.trade?.status || '').toUpperCase();
      if (currentTradesFilter === 'pending') return s === 'PROPOSED' || s === 'ACCEPTED';
      if (currentTradesFilter === 'settled') return s === 'SETTLED';
      return true; // 'all'
    });

    // Remove only previous rendered trade rows (keep template)
    Array.from(tbody.children).forEach(child => {
      if (child.tagName !== 'TEMPLATE') child.remove();
    });

    if (filtered.length === 0) {
      const emptyDiv = document.createElement('div');
      emptyDiv.className = 'py-8 text-center text-outline text-sm italic font-medium';
      emptyDiv.textContent = currentTradesFilter === 'pending' ? 'No pending trades in corridor. Propose a new bilateral ticket to start.' : 'No trades found.';
      tbody.appendChild(emptyDiv);
      return;
    }

    filtered.forEach(item => {
      const t = item.trade;
      const legA = item.legA || {};
      const legB = item.legB || {};
      const settle = item.settle || {};

      const clone = template.content.cloneNode(true);
      const root = clone.querySelector('tr') || clone.querySelector('div');
      if (!root) return;

      // Trade ID link
      const idEl = root.querySelector('[data-bind="trade-id"]');
      if (idEl) {
        idEl.textContent = t.tradeId;
        idEl.href = `/trade.html?id=${encodeURIComponent(t.tradeId)}`;
      }

      // Status Badge
      const statusEl = root.querySelector('[data-bind="status"]') || root.querySelector('[data-bind="trade-status"]');
      renderStatusBadge(statusEl, t.status);

      // In transit badge
      const inTransitEl = root.querySelector('[data-bind="in-transit"]') || root.querySelector('[data-bind="trade-in-transit"]');
      if (inTransitEl) {
        const isInTransit = settle.status === 'SETTLED' && (legA.creditStatus === 'NONE' || legB.creditStatus === 'NONE');
        if (isInTransit) {
          inTransitEl.classList.remove('hidden');
          inTransitEl.className = 'inline-flex items-center gap-1 font-mono font-bold text-xs px-3 py-1 rounded-full bg-amber-100 text-amber-950 border-2 border-amber-500 shadow-xs animate-pulse';
          inTransitEl.innerHTML = '<span class="material-symbols-outlined text-[15px]">sync</span> IN TRANSIT';
        } else {
          inTransitEl.classList.add('hidden');
        }
      }

      // Parties & Corridor
      const partiesEl = root.querySelector('[data-bind="trade-parties"]');
      if (partiesEl) partiesEl.textContent = `${t.proposer} → ${t.cparty}`;

      const proposerEl = root.querySelector('[data-bind="proposer"]');
      if (proposerEl) proposerEl.textContent = t.proposer;

      const cpartyEl = root.querySelector('[data-bind="cparty"]');
      if (cpartyEl) cpartyEl.textContent = t.cparty;

      const rateEl = root.querySelector('[data-bind="rate"]');
      if (rateEl) rateEl.textContent = `Rate: ${t.fxRate || '-'}`;

      const corridorEl = root.querySelector('[data-bind="trade-corridor"]');
      if (corridorEl) corridorEl.textContent = `${t.ccyA}/${t.ccyB}`;

      // Currency A & B labels
      const ccyAEl = root.querySelector('[data-bind="ccy-a"]');
      if (ccyAEl) ccyAEl.textContent = t.ccyA;

      const ccyBEl = root.querySelector('[data-bind="ccy-b"]');
      if (ccyBEl) ccyBEl.textContent = t.ccyB;

      // Amounts
      const amountsEl = root.querySelector('[data-bind="trade-amounts"]');
      if (amountsEl) {
        amountsEl.textContent = `${formatMinor(t.amountA, t.ccyA)} / ${formatMinor(t.amountB, t.ccyB)}`;
      }

      const amountAEl = root.querySelector('[data-bind="amount-a"]');
      if (amountAEl) amountAEl.textContent = formatMinor(t.amountA, t.ccyA);

      const amountBEl = root.querySelector('[data-bind="amount-b"]');
      if (amountBEl) amountBEl.textContent = formatMinor(t.amountB, t.ccyB);

      // Leg status chips
      const legAStatusEl = root.querySelector('[data-bind="leg-a-status"]');
      if (legAStatusEl) legAStatusEl.textContent = `${legA.holdStatus || 'NONE'}/${legA.creditStatus || 'NONE'}`;

      const legBStatusEl = root.querySelector('[data-bind="leg-b-status"]');
      if (legBStatusEl) legBStatusEl.textContent = `${legB.holdStatus || 'NONE'}/${legB.creditStatus || 'NONE'}`;

      const legsEl = root.querySelector('[data-bind="trade-legs"]');
      if (legsEl) {
        legsEl.textContent = `A: ${legA.holdStatus || '-'}/${legA.creditStatus || '-'} | B: ${legB.holdStatus || '-'}/${legB.creditStatus || '-'}`;
      }

      // Action Link
      const actionLinkEl = root.querySelector('[data-bind="trade-action-link"]');
      if (actionLinkEl) actionLinkEl.href = `/trade.html?id=${encodeURIComponent(t.tradeId)}`;

      // Countdown
      const cdEl = root.querySelector('[data-bind="countdown"]') || root.querySelector('[data-bind="trade-countdown"]');
      if (cdEl) {
        const cd = getCountdown(t.cutoffAt || t.acceptBy);
        cdEl.textContent = cd.text;
        if (cd.isExpired) {
          cdEl.classList.add('text-rose-600', 'font-bold');
        } else {
          cdEl.classList.remove('text-rose-600', 'font-bold');
        }
      }

      tbody.appendChild(root);
    });
  } catch (err) {
    console.debug('Error refreshing trades:', err.message);
  }
}

// 3. Refusals list with prominent formatting
async function refreshRefusals() {
  const container = document.querySelector('[data-list="refusals"]');
  if (!container) return;

  const tbody = container.querySelector('tbody') || container;
  const template = container.querySelector('template');
  if (!template) return;

  try {
    const refusals = await apiFetch('/refusals');
    const rows = tbody.querySelectorAll('tr:not(template), div:not(template):not([data-empty])');
    rows.forEach(r => r.remove());

    refusals.slice().reverse().forEach(ref => {
      const clone = template.content.cloneNode(true);
      const root = clone.querySelector('tr') || clone.querySelector('div');
      if (!root) return;

      const tsEl = root.querySelector('[data-bind="refusal-ts"]') || root.querySelector('[data-bind="ts"]');
      if (tsEl) tsEl.textContent = formatTimestamp(ref.timestamp);

      const codeEl = root.querySelector('[data-bind="refusal-code"]') || root.querySelector('[data-bind="reasonCode"]');
      if (codeEl) codeEl.textContent = ref.reasonCode;

      const jurEl = root.querySelector('[data-bind="refusal-jur"]') || root.querySelector('[data-bind="jurisdiction"]');
      if (jurEl) jurEl.textContent = ref.jurisdiction;

      const verEl = root.querySelector('[data-bind="refusal-version"]') || root.querySelector('[data-bind="ruleVersion"]');
      if (verEl) verEl.textContent = `v${ref.ruleVersion}`;

      const mspEl = root.querySelector('[data-bind="refusal-msp"]');
      if (mspEl) mspEl.textContent = ref.invokerMsp;

      const tradeEl = root.querySelector('[data-bind="refusal-trade"]') || root.querySelector('[data-bind="tradeId"]');
      if (tradeEl) tradeEl.textContent = ref.tradeId || '-';

      tbody.appendChild(root);
    });
  } catch (err) {
    console.debug('Error refreshing refusals:', err.message);
  }
}

// 4. Regulator Reserve, Supply & Rules
async function refreshRegulator() {
  const regSection = document.querySelector('[data-bind="reserve"]') || document.querySelector('[data-bind="rules"]');
  if (!regSection) return;

  try {
    const [res, sup, rules] = await Promise.all([
      apiFetch(`/reserve/${currentCcy}`).catch(() => null),
      apiFetch(`/supply/${currentCcy}`).catch(() => null),
      apiFetch(`/rules/${currentJur}`).catch(() => null),
    ]);

    if (res) {
      const reserveEl = document.querySelector('[data-bind="reserve"]');
      if (reserveEl) reserveEl.textContent = formatMinor(res.rtgsBalance, currentCcy);
    }

    if (sup) {
      const supplyEl = document.querySelector('[data-bind="supply"]');
      if (supplyEl) supplyEl.textContent = formatMinor(sup.total, currentCcy);
    }

    if (res && sup) {
      const biRes = BigInt(res.rtgsBalance || '0');
      const biSup = BigInt(sup.total || '0');
      const biHeadroom = biRes - biSup;
      const headroomEl = document.querySelector('[data-bind="headroom"]');
      if (headroomEl) headroomEl.textContent = formatMinor(biHeadroom.toString(), currentCcy);

      const barEl = document.querySelector('[data-bind="reserve-bar"]');
      if (barEl && biRes > 0n) {
        const pct = Number((biSup * 100n) / biRes);
        barEl.style.width = `${Math.min(100, Math.max(0, pct))}%`;
      }
    }

    if (rules) {
      const form = document.querySelector('form[data-action="rules"]');
      if (form && !form.contains(document.activeElement)) {
        if (form.elements['opStartMin']) form.elements['opStartMin'].value = rules.opStartMin;
        if (form.elements['opEndMin']) form.elements['opEndMin'].value = rules.opEndMin;
        if (form.elements['utcOffsetMin']) form.elements['utcOffsetMin'].value = rules.utcOffsetMin;
        if (form.elements['maxTxAmount']) form.elements['maxTxAmount'].value = rules.maxTxAmount;
        if (form.elements['maxDailyMint']) form.elements['maxDailyMint'].value = rules.maxDailyMint;
        if (form.elements['halted']) form.elements['halted'].checked = !!rules.halted;
      }
      const verEl = document.querySelector('[data-bind="rules-version"]');
      if (verEl) verEl.textContent = rules.version || '1';
    }
  } catch (err) {
    console.debug('Error refreshing regulator stats:', err.message);
  }
}

// 5. Single Trade View & History (trade.html & auditor.html)
async function refreshTradeDetail() {
  const container = document.querySelector('[data-bind="trade-id"]') || document.querySelector('[data-bind="trade-reconstruction"]');
  if (!container) return;

  let currentId = tradeIdFromUrl || document.querySelector('input[name="tradeId"]')?.value;
  if (!currentId) {
    try {
      const list = await apiFetch('/trades');
      if (Array.isArray(list) && list.length > 0) {
        // Pick newest active trade, or newest trade overall
        const sorted = [...list].sort((a, b) => {
          const tsA = Number(a.trade?.createdAt || 0);
          const tsB = Number(b.trade?.createdAt || 0);
          if (tsB !== tsA) return tsB - tsA;
          return (b.trade?.tradeId || '').localeCompare(a.trade?.tradeId || '');
        });
        const active = sorted.find(x => x.trade?.status === 'PROPOSED' || x.trade?.status === 'ACCEPTED');
        const latest = active || sorted[0];
        if (latest?.trade?.tradeId) {
          currentId = latest.trade.tradeId;
          const searchInput = document.querySelector('input[name="tradeId"]');
          if (searchInput && !searchInput.value) searchInput.value = currentId;
        }
      }
    } catch {
      // ignore
    }
  }
  if (!currentId) return;

  try {
    const item = await apiFetch(`/trades/${encodeURIComponent(currentId)}`);
    if (!item || !item.trade) return;

    const t = item.trade;
    const legA = item.legA || {};
    const legB = item.legB || {};

    // Header & metadata bindings
    document.querySelectorAll('[data-bind="trade-id"]').forEach(el => el.textContent = t.tradeId);
    document.querySelectorAll('[data-bind="trade-status"]').forEach(el => renderStatusBadge(el, t.status));

    document.querySelectorAll('[data-bind="trade-proposer"]').forEach(el => el.textContent = t.proposer);
    document.querySelectorAll('[data-bind="trade-cparty"]').forEach(el => el.textContent = t.cparty);
    document.querySelectorAll('[data-bind="trade-ccy-a"]').forEach(el => el.textContent = t.ccyA);
    document.querySelectorAll('[data-bind="trade-ccy-b"]').forEach(el => el.textContent = t.ccyB);
    document.querySelectorAll('[data-bind="trade-amount-a"]').forEach(el => el.textContent = formatMinor(t.amountA, t.ccyA));
    document.querySelectorAll('[data-bind="trade-amount-b"]').forEach(el => el.textContent = formatMinor(t.amountB, t.ccyB));
    document.querySelectorAll('[data-bind="trade-fx-rate"]').forEach(el => el.textContent = t.fxRate || '-');

    document.querySelectorAll('[data-bind="trade-accept-by"]').forEach(el => el.textContent = formatTimestamp(t.acceptBy));
    document.querySelectorAll('[data-bind="trade-cutoff"]').forEach(el => el.textContent = formatTimestamp(t.cutoffAt));

    // Leg chips
    document.querySelectorAll('[data-bind="leg-a-hold"]').forEach(el => el.textContent = legA.holdStatus || 'NONE');
    document.querySelectorAll('[data-bind="leg-a-credit"]').forEach(el => el.textContent = legA.creditStatus || 'NONE');
    document.querySelectorAll('[data-bind="leg-b-hold"]').forEach(el => el.textContent = legB.holdStatus || 'NONE');
    document.querySelectorAll('[data-bind="leg-b-credit"]').forEach(el => el.textContent = legB.creditStatus || 'NONE');

    // Fetch and render Trade History Trail
    const historyList = document.querySelector('[data-list="history"]');
    if (historyList) {
      const history = await apiFetch(`/trades/${encodeURIComponent(currentId)}/history`);
      const tbody = historyList.querySelector('tbody') || historyList;
      const template = historyList.querySelector('template');
      if (tbody && template) {
        tbody.querySelectorAll('tr:not(template)').forEach(r => r.remove());
        (history || []).forEach(h => {
          const clone = template.content.cloneNode(true);
          const tr = clone.querySelector('tr');
          if (!tr) return;

          const tsEl = tr.querySelector('[data-bind="history-ts"]');
          if (tsEl) tsEl.textContent = formatTimestamp(h.timestamp?.seconds || h.timestamp);

          const keyEl = tr.querySelector('[data-bind="history-key"]');
          if (keyEl) keyEl.textContent = h.key || 'MUTATION';

          const txEl = tr.querySelector('[data-bind="history-tx"]');
          if (txEl) txEl.textContent = (h.txId || '').substring(0, 24);

          const valEl = tr.querySelector('[data-bind="history-val"]');
          if (valEl) {
            valEl.textContent = typeof h.value === 'object' ? JSON.stringify(h.value) : String(h.value || '');
          }

          tbody.appendChild(tr);
        });
      }
    }
  } catch (err) {
    console.debug('Error loading trade details:', err.message);
  }
}

// Master refresh
async function refreshAllData() {
  await Promise.all([
    refreshAccounts(),
    refreshTrades(),
    refreshRefusals(),
    refreshRegulator(),
    refreshTradeDetail(),
  ]);
}

// --- FORM AND ACTION HANDLERS ---
function initActions() {
  // Propose form submit
  document.addEventListener('submit', async (e) => {
    const form = e.target.closest('form');
    if (!form) return;

    const action = form.getAttribute('data-action');
    if (!action) return;

    e.preventDefault();

    if (action === 'propose') {
      if (currentOrg !== 'banka1' && currentOrg !== 'bankb1') {
        const bankPort = currentOrg === 'regb' ? '3004' : '3003';
        const bankName = currentOrg === 'regb' ? 'Bank B1 (:3004)' : 'Bank A1 (:3003)';
        showToast(`Cannot propose from ${currentOrg}. Please switch to ${bankName} to execute trades.`, 'refused');
        return;
      }

      const fd = new FormData(form);
      const payload = {
        ccyA: fd.get('ccyA'),
        amountA: fd.get('amountA'),
        ccyB: fd.get('ccyB'),
        amountB: fd.get('amountB'),
        cparty: fd.get('cparty'),
        acceptBySec: fd.get('acceptBySec') || '600',
        cutoffSec: fd.get('cutoffSec') || '1200',
        fxRate: fd.get('fxRate') || '',
        reference: fd.get('reference') || '',
      };

      try {
        const resp = await apiFetch('/trades', {
          method: 'POST',
          body: payload,
        });

        // Show share box with trade details
        const shareBox = document.querySelector('[data-bind="share-box"]');
        if (shareBox && resp.details) {
          shareBox.classList.remove('hidden');
          const jsonArea = shareBox.querySelector('textarea') || shareBox.querySelector('pre') || shareBox.querySelector('[data-bind="share-json"]');
          if (jsonArea) {
            const pretty = JSON.stringify(resp.details, null, 2);
            if (jsonArea.tagName === 'TEXTAREA') jsonArea.value = pretty;
            else jsonArea.textContent = pretty;
          }
          const idEl = shareBox.querySelector('[data-bind="share-trade-id"]');
          if (idEl) idEl.textContent = resp.tradeId;

          const linkEl = shareBox.querySelector('a[href*="/trade.html"]');
          if (linkEl && resp.tradeId) {
            const port = payload.cparty === 'BankB1MSP' ? '3004' : '3003';
            linkEl.href = `${window.location.protocol}//${window.location.hostname}:${port}/trade.html?id=${encodeURIComponent(resp.tradeId)}`;
            linkEl.innerHTML = `<span class="material-symbols-outlined text-[16px]">open_in_new</span><span>Open ${payload.cparty === 'BankB1MSP' ? 'Bank B1 (:3004)' : 'Bank A1 (:3003)'} to Accept &rarr;</span>`;
          }

          // Smooth scroll to share box
          shareBox.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }

        refreshAllData();
      } catch (err) {
        console.error('Propose error:', err);
      }
    }

    if (action === 'accept') {
      if (currentOrg !== 'banka1' && currentOrg !== 'bankb1') {
        const bankPort = currentOrg === 'rega' ? '3003' : '3004';
        const bankName = currentOrg === 'rega' ? 'Bank A1 (:3003)' : 'Bank B1 (:3004)';
        showToast(`Cannot accept from ${currentOrg}. Please switch to ${bankName} to accept trades.`, 'refused');
        return;
      }

      const fd = new FormData(form);
      const detailsRaw = fd.get('details');
      let details;
      try {
        details = JSON.parse(detailsRaw);
      } catch {
        showToast('Invalid JSON in bilateral details textarea', 'error');
        return;
      }

      const tradeId = details.tradeId || tradeIdFromUrl;
      if (!tradeId) {
        showToast('Trade ID missing in accepted details', 'error');
        return;
      }

      try {
        await apiFetch(`/trades/${encodeURIComponent(tradeId)}/accept`, {
          method: 'POST',
          body: details,
        });
        refreshAllData();
      } catch (err) {
        console.error('Accept error:', err);
      }
    }

    if (action === 'rules') {
      const fd = new FormData(form);
      const payload = {
        opStartMin: Number(fd.get('opStartMin')),
        opEndMin: Number(fd.get('opEndMin')),
        utcOffsetMin: Number(fd.get('utcOffsetMin')),
        maxTxAmount: fd.get('maxTxAmount'),
        maxDailyMint: fd.get('maxDailyMint'),
        halted: fd.get('halted') === 'on' || fd.get('halted') === 'true',
      };

      try {
        await apiFetch(`/regulator/rules/${currentJur}`, {
          method: 'POST',
          body: payload,
        });
        refreshAllData();
      } catch (err) {
        console.error('Rules error:', err);
      }
    }

    if (action === 'attest') {
      const fd = new FormData(form);
      const payload = {
        ccy: fd.get('ccy'),
        balance: fd.get('balance'),
        statementRef: fd.get('statementRef'),
      };

      try {
        await apiFetch('/regulator/reserve', {
          method: 'POST',
          body: payload,
        });
        form.reset();
        refreshAllData();
      } catch (err) {
        console.error('Attest error:', err);
      }
    }

    if (action === 'mint') {
      const fd = new FormData(form);
      const payload = {
        ccy: fd.get('ccy'),
        bank: fd.get('bank'),
        amount: fd.get('amount'),
        rtgsRef: fd.get('rtgsRef'),
      };

      try {
        await apiFetch('/regulator/mint', {
          method: 'POST',
          body: payload,
        });
        form.reset();
        refreshAllData();
      } catch (err) {
        console.error('Mint error:', err);
      }
    }

    if (action === 'freeze') {
      const fd = new FormData(form);
      const payload = {
        ccy: fd.get('ccy'),
        bank: fd.get('bank'),
        frozen: fd.get('frozen') === 'true',
      };

      try {
        await apiFetch('/regulator/freeze', {
          method: 'POST',
          body: payload,
        });
        refreshAllData();
      } catch (err) {
        console.error('Freeze error:', err);
      }
    }

    if (action === 'search-trade') {
      const fd = new FormData(form);
      const tid = fd.get('tradeId');
      if (tid) {
        tradeIdFromUrl = tid;
        refreshTradeDetail();
      }
    }
  });

  // Button clicks
  document.addEventListener('click', async (e) => {
    const btn = e.target.closest('button[data-action]');
    if (!btn) return;

    const rawTradeId = tradeIdFromUrl || btn.getAttribute('data-trade-id') || document.querySelector('[data-bind="trade-id"]')?.textContent;
    const match = (rawTradeId || '').match(/T-[0-9A-Z]+/);
    const tradeId = match ? match[0] : (rawTradeId || '').trim();

    if (action === 'copy-share') {
      const jsonArea = document.querySelector('[data-bind="share-box"] textarea') || document.querySelector('[data-bind="share-box"] pre') || document.querySelector('[data-bind="share-json"]');
      const text = jsonArea?.value || jsonArea?.textContent;
      if (text) {
        navigator.clipboard.writeText(text).then(() => {
          showToast('Copied bilateral details JSON to clipboard!', 'ok');
          const origHtml = btn.innerHTML;
          btn.innerHTML = '<span class="material-symbols-outlined text-[16px]">done</span><span>✓ Copied!</span>';
          setTimeout(() => { btn.innerHTML = origHtml; }, 2500);
        });
      }
      return;
    }

    if (action === 'paste-clipboard') {
      try {
        const text = await navigator.clipboard.readText();
        const textarea = document.querySelector('textarea[name="details"]');
        if (textarea && text) {
          try {
            const parsed = JSON.parse(text);
            textarea.value = JSON.stringify(parsed, null, 2);
            showToast('Pasted and formatted bilateral trade details!', 'ok');
          } catch {
            textarea.value = text;
            showToast('Pasted text from clipboard', 'ok');
          }
        }
      } catch (err) {
        showToast('Clipboard access unavailable. Please use Ctrl+V.', 'refused');
      }
      return;
    }

    if (!tradeId) return;

    try {
      if (action === 'settle') {
        await apiFetch(`/trades/${encodeURIComponent(tradeId)}/settle`, { method: 'POST' });
      } else if (action === 'cancel') {
        await apiFetch(`/trades/${encodeURIComponent(tradeId)}/cancel`, { method: 'POST' });
      } else if (action === 'expire') {
        await apiFetch(`/trades/${encodeURIComponent(tradeId)}/expire`, { method: 'POST' });
      } else if (action === 'debit-a') {
        await apiFetch(`/trades/${encodeURIComponent(tradeId)}/legs/A/debit`, { method: 'POST' });
      } else if (action === 'debit-b') {
        await apiFetch(`/trades/${encodeURIComponent(tradeId)}/legs/B/debit`, { method: 'POST' });
      } else if (action === 'credit-a') {
        await apiFetch(`/trades/${encodeURIComponent(tradeId)}/legs/A/credit`, { method: 'POST' });
      } else if (action === 'credit-b') {
        await apiFetch(`/trades/${encodeURIComponent(tradeId)}/legs/B/credit`, { method: 'POST' });
      } else if (action === 'return-a') {
        await apiFetch(`/trades/${encodeURIComponent(tradeId)}/legs/A/return`, { method: 'POST' });
      } else if (action === 'return-b') {
        await apiFetch(`/trades/${encodeURIComponent(tradeId)}/legs/B/return`, { method: 'POST' });
      }
      refreshAllData();
    } catch (err) {
      console.error(`Action ${action} error:`, err);
    }
  });

  // Filter pills on Desk
  document.querySelectorAll('[data-filter]').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-filter]').forEach(b => {
        b.className = 'px-3 py-1 font-label-md text-label-md text-on-surface-variant hover:text-primary transition-colors';
      });
      btn.className = 'px-3 py-1 font-label-md text-label-md bg-white text-primary rounded-[4px] border border-[#D3DBD9] shadow-xs font-bold';
      currentTradesFilter = btn.getAttribute('data-filter') || 'all';
      refreshTrades();
    });
  });
}

// --- POLLING LOOP (Every 3 seconds, pauses when a form field is focused) ---
function startPolling() {
  setInterval(() => {
    const active = document.activeElement;
    const isFormFocused = active && ['INPUT', 'TEXTAREA', 'SELECT'].includes(active.tagName);
    if (!isFormFocused) {
      refreshAllData();
    }
  }, 3000);
}

// --- APP ENTRY POINT ---
document.addEventListener('DOMContentLoaded', async () => {
  await initSession();
  initActions();
  await refreshAllData();
  startPolling();
});
