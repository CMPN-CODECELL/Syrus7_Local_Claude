const fs = require('fs');
const path = require('path');

const srcPath = path.resolve('ui-stitch/new_trade_atomicbridge/code.html');
let html = fs.readFileSync(srcPath, 'utf8');

// 1. Replace Tailwind CDN with local vendor
html = html.replace('https://cdn.tailwindcss.com', '/vendor/tailwind.js');

// 2. Add app.js and toast before </body>
html = html.replace('</body>', '  <!-- Toast Notification Container -->\n  <div data-toast class="fixed bottom-6 right-6 z-50 hidden max-w-md p-4 rounded-lg shadow-xl text-white font-medium transition-all"></div>\n  <script type="module" src="/app.js"></script>\n</body>');

// 3. Update Header Nav links
const oldNav = `<nav class="flex items-center gap-space-xs" data-active-classes="bg-primary text-on-primary font-label-md"><a class="font-label-md text-label-md text-on-primary-container hover:text-on-primary px-space-md py-1.5 rounded transition-colors" data-path="desk" href="#">Desk</a><a class="font-label-md text-label-md text-on-primary-container hover:text-on-primary px-space-md py-1.5 rounded transition-colors" data-path="trades" href="#">Trades</a><a class="font-label-md text-label-md text-on-primary-container hover:text-on-primary px-space-md py-1.5 rounded transition-colors" data-path="approvals" href="#">Approvals</a><a class="font-label-md text-label-md text-on-primary-container hover:text-on-primary px-space-md py-1.5 rounded transition-colors" data-path="accounts" href="#">Accounts</a><a class="font-label-md text-label-md text-on-primary-container hover:text-on-primary px-space-md py-1.5 rounded transition-colors" data-path="issuance" href="#">Issuance</a></nav>`;

