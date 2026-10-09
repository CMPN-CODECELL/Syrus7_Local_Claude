const fs = require('fs');
const path = require('path');

const srcPath = path.resolve('ui-stitch/regulator_console/code.html');
let html = fs.readFileSync(srcPath, 'utf8');

// 1. Replace Tailwind CDN with local vendor
html = html.replace('https://cdn.tailwindcss.com', '/vendor/tailwind.js');

// 2. Add app.js and toast before </body>
html = html.replace('</body>', `  <!-- Toast Notification Container -->
  <div data-toast class="fixed bottom-6 right-6 z-50 hidden max-w-md p-4 rounded-lg shadow-xl text-white font-medium transition-all"></div>
  <script type="module" src="/app.js"></script>
</body>`);

// 3. Update Header Nav links
const oldNav = `<nav class="flex items-center h-16 gap-space-xs" data-active-classes="bg-surface-container-lowest/15 text-on-primary border-b-2 border-secondary-fixed"><a class="h-16 px-space-md flex items-center font-label-md text-label-md text-on-primary-container hover:text-on-primary transition-colors" data-path="desk" href="#">Desk</a><a class="h-16 px-space-md flex items-center font-label-md text-label-md text-on-primary-container hover:text-on-primary transition-colors" data-path="trades" href="#">Trades</a><a class="h-16 px-space-md flex items-center font-label-md text-label-md text-on-primary-container hover:text-on-primary transition-colors" data-path="approvals" href="#">Approvals</a><a class="h-16 px-space-md flex items-center font-label-md text-label-md text-on-primary-container hover:text-on-primary transition-colors" data-path="accounts" href="#">Accounts</a><a class="h-16 px-space-md flex items-center font-label-md text-label-md text-on-primary-container hover:text-on-primary transition-colors" data-path="issuance" href="#">Issuance</a><a aria-current="page" class="h-16 px-space-md flex items-center font-label-md transition-colors bg-surface-container-lowest/15 text-on-primary border-b-2 border-secondary-fixed" data-path="regulator-console" href="#">Regulator Console</a></nav>`;

const newNav = `<nav class="flex items-center gap-space-xs">
  <a class="font-label-md text-label-md text-on-primary-container hover:text-on-primary px-space-md py-1.5 rounded transition-colors" href="/">Desk</a>
  <a class="font-label-md text-label-md text-on-primary-container hover:text-on-primary px-space-md py-1.5 rounded transition-colors" href="/new-trade.html">+ New Propose</a>
  <a class="font-label-md text-label-md text-on-primary-container hover:text-on-primary px-space-md py-1.5 rounded transition-colors" href="/trade.html">Trade Detail</a>
  <a aria-current="page" class="px-space-md py-1.5 rounded transition-colors bg-primary text-on-primary font-label-md" href="/regulator.html">Regulator</a>
  <a class="font-label-md text-label-md text-on-primary-container hover:text-on-primary px-space-md py-1.5 rounded transition-colors" href="/auditor.html">Auditor</a>
</nav>`;

html = html.replace(oldNav, newNav);

// 4. Update Header Right with Org & Identity Switcher
const oldHeaderRight = html.substring(
  html.indexOf('<div class="flex items-center gap-space-lg shrink-0">'),
  html.indexOf('</div></div></header>') + 6
);

const newHeaderRight = `<div class="flex items-center gap-space-lg shrink-0">
  <div class="flex items-center gap-space-md px-space-md py-1.5 bg-surface-container-highest/10 rounded-lg border border-surface-dim/20">
    <div class="flex items-center gap-space-xs">
      <span class="w-2 h-2 rounded-full bg-secondary-fixed animate-pulse"></span>
      <span class="font-label-sm text-label-sm text-on-primary font-semibold" data-bind="org-name">Regulator</span>
      <span class="font-label-sm text-label-sm text-on-primary-container" data-bind="msp">RegAMSP</span>
    </div>
    <span class="text-on-primary-container text-body-sm">|</span>
    <span class="font-label-sm text-label-sm text-on-primary-fixed-variant bg-primary-fixed px-space-xs py-0.5 rounded font-bold" data-bind="jur-name">JUR-A</span>
  </div>
  <div class="flex items-center gap-space-md pl-space-md border-l border-surface-dim/20">
    <div class="flex flex-col text-right">
      <span class="font-label-sm text-[10px] text-on-primary-container uppercase font-semibold">Active Operator</span>
      <select data-role="identity" class="bg-primary text-on-primary text-xs rounded border border-outline/30 px-2 py-0.5 focus:outline-none focus:ring-1 focus:ring-secondary-fixed cursor-pointer"></select>
    </div>
    <div class="w-8 h-8 rounded-full bg-primary flex items-center justify-center">
      <span class="material-symbols-outlined text-on-primary text-[18px]">gavel</span>
    </div>
  </div>
</div>`;

