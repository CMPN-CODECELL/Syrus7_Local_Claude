const fs = require('fs');
const path = require('path');

const srcPath = path.resolve('ui-stitch/auditor_trade_reconstruction_t_1042/code.html');
let html = fs.readFileSync(srcPath, 'utf8');

// 1. Replace Tailwind CDN with local vendor
html = html.replace('https://cdn.tailwindcss.com', '/vendor/tailwind.js');

// 2. Add app.js and toast before </body>
html = html.replace('</body>', `  <!-- Toast Notification Container -->
  <div data-toast class="fixed bottom-6 right-6 z-50 hidden max-w-md p-4 rounded-lg shadow-xl text-white font-medium transition-all"></div>
  <script type="module" src="/app.js"></script>
</body>`);

// 3. Update Header Nav links
const oldNav = `<nav class="flex items-center gap-space-lg h-16" data-active-classes="text-on-primary border-b-2 border-secondary-fixed"><a class="font-label-md text-label-md text-on-primary-container hover:text-on-primary transition-colors h-16 flex items-center" data-path="desk" href="#">Desk</a><a class="font-label-md text-label-md text-on-primary-container hover:text-on-primary transition-colors h-16 flex items-center" data-path="trades" href="#">Trades</a><a class="font-label-md text-label-md text-on-primary-container hover:text-on-primary transition-colors h-16 flex items-center" data-path="approvals" href="#">Approvals</a><a class="font-label-md text-label-md text-on-primary-container hover:text-on-primary transition-colors h-16 flex items-center" data-path="accounts" href="#">Accounts</a><a class="font-label-md text-label-md text-on-primary-container hover:text-on-primary transition-colors h-16 flex items-center" data-path="issuance" href="#">Issuance</a></nav>`;

const newNav = `<nav class="flex items-center gap-space-xs">
  <a class="font-label-md text-label-md text-on-primary-container hover:text-on-primary px-space-md py-1.5 rounded transition-colors" href="/">Desk</a>
  <a class="font-label-md text-label-md text-on-primary-container hover:text-on-primary px-space-md py-1.5 rounded transition-colors" href="/new-trade.html">+ New Propose</a>
  <a class="font-label-md text-label-md text-on-primary-container hover:text-on-primary px-space-md py-1.5 rounded transition-colors" href="/trade.html">Trade Detail</a>
  <a class="font-label-md text-label-md text-on-primary-container hover:text-on-primary px-space-md py-1.5 rounded transition-colors" href="/regulator.html">Regulator</a>
  <a aria-current="page" class="px-space-md py-1.5 rounded transition-colors bg-primary text-on-primary font-label-md" href="/auditor.html">Auditor</a>
</nav>`;

html = html.replace(oldNav, newNav);

// 4. Update Header Right with Org & Operator switcher
const oldHeaderRight = html.substring(
  html.indexOf('<div class="flex items-center gap-space-md">'),
  html.indexOf('</div></div></header>') + 6
);

const newHeaderRight = `<div class="flex items-center gap-space-md">
  <div class="flex items-center gap-space-xs px-space-sm py-1 rounded bg-primary border border-on-primary-fixed-variant">
    <span class="w-2 h-2 rounded-full bg-secondary-fixed animate-pulse"></span>
    <span class="font-label-sm text-label-sm text-on-primary font-semibold" data-bind="org-name">Auditor</span>
    <span class="font-label-sm text-label-sm text-outline-variant" data-bind="msp">AuditorMSP</span>
  </div>
  <div class="h-6 w-px bg-on-primary-fixed-variant"></div>
  <div class="flex items-center gap-space-sm">
    <div class="text-right">
      <div class="font-label-sm text-[10px] text-on-primary-container uppercase font-semibold">Active Operator</div>
      <select data-role="identity" class="bg-primary text-on-primary text-xs rounded border border-outline/30 px-2 py-0.5 focus:outline-none focus:ring-1 focus:ring-secondary-fixed cursor-pointer"></select>
    </div>
    <div class="w-8 h-8 rounded-full bg-primary flex items-center justify-center">
      <span class="material-symbols-outlined text-on-primary text-[18px]">verified_user</span>
    </div>
  </div>
</div>`;