const newNav = `<nav class="flex items-center gap-space-xs">
  <a class="font-label-md text-label-md text-on-primary-container hover:text-on-primary px-space-md py-1.5 rounded transition-colors" href="/">Desk</a>
  <a aria-current="page" class="px-space-md py-1.5 rounded transition-colors bg-primary text-on-primary font-label-md" href="/new-trade.html">+ New Propose</a>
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

// 5. Replace Form block with bound inputs
const formStart = html.indexOf('<form class="flex flex-col gap-space-lg"');
const formEnd = html.indexOf('</form>', formStart) + 7;
if (formStart === -1 || formEnd === -1) throw new Error('Form not found');

const boundForm = `
<form data-action="propose" class="flex flex-col gap-space-lg">
  <!-- Field 1: Counterparty Bank -->
  <div class="flex flex-col gap-space-xs">
    <label class="font-label-md text-label-md text-primary flex items-center justify-between">
      <span>Counterparty bank</span>
      <span class="font-label-sm text-label-sm text-outline">Verified LEI active</span>
    </label>
    <div class="relative">
      <select name="cparty" class="w-full h-[38px] bg-surface-container-lowest rounded-[6px] px-space-md pr-8 font-body-md text-body-md text-primary appearance-none focus:outline-none border border-[#D3DBD9]">
        <option value="BankB1MSP" selected>Bank B1 — Singapore Treasury (BankB1MSP)</option>
        <option value="BankA1MSP">Bank A1 — Mumbai Treasury (BankA1MSP)</option>
      </select>
      <span class="material-symbols-outlined absolute right-2.5 top-2.5 pointer-events-none text-[20px] text-outline">expand_more</span>
    </div>
    <div class="flex items-center gap-space-xs mt-1 text-on-surface-variant font-body-sm text-body-sm">
      <span class="w-2 h-2 rounded-full bg-secondary"></span>
      <span>Direct liquidity corridor • Bilateral credit limit: ₹1,200,000,000</span>
    </div>
  </div>

  <!-- Currency Exchange Matrix -->
  <div class="flex flex-col gap-space-md p-space-md bg-surface-container-low rounded-[8px]">
    <!-- Field 2: You Send (INR) -->
    <div class="flex flex-col gap-space-xs">
      <div class="flex items-center justify-between">
        <span class="font-label-md text-label-md text-primary">You send (paise minor units)</span>
        <span class="font-label-sm text-label-sm text-on-tertiary-container font-medium">Indian Rupee (INR)</span>
      </div>
      <div class="relative flex items-center">
        <input type="hidden" name="ccyA" value="INR" />
        <div class="absolute left-3 flex items-center gap-space-xs">
          <span class="px-2 py-0.5 rounded-[4px] bg-[#D9922B] text-surface-container-lowest font-amount-sm text-amount-sm font-semibold">₹ INR</span>
        </div>
        <input name="amountA" class="w-full h-[42px] bg-surface-container-lowest rounded-[6px] pl-20 pr-space-md text-right font-amount-md text-amount-md text-[#8A5A0B] focus:outline-none border border-[#D3DBD9]" type="text" value="10000000000" placeholder="10000000000"/>
      </div>
      <div class="flex items-center justify-between font-body-sm text-body-sm text-on-surface-variant px-space-xs">
        <span>₹ 100,000,000.00 (10,000,000,000 minor units)</span>
        <span>RBI RTGS Account</span>
      </div>
    </div>

    <!-- Intersecting Overlap Motif Node -->
    <div class="relative flex items-center justify-center my-space-xs">
      <div class="w-full h-px bg-surface-container-high"></div>
      <div class="absolute bg-surface-container-low px-space-md flex items-center gap-space-sm">
        <div class="relative flex items-center w-8 h-6">
          <div class="w-5 h-5 rounded-full bg-[#D9922B] opacity-90"></div>
          <div class="w-5 h-5 rounded-full bg-[#167C8B] opacity-90 -ml-2.5 mix-blend-multiply"></div>
        </div>
        <span class="font-label-sm text-label-sm text-outline">Mutual atomicity lock</span>
      </div>
    </div>

    <!-- Field 3: You Receive (SGD) -->
    <div class="flex flex-col gap-space-xs">
      <div class="flex items-center justify-between">
        <span class="font-label-md text-label-md text-primary">You receive (cents minor units)</span>
        <span class="font-label-sm text-label-sm text-secondary font-medium">Singapore Dollar (SGD)</span>
      </div>
      <div class="relative flex items-center">
        <input type="hidden" name="ccyB" value="SGD" />
        <div class="absolute left-3 flex items-center gap-space-xs">
          <span class="px-2 py-0.5 rounded-[4px] bg-[#167C8B] text-surface-container-lowest font-amount-sm text-amount-sm font-semibold">S$ SGD</span>
        </div>
        <input name="amountB" class="w-full h-[42px] bg-surface-container-lowest rounded-[6px] pl-20 pr-space-md text-right font-amount-md text-amount-md text-[#0F5560] focus:outline-none border border-[#D3DBD9]" type="text" value="160000000" placeholder="160000000"/>
      </div>
      <div class="flex items-center justify-between font-body-sm text-body-sm text-on-surface-variant px-space-xs">
        <span>S$ 1,600,000.00 (160,000,000 minor units)</span>
        <span class="font-amount-sm text-amount-sm text-secondary">MAS MEPS+ Settlement</span>
      </div>
    </div>
  </div>

  <!-- Field 4: Agreed Exchange Rate -->
  <div class="flex flex-col gap-space-xs">
    <div class="flex items-center justify-between">
      <label class="font-label-md text-label-md text-primary">Agreed exchange rate</label>
      <span class="font-label-sm text-label-sm text-outline">Bilateral negotiation</span>
    </div>
    <div class="grid grid-cols-1 md:grid-cols-2 gap-space-md">
      <div class="relative">
        <input name="fxRate" class="w-full h-[38px] bg-surface-container-lowest rounded-[6px] px-space-md font-amount-sm text-amount-sm text-primary focus:outline-none border border-[#D3DBD9]" type="text" value="0.016" placeholder="0.016"/>
      </div>
      <div class="relative">
        <input class="w-full h-[38px] bg-surface-container rounded-[6px] px-space-md font-amount-sm text-amount-sm text-on-surface-variant focus:outline-none cursor-default border border-[#D3DBD9]" readonly type="text" value="62.5000 INR per 1 SGD"/>
      </div>
    </div>
  </div>

  <!-- Field 5: Cut-off Windows -->
  <div class="grid grid-cols-1 md:grid-cols-2 gap-space-md">
    <div class="flex flex-col gap-space-xs">
      <label class="font-label-md text-label-md text-primary">Acceptance timeout (seconds)</label>
      <input name="acceptBySec" class="w-full h-[38px] bg-surface-container-lowest rounded-[6px] px-space-md font-amount-sm text-amount-sm text-primary focus:outline-none border border-[#D3DBD9]" type="number" value="300"/>
    </div>
    <div class="flex flex-col gap-space-xs">
      <label class="font-label-md text-label-md text-primary">Settlement cutoff (seconds)</label>
      <input name="cutoffSec" class="w-full h-[38px] bg-surface-container-lowest rounded-[6px] px-space-md font-amount-sm text-amount-sm text-primary focus:outline-none border border-[#D3DBD9]" type="number" value="600"/>
    </div>
  </div>

  <!-- Field 6: Reference -->
  <div class="flex flex-col gap-space-xs">
    <label class="font-label-md text-label-md text-primary">Internal reference / Memo</label>
    <input name="reference" class="w-full h-[38px] bg-surface-container-lowest rounded-[6px] px-space-md font-amount-sm text-amount-sm text-primary focus:outline-none border border-[#D3DBD9]" type="text" value="TR-CORR-2025-AUG-0941"/>
  </div>

  <!-- Action Footer Section -->
  <div class="pt-space-md flex flex-col gap-space-md bg-surface-container-low/20 p-space-md rounded-[8px] border border-[#D3DBD9]">
    <div class="flex items-center justify-between pt-space-xs">
      <a href="/" class="h-[38px] px-space-lg rounded-[6px] bg-surface-container-lowest text-on-surface-variant hover:text-primary transition-colors font-label-md text-label-md flex items-center border border-[#D3DBD9]">
        &larr; Back to Desk
      </a>
      <button type="submit" class="h-[40px] px-space-xl rounded-[6px] bg-primary hover:bg-primary-container text-white font-label-md text-label-md font-semibold transition-colors cursor-pointer shadow-sm">
        Propose trade &rarr;
      </button>
    </div>
  </div>