html = html.replace(oldHeaderRight, newHeaderRight);

// 5. Update Reserve and Supply section with live data bindings & Attestation form
const oldReserveSection = html.substring(
  html.indexOf('<!-- Top Section: Reserve & Supply Audit -->'),
  html.indexOf('<!-- Navigation Tabs -->')
);

const newReserveSection = `<!-- Top Section: Reserve & Supply Audit -->
<section class="bg-[#FFFFFF] rounded-[14px] border border-[#D3DBD9] p-space-lg flex flex-col gap-space-lg shadow-sm">
  <div class="flex flex-col md:flex-row md:items-start justify-between gap-space-md pb-space-sm border-b border-[#F3F5F4]">
    <div>
      <div class="flex items-center gap-2">
        <h2 class="font-headline-md text-headline-md text-[#12263F] font-medium">Reserve and supply oversight</h2>
        <span class="px-2 py-0.5 rounded text-xs font-semibold bg-[#12263F] text-white" data-bind="jur-badge">JUR-A</span>
      </div>
      <p class="font-body-md text-body-md text-[#7C8A96] mt-space-xs">
        Real-time audit balance between RTGS locked collateral vault and tokenised currency in circulation.
      </p>
    </div>
    <div class="flex items-center gap-space-xs px-space-md py-1.5 bg-[#F3F5F4] border border-[#D3DBD9] rounded-[6px]">
      <span class="material-symbols-outlined text-[16px] text-[#8A5A0B]">verified</span>
      <span class="font-label-sm text-label-sm text-[#8A5A0B]">Audited 1:1 parity verified • Fabric private collections</span>
    </div>
  </div>

  <!-- Reserve & Supply Grid -->
  <div class="grid grid-cols-1 lg:grid-cols-12 gap-space-lg items-center">
    <div class="lg:col-span-8 flex flex-col gap-space-md">
      <!-- Track 1: RTGS Reserve -->
      <div class="flex flex-col gap-space-xs">
        <div class="flex justify-between items-center font-body-sm text-body-sm">
          <span class="text-[#12263F] font-medium">RTGS reserve (Central Bank Attested Vault)</span>
          <span class="font-amount-md text-amount-md text-[#8A5A0B] tabular-nums font-semibold" data-bind="reserve">₹ 0.00</span>
        </div>
        <div class="w-full h-7 bg-[#F3F5F4] border border-[#D3DBD9] flex items-center p-0.5 rounded">
          <div class="h-full bg-[#D9922B] w-full transition-all duration-300 rounded-sm"></div>
        </div>
      </div>
      <!-- Track 2: Tokens in circulation -->
      <div class="flex flex-col gap-space-xs">
        <div class="flex justify-between items-center font-body-sm text-body-sm">
          <span class="text-[#12263F] font-medium">Tokens in circulation (AtomicBridge Wholesale pool)</span>
          <span class="font-amount-md text-amount-md text-[#8A5A0B] tabular-nums font-semibold" data-bind="supply">₹ 0.00</span>
        </div>
        <div class="w-full h-7 bg-[#F3F5F4] border border-[#D3DBD9] flex items-center p-0.5 rounded">
          <div class="h-full bg-[#167C8B] transition-all duration-300 rounded-sm" data-bind="reserve-bar" style="width: 0%;"></div>
        </div>
      </div>
    </div>
    <!-- Parity Callout Indicator -->
    <div class="lg:col-span-4 bg-[#F3F5F4] border border-[#D3DBD9] rounded-[8px] p-space-md flex flex-col justify-between h-full">
      <div class="flex items-center justify-between pb-space-sm border-b border-[#D3DBD9]">
        <span class="font-label-sm text-label-sm text-[#7C8A96]">Available Headroom</span>
        <span class="font-headline-sm text-headline-sm text-[#12263F] font-semibold tabular-nums" data-bind="headroom">₹ 0.00</span>
      </div>
      <div class="py-space-sm">
        <div class="flex items-start gap-space-sm">
          <span class="material-symbols-outlined text-[20px] text-[#0F5560] shrink-0 mt-0.5">lock</span>
          <p class="font-body-sm text-body-sm text-[#12263F]">
            1:1 backing enforced on-chain. Headroom = RTGS Attested Balance − Total Minted Supply.
          </p>
        </div>
      </div>
      <div class="pt-space-xs flex items-center justify-between font-label-sm text-label-sm text-[#7C8A96]">
        <span>Currency: <strong class="text-primary font-mono" data-bind="reserve-ccy">INR</strong></span>
        <span>Status: <strong class="text-secondary font-mono">ENFORCED</strong></span>
      </div>
    </div>
  </div>

  <!-- Attestation Action Form -->
  <form data-action="attest" class="p-space-md bg-surface-container-low rounded-[8px] border border-[#D3DBD9] flex flex-col md:flex-row md:items-center justify-between gap-space-md">
    <div class="flex items-center gap-space-md">
      <div class="w-9 h-9 rounded bg-[#12263F] text-white flex items-center justify-center shrink-0">
        <span class="material-symbols-outlined text-[20px]">account_balance</span>
      </div>
      <div>
        <h4 class="font-label-md text-sm font-semibold text-[#12263F]">Attest Central Bank RTGS Balance</h4>
        <p class="font-body-sm text-xs text-[#7C8A96]">Record off-chain RTGS balance to expand or verify sovereign minting headroom.</p>
      </div>
    </div>
    <div class="flex flex-wrap items-center gap-2">
      <select name="ccy" class="h-[36px] px-2 text-xs border border-[#D3DBD9] rounded bg-white font-mono font-semibold">
        <option value="INR">INR</option>
        <option value="SGD">SGD</option>
      </select>
      <input name="balance" type="text" placeholder="Balance in minor units (e.g. 50000000000)" class="h-[36px] px-3 text-xs border border-[#D3DBD9] rounded bg-white font-mono w-56" required />
      <input name="statementRef" type="text" placeholder="Statement Ref (e.g. STMT-2026-001)" class="h-[36px] px-3 text-xs border border-[#D3DBD9] rounded bg-white font-mono w-48" required />
      <button type="submit" class="h-[36px] px-4 bg-[#12263F] hover:bg-primary text-white text-xs font-semibold rounded active:scale-[0.99] transition-all">Attest Reserve</button>
    </div>
  </form>
</section>`;

