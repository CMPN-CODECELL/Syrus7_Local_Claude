const fs = require('fs');
const path = require('path');

// --- COMMON STYLES AND CONFIG FOR HIGHER READABILITY AND POLISH ---

const SCALED_TAILWIND_FONT_CONFIG = `"fontSize":{
  "label-sm":["13px",{"lineHeight":"16px","fontWeight":"600"}],
  "body-sm":["14px",{"lineHeight":"18px","fontWeight":"400"}],
  "label-md":["15px",{"lineHeight":"20px","fontWeight":"600"}],
  "body-md":["16px",{"lineHeight":"24px","fontWeight":"400"}],
  "body-lg":["18px",{"lineHeight":"26px","fontWeight":"400"}],
  "amount-sm":["16px",{"lineHeight":"20px","letterSpacing":"0em","fontWeight":"600"}],
  "amount-md":["20px",{"lineHeight":"26px","letterSpacing":"0em","fontWeight":"600"}],
  "amount-lg":["30px",{"lineHeight":"34px","letterSpacing":"-0.01em","fontWeight":"700"}],
  "headline-sm":["18px",{"lineHeight":"24px","letterSpacing":"0em","fontWeight":"600"}],
  "headline-md":["22px",{"lineHeight":"28px","letterSpacing":"-0.01em","fontWeight":"600"}],
  "headline-lg":["26px",{"lineHeight":"32px","letterSpacing":"-0.015em","fontWeight":"700"}],
  "headline-xl":["34px",{"lineHeight":"42px","letterSpacing":"-0.02em","fontWeight":"700"}],
  "headline-xl-mobile":["28px",{"lineHeight":"34px","letterSpacing":"-0.01em","fontWeight":"600"}]
}`;

const COMMON_CSS_TOUCHUPS = `
/* Global Readability and High-Contrast Typography */
html { font-size: 16px; }
table { font-size: 14px; }
table th { font-size: 13px !important; font-weight: 700 !important; letter-spacing: 0.03em; }
table td { font-size: 14px !important; }
input, select, textarea { font-size: 14px !important; }
.node-pill { transition: all 0.15s ease; }
.node-pill:hover { transform: translateY(-1px); }

/* Live Balance Animation Pulses */
@keyframes balanceCreditPulse {
  0% { background-color: rgba(16, 185, 129, 0.45); transform: scale(1.05); }
  50% { background-color: rgba(16, 185, 129, 0.2); }
  100% { background-color: transparent; transform: scale(1); }
}
@keyframes balanceDebitPulse {
  0% { background-color: rgba(245, 158, 11, 0.45); transform: scale(1.05); }
  50% { background-color: rgba(245, 158, 11, 0.2); }
  100% { background-color: transparent; transform: scale(1); }
}
.animate-balance-credit {
  animation: balanceCreditPulse 2s ease-out;
  border-radius: 4px;
}
.animate-balance-debit {
  animation: balanceDebitPulse 2s ease-out;
  border-radius: 4px;
}
`;

const CONSORTIUM_BAR_HTML = `<!-- Consortium Multi-Node Quick Switcher Bar -->
<div id="consortium-bar" class="fixed top-0 left-0 right-0 h-8 bg-[#071320] text-slate-200 border-b border-white/10 px-4 flex items-center justify-between text-xs z-50 select-none shadow-md">
  <div class="flex items-center gap-3">
    <div class="flex items-center gap-1.5 font-bold tracking-wider uppercase text-[11px] text-amber-400">
      <span class="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
      Consortium Nodes:
    </div>
    <div class="flex items-center gap-1.5" id="consortium-node-pills">
      <a href="http://localhost:3001/" class="node-pill px-2.5 py-0.5 rounded font-medium text-xs border border-white/10 hover:border-amber-400/60 hover:text-white transition-all flex items-center gap-1" data-port="3001">
        🏛️ RegA <span class="text-[11px] text-white/50">(RBI :3001)</span>
      </a>
      <a href="http://localhost:3002/" class="node-pill px-2.5 py-0.5 rounded font-medium text-xs border border-white/10 hover:border-cyan-400/60 hover:text-white transition-all flex items-center gap-1" data-port="3002">
        🏛️ RegB <span class="text-[11px] text-white/50">(MAS :3002)</span>
      </a>
      <a href="http://localhost:3003/" class="node-pill px-2.5 py-0.5 rounded font-medium text-xs border border-white/10 hover:border-blue-400/60 hover:text-white transition-all flex items-center gap-1" data-port="3003">
        🏦 Bank A1 <span class="text-[11px] text-white/50">(Mumbai :3003)</span>
      </a>
      <a href="http://localhost:3004/" class="node-pill px-2.5 py-0.5 rounded font-medium text-xs border border-white/10 hover:border-teal-400/60 hover:text-white transition-all flex items-center gap-1" data-port="3004">
        🏦 Bank B1 <span class="text-[11px] text-white/50">(SG :3004)</span>
      </a>
      <a href="http://localhost:3005/" class="node-pill px-2.5 py-0.5 rounded font-medium text-xs border border-white/10 hover:border-purple-400/60 hover:text-white transition-all flex items-center gap-1" data-port="3005">
        🔍 Auditor <span class="text-[11px] text-white/50">(:3005)</span>
      </a>
    </div>
  </div>
  <div class="hidden sm:flex items-center gap-3 text-[11px] text-white/70 font-mono">
    <span>Channel: <strong class="text-white">settlement</strong></span>
    <span>•</span>
    <span>Chaincode: <strong class="text-emerald-400">settlement-cc:local</strong></span>
  </div>
</div>
`;

function applySharedTouchups(html, pageName) {
  // 1. Vendor Tailwind
  html = html.replace(/https:\/\/cdn\.tailwindcss\.com/g, '/vendor/tailwind.js');

  // 2. Scale font tokens in tailwind.config
  const fontRegex = /"fontSize":\{[\s\S]*?\}\}\}\};<\/script>/;
  if (fontRegex.test(html)) {
    html = html.replace(fontRegex, `${SCALED_TAILWIND_FONT_CONFIG}}}};</script>`);
  }

  // 3. Inject CSS in <style>
  if (html.includes('</style>')) {
    html = html.replace('</style>', `${COMMON_CSS_TOUCHUPS}</style>`);
  }

  // 4. Adjust existing header, aside, main positions for 32px (top-8) consortium bar
  // NOTE: MUST RUN BEFORE inserting #consortium-bar so consortium-bar stays at top-0!
  html = html.replace(/class="([^"]*?)fixed top-0 left-0 right-0([^"]*?)"/g, 'class="$1fixed top-8 left-0 right-0$2"');
  html = html.replace(/class="([^"]*?)top-16([^"]*?)"/g, 'class="$1top-24$2"');
  html = html.replace(/class="([^"]*?)pt-16([^"]*?)"/g, 'class="$1pt-24$2"');

  // 5. Inject Consortium bar after <body> (now it stays top-0)
  const bodyIdx = html.indexOf('<body');
  if (bodyIdx !== -1) {
    const bodyClose = html.indexOf('>', bodyIdx) + 1;
    html = html.slice(0, bodyClose) + '\n' + CONSORTIUM_BAR_HTML + html.slice(bodyClose);
  }

  // 6. Ensure toast and app.js before </body>
  if (!html.includes('data-toast')) {
    html = html.replace('</body>', `  <!-- Toast Notification Container -->\n  <div data-toast class="fixed bottom-6 right-6 z-50 hidden max-w-md p-4 rounded-lg shadow-xl text-white font-medium transition-all"></div>\n  <script type="module" src="/app.js"></script>\n</body>`);
  }

  return html;
}