</form>

<!-- Post-Proposal Bilateral Share Box -->
<div data-bind="share-box" class="hidden mt-6 p-5 rounded-[12px] bg-emerald-50 border-2 border-emerald-400 flex flex-col gap-4 shadow-md">
  <div class="flex items-center justify-between">
    <div class="flex items-center gap-2">
      <span class="w-3 h-3 rounded-full bg-emerald-500 animate-pulse"></span>
      <span class="font-headline-sm text-emerald-950 font-bold">Proposal Committed to Ledger</span>
    </div>
    <span data-bind="proposed-trade-id" class="px-2.5 py-1 bg-white font-amount-md font-bold text-primary rounded border border-emerald-300">T-xxxx</span>
  </div>
  <p class="text-xs text-emerald-800 leading-relaxed">
    Copy the bilateral details below and share them with the counterparty (<strong class="text-emerald-950">Bank B1</strong>). The counterparty must paste this JSON into their Trade Detail Accept screen.
  </p>
  <textarea data-bind="details-json" readonly class="w-full h-32 p-3 font-mono text-xs bg-white border border-emerald-300 rounded text-slate-900 resize-none select-all focus:outline-none"></textarea>
  <div class="flex items-center justify-between">
    <button type="button" data-action="copy-share" class="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white font-label-md text-xs font-semibold rounded-[6px] flex items-center gap-1.5 transition-colors cursor-pointer shadow-xs">
      <span class="material-symbols-outlined text-[16px]">content_copy</span> Copy Bilateral Details
    </button>
    <a data-bind="view-trade-link" href="/trade.html" class="px-4 py-2 bg-primary hover:bg-primary-container text-white font-label-md text-xs font-semibold rounded-[6px] transition-colors">
      View in Trade Desk &rarr;
    </a>
  </div>
</div>
`;

html = html.slice(0, formStart) + boundForm + html.slice(formEnd);

fs.writeFileSync(path.resolve('api/public/new-trade.html'), html, 'utf8');
console.log('Successfully generated api/public/new-trade.html');
