const fs = require('fs');
const path = require('path');

const srcPath = path.resolve('ui-stitch/trader_desk_atomicbridge/code.html');
let html = fs.readFileSync(srcPath, 'utf8');

// 1. Replace Tailwind CDN with local vendor
html = html.replace('https://cdn.tailwindcss.com', '/vendor/tailwind.js');

// 2. Add app.js before </body>
html = html.replace('</body>', '  <!-- Toast Notification Container -->\n  <div data-toast class="fixed bottom-6 right-6 z-50 hidden max-w-md p-4 rounded-lg shadow-xl text-white font-medium transition-all"></div>\n  <script type="module" src="/app.js"></script>\n</body>');

// 3. Update Header Nav links
const oldNav = `<nav class="flex items-center gap-space-xs" data-active-classes="bg-primary text-on-primary font-label-md"><a aria-current="page" class="px-space-md py-1.5 rounded transition-colors bg-primary text-on-primary font-label-md" data-path="desk" href="#">Desk</a><a class="font-label-md text-label-md text-on-primary-container hover:text-on-primary px-space-md py-1.5 rounded transition-colors" data-path="trades" href="#">Trades</a><a class="font-label-md text-label-md text-on-primary-container hover:text-on-primary px-space-md py-1.5 rounded transition-colors" data-path="approvals" href="#">Approvals</a><a class="font-label-md text-label-md text-on-primary-container hover:text-on-primary px-space-md py-1.5 rounded transition-colors" data-path="accounts" href="#">Accounts</a><a class="font-label-md text-label-md text-on-primary-container hover:text-on-primary px-space-md py-1.5 rounded transition-colors" data-path="issuance" href="#">Issuance</a></nav>`;

const newNav = `<nav class="flex items-center gap-space-xs">
  <a class="px-space-md py-1.5 rounded transition-colors bg-primary text-on-primary font-label-md" href="/">Desk</a>
  <a class="font-label-md text-label-md text-on-primary-container hover:text-on-primary px-space-md py-1.5 rounded transition-colors" href="/new-trade.html">+ New Propose</a>
  <a class="font-label-md text-label-md text-on-primary-container hover:text-on-primary px-space-md py-1.5 rounded transition-colors" href="/trade.html">Trade Detail</a>
  <a class="font-label-md text-label-md text-on-primary-container hover:text-on-primary px-space-md py-1.5 rounded transition-colors" href="/regulator.html">Regulator</a>
  <a class="font-label-md text-label-md text-on-primary-container hover:text-on-primary px-space-md py-1.5 rounded transition-colors" href="/auditor.html">Auditor</a>
</nav>`;

html = html.replace(oldNav, newNav);

// 4. Update Header Org & Identity switcher
const oldUserBadge = `<div class="flex items-center gap-space-xs bg-primary px-space-md py-1 rounded"><span class="w-2 h-2 rounded-full bg-secondary-fixed-dim animate-pulse"></span><span class="font-amount-sm text-amount-sm text-on-primary">LIVE</span><span class="text-on-primary-container font-label-sm text-label-sm">•</span><span class="font-label-sm text-label-sm text-on-primary">Bank A1</span></div><div class="h-4 w-px bg-outline/20"></div><div class="flex items-center gap-space-sm"><div class="flex flex-col text-right"><span class="font-label-md text-label-md text-on-primary leading-tight">Priya</span><span class="font-label-sm text-label-sm text-on-primary-container leading-tight">trader</span></div><div class="w-8 h-8 rounded-full bg-primary flex items-center justify-center"><span class="material-symbols-outlined text-on-primary text-[18px]">person</span></div></div><div class="h-4 w-px bg-outline/20"></div><button class="flex items-center gap-space-xs px-space-sm py-1 rounded hover:bg-primary text-on-primary-container hover:text-on-primary transition-colors" type="button"><span class="material-symbols-outlined text-[16px]">sync_alt</span><span class="font-label-sm text-label-sm">Switch session</span></button>`;

const newUserBadge = `<div class="flex items-center gap-space-xs bg-primary px-space-md py-1 rounded">
  <span class="w-2 h-2 rounded-full bg-secondary-fixed-dim animate-pulse"></span>
  <span class="font-amount-sm text-amount-sm text-on-primary">LIVE</span>
  <span class="text-on-primary-container font-label-sm text-label-sm">•</span>
  <span class="font-label-sm text-label-sm text-on-primary font-semibold" data-bind="org-name">Bank A1</span>
  <span class="font-label-sm text-label-sm text-on-primary-container" data-bind="msp">BankA1MSP</span>
</div>
<div class="h-4 w-px bg-outline/20"></div>
<div class="flex items-center gap-space-sm">
  <div class="flex flex-col text-right">
    <span class="font-label-sm text-[10px] text-on-primary-container uppercase font-semibold">Active Operator</span>
    <select data-role="identity" class="bg-primary text-on-primary text-xs rounded border border-outline/30 px-2 py-0.5 focus:outline-none focus:ring-1 focus:ring-secondary-fixed cursor-pointer"></select>
  </div>
  <div class="w-8 h-8 rounded-full bg-primary flex items-center justify-center">
    <span class="material-symbols-outlined text-on-primary text-[18px]">person</span>
  </div>
</div>`;