// Build 1: index.html
function buildIndex() {
  const src = path.resolve('ui-stitch/trader_desk_atomicbridge/code.html');
  let html = fs.readFileSync(src, 'utf8');

  // Top Nav
  const navStart = html.indexOf('<nav class="flex items-center gap-space-xs"');
  const navEnd = html.indexOf('</nav>', navStart) + 6;
  const oldNav = html.substring(navStart, navEnd);
  const newNav = `<nav class="flex items-center gap-space-xs">
    <a aria-current="page" class="px-space-md py-1.5 rounded transition-colors bg-primary text-on-primary font-label-md font-bold" href="/">Desk</a>
    <a class="font-label-md text-label-md text-on-primary-container hover:text-on-primary px-space-md py-1.5 rounded transition-colors" href="/new-trade.html">+ New Propose</a>
    <a class="font-label-md text-label-md text-on-primary-container hover:text-on-primary px-space-md py-1.5 rounded transition-colors" href="/trade.html">Trade Detail</a>
    <a class="font-label-md text-label-md text-on-primary-container hover:text-on-primary px-space-md py-1.5 rounded transition-colors" href="/regulator.html">Regulator</a>
    <a class="font-label-md text-label-md text-on-primary-container hover:text-on-primary px-space-md py-1.5 rounded transition-colors" href="/auditor.html">Auditor</a>
  </nav>`;
  html = html.slice(0, navStart) + newNav + html.slice(navEnd);

  // Filter pills and header count
  html = html.replace(
    '<span class="px-2.5 py-0.5 text-xs font-amount-sm bg-surface-container text-primary font-medium rounded-full">4 active in corridor</span>',
    '<span data-bind="open-trades-count" class="px-2.5 py-0.5 text-xs font-amount-sm bg-surface-container text-primary font-medium rounded-full">--</span>'
  );
  html = html.replace(
    /<div class="inline-flex bg-\[#F3F5F4\] p-1 rounded-md border border-\[#D3DBD9\]">[\s\S]*?<\/div>\s*<\/div>/,
    `<div class="inline-flex bg-[#F3F5F4] p-1 rounded-md border border-[#D3DBD9]" id="trades-filter-group">
<button data-filter="all" class="px-3 py-1 font-label-md text-label-md bg-white text-primary rounded-[4px] border border-[#D3DBD9] shadow-xs font-bold" type="button">All trades</button>
<button data-filter="pending" class="px-3 py-1 font-label-md text-label-md text-on-surface-variant hover:text-primary transition-colors" type="button">Pending commit</button>
<button data-filter="settled" class="px-3 py-1 font-label-md text-label-md text-on-surface-variant hover:text-primary transition-colors" type="button">Settled</button>
</div>
</div>`
  );

  // User badge
  const rightStart = html.indexOf('<div class="flex items-center gap-space-md">');
  const hEnd = html.indexOf('</header>', rightStart);
  const newHeaderRight = `<div class="flex items-center gap-space-md">
    <div class="flex items-center gap-space-xs px-space-sm py-1 rounded bg-primary border border-on-primary-fixed-variant">
      <span class="w-2 h-2 rounded-full bg-secondary-fixed animate-pulse"></span>
      <span class="font-amount-sm text-amount-sm text-on-primary font-bold">LIVE</span>
      <span class="text-on-primary-container font-label-sm text-label-sm">•</span>
      <span class="font-label-sm text-label-sm text-on-primary font-bold" data-bind="org-name">Bank A1</span>
      <span class="font-label-sm text-label-sm text-outline-variant font-mono" data-bind="msp">BankA1MSP</span>
    </div>
    <div class="h-6 w-px bg-on-primary-fixed-variant"></div>
    <div class="flex items-center gap-space-sm">
      <div class="text-right">
        <div class="font-label-sm text-[11px] text-on-primary-container uppercase font-semibold">Active Operator</div>
        <select data-role="identity" class="bg-primary text-on-primary text-xs rounded border border-outline/30 px-2 py-0.5 focus:outline-none focus:ring-1 focus:ring-secondary-fixed cursor-pointer font-mono"></select>
      </div>
      <div class="w-8 h-8 rounded-full bg-primary flex items-center justify-center">
        <span class="material-symbols-outlined text-on-primary text-[18px]">person</span>
      </div>
    </div>
  </div>`;
  html = html.slice(0, rightStart) + newHeaderRight + html.slice(hEnd);

  // Trades list template
  const tradeHeaderIndex = html.indexOf('<div class="col-span-3 text-right">Settlement status &amp; action</div>');
  const tradeRowsStart = html.indexOf('<!-- Row 1:', tradeHeaderIndex);
  const tradeRowsEnd = html.indexOf('<!-- Corridor Bilateral Contract Details Banner -->', tradeRowsStart);

  const templateTradeBlock = `
<!-- Dynamic Trades List -->
<div data-list="trades" class="flex flex-col divide-y divide-[#D3DBD9]">
  <template>
    <div class="grid grid-cols-12 items-center px-4 py-4 hover:bg-surface-bright/50 transition-colors">
      <!-- Left Metadata -->
      <div class="col-span-3 pr-3">
        <div class="flex items-center gap-2 flex-wrap mb-1">
          <a data-bind="trade-id" href="#" class="font-amount-md text-amount-md text-primary font-bold hover:underline font-mono">T-1048</a>
          <span data-bind="status" class="px-2.5 py-0.5 rounded-full font-mono text-xs font-bold uppercase">PROPOSED</span>
          <span data-bind="in-transit" class="hidden px-2 py-0.5 rounded-full font-mono text-xs font-bold bg-amber-100 text-amber-900 border border-amber-400 animate-pulse">IN TRANSIT</span>
        </div>
        <div class="font-body-md text-body-md font-medium text-on-surface">
          <span data-bind="proposer" class="font-mono text-xs text-[#8A5A0B]">BankA1MSP</span> &rarr; <span data-bind="cparty" class="font-mono text-xs text-[#0F5560]">BankB1MSP</span>
        </div>
        <div class="font-amount-sm text-amount-sm text-outline tabular-nums mt-0.5">
          <span data-bind="rate">Rate: 0.016</span>
        </div>
      </div>
      <!-- Central Twin-Lane Rail Component -->
      <div class="col-span-6 px-2">
        <div class="relative bg-surface-container-low p-2.5 rounded border border-[#D3DBD9]">
          <div class="absolute top-0 bottom-0 left-1/2 -translate-x-1/2 w-[2px] bg-primary z-20 flex flex-col justify-between items-center py-0.5">
            <span class="w-1.5 h-1 bg-primary"></span>
            <span class="text-[9px] bg-primary text-white font-amount-sm px-1 py-0 rounded-[1px] leading-tight font-bold">COMMIT</span>
            <span class="w-1.5 h-1 bg-primary"></span>
          </div>
          <!-- INR Leg -->
          <div class="relative h-7 w-full bg-white border border-[#D3DBD9] rounded mb-1 flex items-center justify-between px-2 overflow-hidden">
            <div class="flex items-center gap-1 z-10">
              <span class="font-label-sm text-xs text-[#8A5A0B] font-bold"><span data-bind="ccy-a">INR</span> leg (<span data-bind="leg-a-status">HOLD</span>)</span>
            </div>
            <div data-bind="leg-a-bar" class="absolute left-0 top-0 bottom-0 hatch-inr border-r-2 border-[#D9922B]" style="width: 50%;"></div>
            <span data-bind="amount-a" class="font-amount-sm text-amount-sm text-[#8A5A0B] font-bold tabular-nums z-10 ml-auto font-mono">₹ 100,000,000.00</span>
          </div>
          <!-- SGD Leg -->
          <div class="relative h-7 w-full bg-white border border-[#D3DBD9] rounded flex items-center justify-between px-2 overflow-hidden">
            <div class="flex items-center gap-1 z-10">
              <span class="font-label-sm text-xs text-[#0F5560] font-bold"><span data-bind="ccy-b">SGD</span> leg (<span data-bind="leg-b-status">HOLD</span>)</span>
            </div>
            <div data-bind="leg-b-bar" class="absolute left-0 top-0 bottom-0 hatch-sgd border-r-2 border-[#167C8B]" style="width: 50%;"></div>
            <span data-bind="amount-b" class="font-amount-sm text-amount-sm text-[#0F5560] font-bold tabular-nums z-10 ml-auto font-mono">S$ 1,600,000.00</span>
          </div>
        </div>
      </div>
      <!-- Right Status & Action -->
      <div class="col-span-3 pl-3 flex flex-col items-end gap-1.5">
        <span data-bind="countdown" class="font-amount-sm text-amount-sm font-semibold tabular-nums">--</span>
        <a data-bind="trade-action-link" href="/trade.html" class="mt-1 px-3.5 py-1.5 bg-white border-2 border-primary text-primary font-bold text-xs rounded-[6px] hover:bg-surface-container-low transition-colors shadow-xs">Manage &rarr;</a>
      </div>
    </div>
  </template>
</div>
</div>
</div>
`;
  html = html.slice(0, tradeRowsStart) + templateTradeBlock + html.slice(tradeRowsEnd);

  // Right Panel: Refusals & Accounts
  const panel1Start = html.indexOf('<!-- Panel 1: Needs You (Action Queue) -->');
  const asideEnd = html.indexOf('</aside>', panel1Start);

  const newRightPanels = `
<!-- Panel 1: Committed Refusals List -->
<div class="bg-surface-container-lowest border border-[#D3DBD9] rounded-[14px] p-5 shadow-sm">
  <div class="border-b border-[#D3DBD9] pb-3 mb-3">
    <div class="flex items-center justify-between">
      <h2 class="font-headline-sm text-headline-sm text-primary font-bold">Committed refusals</h2>
      <span class="px-2 py-0.5 rounded text-xs font-semibold bg-rose-100 text-rose-800 border border-rose-300">Permanent</span>
    </div>
    <p class="font-body-sm text-body-sm text-outline mt-0.5">Policy violations committed on chain</p>
  </div>
  <div data-list="refusals" class="flex flex-col divide-y divide-[#D3DBD9]">
    <template>
      <div class="py-3 first:pt-0">
        <div class="flex items-start justify-between gap-2 mb-1">
          <span data-bind="reasonCode" class="font-label-md text-label-md text-rose-800 font-bold">OUTSIDE_OPERATING_HOURS</span>
          <span data-bind="ruleVersion" class="font-mono text-xs bg-rose-100 text-rose-900 px-2 py-0.5 rounded font-bold">v1</span>
        </div>
        <div class="flex items-center justify-between text-xs text-outline font-mono">
          <span data-bind="tradeId" class="text-primary font-semibold">T-1042</span>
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
      <h2 class="font-headline-sm text-headline-sm text-primary font-bold">Liquidity accounts</h2>
      <span class="font-amount-sm text-amount-sm text-secondary font-bold">Private Balances</span>
    </div>
    <p class="font-body-sm text-body-sm text-outline mt-0.5">Per-bank private collection holdings</p>
  </div>
  <div data-list="accounts" class="flex flex-col gap-4">
    <template>
      <div class="flex flex-col gap-2 p-3 bg-surface-container-low rounded border border-[#D3DBD9] transition-all duration-300">
        <div class="flex items-center justify-between">
          <div class="flex items-center gap-1.5">
            <span data-bind="ccy-dot" class="w-2.5 h-2.5 rounded-[2px] bg-primary"></span>
            <span data-bind="ccy" class="font-label-md text-label-md font-bold text-primary font-mono">INR</span>
          </div>
          <span data-bind="status" class="font-label-sm text-xs px-2 py-0.5 bg-surface-container text-primary rounded font-bold uppercase">ACTIVE</span>
        </div>
        <div class="flex justify-between items-baseline">
          <span class="text-xs text-outline font-semibold">Available:</span>
          <span data-bind="available" class="font-amount-md text-amount-md text-primary font-bold tabular-nums font-mono">₹ 0.00</span>
        </div>
        <div class="flex justify-between items-baseline text-xs text-outline font-semibold">
          <span>Held:</span>
          <span data-bind="held" class="font-amount-sm font-semibold tabular-nums text-on-tertiary-container font-mono">₹ 0.00</span>
        </div>
      </div>
    </template>
  </div>
</div>
`;
  html = html.slice(0, panel1Start) + newRightPanels + html.slice(asideEnd);

  html = applySharedTouchups(html, 'index.html');
  fs.writeFileSync(path.resolve('api/public/index.html'), html, 'utf8');
  console.log('[OK] Built api/public/index.html');
}

