const fs = require('fs');
const path = require('path');

const srcPath = path.resolve('ui-stitch/trade_t_1042_atomicbridge/code.html');
let html = fs.readFileSync(srcPath, 'utf8');

// 1. Replace Tailwind CDN with local vendor
html = html.replace('https://cdn.tailwindcss.com', '/vendor/tailwind.js');

// 2. Add app.js and toast before </body>
html = html.replace('</body>', '  <!-- Toast Notification Container -->\n  <div data-toast class="fixed bottom-6 right-6 z-50 hidden max-w-md p-4 rounded-lg shadow-xl text-white font-medium transition-all"></div>\n  <script type="module" src="/app.js"></script>\n</body>');

// 3. Update Header Nav links
const oldNav = `<nav class="flex items-center gap-space-lg h-16" data-active-classes="text-on-primary border-b-2 border-secondary-fixed"><a class="font-label-md text-label-md text-on-primary-container hover:text-on-primary transition-colors h-16 flex items-center" data-path="desk" href="#">Desk</a><a aria-current="page" class="font-label-md transition-colors h-16 flex items-center text-on-primary border-b-2 border-secondary-fixed" data-path="trades" href="#">Trades</a><a class="font-label-md text-label-md text-on-primary-container hover:text-on-primary transition-colors h-16 flex items-center" data-path="approvals" href="#">Approvals</a><a class="font-label-md text-label-md text-on-primary-container hover:text-on-primary transition-colors h-16 flex items-center" data-path="accounts" href="#">Accounts</a><a class="font-label-md text-label-md text-on-primary-container hover:text-on-primary transition-colors h-16 flex items-center" data-path="issuance" href="#">Issuance</a></nav>`;

const newNav = `<nav class="flex items-center gap-space-xs">
  <a class="font-label-md text-label-md text-on-primary-container hover:text-on-primary px-space-md py-1.5 rounded transition-colors" href="/">Desk</a>
  <a class="font-label-md text-label-md text-on-primary-container hover:text-on-primary px-space-md py-1.5 rounded transition-colors" href="/new-trade.html">+ New Propose</a>
  <a aria-current="page" class="px-space-md py-1.5 rounded transition-colors bg-primary text-on-primary font-label-md" href="/trade.html">Trade Detail</a>
  <a class="font-label-md text-label-md text-on-primary-container hover:text-on-primary px-space-md py-1.5 rounded transition-colors" href="/regulator.html">Regulator</a>
  <a class="font-label-md text-label-md text-on-primary-container hover:text-on-primary px-space-md py-1.5 rounded transition-colors" href="/auditor.html">Auditor</a>
</nav>`;

html = html.replace(oldNav, newNav);

// 4. Update Header Org & Identity switcher
const oldHeaderRight = html.substring(html.indexOf('<div class="flex items-center gap-space-md">'), html.indexOf('</div></div></header>') + 6);

const newHeaderRight = `<div class="flex items-center gap-space-md">
  <div class="flex items-center gap-space-xs px-space-sm py-1 rounded bg-primary border border-on-primary-fixed-variant">
    <span class="w-2 h-2 rounded-full bg-secondary-fixed animate-pulse"></span>
    <span class="font-label-sm text-label-sm text-on-primary font-semibold" data-bind="org-name">Bank A1</span>
    <span class="font-label-sm text-label-sm text-outline-variant" data-bind="msp">BankA1MSP</span>
  </div>
  <div class="h-6 w-px bg-on-primary-fixed-variant"></div>
  <div class="flex items-center gap-space-sm">
    <div class="text-right">
      <div class="font-label-sm text-[10px] text-on-primary-container uppercase font-semibold">Active Operator</div>
      <select data-role="identity" class="bg-primary text-on-primary text-xs rounded border border-outline/30 px-2 py-0.5 focus:outline-none focus:ring-1 focus:ring-secondary-fixed cursor-pointer"></select>
    </div>
    <div class="w-8 h-8 rounded-full bg-primary flex items-center justify-center">
      <span class="material-symbols-outlined text-on-primary text-[18px]">person</span>
    </div>
  </div>
</div>`;

html = html.replace(oldHeaderRight, newHeaderRight);

// 5. Update Trade Context Header (Trade ID, Status, Amounts, Countdowns)
const oldTradeHead = html.substring(
  html.indexOf('<!-- Trade Header & Context Block -->'),
  html.indexOf('<!-- Signature Large Twin-Lane Settlement Rail Panel -->')
);