html = html.replace(oldReserveSection, newReserveSection);

// 6. Replace Rules and Limits section with dynamic inputs & forms
const oldRulesContent = html.substring(
  html.indexOf('<!-- Rules Tab Content: Two-Column Operational Layout -->'),
  html.indexOf('<!-- Panel C: Action Bar & Rule Change Governance -->')
);

const newRulesContent = `<!-- Operational Controls: Rules & Participant Operations -->
<div class="grid grid-cols-1 lg:grid-cols-12 gap-space-lg items-start">
  <!-- Panel A: Corridor Operating Parameters & Rules Form -->
  <section class="lg:col-span-6 bg-[#FFFFFF] rounded-[14px] border border-[#D3DBD9] p-space-lg flex flex-col gap-space-lg shadow-sm">
    <div class="pb-space-sm border-b border-[#F3F5F4] flex justify-between items-center">
      <div>
        <h3 class="font-headline-sm text-headline-sm text-[#12263F] font-semibold">Corridor operating parameters</h3>
        <p class="font-body-sm text-body-sm text-[#7C8A96] mt-space-xs">
          Smart-contract rules enforced during trade validation.
        </p>
      </div>
      <div class="px-2.5 py-1 bg-surface-container-high rounded border border-outline-variant font-mono text-xs">
        Rule Version: <strong class="text-primary" data-bind="rules-version">1</strong>
      </div>
    </div>

    <!-- Rules Form (data-action="rules") -->
    <form data-action="rules" data-bind="rules" class="flex flex-col gap-space-md">
      <!-- Operating Hours Section -->
      <div class="flex flex-col gap-space-sm">
        <label class="font-label-sm text-label-sm text-[#12263F]">Settlement window & operating minutes (0 to 1440)</label>
        <div class="grid grid-cols-3 gap-space-sm">
          <div class="flex flex-col gap-space-xs">
            <span class="font-body-sm text-xs text-[#7C8A96]">Start minute</span>
            <input name="opStartMin" type="number" min="0" max="1440" class="h-[38px] px-space-md bg-[#FFFFFF] border border-[#D3DBD9] rounded-[6px] font-mono text-sm" value="0" required />
          </div>
          <div class="flex flex-col gap-space-xs">
            <span class="font-body-sm text-xs text-[#7C8A96]">End minute</span>
            <input name="opEndMin" type="number" min="0" max="1440" class="h-[38px] px-space-md bg-[#FFFFFF] border border-[#D3DBD9] rounded-[6px] font-mono text-sm" value="1440" required />
          </div>
          <div class="flex flex-col gap-space-xs">
            <span class="font-body-sm text-xs text-[#7C8A96]">UTC offset (min)</span>
            <input name="utcOffsetMin" type="number" class="h-[38px] px-space-md bg-[#FFFFFF] border border-[#D3DBD9] rounded-[6px] font-mono text-sm" value="330" required />
          </div>
        </div>
      </div>

      <!-- Limits Section -->
      <div class="flex flex-col gap-space-md">
        <div class="flex flex-col gap-space-xs">
          <label class="font-label-sm text-label-sm text-[#12263F]">Per-trade gross limit (minor units)</label>
          <input name="maxTxAmount" type="text" class="h-[38px] px-space-md bg-[#FFFFFF] border border-[#D3DBD9] rounded-[6px] font-mono text-sm" value="100000000000" required />
          <span class="font-body-sm text-xs text-[#7C8A96]">Max single transaction size permitted in this jurisdiction.</span>
        </div>
        <div class="flex flex-col gap-space-xs">
          <label class="font-label-sm text-label-sm text-[#12263F]">Max daily mint ceiling (minor units)</label>
          <input name="maxDailyMint" type="text" class="h-[38px] px-space-md bg-[#FFFFFF] border border-[#D3DBD9] rounded-[6px] font-mono text-sm" value="500000000000" required />
          <span class="font-body-sm text-xs text-[#7C8A96]">Total new collateral mint allowance per day.</span>
        </div>
        <div class="flex items-center gap-3 pt-2">
          <input name="halted" id="rules-halted" type="checkbox" class="w-4 h-4 accent-[#B5413A] rounded cursor-pointer" />
          <label for="rules-halted" class="font-label-md text-sm text-[#B5413A] font-semibold cursor-pointer">Circuit breaker: Emergency corridor halt</label>
        </div>
      </div>

      <div class="pt-2">
        <button type="submit" class="w-full h-[38px] bg-[#12263F] hover:bg-primary text-white font-label-md text-xs font-semibold rounded-[6px] transition-all">
          Update Regulatory Rules
        </button>
      </div>
    </form>
  </section>

  <!-- Panel B: Mint Collateral & Account Freeze Operations -->
  <section class="lg:col-span-6 flex flex-col gap-space-lg">
    <!-- Mint Form -->
    <div class="bg-[#FFFFFF] rounded-[14px] border border-[#D3DBD9] p-space-lg flex flex-col gap-space-md shadow-sm">
      <div class="pb-space-sm border-b border-[#F3F5F4]">
        <h3 class="font-headline-sm text-headline-sm text-[#12263F] font-semibold">Mint currency tokens</h3>
        <p class="font-body-sm text-body-sm text-[#7C8A96] mt-space-xs">
          Issue wholesale collateral tokens backed by verified RTGS deposits.
        </p>
      </div>

      <form data-action="mint" class="flex flex-col gap-space-sm">
        <div class="grid grid-cols-2 gap-space-sm">
          <div>
            <label class="font-label-sm text-xs text-outline">Currency</label>
            <select name="ccy" class="w-full h-[36px] px-2 text-xs border border-[#D3DBD9] rounded bg-white font-mono">
              <option value="INR">INR</option>
              <option value="SGD">SGD</option>
            </select>
          </div>
          <div>
            <label class="font-label-sm text-xs text-outline">Recipient Bank</label>
            <select name="bank" class="w-full h-[36px] px-2 text-xs border border-[#D3DBD9] rounded bg-white font-mono">
              <option value="BankA1MSP">BankA1MSP (Bank A1)</option>
              <option value="BankB1MSP">BankB1MSP (Bank B1)</option>
            </select>
          </div>
        </div>
        <div>
          <label class="font-label-sm text-xs text-outline">Amount (minor units)</label>
          <input name="amount" type="text" placeholder="e.g. 50000000000" class="w-full h-[36px] px-3 text-xs border border-[#D3DBD9] rounded bg-white font-mono" required />
        </div>
        <div>
          <label class="font-label-sm text-xs text-outline">Unique RTGS Reference</label>
          <input name="rtgsRef" type="text" placeholder="e.g. RTGS-IN-2026-001" class="w-full h-[36px] px-3 text-xs border border-[#D3DBD9] rounded bg-white font-mono" required />
        </div>
        <div class="pt-1">
          <button type="submit" class="w-full h-[38px] bg-[#0F5560] hover:opacity-90 text-white font-label-md text-xs font-semibold rounded-[6px] transition-all">
            Mint Tokens to Bank Collection
          </button>
        </div>
      </form>
    </div>

    <!-- Freeze / Unfreeze Form -->
    <div class="bg-[#FFFFFF] rounded-[14px] border border-[#D3DBD9] p-space-lg flex flex-col gap-space-md shadow-sm">
      <div class="pb-space-sm border-b border-[#F3F5F4]">
        <h3 class="font-headline-sm text-headline-sm text-[#12263F] font-semibold">Institutional freeze control</h3>
        <p class="font-body-sm text-body-sm text-[#7C8A96] mt-space-xs">
          Regulator sanctions or emergency lock on institutional account.
        </p>
      </div>

      <form data-action="freeze" class="flex flex-col gap-space-sm">
        <div class="grid grid-cols-2 gap-space-sm">
          <div>
            <label class="font-label-sm text-xs text-outline">Currency</label>
            <select name="ccy" class="w-full h-[36px] px-2 text-xs border border-[#D3DBD9] rounded bg-white font-mono">
              <option value="INR">INR</option>
              <option value="SGD">SGD</option>
            </select>
          </div>
          <div>
            <label class="font-label-sm text-xs text-outline">Target Bank</label>
            <select name="bank" class="w-full h-[36px] px-2 text-xs border border-[#D3DBD9] rounded bg-white font-mono">
              <option value="BankA1MSP">BankA1MSP (Bank A1)</option>
              <option value="BankB1MSP">BankB1MSP (Bank B1)</option>
            </select>
          </div>
        </div>
        <div>
          <label class="font-label-sm text-xs text-outline">Action</label>
          <select name="frozen" class="w-full h-[36px] px-2 text-xs border border-[#D3DBD9] rounded bg-white font-mono">
            <option value="true">Freeze Account (Halt Settlements)</option>
            <option value="false">Unfreeze Account (Restore Active Status)</option>
          </select>
        </div>
        <div class="pt-1">
          <button type="submit" class="w-full h-[38px] bg-[#B5413A] hover:opacity-90 text-white font-label-md text-xs font-semibold rounded-[6px] transition-all">
            Apply Freeze Directive
          </button>
        </div>
      </form>
    </div>
  </section>
</div>`;