// Build 2: new-trade.html
function buildNewTrade() {
  const src = path.resolve('ui-stitch/new_trade_atomicbridge/code.html');
  let html = fs.readFileSync(src, 'utf8');

  // Header Nav
  const navStart = html.indexOf('<nav class="flex items-center gap-space-xs"');
  const navEnd = html.indexOf('</nav>', navStart) + 6;
  const oldNav = html.substring(navStart, navEnd);
  const newNav = `<nav class="flex items-center gap-space-xs">
    <a class="font-label-md text-label-md text-on-primary-container hover:text-on-primary px-space-md py-1.5 rounded transition-colors" href="/">Desk</a>
    <a aria-current="page" class="px-space-md py-1.5 rounded transition-colors bg-primary text-on-primary font-label-md font-bold" href="/new-trade.html">+ New Propose</a>
    <a class="font-label-md text-label-md text-on-primary-container hover:text-on-primary px-space-md py-1.5 rounded transition-colors" href="/trade.html">Trade Detail</a>
    <a class="font-label-md text-label-md text-on-primary-container hover:text-on-primary px-space-md py-1.5 rounded transition-colors" href="/regulator.html">Regulator</a>
    <a class="font-label-md text-label-md text-on-primary-container hover:text-on-primary px-space-md py-1.5 rounded transition-colors" href="/auditor.html">Auditor</a>
  </nav>`;
  html = html.slice(0, navStart) + newNav + html.slice(navEnd);

  // User badge
  const rightStart = html.indexOf('<div class="flex items-center gap-space-md">');
  const hEnd = html.indexOf('</header>', rightStart);
  const newHeaderRight = `<div class="flex items-center gap-space-md">
    <div class="flex items-center gap-space-xs px-space-sm py-1 rounded bg-primary border border-on-primary-fixed-variant">
      <span class="w-2 h-2 rounded-full bg-secondary-fixed animate-pulse"></span>
      <span class="font-amount-sm text-amount-sm text-on-primary font-bold">LIVE</span>
      <span class="text-on-primary-container font-label-sm text-label-sm">•</span>
      <span class="font-label-sm text-label-sm text-on-primary font-bold" data-bind="org-name">Bank A1</span>
      <span class="font-label-sm text-label-sm text-outline-variant font-mono" data-bind="msp">BankA1MSP</span>
    </div>
    <div class="h-6 w-px bg-on-primary-fixed-variant"></div>
    <div class="flex items-center gap-space-sm">
      <div class="text-right">
        <div class="font-label-sm text-[11px] text-on-primary-container uppercase font-semibold">Active Operator</div>
        <select data-role="identity" class="bg-primary text-on-primary text-xs rounded border border-outline/30 px-2 py-0.5 focus:outline-none focus:ring-1 focus:ring-secondary-fixed cursor-pointer font-mono"></select>
      </div>
      <div class="w-8 h-8 rounded-full bg-primary flex items-center justify-center">
        <span class="material-symbols-outlined text-on-primary text-[18px]">person</span>
      </div>
    </div>
  </div>`;
  html = html.slice(0, rightStart) + newHeaderRight + html.slice(hEnd);

  // Replace Entire Mockup Workbench with Working Propose Form, Hidden Share Box, and Clean Rails Panel
  const wbStart = html.indexOf('<!-- Main Two-Column Workbench Layout -->');
  const mainEnd = html.indexOf('</main>', wbStart);

  const newWorkbench = `<!-- Main Two-Column Workbench Layout -->
<div class="grid grid-cols-1 lg:grid-cols-12 gap-space-lg items-start">
  <!-- LEFT COLUMN: The Deal Form & Bilateral Proposal (7 cols) -->
  <div class="lg:col-span-7 flex flex-col gap-space-lg">
    <div class="bg-surface-container-lowest rounded-[14px] p-space-lg border border-[#D3DBD9] shadow-sm flex flex-col gap-space-md">
      <div class="flex items-center justify-between pb-space-sm border-b border-[#D3DBD9]">
        <div>
          <h2 class="font-headline-md text-headline-md text-primary font-bold">Bilateral Cross-Border Ticket</h2>
          <p class="font-body-sm text-body-sm text-on-surface-variant mt-0.5">Parameters hashed with bilateral secret salt. Holds escrowed atomically upon commit.</p>
        </div>
        <span class="px-3 py-1 rounded-full text-xs font-bold bg-blue-100 text-blue-900 border border-blue-300">Phase 1: Propose</span>
      </div>

      <form data-action="propose" class="flex flex-col gap-space-md">
        <!-- Twin Leg Exchange Matrix -->
        <div class="grid grid-cols-1 md:grid-cols-2 gap-space-md">
          <!-- Selling Leg (Proposer Holds) -->
          <div class="p-space-md bg-surface-container-low rounded-[8px] border border-[#D3DBD9] space-y-space-xs">
            <div class="flex items-center justify-between pb-1 border-b border-[#D3DBD9]">
              <span class="font-label-sm text-xs text-[#8A5A0B] uppercase font-bold tracking-wider">Selling Leg (Proposer Holds)</span>
              <span class="w-2.5 h-2.5 rounded-full bg-[#D9922B]"></span>
            </div>
            <div class="space-y-1">
              <label class="font-label-sm text-xs text-outline font-semibold">Currency</label>
              <select name="ccyA" class="w-full h-10 px-3 bg-white border border-[#D3DBD9] rounded text-sm font-mono font-bold">
                <option value="INR" selected>INR (Indian Rupee)</option>
                <option value="SGD">SGD (Singapore Dollar)</option>
              </select>
            </div>
            <div class="space-y-1">
              <label class="font-label-sm text-xs text-outline font-semibold">Amount (minor units)</label>
              <input name="amountA" type="text" value="100000000" class="w-full h-10 px-3 bg-white border border-[#D3DBD9] rounded text-sm font-mono font-bold text-right" required />
              <span class="text-[12px] text-outline font-mono block">100,000,000 minor = ₹ 1,000,000.00</span>
            </div>
          </div>

          <!-- Buying Leg (Counterparty Holds) -->
          <div class="p-space-md bg-surface-container-low rounded-[8px] border border-[#D3DBD9] space-y-space-xs">
            <div class="flex items-center justify-between pb-1 border-b border-[#D3DBD9]">
              <span class="font-label-sm text-xs text-[#0F5560] uppercase font-bold tracking-wider">Buying Leg (Counterparty Holds)</span>
              <span class="w-2.5 h-2.5 rounded-full bg-[#167C8B]"></span>
            </div>
            <div class="space-y-1">
              <label class="font-label-sm text-xs text-outline font-semibold">Currency</label>
              <select name="ccyB" class="w-full h-10 px-3 bg-white border border-[#D3DBD9] rounded text-sm font-mono font-bold">
                <option value="SGD" selected>SGD (Singapore Dollar)</option>
                <option value="INR">INR (Indian Rupee)</option>
              </select>
            </div>
            <div class="space-y-1">
              <label class="font-label-sm text-xs text-outline font-semibold">Amount (minor units)</label>
              <input name="amountB" type="text" value="1600000" class="w-full h-10 px-3 bg-white border border-[#D3DBD9] rounded text-sm font-mono font-bold text-right" required />
              <span class="text-[12px] text-outline font-mono block">1,600,000 minor = S$ 16,000.00</span>
            </div>
          </div>
        </div>

        <!-- Parameter Row -->
        <div class="grid grid-cols-1 md:grid-cols-3 gap-space-md">
          <div class="space-y-1">
            <label class="font-label-sm text-xs text-outline font-semibold">Counterparty MSP</label>
            <select name="cparty" class="w-full h-10 px-3 bg-white border border-[#D3DBD9] rounded text-sm font-mono font-bold">
              <option value="BankB1MSP" selected>BankB1MSP (Bank B1)</option>
              <option value="BankA1MSP">BankA1MSP (Bank A1)</option>
            </select>
          </div>
          <div class="space-y-1">
            <label class="font-label-sm text-xs text-outline font-semibold">FX Reference Rate</label>
            <input name="fxRate" type="text" value="0.016000" class="w-full h-10 px-3 bg-white border border-[#D3DBD9] rounded text-sm font-mono text-right font-bold" />
          </div>
          <div class="space-y-1">
            <label class="font-label-sm text-xs text-outline font-semibold">External Reference</label>
            <input name="reference" type="text" value="REF-PVP-TRADE-2026" class="w-full h-10 px-3 bg-white border border-[#D3DBD9] rounded text-sm font-mono font-bold" />
          </div>
        </div>

        <div class="flex items-center justify-between pt-3 border-t border-[#D3DBD9]">
          <div class="flex items-center gap-3 text-xs text-outline font-mono">
            <span>Accept By: <strong class="text-primary font-bold">300s</strong></span>
            <span>•</span>
            <span>Cutoff: <strong class="text-primary font-bold">600s</strong></span>
          </div>
          <button type="submit" class="h-11 px-6 bg-primary hover:bg-primary-container text-white font-bold text-sm rounded-[6px] shadow-sm active:scale-95 transition-all flex items-center gap-2">
            <span class="material-symbols-outlined text-[18px]">send</span>
            <span>Propose Bilateral Trade</span>
          </button>
        </div>
      </form>
    </div>

    <!-- Polish Enhanced Bilateral Share Box (HIDDEN initially) -->
    <div data-bind="share-box" class="hidden bg-emerald-50 border-2 border-emerald-500 rounded-[14px] p-space-lg space-y-space-md shadow-md animate-fade-in">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-emerald-200 pb-3">
        <div class="flex items-center gap-2">
          <span class="w-7 h-7 rounded-full bg-emerald-600 text-white flex items-center justify-center font-bold">✓</span>
          <div>
            <h3 class="font-headline-sm text-sm font-bold text-emerald-950">Trade Proposed & Proposer Hold Escrowed!</h3>
            <p class="text-xs text-emerald-800">Trade ID: <strong data-bind="share-trade-id" class="font-mono text-emerald-950 font-bold">T-PENDING</strong></p>
          </div>
        </div>
        <div class="flex items-center gap-2">
          <button type="button" data-action="copy-share" class="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded text-xs font-bold flex items-center gap-1.5 shadow-sm active:scale-95 transition-all">
            <span class="material-symbols-outlined text-[16px]">content_copy</span>
            <span>Copy Trade Details JSON</span>
          </button>
          <a href="http://localhost:3004/trade.html" target="_blank" class="px-4 py-2 bg-[#12263F] hover:bg-primary text-white rounded text-xs font-bold flex items-center gap-1.5 shadow-sm transition-all">
            <span class="material-symbols-outlined text-[16px]">open_in_new</span>
            <span>Open Bank B1 (:3004) to Accept &rarr;</span>
          </a>
        </div>
      </div>
      <div>
        <label class="text-xs font-bold text-emerald-900 block mb-1">Bilateral Trade Agreement Details (Includes Secret Agreement Salt):</label>
        <textarea readonly class="w-full h-32 p-3 bg-white border border-emerald-300 rounded font-mono text-xs text-slate-800 focus:outline-none select-all" data-bind="share-json"></textarea>
      </div>
    </div>
  </div>

  <!-- RIGHT COLUMN: Real-Time Corridor Verification & Settlement Rails (5 cols) -->
  <div class="lg:col-span-5 flex flex-col gap-space-lg">
    <div class="bg-surface-container-lowest rounded-[14px] p-space-lg border border-[#D3DBD9] shadow-sm flex flex-col gap-space-md">
      <div class="flex items-center justify-between pb-space-sm bg-surface-container-low/40 p-space-md rounded-[8px]">
        <div>
          <span class="font-headline-sm text-headline-sm text-primary font-bold">Pre-flight check</span>
          <span class="font-body-sm text-xs text-on-surface-variant block mt-0.5">Real-time jurisdictional and corridor rule validation</span>
        </div>
        <span class="px-3 py-1 rounded-full bg-emerald-100 text-emerald-900 font-label-sm text-xs font-bold border border-emerald-300 flex items-center gap-1">
          <span class="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
          6 Passed • 0 Failed
        </span>
      </div>

      <!-- India RTGS Rail -->
      <div class="p-space-sm rounded-[8px] bg-surface-container-low/60 border border-[#D3DBD9] flex flex-col gap-2">
        <div class="flex items-center justify-between py-1 bg-surface-container-low px-space-sm rounded-[4px]">
          <div class="flex items-center gap-space-xs">
            <span class="w-2.5 h-2.5 rounded-sm bg-[#D9922B]"></span>
            <span class="font-label-md text-xs text-primary font-bold">India — RBI RTGS Rail</span>
          </div>
          <span class="font-mono text-xs text-on-tertiary-container font-bold">Leg 1 • INR</span>
        </div>
        <div class="space-y-1.5 text-xs">
          <div class="flex items-center gap-2 text-emerald-800">
            <span class="material-symbols-outlined text-[16px] text-emerald-600">check_circle</span>
            <span class="font-semibold">Operating hours: Open (00:00 - 24:00 UTC)</span>
          </div>
          <div class="flex items-center gap-2 text-emerald-800">
            <span class="material-symbols-outlined text-[16px] text-emerald-600">check_circle</span>
            <span class="font-semibold">Per-trade exposure ceiling: Nominal</span>
          </div>
          <div class="flex items-center gap-2 text-emerald-800">
            <span class="material-symbols-outlined text-[16px] text-emerald-600">check_circle</span>
            <span class="font-semibold">Participant KYC & LEI token: Active on ledger</span>
          </div>
        </div>
      </div>

      <!-- Singapore MEPS+ Rail -->
      <div class="p-space-sm rounded-[8px] bg-surface-container-low/60 border border-[#D3DBD9] flex flex-col gap-2">
        <div class="flex items-center justify-between py-1 bg-surface-container-low px-space-sm rounded-[4px]">
          <div class="flex items-center gap-space-xs">
            <span class="w-2.5 h-2.5 rounded-sm bg-[#167C8B]"></span>
            <span class="font-label-md text-xs text-primary font-bold">Singapore — MAS MEPS+ Rail</span>
          </div>
          <span class="font-mono text-xs text-on-secondary-container font-bold">Leg 2 • SGD</span>
        </div>
        <div class="space-y-1.5 text-xs">
          <div class="flex items-center gap-2 text-emerald-800">
            <span class="material-symbols-outlined text-[16px] text-emerald-600">check_circle</span>
            <span class="font-semibold">Operating hours: Open (00:00 - 24:00 UTC)</span>
          </div>
          <div class="flex items-center gap-2 text-emerald-800">
            <span class="material-symbols-outlined text-[16px] text-emerald-600">check_circle</span>
            <span class="font-semibold">Per-trade exposure ceiling: Nominal</span>
          </div>
          <div class="flex items-center gap-2 text-emerald-800">
            <span class="material-symbols-outlined text-[16px] text-emerald-600">check_circle</span>
            <span class="font-semibold">Participant KYC & LEI token: Active on ledger</span>
          </div>
        </div>
      </div>

      <!-- Atomic Guarantee Safeguard -->
      <div class="p-space-sm rounded-[8px] bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2">
        <span class="material-symbols-outlined text-amber-600 text-[18px] shrink-0 mt-0.5">security</span>
        <div>
          <strong class="font-bold block">Atomic Guarantee Safeguard</strong>
          <span>Under the bilateral treaty, neither leg can be executed independently. Dual central bank endorsement (RegAMSP + RegBMSP) is required for final settlement.</span>
        </div>
      </div>
    </div>
  </div>
</div>
</div>
</div>
`;

  html = html.slice(0, wbStart) + newWorkbench + html.slice(mainEnd);

  html = applySharedTouchups(html, 'new-trade.html');
  fs.writeFileSync(path.resolve('api/public/new-trade.html'), html, 'utf8');
  console.log('[OK] Built api/public/new-trade.html');
}