html = html.replace(oldHeaderRight, newHeaderRight);

// 5. Update Section 1: Header + Search bar + Metadata strip
const oldSection1 = html.substring(
  html.indexOf('<!-- Section 1: Header / Title / Observer Banner / Strip -->'),
  html.indexOf('<!-- Section 2: Replay Timeline')
);

const newSection1 = `<!-- Section 1: Header / Title / Search / Metadata Strip -->
<section class="space-y-space-md" data-bind="trade-reconstruction">
  <!-- Top Search Bar -->
  <form data-action="search-trade" class="bg-surface-container-lowest rounded-[14px] border border-[#D3DBD9] p-space-md flex flex-wrap items-center gap-space-md shadow-sm">
    <div class="flex items-center gap-2">
      <span class="material-symbols-outlined text-secondary text-[22px]">policy</span>
      <span class="font-headline-sm text-sm font-semibold text-primary">Cryptographic Trade Reconstruction:</span>
    </div>
    <input name="tradeId" type="text" placeholder="Enter Trade ID (e.g. T-01M4FDJJ4BENNZ2FQJZ175PEXE)" class="h-[38px] px-3 text-xs border border-[#D3DBD9] rounded bg-white font-mono flex-1 min-w-[280px]" required />
    <button type="submit" class="h-[38px] px-space-md bg-primary hover:bg-primary-container text-on-primary text-xs font-semibold rounded flex items-center gap-1.5 transition-all">
      <span class="material-symbols-outlined text-[16px]">search</span>
      <span>Reconstruct Ledger Trail</span>
    </button>
  </form>

  <!-- Title & Observer Banner -->
  <div class="flex flex-col md:flex-row md:items-center justify-between gap-space-md pb-1">
    <div class="space-y-1">
      <div class="flex items-center gap-2 font-label-sm text-label-sm text-outline">
        <span>Auditor Portal</span>
        <span>/</span>
        <span class="text-on-surface">Cryptographic Verification Engine</span>
      </div>
      <div class="flex flex-wrap items-center gap-space-md">
        <div class="flex items-center" title="Mutual cryptographic bilateral lens">
          <span class="w-6 h-6 rounded-full bg-[#D9922B] inline-block"></span>
          <span class="w-6 h-6 rounded-full bg-[#167C8B] -ml-2.5 inline-block opacity-90"></span>
        </div>
        <h1 class="font-headline-lg text-headline-lg text-primary tracking-tight">Trade Reconstruction • <span data-bind="trade-id">T-PENDING</span></h1>
        <span class="font-label-sm text-xs px-2.5 py-0.5 rounded font-mono font-bold bg-surface-container-high text-primary border border-outline-variant" data-bind="trade-status">STATUS</span>
      </div>
    </div>
  </div>

  <!-- Auditor Observer Banner -->
  <div class="flex items-center justify-between px-space-md py-2.5 rounded-[6px] bg-[#12263F] text-on-primary">
    <div class="flex items-center gap-space-sm">
      <span class="material-symbols-outlined text-secondary-fixed text-[19px]">policy</span>
      <span class="font-body-sm text-body-sm text-on-primary font-medium tracking-wide">Auditor read-only access • Cross-collection verification privileges</span>
    </div>
    <div class="font-label-sm text-label-sm text-on-primary-container flex items-center gap-2">
      <span class="w-2 h-2 rounded-full bg-secondary-fixed"></span>
      <span>Deterministic consensus observer • Zero mutation rights</span>
    </div>
  </div>

  <!-- Summary Metadata Strip -->
  <div class="bg-surface-container-lowest rounded-[14px] border border-[#D3DBD9] p-space-md shadow-sm">
    <div class="grid grid-cols-2 md:grid-cols-5 gap-space-md">
      <div class="space-y-0.5">
        <span class="font-label-sm text-xs text-outline block">Bilateral Corridor</span>
        <div class="font-body-md text-sm text-on-surface font-semibold flex items-center gap-1 font-mono">
          <span data-bind="trade-ccy-a">INR</span>
          <span class="text-outline">↔</span>
          <span data-bind="trade-ccy-b">SGD</span>
        </div>
      </div>
      <div class="space-y-0.5">
        <span class="font-label-sm text-xs text-outline block">Counterparties</span>
        <div class="font-body-md text-sm text-on-surface font-semibold flex items-center gap-1 font-mono">
          <span class="text-[#8A5A0B]" data-bind="trade-proposer">BankA1MSP</span>
          <span class="text-outline">↔</span>
          <span class="text-[#0F5560]" data-bind="trade-cparty">BankB1MSP</span>
        </div>
      </div>
      <div class="space-y-0.5">
        <span class="font-label-sm text-xs text-outline block">FX Reference</span>
        <div class="font-amount-sm text-sm text-on-surface font-mono font-medium" data-bind="trade-fx-rate">
          -
        </div>
      </div>
      <div class="space-y-0.5">
        <span class="font-label-sm text-xs text-outline block">Total Bilateral Value</span>
        <div class="font-amount-sm text-sm text-on-surface font-mono font-semibold flex items-center gap-1.5">
          <span class="text-[#8A5A0B]" data-bind="trade-amount-a">0</span>
          <span class="text-outline font-normal">/</span>
          <span class="text-[#0F5560]" data-bind="trade-amount-b">0</span>
        </div>
      </div>
      <div class="space-y-0.5 col-span-2 md:col-span-1">
        <span class="font-label-sm text-xs text-outline block">Acceptance Cutoff</span>
        <div class="font-amount-sm text-xs text-secondary font-mono font-semibold flex items-center gap-1" data-bind="trade-cutoff">
          -
        </div>
      </div>
    </div>
  </div>
</section>`;