html = html.replace(oldRulesContent, newRulesContent);

// 7. Replace bottom Action Bar with Refusals Log Table
const oldBottomSection = html.substring(
  html.indexOf('<!-- Panel C: Action Bar & Rule Change Governance -->'),
  html.indexOf('<script>')
);

const newBottomSection = `<!-- Refusals Log: Committed Sovereign Violations -->
<section class="bg-[#FFFFFF] rounded-[14px] border border-[#D3DBD9] overflow-hidden shadow-sm">
  <div class="p-space-md border-b border-[#D3DBD9] flex flex-col sm:flex-row sm:items-center justify-between gap-space-sm bg-surface-container-lowest">
    <div class="space-y-0.5">
      <div class="flex items-center gap-2">
        <span class="material-symbols-outlined text-[#B5413A] text-[20px]">gavel</span>
        <h3 class="font-headline-sm text-headline-sm text-primary">Sovereign Refusal Audit Log</h3>
      </div>
      <p class="font-body-sm text-body-sm text-on-surface-variant">
        Permanent ledger records of pre-flight policy violations (committed REFUSAL~ keys).
      </p>
    </div>
    <div class="flex items-center gap-2 font-mono text-xs">
      <span class="px-2 py-0.5 rounded bg-[#ffdad6] text-[#B5413A] font-semibold border border-[#B5413A]/30">Irrevocable On-Chain Audit</span>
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
        <!-- Mock rows removed; live rows rendered by app.js -->
      </tbody>
    </table>
  </div>
</section>`;

html = html.replace(oldBottomSection, newBottomSection);

// Remove the old script that was in regulator_console
html = html.substring(0, html.indexOf('<script>')) + '</main></div></body></html>';

// Add back toast and app.js before </body>
html = html.replace('</body>', `  <!-- Toast Notification Container -->
  <div data-toast class="fixed bottom-6 right-6 z-50 hidden max-w-md p-4 rounded-lg shadow-xl text-white font-medium transition-all"></div>
  <script type="module" src="/app.js"></script>
</body>`);

fs.writeFileSync(path.resolve('api/public/regulator.html'), html, 'utf8');
console.log('Successfully generated api/public/regulator.html');