// Build 3: trade.html
function buildTrade() {
  const src = path.resolve('ui-stitch/trade_t_1042_atomicbridge/code.html');
  let html = fs.readFileSync(src, 'utf8');

  // Header Nav
  const navStart = html.indexOf('<nav class="flex items-center gap-space-lg');
  const navEnd = html.indexOf('</nav>', navStart) + 6;
  const oldNav = html.substring(navStart, navEnd);
  const newNav = `<nav class="flex items-center gap-space-xs">
    <a class="font-label-md text-label-md text-on-primary-container hover:text-on-primary px-space-md py-1.5 rounded transition-colors" href="/">Desk</a>
    <a class="font-label-md text-label-md text-on-primary-container hover:text-on-primary px-space-md py-1.5 rounded transition-colors" href="/new-trade.html">+ New Propose</a>
    <a aria-current="page" class="px-space-md py-1.5 rounded transition-colors bg-primary text-on-primary font-label-md font-bold" href="/trade.html">Trade Detail</a>
    <a class="font-label-md text-label-md text-on-primary-container hover:text-on-primary px-space-md py-1.5 rounded transition-colors" href="/regulator.html">Regulator</a>
    <a class="font-label-md text-label-md text-on-primary-container hover:text-on-primary px-space-md py-1.5 rounded transition-colors" href="/auditor.html">Auditor</a>
  </nav>`;
  html = html.slice(0, navStart) + newNav + html.slice(navEnd);

  // User badge
  const rightStart = html.indexOf('<div class="flex items-center gap-space-md">');
  const hEnd = html.indexOf('</header>', rightStart);
  const newHeaderRight = `<div class="flex items-center gap-space-md">
    <div class="flex items-center gap-space-xs px-space-sm py-1 rounded bg-primary border border-on-primary-fixed-variant">
      <span class="w-2 h-2 rounded-full bg-secondary-fixed animate-pulse"></span>
      <span class="font-amount-sm text-amount-sm text-on-primary font-bold">LIVE</span>
      <span class="text-on-primary-container font-label-sm text-label-sm">•</span>
      <span class="font-label-sm text-label-sm text-on-primary font-bold" data-bind="org-name">Bank A1</span>
      <span class="font-label-sm text-label-sm text-outline-variant font-mono" data-bind="msp">BankA1MSP</span>
    </div>
    <div class="h-6 w-px bg-on-primary-fixed-variant"></div>
    <div class="flex items-center gap-space-sm">
      <div class="text-right">
        <div class="font-label-sm text-[11px] text-on-primary-container uppercase font-semibold">Active Operator</div>
        <select data-role="identity" class="bg-primary text-on-primary text-xs rounded border border-outline/30 px-2 py-0.5 focus:outline-none focus:ring-1 focus:ring-secondary-fixed cursor-pointer font-mono"></select>
      </div>
      <div class="w-8 h-8 rounded-full bg-primary flex items-center justify-center">
        <span class="material-symbols-outlined text-on-primary text-[18px]">person</span>
      </div>
    </div>
  </div>`;
  html = html.slice(0, rightStart) + newHeaderRight + html.slice(hEnd);

  // Trade Header & Actions (Accept with Paste button, Settle, Debits, Credits)
  const oldTradeHeadStart = html.indexOf('<!-- Trade Header & Context Block -->');
  const oldTradeHeadEnd = html.indexOf('<!-- Signature Large Twin-Lane Settlement Rail Panel -->', oldTradeHeadStart);

  const newTradeHead = `<!-- Trade Header & Context Block -->
<div class="bg-surface-container-lowest rounded-[14px] p-space-lg border border-[#D3DBD9] space-y-space-md shadow-sm">
  <div class="flex flex-wrap items-center justify-between gap-space-md border-b border-[#D3DBD9] pb-space-md">
    <div class="flex items-center gap-space-md">
      <div aria-hidden="true" class="relative flex items-center w-9 h-6 select-none">
        <span class="w-6 h-6 rounded-full bg-[#D9922B] opacity-95 inline-block"></span>
        <span class="w-6 h-6 rounded-full bg-[#167C8B] opacity-95 -ml-2.5 inline-block mix-blend-multiply"></span>
      </div>
      <div>
        <div class="flex items-center gap-3">
          <h1 class="font-headline-lg text-headline-lg text-primary tracking-tight font-bold">Trade <span data-bind="trade-id" class="font-mono">T-1042</span></h1>
          <span data-bind="trade-status" class="px-3 py-1 rounded-full font-mono font-bold text-xs bg-blue-100 text-blue-900 border border-blue-400">PROPOSED</span>
        </div>
        <p class="font-body-sm text-body-sm text-outline mt-0.5 font-mono">
          <span data-bind="trade-proposer" class="text-[#8A5A0B] font-bold">BankA1MSP</span> &rarr; <span data-bind="trade-cparty" class="text-[#0F5560] font-bold">BankB1MSP</span> | FX Rate: <span data-bind="trade-fx-rate">0.016</span>
        </p>
      </div>
    </div>

    <!-- Lifecycle Action Buttons -->
    <div class="flex flex-wrap items-center gap-2">
      <button type="button" data-action="settle" class="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded text-xs font-bold shadow-xs active:scale-95 transition-all flex items-center gap-1">
        <span class="material-symbols-outlined text-[16px]">handshake</span><span>Settle (Public Endorsement)</span>
      </button>
      <button type="button" data-action="credit-b" class="px-3 py-2 bg-[#0F5560] hover:opacity-90 text-white rounded text-xs font-bold shadow-xs active:scale-95 transition-all">
        Credit B (SGD)
      </button>
      <button type="button" data-action="credit-a" class="px-3 py-2 bg-[#8A5A0B] hover:opacity-90 text-white rounded text-xs font-bold shadow-xs active:scale-95 transition-all">
        Credit A (INR)
      </button>
      <button type="button" data-action="debit-a" class="px-3 py-2 bg-white border border-[#D3DBD9] hover:bg-slate-50 text-slate-700 rounded text-xs font-bold">
        Debit A
      </button>
      <button type="button" data-action="debit-b" class="px-3 py-2 bg-white border border-[#D3DBD9] hover:bg-slate-50 text-slate-700 rounded text-xs font-bold">
        Debit B
      </button>
      <button type="button" data-action="expire" class="px-3 py-2 bg-rose-50 text-rose-700 border border-rose-300 hover:bg-rose-100 rounded text-xs font-bold">
        Expire
      </button>
      <button type="button" data-action="cancel" class="px-3 py-2 bg-rose-50 text-rose-700 border border-rose-300 hover:bg-rose-100 rounded text-xs font-bold">
        Cancel
      </button>
    </div>
  </div>

  <!-- Bilateral Acceptance Area with Paste Button -->
  <form data-action="accept" class="p-4 bg-surface-container-low rounded-[8px] border border-[#D3DBD9] space-y-2">
    <div class="flex items-center justify-between">
      <div class="flex items-center gap-2">
        <span class="material-symbols-outlined text-secondary text-[18px]">verified</span>
        <span class="font-label-sm text-xs font-bold text-primary">Bilateral Counterparty Acceptance</span>
      </div>
      <button type="button" data-action="paste-clipboard" class="px-3 py-1 bg-white hover:bg-slate-100 text-slate-800 border border-[#D3DBD9] rounded text-xs font-bold flex items-center gap-1 shadow-2xs">
        <span class="material-symbols-outlined text-[15px]">content_paste</span>
        <span>Paste from Clipboard</span>
      </button>
    </div>
    <textarea name="details" rows="3" placeholder="Paste bilateral TradeDetail JSON (including secret agreement salt) here to accept..." class="w-full p-2.5 bg-white border border-[#D3DBD9] rounded text-xs font-mono select-all focus:outline-none focus:ring-1 focus:ring-secondary-fixed" required></textarea>
    <div class="flex justify-end">
      <button type="submit" class="px-5 py-2 bg-primary hover:bg-primary-container text-white font-bold text-xs rounded shadow-xs active:scale-95 transition-all flex items-center gap-1">
        <span class="material-symbols-outlined text-[16px]">check_circle</span>
        <span>Accept Trade & Place Counterparty Hold</span>
      </button>
    </div>
  </form>
</div>
`;
  html = html.slice(0, oldTradeHeadStart) + newTradeHead + html.slice(oldTradeHeadEnd);

  // History section in Column 2
  const historyStart = html.indexOf('<!-- Column 2: Ledger History -->');
  const historyEnd = html.indexOf('<!-- Pinned Structural Inspection Drawer', historyStart);

  const newHistoryBlock = `<!-- Column 2: Ledger Transaction History Trail Sheet -->
<div class="bg-surface-container-lowest rounded-[14px] p-space-lg border border-[#D3DBD9] flex flex-col justify-between shadow-sm">
  <div>
    <div class="flex items-center justify-between pb-space-xs border-b border-[#D3DBD9]">
      <h3 class="font-headline-sm text-headline-sm text-primary font-bold">Ledger transaction history trail</h3>
      <span class="font-label-sm text-xs text-outline font-mono">GetHistoryForKey</span>
    </div>
    <p class="font-body-sm text-xs text-outline my-2">Chronological record of committed ledger mutations.</p>
    <div class="overflow-x-auto w-full">
      <table class="w-full text-left border-collapse" data-list="history">
        <thead>
          <tr class="bg-surface-container-low border-b border-[#D3DBD9]">
            <th class="py-2 px-2 font-label-sm text-xs text-outline">Timestamp</th>
            <th class="py-2 px-2 font-label-sm text-xs text-outline">Key</th>
            <th class="py-2 px-2 font-label-sm text-xs text-outline">Tx ID</th>
            <th class="py-2 px-2 font-label-sm text-xs text-outline">State</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-[#F3F5F4] font-mono text-xs">
          <template>
            <tr class="hover:bg-slate-50 transition-colors">
              <td class="py-2 px-2 text-slate-500 whitespace-nowrap" data-bind="history-ts">-</td>
              <td class="py-2 px-2 font-bold text-primary whitespace-nowrap" data-bind="history-key">-</td>
              <td class="py-2 px-2 text-secondary select-all whitespace-nowrap" data-bind="history-tx">-</td>
              <td class="py-2 px-2 text-slate-700 break-all max-w-xs" data-bind="history-val">-</td>
            </tr>
          </template>
        </tbody>
      </table>
    </div>
  </div>
</div>
`;
  html = html.slice(0, historyStart) + newHistoryBlock + html.slice(historyEnd);

  html = applySharedTouchups(html, 'trade.html');
  fs.writeFileSync(path.resolve('api/public/trade.html'), html, 'utf8');
  console.log('[OK] Built api/public/trade.html');
}