html = html.replace(oldUserBadge, newUserBadge);

// 5. Replace dummy trades table with data-list="trades" and single template row
const tradeHeaderIndex = html.indexOf('<div class="col-span-3 text-right">Settlement status &amp; action</div>');
if (tradeHeaderIndex === -1) throw new Error('Trade table header not found');

const tradeRowsStart = html.indexOf('<!-- Row 1:', tradeHeaderIndex);
const tradeRowsEnd = html.indexOf('<!-- Corridor Bilateral Contract Details Banner -->', tradeRowsStart);
if (tradeRowsStart === -1 || tradeRowsEnd === -1) throw new Error('Trade rows bounds not found');

const templateTradeBlock = `
<!-- Dynamic Trades List -->
<div data-list="trades" class="flex flex-col divide-y divide-[#D3DBD9]">
  <div data-empty="trades" class="p-8 text-center text-outline font-body-md hidden">
    No active trades found. Click "+ Propose New Trade" to create one.
  </div>
  <template>
    <div class="grid grid-cols-12 items-center px-4 py-4 hover:bg-surface-bright/50 transition-colors">
      <!-- Left Metadata -->
      <div class="col-span-3 pr-3">
        <div class="flex items-center gap-2 flex-wrap">
          <a data-bind="trade-id" href="#" class="font-amount-md text-amount-md text-primary font-semibold hover:underline">T-1048</a>
          <span data-bind="status" class="text-[10px] px-1.5 py-0.5 bg-surface-container font-label-sm text-primary rounded font-bold uppercase">PROPOSED</span>
          <span data-bind="in-transit" class="hidden text-[10px] px-1.5 py-0.5 bg-cyan-100 text-cyan-900 font-label-sm rounded font-bold uppercase">IN TRANSIT</span>
        </div>
        <div class="font-body-md text-body-md font-medium text-on-surface mt-0.5">
          <span data-bind="proposer">BankA1MSP</span> &rarr; <span data-bind="cparty">BankB1MSP</span>
        </div>
        <div class="font-amount-sm text-amount-sm text-outline tabular-nums mt-0.5">
          <span data-bind="rate">Rate: 0.016</span>
        </div>
      </div>
      <!-- Central Twin-Lane Rail Component -->
      <div class="col-span-6 px-2">
        <div class="relative bg-surface-container-low p-2 rounded border border-[#D3DBD9]">
          <div class="absolute top-0 bottom-0 left-1/2 -translate-x-1/2 w-[2px] bg-primary z-20 flex flex-col justify-between items-center py-0.5">
            <span class="w-1.5 h-1 bg-primary"></span>
            <span class="text-[8px] bg-primary text-white font-amount-sm px-1 py-0 rounded-[1px] leading-tight">COMMIT</span>
            <span class="w-1.5 h-1 bg-primary"></span>
          </div>
          <!-- INR Leg -->
          <div class="relative h-6 w-full bg-white border border-[#D3DBD9] rounded-[2px] mb-1 flex items-center justify-between px-2 overflow-hidden">
            <div class="flex items-center gap-1 z-10">
              <span class="font-label-sm text-[10px] text-[#8A5A0B] font-semibold"><span data-bind="ccy-a">INR</span> leg (<span data-bind="leg-a-status">HOLD</span>)</span>
            </div>
            <div data-bind="leg-a-bar" class="absolute left-0 top-0 bottom-0 hatch-inr border-r-2 border-[#D9922B]" style="width: 50%;"></div>
            <span data-bind="amount-a" class="font-amount-sm text-amount-sm text-[#8A5A0B] font-semibold tabular-nums z-10 ml-auto">₹ 100,000,000.00</span>
          </div>
          <!-- SGD Leg -->
          <div class="relative h-6 w-full bg-white border border-[#D3DBD9] rounded-[2px] flex items-center justify-between px-2 overflow-hidden">
            <div class="flex items-center gap-1 z-10">
              <span class="font-label-sm text-[10px] text-[#0F5560] font-semibold"><span data-bind="ccy-b">SGD</span> leg (<span data-bind="leg-b-status">HOLD</span>)</span>
            </div>
            <div data-bind="leg-b-bar" class="absolute left-0 top-0 bottom-0 hatch-sgd border-r-2 border-[#167C8B]" style="width: 50%;"></div>
            <span data-bind="amount-b" class="font-amount-sm text-amount-sm text-[#0F5560] font-semibold tabular-nums z-10 ml-auto">S$ 1,600,000.00</span>
          </div>
        </div>
      </div>
      <!-- Right Status & Action -->
      <div class="col-span-3 pl-3 flex flex-col items-end gap-1.5">
        <span data-bind="countdown" class="font-amount-sm text-amount-sm text-outline tabular-nums">--</span>
        <a data-bind="trade-action-link" href="/trade.html" class="mt-1 px-3 py-1.5 bg-white border border-primary text-primary text-label-md font-label-md rounded-[6px] hover:bg-surface-container-low transition-colors">Manage &rarr;</a>
      </div>
    </div>
  </template>
</div>
</div>
</div>
`;