const newTradeHead = `<!-- Trade Header & Context Block -->
<div class="bg-surface-container-lowest rounded-[14px] p-space-lg border border-[#D3DBD9] space-y-space-md shadow-sm">
  <div class="flex flex-wrap items-center justify-between gap-space-md">
    <div class="flex items-center gap-space-md">
      <div aria-hidden="true" class="relative flex items-center w-9 h-6 select-none">
        <span class="w-6 h-6 rounded-full bg-[#D9922B] opacity-95 inline-block"></span>
        <span class="w-6 h-6 rounded-full bg-[#167C8B] opacity-95 -ml-3 inline-block"></span>
      </div>
      <div class="flex items-center gap-space-sm">
        <span class="font-headline-md text-headline-md text-primary font-bold tracking-tight" data-bind="trade-id">T-1042</span>
        <span data-bind="status" class="font-label-md text-xs px-2 py-0.5 rounded bg-surface-container text-primary font-bold uppercase">PROPOSED</span>
        <span data-bind="in-transit" class="hidden font-label-md text-xs px-2 py-0.5 rounded bg-cyan-100 text-cyan-900 font-bold uppercase">IN TRANSIT</span>
      </div>
    </div>
    <!-- Countdowns -->
    <div class="flex items-center gap-space-sm">
      <div class="flex items-center gap-space-xs px-space-md py-1.5 rounded-[6px] bg-surface-container-low border border-[#D3DBD9]">
        <span class="font-label-sm text-label-sm text-[#7C8A96]">Acceptance:</span>
        <span data-bind="accept-countdown" class="font-amount-sm text-amount-sm text-primary font-medium tabular-nums">--</span>
      </div>
      <div class="flex items-center gap-space-xs px-space-md py-1.5 rounded-[6px] bg-surface-container-low border border-[#D3DBD9]">
        <span class="font-label-sm text-label-sm text-[#7C8A96]">Cutoff:</span>
        <span data-bind="cutoff-countdown" class="font-amount-sm text-amount-sm text-primary font-medium tabular-nums">--</span>
      </div>
    </div>
  </div>

  <div class="space-y-space-xs pt-space-xs border-t border-[#D3DBD9]">
    <div class="flex justify-between items-center flex-wrap gap-2">
      <h1 class="font-headline-md text-primary tracking-tight">
        <span data-bind="proposer" class="font-bold">Bank A1</span> sells <span data-bind="ccy-a">INR</span> to <span data-bind="cparty" class="font-bold">Bank B1</span> for <span data-bind="ccy-b">SGD</span>
      </h1>
      <span class="font-amount-sm text-outline tabular-nums">Agreed Rate: <strong data-bind="fxRate" class="text-primary font-semibold">0.016</strong></span>
    </div>

    <!-- Dual Leg Summary Card -->
    <div class="grid grid-cols-1 md:grid-cols-2 gap-4 mt-2">
      <div class="p-3 bg-[#F8FAF9] rounded border border-[#D3DBD9] flex justify-between items-center">
        <div>
          <div class="text-xs text-[#8A5A0B] font-bold uppercase">Leg A (<span data-bind="ccy-a">INR</span>)</div>
          <div class="font-amount-md font-bold text-[#8A5A0B] tabular-nums" data-bind="amount-a">₹ 100,000,000.00</div>
        </div>
        <div class="text-right text-xs">
          <div>Hold: <span data-bind="leg-a-hold" class="font-bold">HELD</span></div>
          <div>Credit: <span data-bind="leg-a-credit" class="font-bold">NONE</span></div>
        </div>
      </div>
      <div class="p-3 bg-[#F8FAF9] rounded border border-[#D3DBD9] flex justify-between items-center">
        <div>
          <div class="text-xs text-[#0F5560] font-bold uppercase">Leg B (<span data-bind="ccy-b">SGD</span>)</div>
          <div class="font-amount-md font-bold text-[#0F5560] tabular-nums" data-bind="amount-b">S$ 1,600,000.00</div>
        </div>
        <div class="text-right text-xs">
          <div>Hold: <span data-bind="leg-b-hold" class="font-bold">NONE</span></div>
          <div>Credit: <span data-bind="leg-b-credit" class="font-bold">NONE</span></div>
        </div>
      </div>
    </div>
  </div>
</div>
`;

html = html.replace(oldTradeHead, newTradeHead);

// 6. Insert Counterparty Acceptance and Manual Actions Container
const railPanelEnd = html.indexOf('<!-- Lower Two-Column Grid: Safety Determinism & Ledger Verification -->');
if (railPanelEnd === -1) throw new Error('Rail panel end not found');