// Build 4: regulator.html
function buildRegulator() {
  const src = path.resolve('ui-stitch/regulator_console/code.html');
  let html = fs.readFileSync(src, 'utf8');

  // Top Nav
  const navStart = html.indexOf('<nav class="flex items-center h-16 gap-space-xs"');
  const navEnd = html.indexOf('</nav>', navStart) + 6;
  const newNav = `<nav class="flex items-center gap-space-xs">
    <a class="font-label-md text-label-md text-on-primary-container hover:text-on-primary px-space-md py-1.5 rounded transition-colors" href="/">Desk</a>
    <a class="font-label-md text-label-md text-on-primary-container hover:text-on-primary px-space-md py-1.5 rounded transition-colors" href="/new-trade.html">+ New Propose</a>
    <a class="font-label-md text-label-md text-on-primary-container hover:text-on-primary px-space-md py-1.5 rounded transition-colors" href="/trade.html">Trade Detail</a>
    <a aria-current="page" class="px-space-md py-1.5 rounded transition-colors bg-primary text-on-primary font-label-md font-bold" href="/regulator.html">Regulator</a>
    <a class="font-label-md text-label-md text-on-primary-container hover:text-on-primary px-space-md py-1.5 rounded transition-colors" href="/auditor.html">Auditor</a>
  </nav>`;
  html = html.slice(0, navStart) + newNav + html.slice(navEnd);

  // User badge
  const rightStart = html.indexOf('<div class="flex items-center gap-space-lg shrink-0">');
  const hEnd = html.indexOf('</header>', rightStart);
  const newHeaderRight = `<div class="flex items-center gap-space-lg shrink-0">
    <div class="flex items-center gap-space-md px-space-md py-1.5 bg-surface-container-highest/10 rounded-lg border border-surface-dim/20">
      <div class="flex items-center gap-space-xs">
        <span class="w-2 h-2 rounded-full bg-secondary-fixed animate-pulse"></span>
        <span class="font-label-sm text-label-sm text-on-primary font-bold" data-bind="org-name">Regulator</span>
        <span class="font-label-sm text-label-sm text-on-primary-container font-mono" data-bind="msp">RegAMSP</span>
      </div>
      <span class="text-on-primary-container text-body-sm">|</span>
      <span class="font-label-sm text-label-sm text-on-primary-fixed-variant bg-primary-fixed px-space-xs py-0.5 rounded font-bold" data-bind="jur-name">JUR-A</span>
    </div>
    <div class="flex items-center gap-space-md pl-space-md border-l border-surface-dim/20">
      <div class="flex flex-col text-right">
        <span class="font-label-sm text-[11px] text-on-primary-container uppercase font-semibold">Active Operator</span>
        <select data-role="identity" class="bg-primary text-on-primary text-xs rounded border border-outline/30 px-2 py-0.5 focus:outline-none focus:ring-1 focus:ring-secondary-fixed cursor-pointer font-mono"></select>
      </div>
      <div class="w-8 h-8 rounded-full bg-primary flex items-center justify-center">
        <span class="material-symbols-outlined text-on-primary text-[18px]">gavel</span>
      </div>
    </div>
  </div>`;
  html = html.slice(0, rightStart) + newHeaderRight + html.slice(hEnd);

  // Reserve & Supply Section with Headroom & Attestation Form
  const reserveStart = html.indexOf('<!-- Top Section: Reserve & Supply Audit -->');
  const reserveEnd = html.indexOf('<!-- Navigation Tabs -->', reserveStart);

  const newReserveSection = `<!-- Top Section: Reserve & Supply Audit -->
<section class="bg-[#FFFFFF] rounded-[14px] border border-[#D3DBD9] p-space-lg flex flex-col gap-space-lg shadow-sm">
  <div class="flex flex-col md:flex-row md:items-start justify-between gap-space-md pb-space-sm border-b border-[#F3F5F4]">
    <div>
      <div class="flex items-center gap-2">
        <h2 class="font-headline-md text-headline-md text-[#12263F] font-bold">Reserve & Supply Solvency Oversight</h2>
        <span class="px-2.5 py-0.5 rounded text-xs font-bold bg-[#12263F] text-white" data-bind="jur-badge">JUR-A</span>
      </div>
      <p class="font-body-md text-body-md text-[#7C8A96] mt-space-xs">
        Real-time audit balance between RTGS locked collateral vault and tokenised currency in circulation.
      </p>
    </div>
    <div class="flex items-center gap-space-xs px-space-md py-1.5 bg-[#F3F5F4] border border-[#D3DBD9] rounded-[6px]">
      <span class="material-symbols-outlined text-[16px] text-[#8A5A0B]">verified</span>
      <span class="font-label-sm text-label-sm text-[#8A5A0B] font-bold">Audited 1:1 parity verified • Fabric private collections</span>
    </div>
  </div>

  <div class="grid grid-cols-1 lg:grid-cols-12 gap-space-lg items-center">
    <div class="lg:col-span-8 flex flex-col gap-space-md">
      <!-- Track 1: RTGS Reserve -->
      <div class="flex flex-col gap-space-xs">
        <div class="flex justify-between items-center font-body-sm text-body-sm">
          <span class="text-[#12263F] font-bold">Central Bank RTGS Reserve Vault</span>
          <span class="font-amount-md text-amount-md text-[#8A5A0B] tabular-nums font-bold font-mono" data-bind="reserve">₹ 0.00</span>
        </div>
        <div class="w-full h-8 bg-[#F3F5F4] border border-[#D3DBD9] flex items-center p-0.5 rounded">
          <div class="h-full bg-[#D9922B] w-full transition-all duration-300 rounded-sm"></div>
        </div>
      </div>
      <!-- Track 2: Tokens in circulation -->
      <div class="flex flex-col gap-space-xs">
        <div class="flex justify-between items-center font-body-sm text-body-sm">
          <span class="text-[#12263F] font-bold">Wholesale Tokens in Circulation</span>
          <span class="font-amount-md text-amount-md text-[#8A5A0B] tabular-nums font-bold font-mono" data-bind="supply">₹ 0.00</span>
        </div>
        <div class="w-full h-8 bg-[#F3F5F4] border border-[#D3DBD9] flex items-center p-0.5 rounded">
          <div class="h-full bg-[#167C8B] transition-all duration-300 rounded-sm" data-bind="reserve-bar" style="width: 0%;"></div>
        </div>
      </div>
    </div>
    <!-- Parity Callout -->
    <div class="lg:col-span-4 bg-[#F3F5F4] border border-[#D3DBD9] rounded-[8px] p-space-md flex flex-col justify-between h-full">
      <div class="flex items-center justify-between pb-space-sm border-b border-[#D3DBD9]">
        <span class="font-label-sm text-label-sm text-[#7C8A96] font-semibold">Available Headroom</span>
        <span class="font-headline-sm text-headline-sm text-[#12263F] font-bold tabular-nums font-mono" data-bind="headroom">₹ 0.00</span>
      </div>
      <div class="py-space-sm">
        <div class="flex items-start gap-space-sm">
          <span class="material-symbols-outlined text-[20px] text-[#0F5560] shrink-0 mt-0.5">lock</span>
          <p class="font-body-sm text-xs text-[#12263F]">
            1:1 backing enforced deterministically by chaincode. Headroom = RTGS Balance − Minted Supply.
          </p>
        </div>
      </div>
      <div class="pt-space-xs flex items-center justify-between font-label-sm text-xs text-[#7C8A96]">
        <span>Currency: <strong class="text-primary font-mono" data-bind="reserve-ccy">INR</strong></span>
        <span>Solvency: <strong class="text-emerald-700 font-mono font-bold">COLLATERALIZED</strong></span>
      </div>
    </div>
  </div>

  <!-- Attestation Form -->
  <form data-action="attest" class="p-space-md bg-surface-container-low rounded-[8px] border border-[#D3DBD9] flex flex-col md:flex-row md:items-center justify-between gap-space-md">
    <div class="flex items-center gap-space-md">
      <div class="w-9 h-9 rounded bg-[#12263F] text-white flex items-center justify-center shrink-0">
        <span class="material-symbols-outlined text-[20px]">account_balance</span>
      </div>
      <div>
        <h4 class="font-label-md text-sm font-bold text-[#12263F]">Attest Central Bank RTGS Balance</h4>
        <p class="font-body-sm text-xs text-[#7C8A96]">Publish new verified vault balance to expand sovereign issuance headroom.</p>
      </div>
    </div>
    <div class="flex flex-wrap items-center gap-2">
      <select name="ccy" class="h-10 px-2 text-xs border border-[#D3DBD9] rounded bg-white font-mono font-bold">
        <option value="INR">INR</option>
        <option value="SGD">SGD</option>
      </select>
      <input name="balance" type="text" placeholder="Balance minor units (e.g. 50000000000)" class="h-10 px-3 text-xs border border-[#D3DBD9] rounded bg-white font-mono w-56 font-bold" required />
      <input name="statementRef" type="text" placeholder="Statement Ref" class="h-10 px-3 text-xs border border-[#D3DBD9] rounded bg-white font-mono w-44" required />
      <button type="submit" class="h-10 px-4 bg-[#12263F] hover:bg-primary text-white text-xs font-bold rounded shadow-xs active:scale-95 transition-all">Attest Reserve</button>
    </div>
  </form>
</section>`;
  html = html.slice(0, reserveStart) + newReserveSection + html.slice(reserveEnd);

  // Rules & Operations Content
  const rulesStart = html.indexOf('<!-- Rules Tab Content: Two-Column Operational Layout -->');
  const rulesEnd = html.indexOf('<!-- Panel C: Action Bar & Rule Change Governance -->', rulesStart);

  const newRulesContent = `<!-- Operational Controls: Rules & Participant Operations -->
<div class="grid grid-cols-1 lg:grid-cols-12 gap-space-lg items-start">
  <!-- Panel A: Corridor Operating Parameters & Rules Form -->
  <section class="lg:col-span-6 bg-[#FFFFFF] rounded-[14px] border border-[#D3DBD9] p-space-lg flex flex-col gap-space-lg shadow-sm">
    <div class="pb-space-sm border-b border-[#F3F5F4] flex justify-between items-center">
      <div>
        <h3 class="font-headline-sm text-headline-sm text-[#12263F] font-bold">Corridor Operating Rules</h3>
        <p class="font-body-sm text-body-sm text-[#7C8A96] mt-space-xs">
          Smart-contract rules enforced during trade validation.
        </p>
      </div>
      <div class="px-2.5 py-1 bg-surface-container-high rounded border border-outline-variant font-mono text-xs font-bold">
        Rule Version: <strong class="text-primary" data-bind="rules-version">1</strong>
      </div>
    </div>

    <!-- Rules Form (data-action="rules") -->
    <form data-action="rules" data-bind="rules" class="flex flex-col gap-space-md">
      <div class="flex flex-col gap-space-sm">
        <label class="font-label-sm text-xs text-[#12263F] font-bold">Operating Hours & Minutes (0 to 1440)</label>
        <div class="grid grid-cols-3 gap-space-sm">
          <div class="flex flex-col gap-space-xs">
            <span class="font-body-sm text-xs text-[#7C8A96] font-semibold">Start minute</span>
            <input name="opStartMin" type="number" min="0" max="1440" class="h-10 px-space-md bg-[#FFFFFF] border border-[#D3DBD9] rounded-[6px] font-mono text-sm font-bold" value="0" required />
          </div>
          <div class="flex flex-col gap-space-xs">
            <span class="font-body-sm text-xs text-[#7C8A96] font-semibold">End minute</span>
            <input name="opEndMin" type="number" min="0" max="1440" class="h-10 px-space-md bg-[#FFFFFF] border border-[#D3DBD9] rounded-[6px] font-mono text-sm font-bold" value="1440" required />
          </div>
          <div class="flex flex-col gap-space-xs">
            <span class="font-body-sm text-xs text-[#7C8A96] font-semibold">UTC offset (min)</span>
            <input name="utcOffsetMin" type="number" class="h-10 px-space-md bg-[#FFFFFF] border border-[#D3DBD9] rounded-[6px] font-mono text-sm font-bold" value="330" required />
          </div>
        </div>
      </div>

      <div class="flex flex-col gap-space-md">
        <div class="flex flex-col gap-space-xs">
          <label class="font-label-sm text-xs text-[#12263F] font-bold">Per-trade gross limit (minor units)</label>
          <input name="maxTxAmount" type="text" class="h-10 px-space-md bg-[#FFFFFF] border border-[#D3DBD9] rounded-[6px] font-mono text-sm font-bold" value="100000000000" required />
        </div>
        <div class="flex flex-col gap-space-xs">
          <label class="font-label-sm text-xs text-[#12263F] font-bold">Max daily mint ceiling (minor units)</label>
          <input name="maxDailyMint" type="text" class="h-10 px-space-md bg-[#FFFFFF] border border-[#D3DBD9] rounded-[6px] font-mono text-sm font-bold" value="500000000000" required />
        </div>
        <div class="flex items-center gap-3 pt-1">
          <input name="halted" id="rules-halted" type="checkbox" class="w-4 h-4 accent-[#B5413A] rounded cursor-pointer" />
          <label for="rules-halted" class="font-label-md text-sm text-[#B5413A] font-bold cursor-pointer">Circuit breaker: Emergency corridor halt</label>
        </div>
      </div>

      <button type="submit" class="w-full h-10 bg-[#12263F] hover:bg-primary text-white font-bold text-xs rounded-[6px] shadow-xs active:scale-95 transition-all">
        Update Regulatory Rules
      </button>
    </form>
  </section>

  <!-- Panel B: Mint Collateral & Account Freeze Operations -->
  <section class="lg:col-span-6 flex flex-col gap-space-lg">
    <!-- Mint Form -->
    <div class="bg-[#FFFFFF] rounded-[14px] border border-[#D3DBD9] p-space-lg flex flex-col gap-space-md shadow-sm">
      <div class="pb-space-sm border-b border-[#F3F5F4]">
        <h3 class="font-headline-sm text-headline-sm text-[#12263F] font-bold">Mint Wholesale Tokens</h3>
        <p class="font-body-sm text-xs text-[#7C8A96] mt-space-xs">
          Issue token collateral backed by verified RTGS deposits.
        </p>
      </div>

      <form data-action="mint" class="flex flex-col gap-space-sm">
        <div class="grid grid-cols-2 gap-space-sm">
          <div>
            <label class="font-label-sm text-xs text-outline font-semibold">Currency</label>
            <select name="ccy" class="w-full h-10 px-2 text-xs border border-[#D3DBD9] rounded bg-white font-mono font-bold">
              <option value="INR">INR</option>
              <option value="SGD">SGD</option>
            </select>
          </div>
          <div>
            <label class="font-label-sm text-xs text-outline font-semibold">Recipient Bank</label>
            <select name="bank" class="w-full h-10 px-2 text-xs border border-[#D3DBD9] rounded bg-white font-mono font-bold">
              <option value="BankA1MSP">BankA1MSP (Bank A1)</option>
              <option value="BankB1MSP">BankB1MSP (Bank B1)</option>
            </select>
          </div>
        </div>
        <div>
          <label class="font-label-sm text-xs text-outline font-semibold">Amount (minor units)</label>
          <input name="amount" type="text" placeholder="e.g. 50000000000" class="w-full h-10 px-3 text-xs border border-[#D3DBD9] rounded bg-white font-mono font-bold" required />
        </div>
        <div>
          <label class="font-label-sm text-xs text-outline font-semibold">Unique RTGS Reference</label>
          <input name="rtgsRef" type="text" placeholder="e.g. RTGS-IN-2026-001" class="w-full h-10 px-3 text-xs border border-[#D3DBD9] rounded bg-white font-mono" required />
        </div>
        <button type="submit" class="w-full h-10 bg-[#0F5560] hover:opacity-90 text-white font-bold text-xs rounded-[6px] shadow-xs active:scale-95 transition-all">
          Mint Tokens to Bank Collection
        </button>
      </form>
    </div>

    <!-- Freeze / Unfreeze Form -->
    <div class="bg-[#FFFFFF] rounded-[14px] border border-[#D3DBD9] p-space-lg flex flex-col gap-space-md shadow-sm">
      <div class="pb-space-sm border-b border-[#F3F5F4]">
        <h3 class="font-headline-sm text-headline-sm text-[#12263F] font-bold">Institutional Freeze Control</h3>
        <p class="font-body-sm text-xs text-[#7C8A96] mt-space-xs">
          Regulator sanctions or emergency lock on institutional account.
        </p>
      </div>

      <form data-action="freeze" class="flex flex-col gap-space-sm">
        <div class="grid grid-cols-2 gap-space-sm">
          <div>
            <label class="font-label-sm text-xs text-outline font-semibold">Currency</label>
            <select name="ccy" class="w-full h-10 px-2 text-xs border border-[#D3DBD9] rounded bg-white font-mono font-bold">
              <option value="INR">INR</option>
              <option value="SGD">SGD</option>
            </select>
          </div>
          <div>
            <label class="font-label-sm text-xs text-outline font-semibold">Target Bank</label>
            <select name="bank" class="w-full h-10 px-2 text-xs border border-[#D3DBD9] rounded bg-white font-mono font-bold">
              <option value="BankA1MSP">BankA1MSP (Bank A1)</option>
              <option value="BankB1MSP">BankB1MSP (Bank B1)</option>
            </select>
          </div>
        </div>
        <div>
          <label class="font-label-sm text-xs text-outline font-semibold">Action</label>
          <select name="frozen" class="w-full h-10 px-2 text-xs border border-[#D3DBD9] rounded bg-white font-mono font-bold">
            <option value="true">Freeze Account (Halt Settlements)</option>
            <option value="false">Unfreeze Account (Restore Active Status)</option>
          </select>
        </div>
        <button type="submit" class="w-full h-10 bg-[#B5413A] hover:opacity-90 text-white font-bold text-xs rounded-[6px] shadow-xs active:scale-95 transition-all">
          Apply Freeze Directive
        </button>
      </form>
    </div>
  </section>
</div>`;
  html = html.slice(0, rulesStart) + newRulesContent + html.slice(rulesEnd);

  // Bottom Refusals: replace from Panel C through end of main
  const panelCStart = html.indexOf('<!-- Panel C: Action Bar & Rule Change Governance -->');
  const mainEnd = html.indexOf('</main>', panelCStart);

  const newBottomSection = `<!-- Refusals Log: Committed Sovereign Violations -->
<section class="bg-[#FFFFFF] rounded-[14px] border border-[#D3DBD9] overflow-hidden shadow-sm">
  <div class="p-space-md border-b border-[#D3DBD9] flex items-center justify-between bg-surface-container-lowest">
    <div>
      <h3 class="font-headline-sm text-headline-sm text-primary font-bold">Sovereign Refusal Audit Log</h3>
      <p class="font-body-sm text-xs text-on-surface-variant">Permanent ledger records of pre-flight policy violations</p>
    </div>
    <span class="px-2.5 py-1 rounded text-xs font-bold bg-rose-100 text-rose-800 border border-rose-300">Irrevocable On-Chain Audit</span>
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
          <tr class="hover:bg-rose-50/50 transition-colors">
            <td class="py-2.5 px-space-md text-slate-500" data-bind="refusal-ts">-</td>
            <td class="py-2.5 px-space-md font-bold text-rose-700" data-bind="refusal-code">-</td>
            <td class="py-2.5 px-space-md font-bold text-primary" data-bind="refusal-jur">-</td>
            <td class="py-2.5 px-space-md text-slate-600" data-bind="refusal-version">-</td>
            <td class="py-2.5 px-space-md text-slate-600" data-bind="refusal-msp">-</td>
            <td class="py-2.5 px-space-md font-bold text-secondary" data-bind="refusal-trade">-</td>
          </tr>
        </template>
      </tbody>
    </table>
  </div>
</section>`;
  html = html.slice(0, panelCStart) + newBottomSection + '\n</div>\n</div>' + html.slice(mainEnd);

  html = applySharedTouchups(html, 'regulator.html');
  fs.writeFileSync(path.resolve('api/public/regulator.html'), html, 'utf8');
  console.log('[OK] Built api/public/regulator.html');
}