html = html.replace(oldSection1, newSection1);

// 6. Replace Section 3 Table with dynamic data-list="history"
const oldHistorySection = html.substring(
  html.indexOf('<!-- Section 3: Immutable Ledger Sheet Table'),
  html.indexOf('<!-- Section 4: Cryptographic Inspection Dossier')
);

const newHistorySection = `<!-- Section 3: Immutable Ledger Transaction History Sheet -->
<section class="bg-surface-container-lowest rounded-[14px] border border-[#D3DBD9] overflow-hidden shadow-sm">
  <div class="p-space-md border-b border-[#D3DBD9] flex flex-col sm:flex-row sm:items-center justify-between gap-space-sm bg-surface-container-lowest">
    <div class="space-y-0.5">
      <div class="flex items-center gap-2">
        <span class="material-symbols-outlined text-primary text-[20px]">receipt_long</span>
        <h3 class="font-headline-sm text-headline-sm text-primary">Ledger Transaction History Trail</h3>
      </div>
      <p class="font-body-sm text-body-sm text-on-surface-variant">Deterministic chronological journal of state mutations retrieved from Fabric GetHistoryForKey.</p>
    </div>
  </div>

  <div class="overflow-x-auto w-full">
    <table class="w-full text-left border-collapse" data-list="history">
      <thead>
        <tr class="bg-surface-container-low border-b border-[#D3DBD9]">
          <th class="py-2.5 px-space-md font-label-sm text-xs text-outline whitespace-nowrap">Timestamp</th>
          <th class="py-2.5 px-space-md font-label-sm text-xs text-outline whitespace-nowrap">Mutation Key</th>
          <th class="py-2.5 px-space-md font-label-sm text-xs text-outline whitespace-nowrap">Fabric Tx ID</th>
          <th class="py-2.5 px-space-md font-label-sm text-xs text-outline whitespace-nowrap">Committed Ledger State Payload</th>
        </tr>
      </thead>
      <tbody class="divide-y divide-[#F3F5F4] font-mono text-xs">
        <template>
          <tr class="hover:bg-[#F8FAF9] transition-colors">
            <td class="py-3 px-space-md text-[#7C8A96] whitespace-nowrap" data-bind="history-ts">-</td>
            <td class="py-3 px-space-md font-bold text-primary whitespace-nowrap" data-bind="history-key">-</td>
            <td class="py-3 px-space-md text-xs text-secondary whitespace-nowrap select-all font-mono" data-bind="history-tx">-</td>
            <td class="py-3 px-space-md text-xs text-on-surface break-all max-w-md" data-bind="history-val">-</td>
          </tr>
        </template>
        <!-- Mock rows removed; live rows rendered by app.js -->
      </tbody>
    </table>
  </div>
</section>

<!-- Section: Sovereign Refusal Audit Log -->
<section class="bg-surface-container-lowest rounded-[14px] border border-[#D3DBD9] overflow-hidden shadow-sm mt-space-lg">
  <div class="p-space-md border-b border-[#D3DBD9] flex flex-col sm:flex-row sm:items-center justify-between gap-space-sm bg-surface-container-lowest">
    <div class="space-y-0.5">
      <div class="flex items-center gap-2">
        <span class="material-symbols-outlined text-[#B5413A] text-[20px]">gavel</span>
        <h3 class="font-headline-sm text-headline-sm text-primary">Committed Sovereign Refusal Log</h3>
      </div>
      <p class="font-body-sm text-body-sm text-on-surface-variant">Global ledger audit of pre-flight policy rejections.</p>
    </div>
  </div>

  <div class="overflow-x-auto w-full">
    <table class="w-full text-left border-collapse" data-list="refusals">
      <thead>
        <tr class="bg-surface-container-low border-b border-[#D3DBD9]">
          <th class="py-2.5 px-space-md font-label-sm text-xs text-outline">Timestamp</th>
          <th class="py-2.5 px-space-md font-label-sm text-xs text-outline">Reason Code</th>
          <th class="py-2.5 px-space-md font-label-sm text-xs text-outline">Jurisdiction</th>
          <th class="py-2.5 px-space-md font-label-sm text-xs text-outline">Rule Version</th>
          <th class="py-2.5 px-space-md font-label-sm text-xs text-outline">Invoker MSP</th>
          <th class="py-2.5 px-space-md font-label-sm text-xs text-outline">Trade ID</th>
        </tr>
      </thead>
      <tbody class="divide-y divide-[#F3F5F4] text-xs font-mono">
        <template>
          <tr class="hover:bg-[#ffdad6]/20 transition-colors">
            <td class="py-2.5 px-space-md text-[#7C8A96]" data-bind="refusal-ts">-</td>
            <td class="py-2.5 px-space-md font-bold text-[#B5413A]" data-bind="refusal-code">-</td>
            <td class="py-2.5 px-space-md font-semibold text-primary" data-bind="refusal-jur">-</td>
            <td class="py-2.5 px-space-md text-outline" data-bind="refusal-version">-</td>
            <td class="py-2.5 px-space-md text-outline" data-bind="refusal-msp">-</td>
            <td class="py-2.5 px-space-md font-semibold text-secondary" data-bind="refusal-trade">-</td>
          </tr>
        </template>
      </tbody>
    </table>
  </div>
</section>`;

html = html.replace(oldHistorySection, newHistorySection);

// Remove the old script that was in the screen
html = html.substring(0, html.indexOf('<script>')) + '</main></div></body></html>';

// Add back toast and app.js before </body>
html = html.replace('</body>', `  <!-- Toast Notification Container -->
  <div data-toast class="fixed bottom-6 right-6 z-50 hidden max-w-md p-4 rounded-lg shadow-xl text-white font-medium transition-all"></div>
  <script type="module" src="/app.js"></script>
</body>`);

fs.writeFileSync(path.resolve('api/public/auditor.html'), html, 'utf8');
console.log('Successfully generated api/public/auditor.html');