const actionsBlock = `
<!-- Action Controls & Counterparty Acceptance -->
<div class="bg-surface-container-lowest rounded-[14px] p-space-lg border border-[#D3DBD9] space-y-space-md shadow-sm mb-6">
  <div class="flex items-center justify-between border-b border-[#D3DBD9] pb-3">
    <h3 class="font-headline-sm text-primary font-semibold">Trade Lifecycle Actions</h3>
    <span class="text-xs text-outline">Bilateral Protocol Operations</span>
  </div>

  <!-- Counterparty Accept Box -->
  <div data-bind="accept-panel" class="p-4 bg-emerald-50/70 rounded-[10px] border border-emerald-300 flex flex-col gap-3">
    <div class="flex items-center justify-between">
      <div class="flex items-center gap-2">
        <span class="material-symbols-outlined text-emerald-800 text-[18px]">handshake</span>
        <span class="font-label-md font-bold text-emerald-950">Counterparty Acceptance (Bank B1)</span>
      </div>
      <span class="text-xs text-emerald-800">Places matching hold on Leg B</span>
    </div>
    <p class="text-xs text-emerald-900">
      If you are the counterparty, paste the proposer's full TradeDetail JSON (including bilateral agreement salt) below to execute bilateral lock:
    </p>
    <textarea name="details" placeholder='Paste bilateral TradeDetail JSON (including salt)...' class="w-full h-24 p-2.5 font-mono text-xs bg-white border border-emerald-300 rounded-[6px] text-slate-900 focus:outline-none"></textarea>
    <div class="flex justify-end">
      <button type="button" data-action="accept" class="px-5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white font-label-md text-xs font-semibold rounded-[6px] transition-colors cursor-pointer shadow-xs">
        Accept Trade & Place Hold
      </button>
    </div>
  </div>

  <!-- Operational Action Buttons -->
  <div class="flex flex-wrap items-center gap-3 pt-2">
    <button type="button" data-action="settle" class="px-4 py-2 bg-primary hover:bg-primary-container text-white font-label-md text-xs font-semibold rounded-[6px] transition-colors cursor-pointer shadow-xs">
      Settle Trade (Both Regulators)
    </button>
    <button type="button" data-action="credit-a" class="px-3.5 py-2 bg-teal-50 border border-teal-300 text-teal-900 hover:bg-teal-100 font-label-md text-xs font-semibold rounded-[6px] transition-colors cursor-pointer">
      Credit Payee Leg A
    </button>
    <button type="button" data-action="credit-b" class="px-3.5 py-2 bg-teal-50 border border-teal-300 text-teal-900 hover:bg-teal-100 font-label-md text-xs font-semibold rounded-[6px] transition-colors cursor-pointer">
      Credit Payee Leg B
    </button>
    <button type="button" data-action="debit-a" class="px-3.5 py-2 bg-slate-50 border border-slate-300 text-slate-800 hover:bg-slate-100 font-label-md text-xs font-semibold rounded-[6px] transition-colors cursor-pointer">
      Debit Payer Leg A
    </button>
    <button type="button" data-action="debit-b" class="px-3.5 py-2 bg-slate-50 border border-slate-300 text-slate-800 hover:bg-slate-100 font-label-md text-xs font-semibold rounded-[6px] transition-colors cursor-pointer">
      Debit Payer Leg B
    </button>
    <button type="button" data-action="expire" class="px-3.5 py-2 bg-amber-50 border border-amber-300 text-amber-900 hover:bg-amber-100 font-label-md text-xs font-semibold rounded-[6px] transition-colors cursor-pointer">
      Expire Trade
    </button>
    <button type="button" data-action="cancel" class="px-3.5 py-2 bg-red-50 border border-red-300 text-red-900 hover:bg-red-100 font-label-md text-xs font-semibold rounded-[6px] transition-colors cursor-pointer">
      Cancel Proposal
    </button>
  </div>
</div>
`;

html = html.slice(0, railPanelEnd) + actionsBlock + html.slice(railPanelEnd);

// 7. Update Column 2 Ledger History with data-list="history" and template
const histStart = html.indexOf('<!-- Structured Sequence Timeline -->');
const histEnd = html.indexOf('</div>\n</div>\n<div class="mt-space-md pt-space-sm border-t border-[#D3DBD9]', histStart);
if (histStart === -1 || histEnd === -1) throw new Error('History section bounds not found');

const newHist = `
<!-- Dynamic Ledger History -->
<div data-list="history" class="space-y-0 divide-y divide-[#D3DBD9]">
  <div data-empty="history" class="py-6 text-center text-outline text-xs">
    No immutable ledger history records yet.
  </div>
  <template>
    <div class="flex gap-space-md py-3 first:pt-0">
      <div class="flex flex-col items-center">
        <div class="w-6 h-6 rounded-full bg-primary flex items-center justify-center font-label-sm text-[11px] text-on-primary">
          #
        </div>
      </div>
      <div class="space-y-1 flex-1 text-xs">
        <div class="flex justify-between items-center font-mono">
          <span data-bind="txId" class="font-bold text-primary">tx-xxxx</span>
          <span data-bind="ts" class="text-outline font-amount-sm tabular-nums">--</span>
        </div>
        <div class="text-outline font-mono text-[11px]" data-bind="key">KEY</div>
        <pre data-bind="value" class="bg-surface-container-low p-2 rounded text-[11px] font-mono text-slate-800 overflow-x-auto max-h-36"></pre>
      </div>
    </div>
  </template>
</div>
`;

html = html.slice(0, histStart) + newHist + html.slice(histEnd);

fs.writeFileSync(path.resolve('api/public/trade.html'), html, 'utf8');
console.log('Successfully generated api/public/trade.html');