// Build 5: auditor.html
function buildAuditor() {
  const src = path.resolve('ui-stitch/auditor_trade_reconstruction_t_1042/code.html');
  let html = fs.readFileSync(src, 'utf8');

  // Header Nav
  const navStart = html.indexOf('<nav class="flex items-center gap-space-lg h-16"');
  const navEnd = html.indexOf('</nav>', navStart) + 6;
  const newNav = `<nav class="flex items-center gap-space-xs">
    <a class="font-label-md text-label-md text-on-primary-container hover:text-on-primary px-space-md py-1.5 rounded transition-colors" href="/">Desk</a>
    <a class="font-label-md text-label-md text-on-primary-container hover:text-on-primary px-space-md py-1.5 rounded transition-colors" href="/new-trade.html">+ New Propose</a>
    <a class="font-label-md text-label-md text-on-primary-container hover:text-on-primary px-space-md py-1.5 rounded transition-colors" href="/trade.html">Trade Detail</a>
    <a class="font-label-md text-label-md text-on-primary-container hover:text-on-primary px-space-md py-1.5 rounded transition-colors" href="/regulator.html">Regulator</a>
    <a aria-current="page" class="px-space-md py-1.5 rounded transition-colors bg-primary text-on-primary font-label-md font-bold" href="/auditor.html">Auditor</a>
  </nav>`;
  html = html.slice(0, navStart) + newNav + html.slice(navEnd);

  // User badge
  const rightStart = html.indexOf('<div class="flex items-center gap-space-md">');
  const hEnd = html.indexOf('</header>', rightStart);
  const newHeaderRight = `<div class="flex items-center gap-space-md">
    <div class="flex items-center gap-space-xs px-space-sm py-1 rounded bg-primary border border-on-primary-fixed-variant">
      <span class="w-2 h-2 rounded-full bg-secondary-fixed animate-pulse"></span>
      <span class="font-label-sm text-label-sm text-on-primary font-bold" data-bind="org-name">Auditor</span>
      <span class="font-label-sm text-label-sm text-outline-variant font-mono" data-bind="msp">AuditorMSP</span>
    </div>
    <div class="h-6 w-px bg-on-primary-fixed-variant"></div>
    <div class="flex items-center gap-space-sm">
      <div class="text-right">
        <div class="font-label-sm text-[11px] text-on-primary-container uppercase font-semibold">Active Operator</div>
        <select data-role="identity" class="bg-primary text-on-primary text-xs rounded border border-outline/30 px-2 py-0.5 focus:outline-none focus:ring-1 focus:ring-secondary-fixed cursor-pointer font-mono"></select>
      </div>
      <div class="w-8 h-8 rounded-full bg-primary flex items-center justify-center">
        <span class="material-symbols-outlined text-on-primary text-[18px]">verified_user</span>
      </div>
    </div>
  </div>`;
  html = html.slice(0, rightStart) + newHeaderRight + html.slice(hEnd);

  // Section 1: Header + Search
  const sec1Start = html.indexOf('<!-- Section 1: Header / Title / Observer Banner / Strip -->');
  const sec1End = html.indexOf('<!-- Section 2: Replay Timeline', sec1Start);

  const newSection1 = `<!-- Section 1: Header / Title / Search / Metadata Strip -->
<section class="space-y-space-md" data-bind="trade-reconstruction">
  <!-- Top Search Bar -->
  <form data-action="search-trade" class="bg-surface-container-lowest rounded-[14px] border border-[#D3DBD9] p-space-md flex flex-wrap items-center gap-space-md shadow-sm">
    <div class="flex items-center gap-2">
      <span class="material-symbols-outlined text-secondary text-[22px]">policy</span>
      <span class="font-headline-sm text-sm font-bold text-primary">Cryptographic Trade Reconstruction:</span>
    </div>
    <input name="tradeId" type="text" placeholder="Enter Trade ID (e.g. T-01M4FHNKD57R6872T0K93633P9)" class="h-10 px-3 text-xs border border-[#D3DBD9] rounded bg-white font-mono flex-1 min-w-[280px] font-bold" required />
    <button type="submit" class="h-10 px-space-md bg-primary hover:bg-primary-container text-on-primary text-xs font-bold rounded flex items-center gap-1.5 shadow-xs active:scale-95 transition-all">
      <span class="material-symbols-outlined text-[16px]">search</span>
      <span>Reconstruct Ledger Trail</span>
    </button>
  </form>

  <div class="flex flex-col md:flex-row md:items-center justify-between gap-space-md pb-1">
    <div class="space-y-1">
      <div class="flex items-center gap-2 font-label-sm text-xs text-outline">
        <span>Auditor Portal</span>
        <span>/</span>
        <span class="text-on-surface font-semibold">Cryptographic Verification Engine</span>
      </div>
      <div class="flex flex-wrap items-center gap-space-md">
        <h1 class="font-headline-lg text-headline-lg text-primary tracking-tight font-bold">Trade Reconstruction • <span data-bind="trade-id" class="font-mono">T-PENDING</span></h1>
        <span class="px-3 py-0.5 rounded-full font-mono font-bold text-xs bg-surface-container-high text-primary border border-outline-variant" data-bind="trade-status">STATUS</span>
      </div>
    </div>
  </div>

  <div class="bg-surface-container-lowest rounded-[14px] border border-[#D3DBD9] p-space-md shadow-sm">
    <div class="grid grid-cols-2 md:grid-cols-5 gap-space-md">
      <div class="space-y-0.5">
        <span class="font-label-sm text-xs text-outline block font-semibold">Bilateral Corridor</span>
        <div class="font-body-md text-sm text-on-surface font-bold flex items-center gap-1 font-mono">
          <span data-bind="trade-ccy-a">INR</span>
          <span class="text-outline">&harr;</span>
          <span data-bind="trade-ccy-b">SGD</span>
        </div>
      </div>
      <div class="space-y-0.5">
        <span class="font-label-sm text-xs text-outline block font-semibold">Counterparties</span>
        <div class="font-body-md text-sm text-on-surface font-bold flex items-center gap-1 font-mono">
          <span class="text-[#8A5A0B]" data-bind="trade-proposer">BankA1MSP</span>
          <span class="text-outline">&harr;</span>
          <span class="text-[#0F5560]" data-bind="trade-cparty">BankB1MSP</span>
        </div>
      </div>
      <div class="space-y-0.5">
        <span class="font-label-sm text-xs text-outline block font-semibold">FX Reference</span>
        <div class="font-amount-sm text-sm text-on-surface font-mono font-bold" data-bind="trade-fx-rate">-</div>
      </div>
      <div class="space-y-0.5">
        <span class="font-label-sm text-xs text-outline block font-semibold">Bilateral Value</span>
        <div class="font-amount-sm text-sm text-on-surface font-mono font-bold flex items-center gap-1.5">
          <span class="text-[#8A5A0B]" data-bind="trade-amount-a">0</span>
          <span class="text-outline">/</span>
          <span class="text-[#0F5560]" data-bind="trade-amount-b">0</span>
        </div>
      </div>
      <div class="space-y-0.5 col-span-2 md:col-span-1">
        <span class="font-label-sm text-xs text-outline block font-semibold">Acceptance Cutoff</span>
        <div class="font-amount-sm text-xs text-secondary font-mono font-bold flex items-center gap-1" data-bind="trade-cutoff">-</div>
      </div>
    </div>
  </div>
</section>`;
  html = html.slice(0, sec1Start) + newSection1 + html.slice(sec1End);

  // History & Refusals Tables: from Section 3 through end of main
  const sec3Start = html.indexOf('<!-- Section 3: Immutable Ledger Sheet Table');
  const mainEnd = html.indexOf('</main>', sec3Start);

  const newHistorySection = `<!-- Section 3: Immutable Ledger Transaction History Sheet -->
<section class="bg-surface-container-lowest rounded-[14px] border border-[#D3DBD9] overflow-hidden shadow-sm">
  <div class="p-space-md border-b border-[#D3DBD9] flex items-center justify-between bg-surface-container-lowest">
    <div>
      <h3 class="font-headline-sm text-headline-sm text-primary font-bold">Ledger Transaction History Trail</h3>
      <p class="font-body-sm text-xs text-on-surface-variant">Deterministic chronological journal of state mutations retrieved from Fabric GetHistoryForKey</p>
    </div>
  </div>

  <div class="overflow-x-auto w-full">
    <table class="w-full text-left border-collapse" data-list="history">
      <thead>
        <tr class="bg-surface-container-low border-b border-[#D3DBD9]">
          <th class="py-2.5 px-space-md font-label-sm text-xs text-outline">Timestamp</th>
          <th class="py-2.5 px-space-md font-label-sm text-xs text-outline">Mutation Key</th>
          <th class="py-2.5 px-space-md font-label-sm text-xs text-outline">Tx ID</th>
          <th class="py-2.5 px-space-md font-label-sm text-xs text-outline">Committed Payload</th>
        </tr>
      </thead>
      <tbody class="divide-y divide-[#F3F5F4] font-mono text-xs">
        <template>
          <tr class="hover:bg-slate-50 transition-colors">
            <td class="py-2.5 px-space-md text-slate-500 whitespace-nowrap" data-bind="history-ts">-</td>
            <td class="py-2.5 px-space-md font-bold text-primary whitespace-nowrap" data-bind="history-key">-</td>
            <td class="py-2.5 px-space-md text-xs text-secondary select-all whitespace-nowrap" data-bind="history-tx">-</td>
            <td class="py-2.5 px-space-md text-xs text-slate-800 break-all max-w-md" data-bind="history-val">-</td>
          </tr>
        </template>
      </tbody>
    </table>
  </div>
</section>

<!-- Section: Sovereign Refusal Audit Log -->
<section class="bg-surface-container-lowest rounded-[14px] border border-[#D3DBD9] overflow-hidden shadow-sm mt-space-lg">
  <div class="p-space-md border-b border-[#D3DBD9] flex items-center justify-between bg-surface-container-lowest">
    <div>
      <h3 class="font-headline-sm text-headline-sm text-primary font-bold">Committed Sovereign Refusal Log</h3>
      <p class="font-body-sm text-xs text-on-surface-variant">Global ledger audit of pre-flight policy rejections</p>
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
          <tr class="hover:bg-rose-50/50 transition-colors">
            <td class="py-2.5 px-space-md text-slate-500" data-bind="refusal-ts">-</td>
            <td class="py-2.5 px-space-md font-bold text-rose-700" data-bind="refusal-code">-</td>
            <td class="py-2.5 px-space-md font-bold text-primary" data-bind="refusal-jur">-</td>
            <td class="py-2.5 px-space-md text-slate-600" data-bind="refusal-version">-</td>
            <td class="py-2.5 px-space-md text-slate-600" data-bind="refusal-msp">-</td>
            <td class="py-2.5 px-space-md font-bold text-secondary" data-bind="refusal-trade">-</td>
          </tr>
        </template>
      </tbody>
    </table>
  </div>
</section>`;
  html = html.slice(0, sec3Start) + newHistorySection + '\n</div>\n</div>' + html.slice(mainEnd);

  html = applySharedTouchups(html, 'auditor.html');
  fs.writeFileSync(path.resolve('api/public/auditor.html'), html, 'utf8');
  console.log('[OK] Built api/public/auditor.html');
}

// Master execution
console.log('=== BUILDING ALL 5 UI SCREENS WITH ENHANCED TYPOGRAPHY & CONSORTIUM BAR ===');
buildIndex();
buildNewTrade();
buildTrade();
buildRegulator();
buildAuditor();
console.log('=== ALL SCREENS SUCCESSFULLY GENERATED ===');