html = html.slice(0, tradeRowsStart) + templateTradeBlock + html.slice(tradeRowsEnd);

// 6. Replace Right Column Refusals and Accounts
const panel1Start = html.indexOf('<!-- Panel 1: Needs You (Action Queue) -->');
const asideEnd = html.indexOf('</aside>', panel1Start);
if (panel1Start === -1 || asideEnd === -1) throw new Error('Right column panels not found');

const newRightPanels = `
<!-- Panel 1: Committed Refusals List -->
<div class="bg-surface-container-lowest border border-[#D3DBD9] rounded-[14px] p-5 shadow-sm">
  <div class="border-b border-[#D3DBD9] pb-3 mb-3">
    <div class="flex items-center justify-between">
      <h2 class="font-headline-sm text-headline-sm text-primary font-semibold">Committed refusals</h2>
      <span class="px-2 py-0.5 rounded text-[11px] font-amount-sm bg-amber-100 text-amber-900 font-semibold">Ledger</span>
    </div>
    <p class="font-body-sm text-body-sm text-outline mt-0.5">Policy violations committed permanently on chain</p>
  </div>
  <div data-list="refusals" class="flex flex-col divide-y divide-[#D3DBD9]">
    <div data-empty="refusals" class="py-4 text-center text-outline text-xs">
      No policy refusals recorded.
    </div>
    <template>
      <div class="py-3 first:pt-0">
        <div class="flex items-start justify-between gap-2 mb-1">
          <span data-bind="reasonCode" class="font-label-md text-label-md text-amber-800 font-bold">OUTSIDE_OPERATING_HOURS</span>
          <span data-bind="ruleVersion" class="font-amount-sm text-[11px] bg-amber-100 text-amber-900 px-1.5 py-0.5 rounded font-semibold tabular-nums">v1</span>
        </div>
        <div class="flex items-center justify-between text-xs text-outline font-amount-sm tabular-nums">
          <span data-bind="tradeId" class="text-primary font-medium">T-1042</span>
          <span data-bind="jurisdiction">JUR-B</span>
          <span data-bind="ts">06:14 UTC</span>
        </div>
      </div>
    </template>
  </div>
</div>

<!-- Panel 2: Liquidity Accounts -->
<div class="bg-surface-container-lowest border border-[#D3DBD9] rounded-[14px] p-5 shadow-sm flex flex-col gap-5">
  <div class="border-b border-[#D3DBD9] pb-3">
    <div class="flex items-center justify-between">
      <h2 class="font-headline-sm text-headline-sm text-primary font-semibold">Liquidity accounts</h2>
      <span class="font-amount-sm text-amount-sm text-secondary font-medium">Private Balances</span>
    </div>
    <p class="font-body-sm text-body-sm text-outline mt-0.5">Per-bank private collection holdings</p>
  </div>
  <div data-list="accounts" class="flex flex-col gap-4">
    <template>
      <div class="flex flex-col gap-2 p-3 bg-surface-container-low rounded border border-[#D3DBD9]">
        <div class="flex items-center justify-between">
          <div class="flex items-center gap-1.5">
            <span data-bind="ccy-dot" class="w-2.5 h-2.5 rounded-[2px] bg-primary"></span>
            <span data-bind="ccy" class="font-label-md text-label-md font-bold text-primary">INR</span>
          </div>
          <span data-bind="status" class="font-label-sm text-[10px] px-1.5 py-0.5 bg-surface-container text-primary rounded font-semibold uppercase">ACTIVE</span>
        </div>
        <div class="flex justify-between items-baseline">
          <span class="text-xs text-outline font-body-sm">Available:</span>
          <span data-bind="available" class="font-amount-md text-amount-md text-primary font-bold tabular-nums">₹ 0.00</span>
        </div>
        <div class="flex justify-between items-baseline text-xs text-outline font-body-sm">
          <span>Held:</span>
          <span data-bind="held" class="font-amount-sm font-semibold tabular-nums text-on-tertiary-container">₹ 0.00</span>
        </div>
      </div>
    </template>
  </div>
</div>
`;

html = html.slice(0, panel1Start) + newRightPanels + html.slice(asideEnd);

// Write target
fs.writeFileSync(path.resolve('api/public/index.html'), html, 'utf8');
console.log('Successfully generated api/public/index.html');
