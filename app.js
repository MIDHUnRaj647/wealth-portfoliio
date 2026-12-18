/**
 * MI-AS Wealth - Core Application Engine & Data Controller
 */

// Retrieve target PIN hash from appsettings.js (with default fallback)
function getTargetPinHash() {
    if (window.APP_SETTINGS && typeof window.APP_SETTINGS.hashedPin === 'string') {
        return window.APP_SETTINGS.hashedPin.trim().toLowerCase();
    }
    return "81c3b0114b7e88029d201e74929a008c4e51e44f8087796d19e917d05779c15d"; // fallback for 'wealth1234'
}

// Optional async fetch of appsettings.json when hosted on HTTP/HTTPS
async function loadJsonSettings() {
    try {
        const res = await fetch('appsettings.json');
        if (res.ok) {
            const jsonSettings = await res.json();
            window.APP_SETTINGS = Object.assign({}, window.APP_SETTINGS, jsonSettings);
        }
    } catch (e) {
        // Ignore file:// CORS restrictions or missing json
    }
}
loadJsonSettings();

// Password visibility toggle
function togglePassVisibility() {
    const input = document.getElementById('passcode-input');
    const icon = document.getElementById('pass-eye-icon');
    if (input.type === 'password') {
        input.type = 'text';
        icon.className = 'fa-regular fa-eye-slash text-xs text-[#8FA28A]';
    } else {
        input.type = 'password';
        icon.className = 'fa-regular fa-eye text-xs text-[#5E7060]/60 dark:text-[#A4B5A3]/60';
    }
}

// Theme Support (Light default featuring #F7F4ED ivory linen background, dark mode option)
function initTheme() {
    const savedTheme = localStorage.getItem('family_wealth_theme');
    if (savedTheme === 'dark') {
        document.documentElement.classList.add('dark');
    } else {
        document.documentElement.classList.remove('dark');
    }
    updateThemeIcon();
}

function toggleTheme() {
    const isDark = document.documentElement.classList.toggle('dark');
    localStorage.setItem('family_wealth_theme', isDark ? 'dark' : 'light');
    updateThemeIcon();
    recalculateAll(); // Refreshes chart with updated theme colors
}

function updateThemeIcon() {
    const isDark = document.documentElement.classList.contains('dark');
    const icon = document.getElementById('theme-toggle-icon');
    const label = document.getElementById('theme-toggle-label');
    if (icon) {
        icon.className = isDark ? 'fa-solid fa-sun text-[#C8A96B]' : 'fa-solid fa-moon text-[#5E7060]';
    }
    if (label) {
        label.innerText = isDark ? 'Dark' : 'Light';
    }
}
initTheme();

async function sha256(message) {
    const msgBuffer = new TextEncoder().encode(message);
    const hashBuffer = await crypto.subtle.digest('SHA-256', msgBuffer);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

async function handleLogin(e) {
    e.preventDefault();
    const val = document.getElementById('passcode-input').value;
    const hash = await sha256(val);
    const targetHash = getTargetPinHash();
    const isDefault = targetHash === "81c3b0114b7e88029d201e74929a008c4e51e44f8087796d19e917d05779c15d";

    if (hash === targetHash || (isDefault && val === "wealth1234")) {
        sessionStorage.setItem('isUnlocked', 'true');
        document.getElementById('auth-screen').classList.add('hidden');
        document.getElementById('dashboard-app').classList.remove('hidden');
        initDashboard();
    } else {
        const errorEl = document.getElementById('auth-error');
        if (window.APP_SETTINGS && typeof window.APP_SETTINGS.passcodeHint === 'string' && window.APP_SETTINGS.passcodeHint.length > 0) {
            errorEl.innerHTML = `Incorrect passphrase. Hint: <code class="bg-[#C8A96B]/15 text-[#967634] dark:text-[#C8A96B] px-1.5 py-0.5 rounded font-mono">${window.APP_SETTINGS.passcodeHint}</code>`;
        } else if (window.APP_SETTINGS && window.APP_SETTINGS.passcodeHint === "") {
            errorEl.innerText = "Incorrect passphrase. Please try again.";
        }
        errorEl.classList.remove('hidden');
        const authCard = document.getElementById('auth-card');
        if (authCard) {
            authCard.classList.remove('auth-shake');
            void authCard.offsetWidth;
            authCard.classList.add('auth-shake');
        }
    }
}

function lockApp() {
    sessionStorage.removeItem('isUnlocked');
    location.reload();
}

// Check persistent auth state on page load
window.addEventListener('DOMContentLoaded', async () => {
    initTheme();
    if (sessionStorage.getItem('isUnlocked') === 'true') {
        document.getElementById('auth-screen').classList.add('hidden');
        document.getElementById('dashboard-app').classList.remove('hidden');
        initDashboard();
    }
});

// Baseline from portfolio_data.js in project directory
const defaultPortfolio = (window.PORTFOLIO_DATA && typeof window.PORTFOLIO_DATA === 'object')
    ? JSON.parse(JSON.stringify(window.PORTFOLIO_DATA))
    : {
        goldGrams: 0,
        goldPurity: '22K',
        goldCustomRate: 0,
        savings: 0,
        fd: 0,
        fds: [],
        rds: [],
        lic: [],
        mutualFunds: [],
        stocks: []
    };

// Live App Core Data State: Reads from browser localStorage, or defaults to portfolio_data.js
let state = JSON.parse(localStorage.getItem('family_wealth_state')) || defaultPortfolio;

// Backward compatibility migration for FDs
if (!state.fds) {
    state.fds = [];
    if (state.fd && parseFloat(state.fd) > 0) {
        state.fds.push({
            bank: "Primary Bank",
            amount: parseFloat(state.fd),
            dueDate: "",
            lastAlertSent: null
        });
    } else {
        state.fds.push({
            bank: "",
            amount: 0,
            dueDate: "",
            lastAlertSent: null
        });
    }
}

// Backward compatibility migration for RDs (Recurring Deposits)
if (!state.rds) {
    state.rds = [];
} else if (Array.isArray(state.rds)) {
    state.rds.forEach(r => {
        if (r.bank === undefined) r.bank = '';
        if (r.monthlyAmount === undefined) r.monthlyAmount = 0;
        if (r.balance === undefined) r.balance = 0;
        if (r.dueDate === undefined) r.dueDate = '';
        if (r.lastAlertSent === undefined) r.lastAlertSent = null;
    });
}

// Backward compatibility migration for LIC Policies
if (!state.lic) {
    state.lic = [];
} else if (Array.isArray(state.lic)) {
    state.lic.forEach(p => {
        if (p.name === undefined) p.name = '';
        if (p.policyNo === undefined) p.policyNo = '';
        if (p.frequency === undefined) p.frequency = 'yearly';
        if (p.premium === undefined) p.premium = 0;
        if (p.totalPaid === undefined) p.totalPaid = 0;
        if (p.sumAssured === undefined) p.sumAssured = 0;
        if (p.dueDate === undefined) p.dueDate = '';
        if (p.lastAlertSent === undefined) p.lastAlertSent = null;

        // Hydrate known policies if totalPaid hasn't been initialized yet
        if (p.policyNo === '317578046' && !p.totalPaid) {
            p.frequency = 'monthly';
            p.premium = 2895;
            p.totalPaid = 64600;
            if (!p.dueDate || p.dueDate === '2040-02-07') p.dueDate = '2027-01-07';
        }
        if (p.policyNo === '317235295' && !p.totalPaid) {
            p.frequency = 'quarterly';
            p.premium = 5269;
            p.totalPaid = 64054;
            if (!p.dueDate || p.dueDate === '2036-08-08') p.dueDate = '2027-01-31';
        }
    });
}

// Backward compatibility migration for Mutual Funds SIP
if (state.mutualFunds && Array.isArray(state.mutualFunds)) {
    state.mutualFunds.forEach(mf => {
        if (mf.investedAmount === undefined) mf.investedAmount = 0;
        if (mf.sipAmount === undefined) mf.sipAmount = 0;
        if (mf.sipFrequency === undefined) mf.sipFrequency = 'monthly';
        if (mf.sipDate === undefined) mf.sipDate = '';
        if (mf.lastSipAlertSent === undefined) mf.lastSipAlertSent = null;
    });
}

// Backward compatibility migration for Equity Stocks SIP
if (state.stocks && Array.isArray(state.stocks)) {
    state.stocks.forEach(st => {
        if (st.currentPrice === undefined) st.currentPrice = st.price || 0;
        if (st.sipFrequency === undefined) st.sipFrequency = 'none';
        if (st.sipAmount === undefined) st.sipAmount = 0;
        if (st.sipDate === undefined) st.sipDate = '';
        if (st.lastSipAlertSent === undefined) st.lastSipAlertSent = null;
    });
}

let liveGold24KRatePerGram = (window.APP_SETTINGS && window.APP_SETTINGS.defaultGoldRate) ? window.APP_SETTINGS.defaultGoldRate : 14044;
let liveGold22KRatePerGram = Math.round(liveGold24KRatePerGram * 0.916);
let chartInstance = null;
let isFetchingGold = false;

function getEffectiveGoldRate() {
    const purity = state.goldPurity || '22K';
    if (purity === 'CUSTOM') {
        return parseFloat(state.goldCustomRate) || liveGold22KRatePerGram;
    } else if (purity === '24K') {
        return liveGold24KRatePerGram;
    } else if (purity === '18K') {
        return Math.round(liveGold24KRatePerGram * 0.75);
    } else {
        return liveGold22KRatePerGram;
    }
}

function updateGoldDisplays() {
    const purity = state.goldPurity || '22K';
    const effectiveRate = getEffectiveGoldRate();

    const badge = document.getElementById('gold-live-badge');
    if (badge) {
        badge.innerHTML = `<i class="fa-solid fa-bolt text-[11px] text-[#C8A96B]"></i> Live: ₹${effectiveRate.toLocaleString('en-IN')}/g (${purity})`;
    }

    const ratePill = document.getElementById('gold-rate-pill');
    if (ratePill) {
        ratePill.innerText = `₹${effectiveRate.toLocaleString('en-IN')}/g`;
    }

    const summaryEl = document.getElementById('gold-rates-summary');
    if (summaryEl) {
        summaryEl.innerText = `Live: 24K ₹${liveGold24KRatePerGram.toLocaleString('en-IN')}/g • 22K ₹${liveGold22KRatePerGram.toLocaleString('en-IN')}/g`;
    }

    const selectEl = document.getElementById('gold-purity');
    if (selectEl && selectEl.value !== purity) {
        selectEl.value = purity;
    }

    const customBox = document.getElementById('gold-custom-rate-box');
    if (customBox) {
        if (purity === 'CUSTOM') {
            customBox.classList.remove('hidden');
        } else {
            customBox.classList.add('hidden');
        }
    }

    const customInput = document.getElementById('gold-custom-rate-input');
    if (customInput && state.goldCustomRate) {
        customInput.value = state.goldCustomRate;
    }
}

function onGoldPurityChange() {
    const selectEl = document.getElementById('gold-purity');
    if (!selectEl) return;
    state.goldPurity = selectEl.value;
    localStorage.setItem('family_wealth_state', JSON.stringify(state));
    updateGoldDisplays();
    recalculateAll();
}

// Multi-Tabbed App Navigation Controller
function switchMainTab(tabName) {
    const panels = document.querySelectorAll('.tab-panel');
    panels.forEach(p => p.classList.add('hidden'));

    const target = document.getElementById(`tab-panel-${tabName}`);
    if (target) target.classList.remove('hidden');

    document.querySelectorAll('.nav-tab-desktop').forEach(btn => {
        if (btn.getAttribute('data-tab-btn') === tabName) {
            btn.classList.add('active-tab-pill');
        } else {
            btn.classList.remove('active-tab-pill');
        }
    });

    document.querySelectorAll('.nav-tab-mobile').forEach(btn => {
        if (btn.getAttribute('data-tab-btn') === tabName) {
            btn.classList.add('active-tab-mobile');
        } else {
            btn.classList.remove('active-tab-mobile');
        }
    });

    const mainEl = document.querySelector('main');
    if (mainEl) mainEl.scrollTop = 0;

    sessionStorage.setItem('activeMainTab', tabName);

    if (tabName === 'overview' && chartInstance) {
        setTimeout(() => chartInstance.resize(), 30);
    }
}

function switchSubTab(group, subName) {
    document.querySelectorAll(`[id^="subpanel-${group}-"]`).forEach(panel => {
        panel.classList.add('hidden');
    });

    const target = document.getElementById(`subpanel-${group}-${subName}`);
    if (target) target.classList.remove('hidden');

    document.querySelectorAll(`[data-subtab-btn^="${group}:"]`).forEach(btn => {
        if (btn.getAttribute('data-subtab-btn') === `${group}:${subName}`) {
            btn.classList.add('active-subtab-pill');
        } else {
            btn.classList.remove('active-subtab-pill');
        }
    });
}

// Read-Only Mode by default (protects portfolio from accidental edits; SIP controls remain enabled)
let isEditMode = false;

function toggleEditMode() {
    isEditMode = !isEditMode;
    applyEditModeState();
    showToast({
        title: isEditMode ? 'Edit Mode Enabled' : 'Read-Only Mode Active',
        message: isEditMode
            ? 'All portfolio fields, Add, and Delete controls are now unlocked.'
            : 'Fields are locked to Read-Only. SIP & alert controls remain active.',
        type: isEditMode ? 'info' : 'success',
        icon: isEditMode ? 'fa-pen-to-square' : 'fa-lock',
        duration: 3500
    });
}

function applyEditModeState() {
    const mainEl = document.querySelector('#dashboard-app main');
    if (mainEl) {
        mainEl.querySelectorAll('input, select').forEach(el => {
            if (el.id === 'import-json-input') return;
            el.disabled = !isEditMode;
            if (!isEditMode) {
                el.classList.add('opacity-80', 'cursor-default');
            } else {
                el.classList.remove('opacity-80', 'cursor-default');
            }
        });
    }

    document.querySelectorAll('[data-edit-only="true"]').forEach(btn => {
        if (isEditMode) {
            btn.classList.remove('hidden');
        } else {
            btn.classList.add('hidden');
        }
    });

    const toggleBtn = document.getElementById('edit-mode-toggle-btn');
    const toggleIcon = document.getElementById('edit-mode-icon');
    const toggleLabel = document.getElementById('edit-mode-label');
    if (toggleBtn && toggleIcon && toggleLabel) {
        if (isEditMode) {
            toggleBtn.className = 'w-full bg-[#408A71] hover:bg-[#285A48] text-white text-xs py-3 px-3 rounded-xl transition flex items-center justify-center gap-2 font-bold shadow-xs cursor-pointer';
            toggleIcon.className = 'fa-solid fa-check';
            toggleLabel.innerText = 'Editing Active (Lock Edits)';
        } else {
            toggleBtn.className = 'w-full bg-[#285A48] hover:bg-[#408A71] text-[#B0E4CC] hover:text-white text-xs py-3 px-3 rounded-xl transition flex items-center justify-center gap-2 font-bold shadow-xs cursor-pointer';
            toggleIcon.className = 'fa-solid fa-pen-to-square';
            toggleLabel.innerText = 'Enable Edit Mode (Read-Only)';
        }
    }
}

let hasAutoSyncedOnLoad = false;

async function initDashboard(skipAutoSync = false) {
    if (!state.goldPurity) state.goldPurity = '22K';
    document.getElementById('gold-grams').value = state.goldGrams || '';
    document.getElementById('savings-amt').value = state.savings || '';
    renderFDRows();
    renderRDRows();
    renderLICRows();
    renderMFRows();
    renderStockRows();
    updateGoldDisplays();
    recalculateAll();
    checkFDDueDates();
    checkRDDueDates();
    checkSIPDueDates();
    checkStockSIPDueDates();
    checkLICDueDates();
    fetchLiveMarketData(false);
    fetchAllMutualFundNavs(false);
    fetchAllStockPrices(false);
    switchMainTab(sessionStorage.getItem('activeMainTab') || 'overview');
    applyEditModeState();

    if (!skipAutoSync && !hasAutoSyncedOnLoad && getSupabaseClient()) {
        hasAutoSyncedOnLoad = true;
        syncCloudData(true);
    }
}

async function fetchLiveMarketData(isManual = false) {
    if (isFetchingGold) return;
    isFetchingGold = true;
    const refreshIcon = document.getElementById('gold-refresh-icon');
    if (refreshIcon) refreshIcon.classList.add('fa-spin');

    let updated = false;
    const fetchOpts = { cache: 'no-store' };

    try {
        // Primary: Real-time gold price fetch from public endpoint (XAU in INR)
        const res = await fetch('https://api.gold-api.com/price/XAU/INR', fetchOpts);
        if (res.ok) {
            const data = await res.json();
            if (data && data.price && data.price > 0) {
                const spotPerGram = data.price / 31.1034768;
                const rate24K = Math.round(spotPerGram * 1.15);
                const rate22K = Math.round(rate24K * 0.916);
                liveGold24KRatePerGram = rate24K;
                liveGold22KRatePerGram = rate22K;
                updated = true;
            }
        }
    } catch (err) {
        console.warn("Primary gold API failed, trying fallback:", err);
    }

    // Fallback: jsDelivr Currency API (XAU -> INR, CORS-friendly)
    if (!updated) {
        try {
            const res2 = await fetch('https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/xau.json', fetchOpts);
            if (res2.ok) {
                const data2 = await res2.json();
                const inrPerOz = data2 && data2.xau && data2.xau.inr;
                if (inrPerOz && inrPerOz > 0) {
                    const spotPerGram = inrPerOz / 31.1034768;
                    const rate24K = Math.round(spotPerGram * 1.15);
                    const rate22K = Math.round(rate24K * 0.916);
                    liveGold24KRatePerGram = rate24K;
                    liveGold22KRatePerGram = rate22K;
                    updated = true;
                }
            }
        } catch (err2) {
            console.warn("Fallback gold API also failed:", err2);
        }
    }

    isFetchingGold = false;
    if (refreshIcon) refreshIcon.classList.remove('fa-spin');

    updateGoldDisplays();
    recalculateAll();

    if (isManual) {
        if (updated) {
            showNotificationBanner(`✨ Live Gold rates updated: 24K = ₹${liveGold24KRatePerGram.toLocaleString('en-IN')}/g, 22K = ₹${liveGold22KRatePerGram.toLocaleString('en-IN')}/g`, false, null, 'gold');
        } else {
            showNotificationBanner(`⚠️ Could not reach live Gold APIs. Using baseline rate (24K = ₹${liveGold24KRatePerGram.toLocaleString('en-IN')}/g).`, true, null, 'gold');
        }
    }
}

function saveAndRecalculate() {
    state.goldGrams = parseFloat(document.getElementById('gold-grams').value) || 0;
    const customInput = document.getElementById('gold-custom-rate-input');
    if (customInput && customInput.value) {
        state.goldCustomRate = parseFloat(customInput.value) || 0;
    }
    state.savings = parseFloat(document.getElementById('savings-amt').value) || 0;

    let totalFD = 0;
    if (state.fds && state.fds.length > 0) {
        state.fds.forEach(f => {
            totalFD += (parseFloat(f.amount) || 0);
        });
    }
    state.fd = totalFD;

    localStorage.setItem('family_wealth_state', JSON.stringify(state));
    recalculateAll();
    autoSaveToDisk();
}

function formatProfitHtml(profit, invested) {
    if (!invested || invested <= 0) {
        return { text: '₹0 (0.0%)', cls: 'text-[#285A48] dark:text-[#B0E4CC]/75' };
    }
    const sign = profit >= 0 ? '+' : '-';
    const absProfit = Math.abs(Math.round(profit)).toLocaleString('en-IN');
    const pct = ((profit / invested) * 100).toFixed(1);
    const cls = profit >= 0 ? 'text-[#408A71] dark:text-[#B0E4CC]' : 'text-red-600 dark:text-red-400';
    return { text: `${sign}₹${absProfit} (${profit >= 0 ? '+' : ''}${pct}%)`, cls };
}

function recalculateAll() {
    const goldRate = getEffectiveGoldRate();
    const goldVal = (parseFloat(state.goldGrams) || 0) * goldRate;
    const goldDisplay = document.getElementById('gold-calculated-display');
    if (goldDisplay) goldDisplay.innerText = `₹${goldVal.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;

    let mfTotal = 0;
    let mfInvestedTotal = 0;
    let totalSipMonthly = 0;
    if (state.mutualFunds && state.mutualFunds.length > 0) {
        state.mutualFunds.forEach((mf, idx) => {
            const unitsVal = parseFloat(mf.units) || 0;
            const val = unitsVal * (mf.latestNav || 100);
            const inv = parseFloat(mf.investedAmount) || 0;
            const profit = val - inv;
            mfTotal += val;
            mfInvestedTotal += inv;
            totalSipMonthly += getMonthlyEquivalentSip(mf.sipAmount, mf.sipFrequency || 'monthly');

            const el = document.getElementById(`mf-val-${idx}`);
            if (el) el.innerText = `₹${val.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
            const navEl = document.getElementById(`mf-nav-${idx}`);
            if (navEl && mf.latestNav) navEl.innerText = `₹${parseFloat(mf.latestNav).toFixed(2)}`;

            const profitEl = document.getElementById(`mf-profit-${idx}`);
            if (profitEl) {
                const pFmt = formatProfitHtml(profit, inv);
                profitEl.innerText = pFmt.text;
                profitEl.className = `text-xs font-extrabold tabular-nums ${pFmt.cls}`;
            }
        });
    }

    const mfTotalPill = document.getElementById('mf-total-pill');
    if (mfTotalPill) mfTotalPill.innerText = `Total: ₹${mfTotal.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
    const mfSipPill = document.getElementById('mf-sip-pill');
    if (mfSipPill) mfSipPill.innerText = `Est. SIP: ₹${Math.round(totalSipMonthly).toLocaleString('en-IN', { maximumFractionDigits: 0 })}/mo`;

    const mfSumInv = document.getElementById('mf-summary-invested');
    if (mfSumInv) mfSumInv.innerText = `₹${mfInvestedTotal.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
    const mfSumCur = document.getElementById('mf-summary-current');
    if (mfSumCur) mfSumCur.innerText = `₹${mfTotal.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
    const mfSumProf = document.getElementById('mf-summary-profit');
    if (mfSumProf) {
        const mfPFmt = formatProfitHtml(mfTotal - mfInvestedTotal, mfInvestedTotal);
        mfSumProf.innerText = mfPFmt.text;
        mfSumProf.className = `text-xs sm:text-sm font-extrabold ${mfPFmt.cls}`;
    }

    let stockTotal = 0;
    let stockInvestedTotal = 0;
    let stockSipMonthly = 0;
    state.stocks.forEach((st, idx) => {
        const qty = parseFloat(st.qty) || 0;
        const buyPrice = parseFloat(st.price) || 0;
        const ltp = (st.currentPrice !== undefined && st.currentPrice !== '' && parseFloat(st.currentPrice) > 0)
            ? parseFloat(st.currentPrice)
            : buyPrice;
        const inv = qty * buyPrice;
        const val = qty * ltp;
        const profit = val - inv;

        stockInvestedTotal += inv;
        stockTotal += val;
        stockSipMonthly += getMonthlyEquivalentSip(st.sipAmount, st.sipFrequency || 'none');

        const invEl = document.getElementById(`stock-invested-${idx}`);
        if (invEl) invEl.innerText = `₹${inv.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
        const el = document.getElementById(`stock-val-${idx}`);
        if (el) el.innerText = `₹${val.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
        const profitEl = document.getElementById(`stock-profit-${idx}`);
        if (profitEl) {
            const sFmt = formatProfitHtml(profit, inv);
            profitEl.innerText = sFmt.text;
            profitEl.className = `text-xs font-extrabold tabular-nums ${sFmt.cls}`;
        }
    });

    const stocksTotalPill = document.getElementById('stocks-total-pill');
    if (stocksTotalPill) stocksTotalPill.innerText = `Total: ₹${stockTotal.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
    const stocksSipPill = document.getElementById('stocks-sip-pill');
    if (stocksSipPill) stocksSipPill.innerText = `Est. SIP: ₹${Math.round(stockSipMonthly).toLocaleString('en-IN', { maximumFractionDigits: 0 })}/mo`;

    const stSumInv = document.getElementById('stocks-summary-invested');
    if (stSumInv) stSumInv.innerText = `₹${stockInvestedTotal.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
    const stSumCur = document.getElementById('stocks-summary-current');
    if (stSumCur) stSumCur.innerText = `₹${stockTotal.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
    const stSumProf = document.getElementById('stocks-summary-profit');
    if (stSumProf) {
        const stPFmt = formatProfitHtml(stockTotal - stockInvestedTotal, stockInvestedTotal);
        stSumProf.innerText = stPFmt.text;
        stSumProf.className = `text-xs sm:text-sm font-extrabold ${stPFmt.cls}`;
    }

    // Collective Investments Summary (MF + Stocks)
    const collInvested = mfInvestedTotal + stockInvestedTotal;
    const collCurrent = mfTotal + stockTotal;
    const collProfit = collCurrent - collInvested;
    const collInvEl = document.getElementById('invest-collective-invested');
    if (collInvEl) collInvEl.innerText = `₹${collInvested.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
    const collCurEl = document.getElementById('invest-collective-current');
    if (collCurEl) collCurEl.innerText = `₹${collCurrent.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
    const collProfEl = document.getElementById('invest-collective-profit');
    const collPctEl = document.getElementById('invest-collective-pct');
    if (collProfEl) {
        const sign = collProfit >= 0 ? '+' : '-';
        collProfEl.innerText = `${sign}₹${Math.abs(Math.round(collProfit)).toLocaleString('en-IN')}`;
        collProfEl.className = `text-sm sm:text-lg font-extrabold ${collProfit >= 0 ? 'text-[#408A71] dark:text-[#B0E4CC]' : 'text-red-600 dark:text-red-400'}`;
    }
    if (collPctEl) {
        const pct = collInvested > 0 ? ((collProfit / collInvested) * 100).toFixed(1) : '0.0';
        collPctEl.innerText = `${collProfit >= 0 && collInvested > 0 ? '+' : ''}${pct}%`;
    }

    let fdTotal = 0;
    if (state.fds && state.fds.length > 0) {
        state.fds.forEach(f => {
            fdTotal += (parseFloat(f.amount) || 0);
        });
    } else {
        fdTotal = parseFloat(state.fd) || 0;
    }
    state.fd = fdTotal;

    const fdPill = document.getElementById('fd-total-pill');
    if (fdPill) fdPill.innerText = `Total: ₹${fdTotal.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;

    let rdBalanceTotal = 0;
    let rdMonthlyTotal = 0;
    if (state.rds && state.rds.length > 0) {
        state.rds.forEach((rd) => {
            rdBalanceTotal += (parseFloat(rd.balance) || 0);
            rdMonthlyTotal += (parseFloat(rd.monthlyAmount) || 0);
        });
    }

    const rdBalancePill = document.getElementById('rd-balance-pill');
    if (rdBalancePill) rdBalancePill.innerText = `Balance: ₹${rdBalanceTotal.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;

    const rdMonthlyPill = document.getElementById('rd-monthly-pill');
    if (rdMonthlyPill) rdMonthlyPill.innerText = `Monthly: ₹${rdMonthlyTotal.toLocaleString('en-IN', { maximumFractionDigits: 0 })}/mo`;

    let licSumTotal = 0;
    let licPaidTotal = 0;
    let licPremiumTotal = 0;
    if (state.lic && state.lic.length > 0) {
        state.lic.forEach((policy) => {
            licSumTotal += (parseFloat(policy.sumAssured) || 0);
            licPaidTotal += (parseFloat(policy.totalPaid) || 0);
            const prem = parseFloat(policy.premium) || 0;
            const freq = policy.frequency || 'yearly';
            const mult = freq === 'monthly' ? 12 : (freq === 'quarterly' ? 4 : (freq === 'half-yearly' ? 2 : 1));
            licPremiumTotal += prem * mult;
        });
    }

    const licPaidPill = document.getElementById('lic-paid-pill');
    if (licPaidPill) licPaidPill.innerText = `Paid Till Now: ₹${licPaidTotal.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;

    const licPaidSummary = document.getElementById('lic-paid-total-summary');
    if (licPaidSummary) licPaidSummary.innerText = `₹${licPaidTotal.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;

    const licSumPill = document.getElementById('lic-sum-pill');
    if (licSumPill) licSumPill.innerText = `₹${licSumTotal.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;

    const licPremiumPill = document.getElementById('lic-premium-pill');
    if (licPremiumPill) licPremiumPill.innerText = `Premium: ₹${licPremiumTotal.toLocaleString('en-IN', { maximumFractionDigits: 0 })}/yr`;

    const overviewLicPaid = document.getElementById('overview-lic-paid');
    if (overviewLicPaid) overviewLicPaid.innerText = `₹${licPaidTotal.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;

    const overviewLicSum = document.getElementById('overview-lic-sum');
    if (overviewLicSum) overviewLicSum.innerText = `₹${licSumTotal.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;

    // LIC is kept separate because it can only be withdrawn upon maturity
    const safeTotal = state.savings + state.fd + rdBalanceTotal;
    const investTotal = mfTotal + stockTotal;
    const netWorth = safeTotal + investTotal + goldVal;

    document.getElementById('total-networth').innerText = `₹${netWorth.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
    document.getElementById('total-investments').innerText = `₹${investTotal.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
    document.getElementById('total-safe').innerText = `₹${safeTotal.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
    document.getElementById('total-gold-val').innerText = `₹${goldVal.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;

    // Update Main Priority Allocation Card Stats
    const safePct = netWorth > 0 ? ((safeTotal / netWorth) * 100).toFixed(1) : "0.0";
    const investPct = netWorth > 0 ? ((investTotal / netWorth) * 100).toFixed(1) : "0.0";
    const goldPct = netWorth > 0 ? ((goldVal / netWorth) * 100).toFixed(1) : "0.0";

    const allocSafeVal = document.getElementById('alloc-safe-val');
    if (allocSafeVal) allocSafeVal.innerText = `₹${safeTotal.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
    const allocSafePct = document.getElementById('alloc-safe-pct');
    if (allocSafePct) allocSafePct.innerText = `${safePct}%`;
    const allocSafeBar = document.getElementById('alloc-safe-bar');
    if (allocSafeBar) allocSafeBar.style.width = `${safePct}%`;

    const allocInvestVal = document.getElementById('alloc-invest-val');
    if (allocInvestVal) allocInvestVal.innerText = `₹${investTotal.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
    const allocInvestPct = document.getElementById('alloc-invest-pct');
    if (allocInvestPct) allocInvestPct.innerText = `${investPct}%`;
    const allocInvestBar = document.getElementById('alloc-invest-bar');
    if (allocInvestBar) allocInvestBar.style.width = `${investPct}%`;

    const allocGoldVal = document.getElementById('alloc-gold-val');
    if (allocGoldVal) allocGoldVal.innerText = `₹${goldVal.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
    const allocGoldPct = document.getElementById('alloc-gold-pct');
    if (allocGoldPct) allocGoldPct.innerText = `${goldPct}%`;
    const allocGoldBar = document.getElementById('alloc-gold-bar');
    if (allocGoldBar) allocGoldBar.style.width = `${goldPct}%`;

    const allocCenter = document.getElementById('alloc-center-networth');
    if (allocCenter) allocCenter.innerText = `₹${netWorth.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
    const allocHeaderTotal = document.getElementById('alloc-header-total');
    if (allocHeaderTotal) allocHeaderTotal.innerText = `₹${netWorth.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;

    updateChart(safeTotal, investTotal, goldVal);
}

// Floating Toaster Alert System
function showToast({ title = 'Notification', message = '', type = 'info', icon = 'fa-bell', actionLink = null, duration = 5000 } = {}) {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const palette = {
        success: {
            bg: 'bg-white/95 dark:bg-[#0F1F1C]/95 border-[#408A71]/60',
            iconBg: 'bg-[#408A71] text-white',
            titleColor: 'text-[#285A48] dark:text-[#B0E4CC]',
            bar: 'bg-[#408A71]'
        },
        info: {
            bg: 'bg-white/95 dark:bg-[#0F1F1C]/95 border-[#B0E4CC] dark:border-[#285A48]',
            iconBg: 'bg-[#285A48] text-[#B0E4CC]',
            titleColor: 'text-[#091413] dark:text-[#B0E4CC]',
            bar: 'bg-[#408A71]'
        },
        warning: {
            bg: 'bg-[#EDF7F2]/95 dark:bg-[#0F1F1C]/95 border-[#285A48]',
            iconBg: 'bg-[#091413] text-[#B0E4CC]',
            titleColor: 'text-[#091413] dark:text-[#B0E4CC]',
            bar: 'bg-[#285A48]'
        },
        error: {
            bg: 'bg-white/95 dark:bg-[#0F1F1C]/95 border-red-400/70 dark:border-red-500/50',
            iconBg: 'bg-red-600 text-white',
            titleColor: 'text-red-700 dark:text-red-300',
            bar: 'bg-red-500'
        }
    };

    const style = palette[type] || palette.info;
    const toast = document.createElement('div');
    toast.className = `toast-item pointer-events-auto relative overflow-hidden rounded-2xl border backdrop-blur-xl shadow-[0_10px_30px_rgba(9,20,19,0.16)] p-3.5 ${style.bg}`;
    toast.style.setProperty('--toast-duration', `${duration}ms`);

    const actionHtml = actionLink
        ? `<a href="${actionLink}" target="_blank" class="mt-1.5 inline-flex items-center gap-1 text-[11px] font-bold underline text-[#408A71] dark:text-[#B0E4CC] hover:opacity-80"><i class="fa-solid fa-envelope-open-text text-[10px]"></i> Open in Mail Client</a>`
        : '';

    toast.innerHTML = `
        <div class="flex items-start gap-3">
            <span class="w-8 h-8 rounded-xl ${style.iconBg} flex items-center justify-center shrink-0 shadow-xs">
                <i class="fa-solid ${icon} text-xs"></i>
            </span>
            <div class="flex-1 min-w-0">
                <h4 class="font-extrabold text-xs ${style.titleColor} leading-tight">${title}</h4>
                <div class="text-[11px] text-[#091413]/85 dark:text-[#F2FAF6]/90 mt-0.5 leading-snug break-words">${message}</div>
                ${actionHtml}
            </div>
            <button type="button" aria-label="Close notification"
                class="text-[#285A48]/60 hover:text-[#091413] dark:text-[#B0E4CC]/60 dark:hover:text-white p-1 rounded-lg shrink-0 transition cursor-pointer">
                <i class="fa-solid fa-xmark text-xs"></i>
            </button>
        </div>
        <div class="absolute bottom-0 left-0 right-0 h-[3px] bg-black/5 dark:bg-white/5">
            <div class="toast-progress-bar h-full ${style.bar}"></div>
        </div>
    `;

    const dismiss = () => {
        if (toast.classList.contains('toast-closing')) return;
        toast.classList.add('toast-closing');
        setTimeout(() => toast.remove(), 220);
    };

    toast.querySelector('button').addEventListener('click', dismiss);

    let timerId = setTimeout(dismiss, duration);
    toast.addEventListener('mouseenter', () => clearTimeout(timerId));
    toast.addEventListener('mouseleave', () => { timerId = setTimeout(dismiss, 2000); });

    container.appendChild(toast);
    // Keep max 4 stacked toasts
    while (container.children.length > 4) {
        container.firstElementChild.remove();
    }
}

// Categorized Notification Router (Floating Toasts + Asset In-Card Notices)
function showNotificationBanner(message, isWarning = false, actionLink = null, targetCategory = 'cloud') {
    const categoryMeta = {
        fd: { title: 'Fixed Deposit Notice', icon: 'fa-building-columns', cardBox: 'fd-card-alert-box', cardText: 'fd-card-alert-text' },
        rd: { title: 'Recurring Deposit Notice', icon: 'fa-piggy-bank', cardBox: 'rd-card-alert-box', cardText: 'rd-card-alert-text' },
        lic: { title: 'LIC Policy Premium Notice', icon: 'fa-shield-halved', cardBox: 'lic-card-alert-box', cardText: 'lic-card-alert-text' },
        mf: { title: 'Mutual Fund SIP Notice', icon: 'fa-arrow-trend-up', cardBox: 'mf-card-alert-box', cardText: 'mf-card-alert-text' },
        stocks: { title: 'Equity Stock SIP Notice', icon: 'fa-chart-line', cardBox: null, cardText: null },
        cloud: { title: 'Supabase Cloud Sync', icon: 'fa-cloud-arrow-up', cardBox: null, cardText: null },
        backup: { title: 'Backup & Restore', icon: 'fa-file-export', cardBox: null, cardText: null },
        gold: { title: 'Live Gold Rate', icon: 'fa-coins', cardBox: null, cardText: null }
    };

    const meta = categoryMeta[targetCategory] || categoryMeta.cloud;
    const toastType = isWarning ? 'error' : (targetCategory === 'cloud' || targetCategory === 'backup' || targetCategory === 'gold' ? 'success' : 'info');

    showToast({
        title: meta.title,
        message,
        type: toastType,
        icon: meta.icon,
        actionLink,
        duration: isWarning ? 7500 : 5000
    });

    // Update in-card alert banner only for matching asset cards
    if (meta.cardBox && meta.cardText) {
        const cardBox = document.getElementById(meta.cardBox);
        const cardText = document.getElementById(meta.cardText);
        if (cardBox && cardText) {
            let html = `<span>${message}</span>`;
            if (actionLink) {
                html += ` <a href="${actionLink}" target="_blank" class="ml-2 inline-flex items-center gap-1 underline font-bold text-[#408A71] dark:text-[#B0E4CC]"><i class="fa-solid fa-envelope-open-text text-[11px]"></i> Mail Client</a>`;
            }
            cardText.innerHTML = html;
            cardBox.classList.remove('hidden');
        }
    }
}

// Unified Email Reminder Dispatcher (EmailJS Only)
async function dispatchReminderEmail({ category, assetName, amountLabel, dueDate, alertType, noticeMessage, subject }) {
    const emailTarget = (window.APP_SETTINGS && window.APP_SETTINGS.alertEmail)
        ? window.APP_SETTINGS.alertEmail
        : "midhunmoorthiyedam@gmail.com";

    const ejs = (window.APP_SETTINGS && window.APP_SETTINGS.emailjs) ? window.APP_SETTINGS.emailjs : null;
    const hasEmailJS = ejs && ejs.publicKey && ejs.serviceId && ejs.templateId && typeof window.emailjs !== 'undefined';

    if (hasEmailJS) {
        try {
            window.emailjs.init({ publicKey: ejs.publicKey });
            await window.emailjs.send(ejs.serviceId, ejs.templateId, {
                to_email: emailTarget,
                email: emailTarget,
                reply_to: emailTarget,
                app_name: (window.APP_SETTINGS && window.APP_SETTINGS.appName) || 'MI-AS Wealth',
                subject,
                category,
                asset_name: assetName,
                amount: amountLabel,
                due_date: dueDate,
                alert_type: alertType,
                notice_message: noticeMessage,
                timestamp: new Date().toLocaleString('en-IN')
            });
            console.log(`EmailJS sent [${category}] to ${emailTarget}`);
            return { provider: 'emailjs', ok: true };
        } catch (err) {
            console.warn("EmailJS send failed:", err);
            return { provider: 'emailjs', ok: false, error: err };
        }
    }

    console.info(`EmailJS not configured yet; skipping email dispatch for [${category}]`);
    return { provider: 'none', ok: false };
}

// Generate status badge HTML for an FD
function getFDStatusBadgeHtml(fd) {
    const today = new Date().toISOString().split('T')[0];
    let statusBadge = `<span class="px-2 py-0.5 rounded-md text-[10px] font-semibold text-[#5E7060]/70 dark:text-[#A4B5A3]/60 bg-black/5 dark:bg-white/5">No date set</span>`;

    if (fd && fd.dueDate) {
        const diffMs = new Date(fd.dueDate + "T00:00:00") - new Date(today + "T00:00:00");
        const diffDays = Math.round(diffMs / (1000 * 60 * 60 * 24));

        if (diffDays < 0) {
            statusBadge = `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-[#C8A96B]/25 text-[#967634] dark:text-[#C8A96B] border border-[#C8A96B]/40"><i class="fa-solid fa-clock-rotate-left text-[9px]"></i> Matured (${Math.abs(diffDays)}d ago)</span>`;
        } else if (diffDays === 0) {
            statusBadge = `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-[#8FA28A]/25 text-[#5A6D58] dark:text-[#8FA28A] border border-[#8FA28A]/40 animate-pulse"><i class="fa-solid fa-bell text-[9px]"></i> Matures Today!</span>`;
        } else {
            statusBadge = `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold text-[#5A6D58] dark:text-[#A4B5A3] bg-[#8FA28A]/15"><i class="fa-regular fa-calendar-check text-[9px]"></i> ${diffDays}d left</span>`;
        }
    }

    const alertSentNotice = (fd && fd.lastAlertSent)
        ? `<span class="text-[9px] text-[#5E7060]/80 dark:text-[#A4B5A3]/80 block mt-0.5" title="Alert dispatched on ${fd.lastAlertSent}"><i class="fa-solid fa-check-double text-[#8FA28A]"></i> Alerted ${new Date(fd.lastAlertSent).toLocaleDateString()}</span>`
        : '';

    return `<div>${statusBadge}${alertSentNotice}</div>`;
}

function updateFDRowBadge(idx) {
    const badgeEl = document.getElementById(`fd-badge-box-${idx}`);
    if (badgeEl && state.fds && state.fds[idx]) {
        badgeEl.innerHTML = getFDStatusBadgeHtml(state.fds[idx]);
    }
}

// Dynamic Fixed Deposits (FD) Management
function renderFDRows() {
    const container = document.getElementById('fd-table-body');
    if (!container) return;
    container.innerHTML = '';

    if (!state.fds || state.fds.length === 0) {
        container.innerHTML = `
            <div class="col-span-full py-8 text-center text-[#5E7060]/70 dark:text-[#A4B5A3]/60 font-medium text-xs bg-[#F7F4ED]/60 dark:bg-[#131714]/50 rounded-2xl border border-dashed border-[#C7D3C0] dark:border-[#8FA28A]/25">
                <i class="fa-solid fa-building-columns text-lg mb-1.5 block opacity-40"></i>
                No Fixed Deposits recorded yet. Tap <span class="text-[#8FA28A] font-bold cursor-pointer" onclick="addFDRow()">+ Add FD</span> above.
            </div>
        `;
        return;
    }

    state.fds.forEach((fd, idx) => {
        const badgeMarkup = getFDStatusBadgeHtml(fd);

        container.innerHTML += `
            <div id="fd-row-${idx}" class="p-3.5 rounded-2xl bg-[#F7F4ED]/85 dark:bg-[#131714]/80 border border-[#C7D3C0]/80 dark:border-[#8FA28A]/20 hover:border-[#8FA28A]/50 transition-all shadow-2xs space-y-3">
                <div class="flex items-start justify-between gap-2">
                    <div class="flex-1 min-w-0">
                        <label class="block text-[10px] font-bold uppercase tracking-wider text-[#5E7060] dark:text-[#A4B5A3] mb-1">Bank Name</label>
                        <input type="text" value="${fd.bank || ''}" placeholder="e.g. HDFC Bank" oninput="updateFDField(${idx}, 'bank', this.value)"
                            class="bg-[#FCFAF6] dark:bg-[#1A201B] border border-[#C7D3C0] dark:border-[#8FA28A]/25 focus:border-[#8FA28A] focus:ring-2 focus:ring-[#8FA28A]/15 rounded-xl px-2.5 py-1.5 w-full text-[#1C241E] dark:text-[#F7F4ED] text-xs font-semibold focus:outline-none transition">
                    </div>
                    <button type="button" onclick="removeFDRow(${idx})" data-edit-only="true"
                        class="mt-4 text-[#5E7060]/60 dark:text-[#A4B5A3]/60 hover:text-[#C8A96B] hover:bg-[#C8A96B]/15 p-1.5 rounded-lg transition active:scale-90 shrink-0"
                        title="Delete FD">
                        <i class="fa-solid fa-trash-can text-xs"></i>
                    </button>
                </div>

                <div class="grid grid-cols-2 gap-2.5">
                    <div>
                        <label class="block text-[10px] font-bold uppercase tracking-wider text-[#5E7060] dark:text-[#A4B5A3] mb-1">Amount (₹)</label>
                        <input type="number" value="${fd.amount !== undefined && fd.amount !== null ? fd.amount : ''}" placeholder="0" oninput="updateFDField(${idx}, 'amount', this.value)"
                            class="bg-[#FCFAF6] dark:bg-[#1A201B] border border-[#C7D3C0] dark:border-[#8FA28A]/25 focus:border-[#8FA28A] focus:ring-2 focus:ring-[#8FA28A]/15 rounded-xl px-2.5 py-1.5 w-full text-[#1C241E] dark:text-[#F7F4ED] text-xs font-bold focus:outline-none transition tabular-nums">
                    </div>
                    <div>
                        <label class="block text-[10px] font-bold uppercase tracking-wider text-[#5E7060] dark:text-[#A4B5A3] mb-1">Maturity Date</label>
                        <input type="date" value="${fd.dueDate || ''}" onchange="updateFDField(${idx}, 'dueDate', this.value)" oninput="updateFDField(${idx}, 'dueDate', this.value)"
                            class="bg-[#FCFAF6] dark:bg-[#1A201B] border border-[#C7D3C0] dark:border-[#8FA28A]/25 focus:border-[#8FA28A] focus:ring-2 focus:ring-[#8FA28A]/15 rounded-xl px-2 py-1.5 w-full text-[#1C241E] dark:text-[#F7F4ED] text-xs font-semibold focus:outline-none transition cursor-pointer">
                    </div>
                </div>

                <div class="flex items-center justify-between gap-2 pt-2 border-t border-[#C7D3C0]/50 dark:border-[#8FA28A]/15">
                    <div id="fd-badge-box-${idx}">${badgeMarkup}</div>
                    <button type="button" onclick="triggerFDEmailManual(${idx})"
                        class="px-2.5 py-1 text-[11px] font-bold text-[#8FA28A] bg-[#8FA28A]/10 hover:bg-[#8FA28A]/20 rounded-lg transition active:scale-95 flex items-center gap-1 shrink-0"
                        title="Send / Test email alert to midhunmoorthiyedam@gmail.com">
                        <i class="fa-solid fa-paper-plane text-[10px]"></i>
                        <span>Alert</span>
                    </button>
                </div>
            </div>
        `;
    });
    applyEditModeState();
}

function addFDRow() {
    if (!state.fds) state.fds = [];
    state.fds.push({ bank: '', amount: 0, dueDate: '', lastAlertSent: null });
    renderFDRows();
    saveAndRecalculate();
}

function updateFDField(idx, field, val) {
    if (!state.fds || !state.fds[idx]) return;
    if (field === 'amount') {
        state.fds[idx].amount = val === '' ? '' : (parseFloat(val) || 0);
        saveAndRecalculate();
    } else if (field === 'bank') {
        state.fds[idx].bank = val;
        localStorage.setItem('family_wealth_state', JSON.stringify(state));
    } else if (field === 'dueDate') {
        state.fds[idx].dueDate = val;
        localStorage.setItem('family_wealth_state', JSON.stringify(state));
        updateFDRowBadge(idx);
        checkFDDueDates();
    }
}

function removeFDRow(idx) {
    if (!state.fds) return;
    state.fds.splice(idx, 1);
    renderFDRows();
    saveAndRecalculate();
}

function triggerFDEmailManual(idx) {
    if (!state.fds || !state.fds[idx]) return;
    sendFDDueEmail(state.fds[idx], true);
}

// Automated and On-Demand Email Dispatcher to midhunmoorthiyedam@gmail.com
async function sendFDDueEmail(fd, isManual = false) {
    const emailTarget = (window.APP_SETTINGS && window.APP_SETTINGS.alertEmail)
        ? window.APP_SETTINGS.alertEmail
        : "midhunmoorthiyedam@gmail.com";

    const bankName = fd.bank || "Registered Bank";
    const amountVal = parseFloat(fd.amount) || 0;
    const formattedAmount = amountVal.toLocaleString('en-IN');
    const dueDateStr = fd.dueDate || "Due Date Reached";
    const alertType = isManual ? "On-Demand Manual Alert / Test" : "Automated Maturity Due Date Reached";
    const subject = `[MI-AS Wealth] Fixed Deposit Due Alert: ${bankName} - ₹${formattedAmount}`;
    const noticeMessage = `Your Fixed Deposit with ${bankName} for ₹${formattedAmount} has reached its maturity due date (${dueDateStr}).`;

    await dispatchReminderEmail({
        category: "Fixed Deposit",
        assetName: bankName,
        amountLabel: `₹${formattedAmount}`,
        dueDate: dueDateStr,
        alertType,
        noticeMessage,
        subject
    });

    fd.lastAlertSent = new Date().toISOString();
    localStorage.setItem('family_wealth_state', JSON.stringify(state));
    const idx = state.fds.indexOf(fd);
    if (idx !== -1) updateFDRowBadge(idx);

    const mailtoBody = `Dear Midhun,\n\nYour Fixed Deposit details:\n- Bank: ${bankName}\n- Amount: ₹${formattedAmount}\n- Due Date: ${dueDateStr}\n\nGenerated by MI-AS Wealth.`;
    const mailtoUrl = `mailto:${emailTarget}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(mailtoBody)}`;

    showNotificationBanner(
        `FD alert sent for <strong>${bankName}</strong> (₹${formattedAmount}, Due: ${dueDateStr}) to <strong>${emailTarget}</strong>.`,
        false,
        mailtoUrl,
        'fd'
    );
}

// Automatic Due Date Checker
function getLocalTodayStr(dateObj = new Date()) {
    const y = dateObj.getFullYear();
    const m = String(dateObj.getMonth() + 1).padStart(2, '0');
    const d = String(dateObj.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

async function sendSampleReminderEmail() {
    const emailTarget = (window.APP_SETTINGS && window.APP_SETTINGS.alertEmail)
        ? window.APP_SETTINGS.alertEmail
        : "midhunmoorthiyedam@gmail.com";
    const today = getLocalTodayStr();
    const res = await dispatchReminderEmail({
        category: "Sample Portfolio Alert",
        assetName: "MI-AS Wealth Test Notification",
        amountLabel: "₹5,000 (Sample)",
        dueDate: today,
        alertType: "Manual Sample Email Test",
        noticeMessage: "This is a sample reminder email from MI-AS Wealth confirming your EmailJS template and automated renewal alerts are working.",
        subject: "[MI-AS Wealth] Sample Renewal Reminder Test"
    });

    if (res && res.ok) {
        showToast({
            title: 'Sample Email Sent',
            message: `Branded HTML sample email delivered to <strong>${emailTarget}</strong> via EmailJS.`,
            type: 'success',
            icon: 'fa-paper-plane',
            duration: 5000
        });
    } else if (res && res.provider === 'none') {
        showToast({
            title: 'EmailJS Public Key Needed',
            message: 'Add your EmailJS <code>publicKey</code> in <strong>appsettings.js</strong> to send sample & renewal emails.',
            type: 'warning',
            icon: 'fa-key',
            duration: 6500
        });
    } else {
        showToast({
            title: 'Email Send Failed',
            message: 'Could not deliver sample email via EmailJS. Check console & EmailJS keys in appsettings.js.',
            type: 'error',
            icon: 'fa-triangle-exclamation',
            duration: 6500
        });
    }
}

function checkFDDueDates() {
    if (!state.fds || state.fds.length === 0) return;
    const today = getLocalTodayStr();

    state.fds.forEach((fd) => {
        if (fd.dueDate && fd.dueDate <= today && (parseFloat(fd.amount) || 0) > 0) {
            const lastSentDay = fd.lastAlertSent ? getLocalTodayStr(new Date(fd.lastAlertSent)) : null;
            if (lastSentDay !== today) {
                console.log(`Auto-triggering maturity alert for ${fd.bank} due on ${fd.dueDate}`);
                sendFDDueEmail(fd, false);
            }
        }
    });
}

// Generate status badge HTML for a Recurring Deposit (RD)
function getRDStatusBadgeHtml(rd) {
    const today = new Date().toISOString().split('T')[0];
    let statusBadge = `<span class="px-2 py-0.5 rounded-md text-[10px] font-semibold text-[#5E7060]/70 dark:text-[#A4B5A3]/60 bg-black/5 dark:bg-white/5">No date set</span>`;

    if (rd && rd.dueDate) {
        const diffMs = new Date(rd.dueDate + "T00:00:00") - new Date(today + "T00:00:00");
        const diffDays = Math.round(diffMs / (1000 * 60 * 60 * 24));

        if (diffDays < 0) {
            statusBadge = `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-[#C8A96B]/25 text-[#967634] dark:text-[#C8A96B] border border-[#C8A96B]/40"><i class="fa-solid fa-clock-rotate-left text-[9px]"></i> RD Overdue (${Math.abs(diffDays)}d)</span>`;
        } else if (diffDays === 0) {
            statusBadge = `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-[#8FA28A]/25 text-[#5A6D58] dark:text-[#8FA28A] border border-[#8FA28A]/40 animate-pulse"><i class="fa-solid fa-bell text-[9px]"></i> RD Due Today!</span>`;
        } else {
            statusBadge = `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold text-[#5A6D58] dark:text-[#A4B5A3] bg-[#8FA28A]/15"><i class="fa-regular fa-calendar-check text-[9px]"></i> ${diffDays}d left</span>`;
        }
    }

    const alertSentNotice = (rd && rd.lastAlertSent)
        ? `<span class="text-[9px] text-[#5E7060]/80 dark:text-[#A4B5A3]/80 block mt-0.5" title="Alert dispatched on ${rd.lastAlertSent}"><i class="fa-solid fa-check-double text-[#8FA28A]"></i> Alerted ${new Date(rd.lastAlertSent).toLocaleDateString()}</span>`
        : '';

    return `<div>${statusBadge}${alertSentNotice}</div>`;
}

function updateRDRowBadge(idx) {
    const badgeEl = document.getElementById(`rd-badge-box-${idx}`);
    if (badgeEl && state.rds && state.rds[idx]) {
        badgeEl.innerHTML = getRDStatusBadgeHtml(state.rds[idx]);
    }
}

// Dynamic Recurring Deposits (RD) Management
function renderRDRows() {
    const container = document.getElementById('rd-table-body');
    if (!container) return;
    container.innerHTML = '';

    if (!state.rds || state.rds.length === 0) {
        container.innerHTML = `
            <div class="col-span-full py-8 text-center text-[#5E7060]/70 dark:text-[#A4B5A3]/60 font-medium text-xs bg-[#F7F4ED]/60 dark:bg-[#131714]/50 rounded-2xl border border-dashed border-[#C7D3C0] dark:border-[#8FA28A]/25">
                <i class="fa-solid fa-piggy-bank text-lg mb-1.5 block opacity-40"></i>
                No recurring deposits recorded yet. Tap <span class="text-[#8FA28A] font-bold cursor-pointer" onclick="addRDRow()">+ Add RD</span> above.
            </div>
        `;
        return;
    }

    state.rds.forEach((rd, idx) => {
        const badgeMarkup = getRDStatusBadgeHtml(rd);

        container.innerHTML += `
            <div id="rd-row-${idx}" class="p-3.5 rounded-2xl bg-[#F7F4ED]/85 dark:bg-[#131714]/80 border border-[#C7D3C0]/80 dark:border-[#8FA28A]/20 hover:border-[#8FA28A]/50 transition-all shadow-2xs space-y-3">
                <div class="flex items-start justify-between gap-2">
                    <div class="flex-1 min-w-0">
                        <label class="block text-[10px] font-bold uppercase tracking-wider text-[#5E7060] dark:text-[#A4B5A3] mb-1">Bank / Institution</label>
                        <input type="text" value="${rd.bank || ''}" placeholder="e.g. SBI Recurring Deposit" oninput="updateRDField(${idx}, 'bank', this.value)"
                            class="bg-[#FCFAF6] dark:bg-[#1A201B] border border-[#C7D3C0] dark:border-[#8FA28A]/25 focus:border-[#8FA28A] focus:ring-2 focus:ring-[#8FA28A]/15 rounded-xl px-2.5 py-1.5 w-full text-[#1C241E] dark:text-[#F7F4ED] text-xs font-semibold focus:outline-none transition">
                    </div>
                    <button type="button" onclick="removeRDRow(${idx})" data-edit-only="true"
                        class="mt-4 text-[#5E7060]/60 dark:text-[#A4B5A3]/60 hover:text-[#C8A96B] hover:bg-[#C8A96B]/15 p-1.5 rounded-lg transition active:scale-90 shrink-0"
                        title="Delete RD">
                        <i class="fa-solid fa-trash-can text-xs"></i>
                    </button>
                </div>

                <div class="grid grid-cols-2 gap-2.5">
                    <div>
                        <label class="block text-[10px] font-bold uppercase tracking-wider text-[#5E7060] dark:text-[#A4B5A3] mb-1">Monthly (₹)</label>
                        <input type="number" value="${rd.monthlyAmount !== undefined && rd.monthlyAmount !== null ? rd.monthlyAmount : ''}" placeholder="0" oninput="updateRDField(${idx}, 'monthlyAmount', this.value)"
                            class="bg-[#FCFAF6] dark:bg-[#1A201B] border border-[#C7D3C0] dark:border-[#8FA28A]/25 focus:border-[#8FA28A] focus:ring-2 focus:ring-[#8FA28A]/15 rounded-xl px-2.5 py-1.5 w-full text-[#1C241E] dark:text-[#F7F4ED] text-xs font-bold focus:outline-none transition tabular-nums">
                    </div>
                    <div>
                        <label class="block text-[10px] font-bold uppercase tracking-wider text-[#5E7060] dark:text-[#A4B5A3] mb-1">Balance (₹)</label>
                        <input type="number" value="${rd.balance !== undefined && rd.balance !== null ? rd.balance : ''}" placeholder="0" oninput="updateRDField(${idx}, 'balance', this.value)"
                            class="bg-[#FCFAF6] dark:bg-[#1A201B] border border-[#C7D3C0] dark:border-[#8FA28A]/25 focus:border-[#8FA28A] focus:ring-2 focus:ring-[#8FA28A]/15 rounded-xl px-2.5 py-1.5 w-full text-[#1C241E] dark:text-[#F7F4ED] text-xs font-bold focus:outline-none transition tabular-nums">
                    </div>
                </div>

                <div>
                    <label class="block text-[10px] font-bold uppercase tracking-wider text-[#5E7060] dark:text-[#A4B5A3] mb-1">Installment Due Date</label>
                    <input type="date" value="${rd.dueDate || ''}" onchange="updateRDField(${idx}, 'dueDate', this.value)" oninput="updateRDField(${idx}, 'dueDate', this.value)"
                        class="bg-[#FCFAF6] dark:bg-[#1A201B] border border-[#C7D3C0] dark:border-[#8FA28A]/25 focus:border-[#8FA28A] focus:ring-2 focus:ring-[#8FA28A]/15 rounded-xl px-2.5 py-1.5 w-full text-[#1C241E] dark:text-[#F7F4ED] text-xs font-semibold focus:outline-none transition cursor-pointer">
                </div>

                <div class="flex items-center justify-between gap-2 pt-2 border-t border-[#C7D3C0]/50 dark:border-[#8FA28A]/15">
                    <div id="rd-badge-box-${idx}">${badgeMarkup}</div>
                    <div class="flex items-center gap-1.5 shrink-0">
                        <button type="button" onclick="triggerRDEmailManual(${idx})"
                            class="p-1.5 text-xs text-[#8FA28A] bg-[#8FA28A]/10 hover:bg-[#8FA28A]/20 rounded-lg transition active:scale-95"
                            title="Send / Test RD due alert to midhunmoorthiyedam@gmail.com">
                            <i class="fa-solid fa-paper-plane"></i>
                        </button>
                        <button type="button" onclick="advanceRDMonth(${idx})"
                            class="px-2 py-1 text-[10px] font-bold text-[#967634] dark:text-[#C8A96B] bg-[#C8A96B]/10 hover:bg-[#C8A96B]/20 rounded-lg transition active:scale-95 border border-[#C8A96B]/30"
                            title="Installment Paid / Advance date +1 Month & Add Installment to Balance">
                            +1M
                        </button>
                    </div>
                </div>
            </div>
        `;
    });
    applyEditModeState();
}

function addRDRow() {
    if (!state.rds) state.rds = [];
    state.rds.push({
        bank: '',
        monthlyAmount: 0,
        balance: 0,
        dueDate: '',
        lastAlertSent: null
    });
    renderRDRows();
    saveAndRecalculate();
}

function updateRDField(idx, field, val) {
    if (!state.rds || !state.rds[idx]) return;
    if (field === 'monthlyAmount' || field === 'balance') {
        state.rds[idx][field] = val === '' ? '' : (parseFloat(val) || 0);
        saveAndRecalculate();
    } else if (field === 'bank') {
        state.rds[idx].bank = val;
        localStorage.setItem('family_wealth_state', JSON.stringify(state));
        autoSaveToDisk();
    } else if (field === 'dueDate') {
        state.rds[idx].dueDate = val;
        localStorage.setItem('family_wealth_state', JSON.stringify(state));
        updateRDRowBadge(idx);
        checkRDDueDates();
        autoSaveToDisk();
    }
}

function advanceRDMonth(idx) {
    if (!state.rds || !state.rds[idx]) return;
    const rd = state.rds[idx];
    let baseDate = rd.dueDate ? new Date(rd.dueDate + "T00:00:00") : new Date();
    baseDate.setMonth(baseDate.getMonth() + 1);
    rd.dueDate = baseDate.toISOString().split('T')[0];
    rd.lastAlertSent = null;
    const monthlyVal = parseFloat(rd.monthlyAmount) || 0;
    if (monthlyVal > 0) {
        rd.balance = (parseFloat(rd.balance) || 0) + monthlyVal;
    }
    localStorage.setItem('family_wealth_state', JSON.stringify(state));
    renderRDRows();
    saveAndRecalculate();
}

function removeRDRow(idx) {
    if (!state.rds) return;
    state.rds.splice(idx, 1);
    renderRDRows();
    saveAndRecalculate();
}

function triggerRDEmailManual(idx) {
    if (!state.rds || !state.rds[idx]) return;
    sendRDDueEmail(state.rds[idx], true);
}

// Automated and On-Demand RD Installment Alert Dispatcher
async function sendRDDueEmail(rd, isManual = false) {
    const emailTarget = (window.APP_SETTINGS && window.APP_SETTINGS.alertEmail)
        ? window.APP_SETTINGS.alertEmail
        : "midhunmoorthiyedam@gmail.com";

    const bankName = rd.bank || "Recurring Deposit Bank";
    const monthlyAmt = parseFloat(rd.monthlyAmount) || 0;
    const formattedMonthlyAmt = monthlyAmt.toLocaleString('en-IN');
    const balanceAmt = parseFloat(rd.balance) || 0;
    const formattedBalanceAmt = balanceAmt.toLocaleString('en-IN');
    const dueDateStr = rd.dueDate || "Due Date Reached";
    const alertType = isManual ? "On-Demand Manual RD Alert / Test" : "Automated Monthly RD Installment Due Date Reached";
    const subject = `[MI-AS Wealth] Recurring Deposit (RD) Due Alert: ${bankName} - ₹${formattedMonthlyAmt}`;
    const noticeMessage = `Your Recurring Deposit (RD) monthly installment with ${bankName} for ₹${formattedMonthlyAmt} (Current Balance: ₹${formattedBalanceAmt}) is due on ${dueDateStr}.`;

    await dispatchReminderEmail({
        category: "Recurring Deposit (RD)",
        assetName: bankName,
        amountLabel: `₹${formattedMonthlyAmt}/mo (Bal: ₹${formattedBalanceAmt})`,
        dueDate: dueDateStr,
        alertType,
        noticeMessage,
        subject
    });

    // Mark alert date
    rd.lastAlertSent = new Date().toISOString();
    localStorage.setItem('family_wealth_state', JSON.stringify(state));
    const idx = state.rds.indexOf(rd);
    if (idx !== -1) updateRDRowBadge(idx);

    const mailtoBody = `Dear Midhun,\n\nYour Recurring Deposit details:\n- Bank: ${bankName}\n- Monthly Installment: ₹${formattedMonthlyAmt}\n- Accumulated Balance: ₹${formattedBalanceAmt}\n- Due Date: ${dueDateStr}\n\nPlease ensure your bank account has sufficient balance for installment debit.\n\nGenerated by MI-AS Wealth.`;
    const mailtoUrl = `mailto:${emailTarget}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(mailtoBody)}`;

    showNotificationBanner(
        `🐷 RD due alert triggered for <strong>${bankName}</strong> (₹${formattedMonthlyAmt}, Due: ${dueDateStr}) to <strong>${emailTarget}</strong>.`,
        false,
        mailtoUrl,
        'rd'
    );
}

// Automatic RD Due Date Checker
function checkRDDueDates() {
    if (!state.rds || state.rds.length === 0) return;
    const today = getLocalTodayStr();

    state.rds.forEach((rd) => {
        if (rd.dueDate && rd.dueDate <= today && (parseFloat(rd.monthlyAmount) || 0) > 0) {
            const lastSentDay = rd.lastAlertSent ? getLocalTodayStr(new Date(rd.lastAlertSent)) : null;
            if (lastSentDay !== today) {
                console.log(`Auto-triggering RD alert for ${rd.bank} due on ${rd.dueDate}`);
                sendRDDueEmail(rd, false);
            }
        }
    });
}

function getLICFreqMeta(frequency) {
    switch (frequency) {
        case 'monthly': return { label: 'Monthly', advLabel: '+1M Paid', months: 1 };
        case 'quarterly': return { label: 'Quarterly', advLabel: '+3M Paid', months: 3 };
        case 'half-yearly': return { label: 'Half-Yearly', advLabel: '+6M Paid', months: 6 };
        default: return { label: 'Yearly', advLabel: '+1Y Paid', months: 12 };
    }
}

// Generate status badge HTML for an LIC Policy
function getLICStatusBadgeHtml(policy) {
    const today = new Date().toISOString().split('T')[0];
    const freqLabel = getLICFreqMeta(policy && policy.frequency).label;
    let statusBadge = `<span class="px-2 py-0.5 rounded-md text-[10px] font-semibold text-[#285A48]/70 dark:text-[#B0E4CC]/60 bg-[#B0E4CC]/25 dark:bg-[#285A48]/30">${freqLabel} • No date</span>`;

    if (policy && policy.dueDate) {
        const diffMs = new Date(policy.dueDate + "T00:00:00") - new Date(today + "T00:00:00");
        const diffDays = Math.round(diffMs / (1000 * 60 * 60 * 24));

        if (diffDays < 0) {
            statusBadge = `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-[#285A48] text-[#B0E4CC]"><i class="fa-solid fa-clock-rotate-left text-[9px]"></i> ${freqLabel} Overdue (${Math.abs(diffDays)}d)</span>`;
        } else if (diffDays === 0) {
            statusBadge = `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-[#408A71] text-white animate-pulse"><i class="fa-solid fa-bell text-[9px]"></i> ${freqLabel} Due Today!</span>`;
        } else {
            statusBadge = `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold text-[#285A48] dark:text-[#B0E4CC] bg-[#B0E4CC]/40 dark:bg-[#285A48]/50"><i class="fa-regular fa-calendar-check text-[9px]"></i> ${freqLabel} • ${diffDays}d</span>`;
        }
    }

    const alertSentNotice = (policy && policy.lastAlertSent)
        ? `<span class="text-[9px] text-[#285A48]/80 dark:text-[#B0E4CC]/75 block mt-0.5" title="Premium alert dispatched on ${policy.lastAlertSent}"><i class="fa-solid fa-check-double text-[#408A71]"></i> Alerted ${new Date(policy.lastAlertSent).toLocaleDateString()}</span>`
        : '';

    return `<div>${statusBadge}${alertSentNotice}</div>`;
}

function updateLICRowBadge(idx) {
    const badgeEl = document.getElementById(`lic-badge-box-${idx}`);
    if (badgeEl && state.lic && state.lic[idx]) {
        badgeEl.innerHTML = getLICStatusBadgeHtml(state.lic[idx]);
    }
}

// Dynamic LIC & Life Insurance Policies Management
function renderLICRows() {
    const container = document.getElementById('lic-table-body');
    if (!container) return;
    container.innerHTML = '';

    if (!state.lic || state.lic.length === 0) {
        container.innerHTML = `
            <div class="col-span-full py-8 text-center text-[#285A48]/70 dark:text-[#B0E4CC]/60 font-medium text-xs bg-[#EDF7F2]/60 dark:bg-[#091413]/50 rounded-2xl border border-dashed border-[#B0E4CC] dark:border-[#285A48]">
                <i class="fa-solid fa-shield-halved text-lg mb-1.5 block opacity-40"></i>
                No life insurance policies recorded yet. Tap <span class="text-[#408A71] font-bold cursor-pointer" onclick="addLICRow()">+ Add Policy</span> above.
            </div>
        `;
        return;
    }

    state.lic.forEach((policy, idx) => {
        const badgeMarkup = getLICStatusBadgeHtml(policy);
        const freq = policy.frequency || 'yearly';
        const freqMeta = getLICFreqMeta(freq);

        container.innerHTML += `
            <div id="lic-row-${idx}" class="p-3.5 rounded-2xl bg-[#EDF7F2]/85 dark:bg-[#091413]/80 border border-[#B0E4CC]/80 dark:border-[#285A48]/70 hover:border-[#408A71] transition-all shadow-2xs space-y-3">
                <div class="flex items-start justify-between gap-2">
                    <div class="flex-1 min-w-0">
                        <label class="block text-[10px] font-bold uppercase tracking-wider text-[#285A48] dark:text-[#B0E4CC]/80 mb-1">Policy / Plan Name</label>
                        <input type="text" value="${policy.name || ''}" placeholder="e.g. LIC Jeevan Labh" oninput="updateLICField(${idx}, 'name', this.value)"
                            class="bg-white dark:bg-[#0F1F1C] border border-[#B0E4CC] dark:border-[#285A48] focus:border-[#408A71] focus:ring-2 focus:ring-[#408A71]/15 rounded-xl px-2.5 py-1.5 w-full text-[#091413] dark:text-[#F2FAF6] text-xs font-semibold focus:outline-none transition">
                    </div>
                    <button type="button" onclick="removeLICRow(${idx})" data-edit-only="true"
                        class="mt-4 text-[#285A48]/60 dark:text-[#B0E4CC]/60 hover:text-[#408A71] hover:bg-[#408A71]/15 p-1.5 rounded-lg transition active:scale-90 shrink-0"
                        title="Delete policy">
                        <i class="fa-solid fa-trash-can text-xs"></i>
                    </button>
                </div>

                <div class="grid grid-cols-3 gap-2">
                    <div>
                        <label class="block text-[10px] font-bold uppercase tracking-wider text-[#285A48] dark:text-[#B0E4CC]/80 mb-1">Policy No.</label>
                        <input type="text" value="${policy.policyNo || ''}" placeholder="Policy No." oninput="updateLICField(${idx}, 'policyNo', this.value)"
                            class="bg-white dark:bg-[#0F1F1C] border border-[#B0E4CC] dark:border-[#285A48] focus:border-[#408A71] focus:ring-2 focus:ring-[#408A71]/15 rounded-xl px-2 py-1.5 w-full text-[#091413] dark:text-[#F2FAF6] text-xs font-mono focus:outline-none transition">
                    </div>
                    <div>
                        <label class="block text-[10px] font-bold uppercase tracking-wider text-[#285A48] dark:text-[#B0E4CC]/80 mb-1">Pay Cycle</label>
                        <select onchange="updateLICField(${idx}, 'frequency', this.value)"
                            class="bg-white dark:bg-[#0F1F1C] border border-[#B0E4CC] dark:border-[#285A48] focus:border-[#408A71] rounded-xl px-1.5 py-1.5 w-full text-[#091413] dark:text-[#F2FAF6] text-[11px] font-bold focus:outline-none cursor-pointer">
                            <option value="monthly" ${freq === 'monthly' ? 'selected' : ''}>Monthly</option>
                            <option value="quarterly" ${freq === 'quarterly' ? 'selected' : ''}>Quarterly</option>
                            <option value="half-yearly" ${freq === 'half-yearly' ? 'selected' : ''}>Half-Yearly</option>
                            <option value="yearly" ${freq === 'yearly' ? 'selected' : ''}>Yearly</option>
                        </select>
                    </div>
                    <div>
                        <label class="block text-[10px] font-bold uppercase tracking-wider text-[#285A48] dark:text-[#B0E4CC]/80 mb-1">Due Date</label>
                        <input type="date" value="${policy.dueDate || ''}" onchange="updateLICField(${idx}, 'dueDate', this.value)" oninput="updateLICField(${idx}, 'dueDate', this.value)"
                            class="bg-white dark:bg-[#0F1F1C] border border-[#B0E4CC] dark:border-[#285A48] focus:border-[#408A71] focus:ring-2 focus:ring-[#408A71]/15 rounded-xl px-1.5 py-1.5 w-full text-[#091413] dark:text-[#F2FAF6] text-[11px] font-semibold focus:outline-none transition cursor-pointer">
                    </div>
                </div>

                <div class="grid grid-cols-3 gap-2">
                    <div>
                        <label class="block text-[10px] font-bold uppercase tracking-wider text-[#285A48] dark:text-[#B0E4CC]/80 mb-1">Paid Till Now</label>
                        <input type="number" value="${policy.totalPaid !== undefined && policy.totalPaid !== null ? policy.totalPaid : ''}" placeholder="0" oninput="updateLICField(${idx}, 'totalPaid', this.value)"
                            class="bg-white dark:bg-[#0F1F1C] border border-[#B0E4CC] dark:border-[#285A48] focus:border-[#408A71] focus:ring-2 focus:ring-[#408A71]/15 rounded-xl px-2 py-1.5 w-full text-[#091413] dark:text-[#B0E4CC] text-xs font-extrabold focus:outline-none transition tabular-nums">
                    </div>
                    <div>
                        <label class="block text-[10px] font-bold uppercase tracking-wider text-[#285A48] dark:text-[#B0E4CC]/80 mb-1">${freqMeta.label} Prem</label>
                        <input type="number" value="${policy.premium !== undefined && policy.premium !== null ? policy.premium : ''}" placeholder="0" oninput="updateLICField(${idx}, 'premium', this.value)"
                            class="bg-white dark:bg-[#0F1F1C] border border-[#B0E4CC] dark:border-[#285A48] focus:border-[#408A71] focus:ring-2 focus:ring-[#408A71]/15 rounded-xl px-2 py-1.5 w-full text-[#091413] dark:text-[#F2FAF6] text-xs font-bold focus:outline-none transition tabular-nums">
                    </div>
                    <div>
                        <label class="block text-[10px] font-bold uppercase tracking-wider text-[#285A48] dark:text-[#B0E4CC]/80 mb-1">Maturity Sum</label>
                        <input type="number" value="${policy.sumAssured !== undefined && policy.sumAssured !== null ? policy.sumAssured : ''}" placeholder="0" oninput="updateLICField(${idx}, 'sumAssured', this.value)"
                            class="bg-white dark:bg-[#0F1F1C] border border-[#B0E4CC] dark:border-[#285A48] focus:border-[#408A71] focus:ring-2 focus:ring-[#408A71]/15 rounded-xl px-2 py-1.5 w-full text-[#408A71] dark:text-[#B0E4CC] text-xs font-bold focus:outline-none transition tabular-nums">
                    </div>
                </div>

                <div class="flex items-center justify-between gap-2 pt-2 border-t border-[#B0E4CC]/60 dark:border-[#285A48]/60">
                    <div id="lic-badge-box-${idx}">${badgeMarkup}</div>
                    <div class="flex items-center gap-1.5 shrink-0">
                        <button type="button" onclick="triggerLICEmailManual(${idx})"
                            class="p-1.5 text-xs text-[#408A71] dark:text-[#B0E4CC] bg-[#408A71]/15 hover:bg-[#408A71]/25 rounded-lg transition active:scale-95"
                            title="Send / Test premium due alert to midhunmoorthiyedam@gmail.com">
                            <i class="fa-solid fa-paper-plane"></i>
                        </button>
                        <button type="button" onclick="advanceLICYear(${idx})"
                            class="px-2 py-1 text-[10px] font-bold text-white bg-[#285A48] hover:bg-[#408A71] rounded-lg transition active:scale-95"
                            title="Premium Paid: Add premium to Total Paid & advance due date (${freqMeta.label})">
                            ${freqMeta.advLabel}
                        </button>
                    </div>
                </div>
            </div>
        `;
    });
    applyEditModeState();
}

function addLICRow() {
    if (!state.lic) state.lic = [];
    state.lic.push({
        name: '',
        policyNo: '',
        frequency: 'monthly',
        premium: 0,
        totalPaid: 0,
        sumAssured: 0,
        dueDate: '',
        lastAlertSent: null
    });
    renderLICRows();
    saveAndRecalculate();
}

function updateLICField(idx, field, val) {
    if (!state.lic || !state.lic[idx]) return;
    if (field === 'premium' || field === 'sumAssured' || field === 'totalPaid') {
        state.lic[idx][field] = val === '' ? '' : (parseFloat(val) || 0);
        saveAndRecalculate();
    } else if (field === 'frequency') {
        state.lic[idx].frequency = val;
        renderLICRows();
        saveAndRecalculate();
    } else if (field === 'name' || field === 'policyNo') {
        state.lic[idx][field] = val;
        localStorage.setItem('family_wealth_state', JSON.stringify(state));
    } else if (field === 'dueDate') {
        state.lic[idx].dueDate = val;
        localStorage.setItem('family_wealth_state', JSON.stringify(state));
        updateLICRowBadge(idx);
        checkLICDueDates();
    }
}

function advanceLICYear(idx) {
    if (!state.lic || !state.lic[idx]) return;
    const policy = state.lic[idx];
    const prem = parseFloat(policy.premium) || 0;
    const freqMeta = getLICFreqMeta(policy.frequency || 'yearly');
    policy.totalPaid = (parseFloat(policy.totalPaid) || 0) + prem;
    let baseDate = policy.dueDate ? new Date(policy.dueDate + "T00:00:00") : new Date();
    baseDate.setMonth(baseDate.getMonth() + freqMeta.months);
    policy.dueDate = baseDate.toISOString().split('T')[0];
    policy.lastAlertSent = null;
    localStorage.setItem('family_wealth_state', JSON.stringify(state));
    renderLICRows();
    saveAndRecalculate();
}

function removeLICRow(idx) {
    if (!state.lic) return;
    state.lic.splice(idx, 1);
    renderLICRows();
    saveAndRecalculate();
}

function triggerLICEmailManual(idx) {
    if (!state.lic || !state.lic[idx]) return;
    sendLICDueEmail(state.lic[idx], true);
}

// Automated and On-Demand LIC Premium Alert Dispatcher to midhunmoorthiyedam@gmail.com
async function sendLICDueEmail(policy, isManual = false) {
    const emailTarget = (window.APP_SETTINGS && window.APP_SETTINGS.alertEmail)
        ? window.APP_SETTINGS.alertEmail
        : "midhunmoorthiyedam@gmail.com";

    const policyName = policy.name || "LIC Life Policy";
    const policyNoStr = policy.policyNo ? `(No: ${policy.policyNo})` : "";
    const premiumAmt = parseFloat(policy.premium) || 0;
    const formattedPremium = premiumAmt.toLocaleString('en-IN');
    const sumAssuredAmt = parseFloat(policy.sumAssured) || 0;
    const formattedSumAssured = sumAssuredAmt.toLocaleString('en-IN');
    const dueDateStr = policy.dueDate || "Due Date Reached";
    const freqLabel = getLICFreqMeta(policy.frequency || 'yearly').label;
    const alertType = isManual ? `On-Demand Manual LIC Alert (${freqLabel})` : `Automated ${freqLabel} Policy Premium Due`;
    const subject = `[MI-AS Wealth] LIC Premium Due Alert: ${policyName} - ₹${formattedPremium}`;
    const noticeMessage = `Your ${freqLabel.toLowerCase()} LIC premium payment of ₹${formattedPremium} for ${policyName} ${policyNoStr} (Maturity Sum: ₹${formattedSumAssured}) is due on ${dueDateStr}.`;

    await dispatchReminderEmail({
        category: "LIC Policy Premium",
        assetName: `${policyName} ${policyNoStr}`.trim(),
        amountLabel: `₹${formattedPremium} (${freqLabel}) | Cover: ₹${formattedSumAssured}`,
        dueDate: dueDateStr,
        alertType,
        noticeMessage,
        subject
    });

    // Mark alert date
    policy.lastAlertSent = new Date().toISOString();
    localStorage.setItem('family_wealth_state', JSON.stringify(state));
    const idx = state.lic.indexOf(policy);
    if (idx !== -1) updateLICRowBadge(idx);

    const mailtoBody = `Dear Midhun,\n\nYour LIC Policy Premium details:\n- Policy: ${policyName}\n- Policy No: ${policy.policyNo || 'N/A'}\n- Premium: ₹${formattedPremium}\n- Sum Assured: ₹${formattedSumAssured}\n- Due Date: ${dueDateStr}\n\nPlease pay before the due date to keep your life cover active.\n\nGenerated by MI-AS Wealth.`;
    const mailtoUrl = `mailto:${emailTarget}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(mailtoBody)}`;

    showNotificationBanner(
        `🛡️ LIC premium due alert triggered for <strong>${policyName}</strong> (₹${formattedPremium}, Due: ${dueDateStr}) to <strong>${emailTarget}</strong>.`,
        false,
        mailtoUrl,
        'lic'
    );
}

// Automatic LIC Due Date Checker
function checkLICDueDates() {
    if (!state.lic || state.lic.length === 0) return;
    const today = getLocalTodayStr();

    state.lic.forEach((policy) => {
        if (policy.dueDate && policy.dueDate <= today && (parseFloat(policy.premium) || 0) > 0) {
            const lastSentDay = policy.lastAlertSent ? getLocalTodayStr(new Date(policy.lastAlertSent)) : null;
            if (lastSentDay !== today) {
                console.log(`Auto-triggering LIC premium alert for ${policy.name} due on ${policy.dueDate}`);
                sendLICDueEmail(policy, false);
            }
        }
    });
}

// Periodic check every 30 minutes if the tab stays open
setInterval(() => {
    checkFDDueDates();
    checkRDDueDates();
    checkSIPDueDates();
    checkStockSIPDueDates();
    checkLICDueDates();
}, 1800000);

// Shared SIP Frequency Helpers (Daily on Market Days Mon-Fri, Weekly, Monthly)
function isMarketWorkingDay(dateObj = new Date()) {
    const day = dateObj.getDay();
    return day >= 1 && day <= 5;
}

function getNextMarketDayStr(fromDateStr) {
    let d = fromDateStr ? new Date(fromDateStr + "T00:00:00") : new Date();
    d.setDate(d.getDate() + 1);
    while (!isMarketWorkingDay(d)) {
        d.setDate(d.getDate() + 1);
    }
    return d.toISOString().split('T')[0];
}

function getMonthlyEquivalentSip(amount, frequency) {
    const amt = parseFloat(amount) || 0;
    if (amt <= 0 || frequency === 'none') return 0;
    if (frequency === 'daily') return amt * 22; // ~22 market working days/month
    if (frequency === 'weekly') return amt * 4;
    return amt;
}

function advanceSIPDateByFrequency(currentDateStr, frequency) {
    if (frequency === 'daily') {
        return getNextMarketDayStr(currentDateStr);
    }
    let baseDate = currentDateStr ? new Date(currentDateStr + "T00:00:00") : new Date();
    if (frequency === 'weekly') {
        baseDate.setDate(baseDate.getDate() + 7);
    } else {
        baseDate.setMonth(baseDate.getMonth() + 1);
    }
    return baseDate.toISOString().split('T')[0];
}

function getSIPAdvanceLabel(frequency) {
    if (frequency === 'daily') return '+1 Mkt Day';
    if (frequency === 'weekly') return '+1W';
    return '+1M';
}

// Generate status badge HTML for Mutual Fund or Stock SIP
function getMFStatusBadgeHtml(item) {
    const freq = (item && item.sipFrequency) || 'monthly';
    if (freq === 'none') {
        return `<span class="px-2 py-0.5 rounded-md text-[10px] font-semibold text-[#285A48]/70 dark:text-[#B0E4CC]/60 bg-[#B0E4CC]/25 dark:bg-[#285A48]/30">One-time / No SIP</span>`;
    }

    if (freq === 'daily') {
        const marketOpen = isMarketWorkingDay(new Date());
        if (marketOpen) {
            return `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-[#408A71]/20 text-[#285A48] dark:text-[#B0E4CC] border border-[#408A71]/40"><span class="w-1.5 h-1.5 rounded-full bg-[#408A71] animate-pulse"></span> Market Open • Daily SIP</span>`;
        }
        return `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-[#285A48]/15 dark:bg-[#285A48]/50 text-[#285A48] dark:text-[#B0E4CC]/80"><i class="fa-solid fa-pause text-[9px]"></i> Weekend • Resumes Mon</span>`;
    }

    const today = new Date().toISOString().split('T')[0];
    const freqTag = freq === 'weekly' ? 'Weekly' : 'Monthly';
    let statusBadge = `<span class="px-2 py-0.5 rounded-md text-[10px] font-semibold text-[#285A48]/75 dark:text-[#B0E4CC]/70 bg-[#B0E4CC]/30 dark:bg-[#285A48]/40">${freqTag} • Set date</span>`;

    if (item && item.sipDate) {
        const diffMs = new Date(item.sipDate + "T00:00:00") - new Date(today + "T00:00:00");
        const diffDays = Math.round(diffMs / (1000 * 60 * 60 * 24));

        if (diffDays < 0) {
            statusBadge = `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-[#285A48] text-[#B0E4CC]"><i class="fa-solid fa-clock-rotate-left text-[9px]"></i> ${freqTag} Overdue (${Math.abs(diffDays)}d)</span>`;
        } else if (diffDays === 0) {
            statusBadge = `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-[#408A71] text-white animate-pulse"><i class="fa-solid fa-bell text-[9px]"></i> ${freqTag} Due Today!</span>`;
        } else {
            statusBadge = `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold text-[#285A48] dark:text-[#B0E4CC] bg-[#B0E4CC]/40 dark:bg-[#285A48]/50"><i class="fa-regular fa-calendar-check text-[9px]"></i> ${freqTag} • ${diffDays}d</span>`;
        }
    }

    const alertSentNotice = (item && item.lastSipAlertSent)
        ? `<span class="text-[9px] text-[#285A48]/80 dark:text-[#B0E4CC]/75 block mt-0.5" title="SIP alert dispatched on ${item.lastSipAlertSent}"><i class="fa-solid fa-check-double text-[#408A71]"></i> Alerted ${new Date(item.lastSipAlertSent).toLocaleDateString()}</span>`
        : '';

    return `<div>${statusBadge}${alertSentNotice}</div>`;
}

function updateMFRowBadge(idx) {
    const badgeEl = document.getElementById(`mf-badge-box-${idx}`);
    if (badgeEl && state.mutualFunds && state.mutualFunds[idx]) {
        badgeEl.innerHTML = getMFStatusBadgeHtml(state.mutualFunds[idx]);
    }
}

// Dynamic MF & SIP Management
function renderMFRows() {
    const container = document.getElementById('mf-table-body');
    if (!container) return;
    container.innerHTML = '';
    if (!state.mutualFunds || state.mutualFunds.length === 0) {
        container.innerHTML = `
            <div class="col-span-full py-8 text-center text-[#285A48]/70 dark:text-[#B0E4CC]/60 font-medium text-xs bg-[#EDF7F2]/60 dark:bg-[#091413]/50 rounded-2xl border border-dashed border-[#B0E4CC] dark:border-[#285A48]">
                <i class="fa-solid fa-chart-line text-lg mb-1.5 block opacity-40"></i>
                No mutual funds or SIPs tracked yet. Tap <span class="text-[#408A71] font-bold cursor-pointer" onclick="addMFRow()">+ Add Fund</span> above.
            </div>
        `;
        return;
    }

    state.mutualFunds.forEach((mf, idx) => {
        const navVal = mf.latestNav !== undefined && mf.latestNav !== null ? parseFloat(mf.latestNav).toFixed(2) : "100.00";
        const freq = mf.sipFrequency || 'monthly';
        const isOneTime = freq === 'none';
        const isDaily = freq === 'daily';
        container.innerHTML += `
            <div id="mf-row-${idx}" class="p-3.5 rounded-2xl bg-[#EDF7F2]/85 dark:bg-[#091413]/80 border border-[#B0E4CC]/80 dark:border-[#285A48]/70 hover:border-[#408A71] transition-all shadow-2xs space-y-3">
                <div class="flex items-start justify-between gap-2">
                    <div class="flex-1 min-w-0">
                        <label class="block text-[10px] font-bold uppercase tracking-wider text-[#285A48] dark:text-[#B0E4CC]/80 mb-1">Fund Name</label>
                        <input type="text" value="${mf.name || ''}" placeholder="e.g. HDFC Flexi Cap" oninput="updateMFField(${idx}, 'name', this.value)"
                            class="bg-white dark:bg-[#0F1F1C] border border-[#B0E4CC] dark:border-[#285A48] focus:border-[#408A71] focus:ring-2 focus:ring-[#408A71]/15 rounded-xl px-2.5 py-1.5 w-full text-[#091413] dark:text-[#F2FAF6] text-xs font-semibold focus:outline-none transition">
                    </div>
                    <div class="text-right shrink-0">
                        <span class="block text-[10px] font-bold uppercase tracking-wider text-[#285A48] dark:text-[#B0E4CC]/80 mb-1">Current Value</span>
                        <span id="mf-val-${idx}" class="text-sm font-extrabold text-[#408A71] dark:text-[#B0E4CC] tabular-nums">₹0</span>
                    </div>
                </div>

                <div class="grid grid-cols-3 gap-2">
                    <div>
                        <label class="block text-[10px] font-bold uppercase tracking-wider text-[#285A48] dark:text-[#B0E4CC]/80 mb-1">Invested (₹)</label>
                        <input type="number" step="any" value="${mf.investedAmount !== undefined && mf.investedAmount !== null ? mf.investedAmount : ''}" placeholder="0" oninput="updateMFField(${idx}, 'investedAmount', this.value)"
                            class="bg-white dark:bg-[#0F1F1C] border border-[#B0E4CC] dark:border-[#285A48] focus:border-[#408A71] focus:ring-2 focus:ring-[#408A71]/15 rounded-xl px-2 py-1.5 w-full text-[#091413] dark:text-[#F2FAF6] text-xs font-bold focus:outline-none transition tabular-nums">
                    </div>
                    <div>
                        <label class="block text-[10px] font-bold uppercase tracking-wider text-[#285A48] dark:text-[#B0E4CC]/80 mb-1">Units</label>
                        <input type="number" step="any" value="${mf.units !== undefined && mf.units !== null ? mf.units : ''}" placeholder="0" oninput="updateMFField(${idx}, 'units', this.value)"
                            class="bg-white dark:bg-[#0F1F1C] border border-[#B0E4CC] dark:border-[#285A48] focus:border-[#408A71] focus:ring-2 focus:ring-[#408A71]/15 rounded-xl px-2 py-1.5 w-full text-[#091413] dark:text-[#F2FAF6] text-xs font-bold focus:outline-none transition tabular-nums">
                    </div>
                    <div>
                        <div class="flex items-center justify-between mb-1">
                            <label class="block text-[10px] font-bold uppercase tracking-wider text-[#285A48] dark:text-[#B0E4CC]/80">Code</label>
                            <span id="mf-nav-${idx}" class="text-[10px] font-mono font-bold text-[#285A48] dark:text-[#B0E4CC] tabular-nums">₹${navVal}</span>
                        </div>
                        <div class="flex items-center gap-1">
                            <input type="text" value="${mf.code || ''}" placeholder="Code" oninput="updateMFField(${idx}, 'code', this.value)"
                                class="bg-white dark:bg-[#0F1F1C] border border-[#B0E4CC] dark:border-[#285A48] focus:border-[#408A71] focus:ring-2 focus:ring-[#408A71]/15 rounded-xl px-1.5 py-1.5 w-full text-[#091413] dark:text-[#F2FAF6] text-xs font-mono placeholder-[#285A48]/40 focus:outline-none transition">
                            <button type="button" onclick="fetchNav(${idx})"
                                class="bg-white dark:bg-[#0F1F1C] hover:bg-[#B0E4CC]/40 border border-[#B0E4CC] dark:border-[#285A48] px-2 py-1.5 rounded-xl text-[10px] flex items-center font-bold text-[#408A71] dark:text-[#B0E4CC] transition shrink-0 active:scale-95" title="Fetch NAV from mfapi.in">
                                <i class="fa-solid fa-arrows-rotate text-[9px]"></i>
                            </button>
                        </div>
                    </div>
                </div>

                <!-- Profit Row -->
                <div class="flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-white/75 dark:bg-[#0F1F1C]/80 border border-[#B0E4CC]/60 dark:border-[#285A48]/60">
                    <span class="text-[10px] font-bold uppercase tracking-wider text-[#285A48] dark:text-[#B0E4CC]/75">Profit / Loss</span>
                    <span id="mf-profit-${idx}" class="text-xs font-extrabold tabular-nums text-[#408A71]">₹0 (0.0%)</span>
                </div>

                <div class="grid ${isOneTime ? 'grid-cols-1' : 'grid-cols-3'} gap-2">
                    <div>
                        <label class="block text-[10px] font-bold uppercase tracking-wider text-[#285A48] dark:text-[#B0E4CC]/80 mb-1">Investment Mode</label>
                        <select onchange="updateMFField(${idx}, 'sipFrequency', this.value)"
                            class="bg-white dark:bg-[#0F1F1C] border border-[#B0E4CC] dark:border-[#285A48] focus:border-[#408A71] rounded-xl px-2 py-1.5 w-full text-[#091413] dark:text-[#F2FAF6] text-[11px] font-bold focus:outline-none cursor-pointer">
                            <option value="none" ${freq === 'none' ? 'selected' : ''}>One-Time (Lumpsum)</option>
                            <option value="daily" ${freq === 'daily' ? 'selected' : ''}>Daily (Market Days)</option>
                            <option value="weekly" ${freq === 'weekly' ? 'selected' : ''}>Weekly SIP</option>
                            <option value="monthly" ${freq === 'monthly' ? 'selected' : ''}>Monthly SIP</option>
                        </select>
                    </div>
                    ${!isOneTime ? `
                    <div>
                        <label class="block text-[10px] font-bold uppercase tracking-wider text-[#285A48] dark:text-[#B0E4CC]/80 mb-1">SIP Amt (₹)</label>
                        <input type="number" value="${mf.sipAmount !== undefined && mf.sipAmount !== null ? mf.sipAmount : ''}" placeholder="0" oninput="updateMFField(${idx}, 'sipAmount', this.value)"
                            class="bg-white dark:bg-[#0F1F1C] border border-[#B0E4CC] dark:border-[#285A48] focus:border-[#408A71] focus:ring-2 focus:ring-[#408A71]/15 rounded-xl px-2 py-1.5 w-full text-[#091413] dark:text-[#F2FAF6] text-xs font-bold focus:outline-none transition tabular-nums">
                    </div>
                    <div>
                        <label class="block text-[10px] font-bold uppercase tracking-wider text-[#285A48] dark:text-[#B0E4CC]/80 mb-1">${isDaily ? 'Next Mkt Day' : 'Next SIP'}</label>
                        <input type="date" value="${mf.sipDate || ''}" onchange="updateMFField(${idx}, 'sipDate', this.value)" oninput="updateMFField(${idx}, 'sipDate', this.value)"
                            class="bg-white dark:bg-[#0F1F1C] border border-[#B0E4CC] dark:border-[#285A48] focus:border-[#408A71] focus:ring-2 focus:ring-[#408A71]/15 rounded-xl px-1.5 py-1.5 w-full text-[#091413] dark:text-[#F2FAF6] text-[11px] font-semibold focus:outline-none transition cursor-pointer">
                    </div>` : ''}
                </div>

                <div class="flex items-center justify-between gap-2 pt-2 border-t border-[#B0E4CC]/60 dark:border-[#285A48]/60">
                    <div id="mf-badge-box-${idx}">${getMFStatusBadgeHtml(mf)}</div>
                    <div class="flex items-center gap-1.5 shrink-0">
                        ${!isOneTime ? `
                        <button type="button" onclick="triggerMFSipEmailManual(${idx})"
                            class="p-1.5 text-xs text-[#408A71] dark:text-[#B0E4CC] bg-[#408A71]/15 hover:bg-[#408A71]/25 rounded-lg transition active:scale-95"
                            title="Send / Test SIP alert to midhunmoorthiyedam@gmail.com">
                            <i class="fa-solid fa-paper-plane"></i>
                        </button>
                        <button type="button" onclick="advanceSipMonth(${idx})"
                            class="px-2 py-1 text-[10px] font-bold text-white bg-[#285A48] hover:bg-[#408A71] rounded-lg transition active:scale-95"
                            title="SIP Paid / Advance to next ${freq} date">
                            ${getSIPAdvanceLabel(freq)}
                        </button>` : ''}
                        <button type="button" onclick="removeMF(${idx})" data-edit-only="true"
                            class="text-[#285A48]/60 dark:text-[#B0E4CC]/60 hover:text-[#408A71] hover:bg-[#408A71]/15 p-1.5 rounded-lg transition active:scale-90"
                            title="Delete fund">
                            <i class="fa-solid fa-trash-can text-xs"></i>
                        </button>
                    </div>
                </div>
            </div>
        `;
    });
    applyEditModeState();
}

function addMFRow() {
    if (!state.mutualFunds) state.mutualFunds = [];
    state.mutualFunds.push({
        name: 'New Fund',
        investedAmount: 0,
        units: 0,
        latestNav: 100,
        code: '',
        sipFrequency: 'monthly',
        sipAmount: 0,
        sipDate: '',
        lastSipAlertSent: null
    });
    renderMFRows();
    saveAndRecalculate();
}

function updateMFField(idx, field, val) {
    if (!state.mutualFunds || !state.mutualFunds[idx]) return;
    if (field === 'units' || field === 'sipAmount' || field === 'investedAmount') {
        state.mutualFunds[idx][field] = val === '' ? '' : (parseFloat(val) || 0);
        saveAndRecalculate();
    } else if (field === 'sipFrequency') {
        state.mutualFunds[idx].sipFrequency = val;
        if (val === 'daily' && !state.mutualFunds[idx].sipDate) {
            state.mutualFunds[idx].sipDate = getNextMarketDayStr();
        }
        renderMFRows();
        saveAndRecalculate();
    } else if (field === 'name' || field === 'code') {
        state.mutualFunds[idx][field] = val;
        localStorage.setItem('family_wealth_state', JSON.stringify(state));
    } else if (field === 'sipDate') {
        state.mutualFunds[idx].sipDate = val;
        localStorage.setItem('family_wealth_state', JSON.stringify(state));
        updateMFRowBadge(idx);
        checkSIPDueDates();
    }
}

function advanceSipMonth(idx) {
    if (!state.mutualFunds || !state.mutualFunds[idx]) return;
    const mf = state.mutualFunds[idx];
    mf.sipDate = advanceSIPDateByFrequency(mf.sipDate, mf.sipFrequency || 'monthly');
    mf.lastSipAlertSent = null;
    localStorage.setItem('family_wealth_state', JSON.stringify(state));
    renderMFRows();
    saveAndRecalculate();
}

function removeMF(idx) {
    if (!state.mutualFunds) return;
    state.mutualFunds.splice(idx, 1);
    renderMFRows();
    saveAndRecalculate();
}

function triggerMFSipEmailManual(idx) {
    if (!state.mutualFunds || !state.mutualFunds[idx]) return;
    sendSIPDueEmail(state.mutualFunds[idx], true);
}

async function sendSIPDueEmail(mf, isManual = false) {
    const emailTarget = (window.APP_SETTINGS && window.APP_SETTINGS.alertEmail)
        ? window.APP_SETTINGS.alertEmail
        : "midhunmoorthiyedam@gmail.com";

    const fundName = mf.name || "Mutual Fund Scheme";
    const freq = mf.sipFrequency || 'monthly';
    const freqLabel = freq === 'daily' ? 'Daily (Market Day)' : (freq === 'weekly' ? 'Weekly' : 'Monthly');
    const sipAmt = parseFloat(mf.sipAmount) || 0;
    const formattedSipAmt = sipAmt.toLocaleString('en-IN');
    const dueDateStr = mf.sipDate || "Due Date Reached";
    const alertType = isManual ? `On-Demand Manual SIP Alert (${freqLabel})` : `Automated ${freqLabel} SIP Due`;
    const subject = `[MI-AS Wealth] Mutual Fund SIP Due Alert: ${fundName} - ₹${formattedSipAmt}`;
    const noticeMessage = `Your ${freqLabel} Mutual Fund SIP installment of ₹${formattedSipAmt} for ${fundName} is due on ${dueDateStr}.`;

    await dispatchReminderEmail({
        category: "Mutual Fund SIP",
        assetName: fundName,
        amountLabel: `₹${formattedSipAmt} (${freqLabel})`,
        dueDate: dueDateStr,
        alertType,
        noticeMessage,
        subject
    });

    // Mark alert date
    mf.lastSipAlertSent = new Date().toISOString();
    localStorage.setItem('family_wealth_state', JSON.stringify(state));
    const idx = state.mutualFunds.indexOf(mf);
    if (idx !== -1) updateMFRowBadge(idx);

    const mailtoBody = `Dear Midhun,\n\nYour Mutual Fund SIP details:\n- Fund: ${fundName}\n- Monthly SIP: ₹${formattedSipAmt}\n- Due Date: ${dueDateStr}\n\nPlease ensure your bank account has sufficient balance for auto-debit.\n\nGenerated by MI-AS Wealth.`;
    const mailtoUrl = `mailto:${emailTarget}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(mailtoBody)}`;

    showNotificationBanner(
        `🔔 SIP due alert triggered for <strong>${fundName}</strong> (₹${formattedSipAmt}, Due: ${dueDateStr}) to <strong>${emailTarget}</strong>.`,
        false,
        mailtoUrl,
        'mf'
    );
}

// Automatic SIP Due Date Checker
function checkSIPDueDates() {
    if (!state.mutualFunds || state.mutualFunds.length === 0) return;
    const today = getLocalTodayStr();

    state.mutualFunds.forEach((mf) => {
        const freq = mf.sipFrequency || 'monthly';
        if (freq === 'none' || (parseFloat(mf.sipAmount) || 0) <= 0) return;
        const isDailyDue = freq === 'daily' && isMarketWorkingDay(new Date());
        const isDateDue = mf.sipDate && mf.sipDate <= today;
        if (isDailyDue || isDateDue) {
            const lastSentDay = mf.lastSipAlertSent ? getLocalTodayStr(new Date(mf.lastSipAlertSent)) : null;
            if (lastSentDay !== today) {
                console.log(`Auto-triggering SIP alert for ${mf.name} (${freq})`);
                sendSIPDueEmail(mf, false);
            }
        }
    });
}

async function fetchNav(idx, silent = false) {
    const mf = state.mutualFunds && state.mutualFunds[idx];
    if (!mf) return false;
    const code = (mf.code || '').toString().trim();
    if (!code) {
        if (!silent) showNotificationBanner("Please enter a valid scheme code from mfapi.in", true, null, 'mf');
        return false;
    }

    const targetUrl = `https://api.mfapi.in/mf/${code}/latest`;
    const proxyBase = (window.APP_SETTINGS && typeof window.APP_SETTINGS.marketProxyUrl === 'string')
        ? window.APP_SETTINGS.marketProxyUrl.trim().replace(/\/+$/, '')
        : '';
    const endpoints = [];
    // If running on our local Node server (port 3000), use local proxy first
    if (window.location.port === '3000') {
        endpoints.push(`/api/mf/${code}`);
    } else if (window.location.hostname === '127.0.0.1' || window.location.hostname === 'localhost') {
        endpoints.push(`http://localhost:3000/api/mf/${code}`);
    }
    if (proxyBase) {
        endpoints.push(`${proxyBase}/api/mf/${code}`);
    }
    endpoints.push(
        targetUrl,
        `https://api.allorigins.win/raw?url=${encodeURIComponent(targetUrl)}`
    );

    for (const url of endpoints) {
        try {
            const res = await fetch(url);
            if (!res.ok) continue;
            const data = await res.json();
            if (data && data.data && data.data.length > 0) {
                const latestNav = parseFloat(data.data[0].nav);
                if (!isNaN(latestNav) && latestNav > 0) {
                    mf.latestNav = latestNav;
                    if (data.meta && data.meta.scheme_name) {
                        mf.name = data.meta.scheme_name;
                    }
                    if (!silent) {
                        renderMFRows();
                        saveAndRecalculate();
                        showNotificationBanner(`NAV updated for <strong>${mf.name}</strong>: ₹${latestNav.toFixed(2)}`, false, null, 'mf');
                    }
                    return true;
                }
            }
        } catch (e) {
            // Try next endpoint in fallback chain
        }
    }

    if (!silent) showNotificationBanner(`Failed to fetch NAV for code ${code}. Check your connection.`, true, null, 'mf');
    return false;
}

async function fetchAllMutualFundNavs(isManual = false) {
    if (!state.mutualFunds || state.mutualFunds.length === 0) return;
    const icon = document.getElementById('mf-refresh-all-icon');
    if (icon) icon.classList.add('fa-spin');

    const tasks = state.mutualFunds.map((mf, idx) =>
        (mf.code && mf.code.toString().trim()) ? fetchNav(idx, true) : Promise.resolve(false)
    );
    const results = await Promise.allSettled(tasks);
    const updatedCount = results.filter(r => r.status === 'fulfilled' && r.value === true).length;

    if (icon) icon.classList.remove('fa-spin');

    if (updatedCount > 0) {
        renderMFRows();
        saveAndRecalculate();
    }

    if (isManual) {
        if (updatedCount > 0) {
            showNotificationBanner(`Updated live NAV for <strong>${updatedCount}</strong> Mutual Fund(s).`, false, null, 'mf');
        } else {
            showNotificationBanner("Could not update Mutual Fund NAVs. Verify scheme codes & internet connection.", true, null, 'mf');
        }
    }
}

// Dynamic Stocks & Stock SIP Management
function renderStockRows() {
    const container = document.getElementById('stocks-table-body');
    if (!container) return;
    container.innerHTML = '';
    if (state.stocks.length === 0) {
        container.innerHTML = `
            <div class="col-span-full py-8 text-center text-[#285A48]/70 dark:text-[#B0E4CC]/60 font-medium text-xs bg-[#EDF7F2]/60 dark:bg-[#091413]/50 rounded-2xl border border-dashed border-[#B0E4CC] dark:border-[#285A48]">
                <i class="fa-solid fa-arrow-trend-up text-lg mb-1.5 block opacity-40"></i>
                No stock holdings added yet. Tap <span class="text-[#408A71] font-bold cursor-pointer" onclick="addStockRow()">+ Add Stock</span> above.
            </div>
        `;
        return;
    }
    state.stocks.forEach((st, idx) => {
        const freq = st.sipFrequency || 'none';
        const hasSip = freq !== 'none';
        container.innerHTML += `
            <div class="p-3.5 rounded-2xl bg-[#EDF7F2]/85 dark:bg-[#091413]/80 border border-[#B0E4CC]/80 dark:border-[#285A48]/70 hover:border-[#408A71] transition-all shadow-2xs space-y-3">
                <div class="flex items-start justify-between gap-2">
                    <div class="flex-1 min-w-0">
                        <label class="block text-[10px] font-bold uppercase tracking-wider text-[#285A48] dark:text-[#B0E4CC]/80 mb-1">Ticker / Company</label>
                        <input type="text" value="${st.name}" onchange="updateStock(${idx}, 'name', this.value)"
                            class="bg-white dark:bg-[#0F1F1C] border border-[#B0E4CC] dark:border-[#285A48] focus:border-[#408A71] focus:ring-2 focus:ring-[#408A71]/15 rounded-xl px-2.5 py-1.5 w-full text-[#091413] dark:text-[#F2FAF6] text-xs font-bold focus:outline-none transition uppercase">
                    </div>
                    <div class="text-right shrink-0">
                        <span class="block text-[10px] font-bold uppercase tracking-wider text-[#285A48] dark:text-[#B0E4CC]/80 mb-1">Value</span>
                        <span id="stock-val-${idx}" class="text-sm font-extrabold text-[#408A71] dark:text-[#B0E4CC] tabular-nums">₹0</span>
                    </div>
                </div>

                <div class="grid grid-cols-3 gap-2">
                    <div>
                        <label class="block text-[10px] font-bold uppercase tracking-wider text-[#285A48] dark:text-[#B0E4CC]/80 mb-1">Quantity</label>
                        <input type="number" value="${st.qty}" onchange="updateStock(${idx}, 'qty', this.value)"
                            class="bg-white dark:bg-[#0F1F1C] border border-[#B0E4CC] dark:border-[#285A48] focus:border-[#408A71] focus:ring-2 focus:ring-[#408A71]/15 rounded-xl px-2 py-1.5 w-full text-[#091413] dark:text-[#F2FAF6] text-xs font-bold focus:outline-none transition tabular-nums">
                    </div>
                    <div>
                        <label class="block text-[10px] font-bold uppercase tracking-wider text-[#285A48] dark:text-[#B0E4CC]/80 mb-1">Buy Price</label>
                        <input type="number" value="${st.price}" onchange="updateStock(${idx}, 'price', this.value)"
                            class="bg-white dark:bg-[#0F1F1C] border border-[#B0E4CC] dark:border-[#285A48] focus:border-[#408A71] focus:ring-2 focus:ring-[#408A71]/15 rounded-xl px-2 py-1.5 w-full text-[#091413] dark:text-[#F2FAF6] text-xs font-bold focus:outline-none transition tabular-nums">
                    </div>
                    <div>
                        <div class="flex items-center justify-between mb-1">
                            <label class="block text-[10px] font-bold uppercase tracking-wider text-[#285A48] dark:text-[#B0E4CC]/80">Prev/LTP</label>
                            <button type="button" onclick="fetchStockPrice(${idx})"
                                class="text-[10px] font-bold text-[#408A71] dark:text-[#B0E4CC] hover:opacity-75 cursor-pointer" title="Fetch market price">
                                <i class="fa-solid fa-arrows-rotate text-[9px]"></i>
                            </button>
                        </div>
                        <input type="number" step="any" value="${st.currentPrice !== undefined && st.currentPrice !== null ? st.currentPrice : st.price}" onchange="updateStock(${idx}, 'currentPrice', this.value)"
                            class="bg-white dark:bg-[#0F1F1C] border border-[#B0E4CC] dark:border-[#285A48] focus:border-[#408A71] focus:ring-2 focus:ring-[#408A71]/15 rounded-xl px-2 py-1.5 w-full text-[#408A71] dark:text-[#B0E4CC] text-xs font-bold focus:outline-none transition tabular-nums">
                    </div>
                </div>

                <!-- Invested & Profit Row -->
                <div class="grid grid-cols-2 gap-2 px-2.5 py-1.5 rounded-xl bg-white/75 dark:bg-[#0F1F1C]/80 border border-[#B0E4CC]/60 dark:border-[#285A48]/60 tabular-nums">
                    <div>
                        <span class="block text-[9px] font-bold uppercase text-[#285A48] dark:text-[#B0E4CC]/75">Invested</span>
                        <span id="stock-invested-${idx}" class="text-xs font-extrabold text-[#091413] dark:text-[#F2FAF6]">₹0</span>
                    </div>
                    <div class="text-right">
                        <span class="block text-[9px] font-bold uppercase text-[#285A48] dark:text-[#B0E4CC]/75">Profit / Loss</span>
                        <span id="stock-profit-${idx}" class="text-xs font-extrabold text-[#408A71]">₹0 (0.0%)</span>
                    </div>
                </div>

                <!-- Stock SIP Schedule -->
                <div class="grid ${hasSip ? 'grid-cols-3' : 'grid-cols-1'} gap-2">
                    <div>
                        <label class="block text-[10px] font-bold uppercase tracking-wider text-[#285A48] dark:text-[#B0E4CC]/80 mb-1">Stock SIP</label>
                        <select onchange="updateStock(${idx}, 'sipFrequency', this.value)"
                            class="bg-white dark:bg-[#0F1F1C] border border-[#B0E4CC] dark:border-[#285A48] focus:border-[#408A71] rounded-xl px-2 py-1.5 w-full text-[#091413] dark:text-[#F2FAF6] text-[11px] font-bold focus:outline-none cursor-pointer">
                            <option value="none" ${freq === 'none' ? 'selected' : ''}>No SIP</option>
                            <option value="daily" ${freq === 'daily' ? 'selected' : ''}>Daily (Mkt)</option>
                            <option value="weekly" ${freq === 'weekly' ? 'selected' : ''}>Weekly</option>
                            <option value="monthly" ${freq === 'monthly' ? 'selected' : ''}>Monthly</option>
                        </select>
                    </div>
                    ${hasSip ? `
                    <div>
                        <label class="block text-[10px] font-bold uppercase tracking-wider text-[#285A48] dark:text-[#B0E4CC]/80 mb-1">SIP Amt (₹)</label>
                        <input type="number" value="${st.sipAmount !== undefined && st.sipAmount !== null ? st.sipAmount : ''}" placeholder="0" oninput="updateStock(${idx}, 'sipAmount', this.value)"
                            class="bg-white dark:bg-[#0F1F1C] border border-[#B0E4CC] dark:border-[#285A48] focus:border-[#408A71] rounded-xl px-2 py-1.5 w-full text-[#091413] dark:text-[#F2FAF6] text-xs font-bold focus:outline-none tabular-nums">
                    </div>
                    <div>
                        <label class="block text-[10px] font-bold uppercase tracking-wider text-[#285A48] dark:text-[#B0E4CC]/80 mb-1">${freq === 'daily' ? 'Next Mkt Day' : 'Next SIP'}</label>
                        <input type="date" value="${st.sipDate || ''}" onchange="updateStock(${idx}, 'sipDate', this.value)"
                            class="bg-white dark:bg-[#0F1F1C] border border-[#B0E4CC] dark:border-[#285A48] focus:border-[#408A71] rounded-xl px-1.5 py-1.5 w-full text-[#091413] dark:text-[#F2FAF6] text-[11px] font-semibold focus:outline-none cursor-pointer">
                    </div>
                    ` : ''}
                </div>

                <div class="flex items-center justify-between gap-2 pt-2 border-t border-[#B0E4CC]/60 dark:border-[#285A48]/60">
                    <div>${hasSip ? getMFStatusBadgeHtml(st) : '<span class="text-[10px] font-semibold text-[#285A48]/60 dark:text-[#B0E4CC]/50">Direct Holding</span>'}</div>
                    <div class="flex items-center gap-1.5 shrink-0">
                        ${hasSip ? `
                        <button type="button" onclick="triggerStockSipEmailManual(${idx})"
                            class="p-1.5 text-xs text-[#408A71] dark:text-[#B0E4CC] bg-[#408A71]/15 hover:bg-[#408A71]/25 rounded-lg transition active:scale-95"
                            title="Send / Test Stock SIP alert">
                            <i class="fa-solid fa-paper-plane"></i>
                        </button>
                        <button type="button" onclick="advanceStockSip(${idx})"
                            class="px-2 py-1 text-[10px] font-bold text-white bg-[#285A48] hover:bg-[#408A71] rounded-lg transition active:scale-95"
                            title="Advance Stock SIP to next ${freq} date">
                            ${getSIPAdvanceLabel(freq)}
                        </button>` : ''}
                        <button onclick="removeStock(${idx})" data-edit-only="true"
                            class="text-[#285A48]/60 dark:text-[#B0E4CC]/60 hover:text-[#408A71] hover:bg-[#408A71]/15 p-1.5 rounded-lg transition active:scale-90"
                            title="Delete stock">
                            <i class="fa-solid fa-trash-can text-xs"></i>
                        </button>
                    </div>
                </div>
            </div>
        `;
    });
    applyEditModeState();
}
async function fetchStockPrice(idx, silent = false) {
    const st = state.stocks && state.stocks[idx];
    if (!st) return false;
    const rawSym = (st.name || '').toString().trim().toUpperCase();
    if (!rawSym) {
        if (!silent) showNotificationBanner("Please enter a valid NSE/BSE ticker symbol (e.g. TATAGOLD, JIOFIN).", true, null, 'stocks');
        return false;
    }

    const proxyBase = (window.APP_SETTINGS && typeof window.APP_SETTINGS.marketProxyUrl === 'string')
        ? window.APP_SETTINGS.marketProxyUrl.trim().replace(/\/+$/, '')
        : '';
    const endpoints = [];
    if (window.location.port === '3000') {
        endpoints.push(`/api/stock/${encodeURIComponent(rawSym)}`);
    } else if (window.location.hostname === '127.0.0.1' || window.location.hostname === 'localhost') {
        endpoints.push(`http://localhost:3000/api/stock/${encodeURIComponent(rawSym)}`);
    }
    if (proxyBase) {
        endpoints.push(`${proxyBase}/api/stock/${encodeURIComponent(rawSym)}`);
    }

    for (const url of endpoints) {
        try {
            const res = await fetch(url);
            if (!res.ok) continue;
            const data = await res.json();
            const marketPrice = data && (data.previousClose || data.price);
            if (marketPrice && marketPrice > 0) {
                st.currentPrice = marketPrice;
                if (!silent) {
                    renderStockRows();
                    saveAndRecalculate();
                    showNotificationBanner(`Market price updated for <strong>${data.symbol || rawSym}</strong>: ₹${marketPrice.toFixed(2)}`, false, null, 'stocks');
                }
                return true;
            }
        } catch (e) { }
    }

    if (!silent) {
        showNotificationBanner(`Could not fetch price for <strong>${rawSym}</strong>. Run via start.bat (localhost:3000) & use NSE ticker (e.g. JIOFIN).`, true, null, 'stocks');
    }
    return false;
}

async function fetchAllStockPrices(isManual = false) {
    if (!state.stocks || state.stocks.length === 0) return;
    const icon = document.getElementById('stocks-refresh-all-icon');
    if (icon) icon.classList.add('fa-spin');

    const tasks = state.stocks.map((st, idx) =>
        (st.name && st.name.toString().trim()) ? fetchStockPrice(idx, true) : Promise.resolve(false)
    );
    const results = await Promise.allSettled(tasks);
    const updatedCount = results.filter(r => r.status === 'fulfilled' && r.value === true).length;

    if (icon) icon.classList.remove('fa-spin');

    if (updatedCount > 0) {
        renderStockRows();
        saveAndRecalculate();
    }

    if (isManual) {
        if (updatedCount > 0) {
            showNotificationBanner(`Updated market price for <strong>${updatedCount}</strong> stock(s).`, false, null, 'stocks');
        } else {
            showNotificationBanner("Could not fetch stock prices. Ensure start.bat (localhost:3000) is running & use NSE ticker (e.g. JIOFIN, TATAGOLD).", true, null, 'stocks');
        }
    }
}

function addStockRow() {
    state.stocks.push({ name: 'RELIANCE', qty: 0, price: 0, currentPrice: 0, sipFrequency: 'none', sipAmount: 0, sipDate: '', lastSipAlertSent: null });
    renderStockRows();
    saveAndRecalculate();
}
function updateStock(idx, field, val) {
    if (!state.stocks[idx]) return;
    if (field === 'sipFrequency') {
        state.stocks[idx].sipFrequency = val;
        if (val === 'daily' && !state.stocks[idx].sipDate) {
            state.stocks[idx].sipDate = getNextMarketDayStr();
        }
        renderStockRows();
        saveAndRecalculate();
        return;
    }
    if (field === 'sipDate') {
        state.stocks[idx].sipDate = val;
        renderStockRows();
        saveAndRecalculate();
        return;
    }
    state.stocks[idx][field] = (field !== 'name') ? (parseFloat(val) || 0) : val;
    saveAndRecalculate();
}
function advanceStockSip(idx) {
    if (!state.stocks || !state.stocks[idx]) return;
    const st = state.stocks[idx];
    st.sipDate = advanceSIPDateByFrequency(st.sipDate, st.sipFrequency || 'monthly');
    st.lastSipAlertSent = null;
    localStorage.setItem('family_wealth_state', JSON.stringify(state));
    renderStockRows();
    saveAndRecalculate();
}
function triggerStockSipEmailManual(idx) {
    if (!state.stocks || !state.stocks[idx]) return;
    sendStockSIPDueEmail(state.stocks[idx], true);
}
async function sendStockSIPDueEmail(st, isManual = false) {
    const emailTarget = (window.APP_SETTINGS && window.APP_SETTINGS.alertEmail)
        ? window.APP_SETTINGS.alertEmail
        : "midhunmoorthiyedam@gmail.com";

    const stockName = st.name || "Equity Stock";
    const freq = st.sipFrequency || 'monthly';
    const freqLabel = freq === 'daily' ? 'Daily (Market Day)' : (freq === 'weekly' ? 'Weekly' : 'Monthly');
    const sipAmt = parseFloat(st.sipAmount) || 0;
    const formattedSipAmt = sipAmt.toLocaleString('en-IN');
    const dueDateStr = st.sipDate || "Due Date Reached";
    const alertType = isManual ? `On-Demand Manual Stock SIP (${freqLabel})` : `Automated ${freqLabel} Stock SIP Due`;
    const subject = `[MI-AS Wealth] Equity Stock SIP Alert: ${stockName} - ₹${formattedSipAmt}`;
    const noticeMessage = `Your ${freqLabel} Equity Stock SIP of ₹${formattedSipAmt} for ${stockName} is due on ${dueDateStr}.`;

    await dispatchReminderEmail({
        category: "Equity Stock SIP",
        assetName: stockName,
        amountLabel: `₹${formattedSipAmt} (${freqLabel})`,
        dueDate: dueDateStr,
        alertType,
        noticeMessage,
        subject
    });

    st.lastSipAlertSent = new Date().toISOString();
    localStorage.setItem('family_wealth_state', JSON.stringify(state));
    renderStockRows();

    const mailtoBody = `Dear Midhun,\n\nYour Equity Stock SIP details:\n- Stock: ${stockName}\n- Frequency: ${freqLabel}\n- SIP Amount: ₹${formattedSipAmt}\n- Due Date: ${dueDateStr}\n\nGenerated by MI-AS Wealth.`;
    const mailtoUrl = `mailto:${emailTarget}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(mailtoBody)}`;

    showNotificationBanner(
        `Stock SIP alert sent for <strong>${stockName}</strong> (₹${formattedSipAmt}, ${freqLabel}) to <strong>${emailTarget}</strong>.`,
        false,
        mailtoUrl,
        'stocks'
    );
}
function checkStockSIPDueDates() {
    if (!state.stocks || state.stocks.length === 0) return;
    const today = getLocalTodayStr();

    state.stocks.forEach((st) => {
        const freq = st.sipFrequency || 'none';
        if (freq === 'none' || (parseFloat(st.sipAmount) || 0) <= 0) return;
        const isDailyDue = freq === 'daily' && isMarketWorkingDay(new Date());
        const isDateDue = st.sipDate && st.sipDate <= today;
        if (isDailyDue || isDateDue) {
            const lastSentDay = st.lastSipAlertSent ? getLocalTodayStr(new Date(st.lastSipAlertSent)) : null;
            if (lastSentDay !== today) {
                sendStockSIPDueEmail(st, false);
            }
        }
    });
}
function removeStock(idx) {
    state.stocks.splice(idx, 1);
    renderStockRows();
    saveAndRecalculate();
}

// Chart.js Visualization matching [#B0E4CC, #408A71, #285A48]
function updateChart(safe, invest, gold) {
    const ctx = document.getElementById('assetChart').getContext('2d');
    if (chartInstance) chartInstance.destroy();

    const isDark = document.documentElement.classList.contains('dark');
    const chartBorderColor = isDark ? '#0F1F1C' : '#FFFFFF';

    chartInstance = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: ['Safe Assets (Bank/FD/RD)', 'Investments (MF/Stocks)', 'Gold Holdings'],
            datasets: [{
                data: [safe, invest, gold],
                backgroundColor: ['#B0E4CC', '#408A71', '#285A48'],
                borderColor: chartBorderColor,
                borderWidth: 4,
                hoverOffset: 6
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: '72%',
            plugins: {
                legend: {
                    display: false
                },
                tooltip: {
                    backgroundColor: isDark ? 'rgba(9, 20, 19, 0.96)' : 'rgba(255, 255, 255, 0.96)',
                    titleColor: isDark ? '#F2FAF6' : '#091413',
                    bodyColor: isDark ? '#B0E4CC' : '#285A48',
                    borderColor: isDark ? 'rgba(64, 138, 113, 0.5)' : 'rgba(176, 228, 204, 0.9)',
                    borderWidth: 1,
                    padding: 10,
                    boxPadding: 4,
                    usePointStyle: true,
                    callbacks: {
                        label: function (context) {
                            return ` ${context.label}: ₹${context.raw.toLocaleString('en-IN')}`;
                        }
                    }
                }
            }
        }
    });
}

// Re-render chart on window resize
let resizeTimer;
window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
        if (chartInstance && state) {
            recalculateAll();
        }
    }, 250);
});

async function refreshData() {
    await Promise.all([
        fetchLiveMarketData(true),
        fetchAllMutualFundNavs(true),
        fetchAllStockPrices(true)
    ]);
}

// -------------------------------------------------------------
// Persistent Disk File Sync, Import & Export Engine
// -------------------------------------------------------------
let diskFileHandle = null;
let isServerConnected = false;
let supabaseClient = null;

// Helper to check if a portfolio state has real values vs blank zeros
function isPortfolioEmpty(p) {
    if (!p) return true;
    const hasGold = (parseFloat(p.goldGrams) || 0) > 0;
    const hasSavings = (parseFloat(p.savings) || 0) > 0;
    const hasFd = (parseFloat(p.fd) || 0) > 0;
    const hasFds = Array.isArray(p.fds) && p.fds.some(f => (parseFloat(f.amount) || 0) > 0 || (f.bank && f.bank.trim() !== ''));
    const hasRds = Array.isArray(p.rds) && p.rds.some(r => (parseFloat(r.balance) || 0) > 0 || (parseFloat(r.monthlyAmount) || 0) > 0 || (r.bank && r.bank.trim() !== ''));
    const hasLic = Array.isArray(p.lic) && p.lic.some(l => (parseFloat(l.sumAssured) || 0) > 0 || (parseFloat(l.premium) || 0) > 0 || (l.name && l.name.trim() !== ''));
    const hasMf = Array.isArray(p.mutualFunds) && p.mutualFunds.some(m => (parseFloat(m.units) || 0) > 0 || (parseFloat(m.sipAmount) || 0) > 0 || (m.name && m.name !== 'New Fund' && m.name.trim() !== ''));
    const hasStocks = Array.isArray(p.stocks) && p.stocks.some(s => (parseFloat(s.qty) || 0) > 0 || (parseFloat(s.val) || 0) > 0 || (s.name && s.name.trim() !== ''));
    return !(hasGold || hasSavings || hasFd || hasFds || hasRds || hasLic || hasMf || hasStocks);
}

// -------------------------------------------------------------
// On-Demand Supabase Cloud Sync Engine (Manual Trigger Only)
// -------------------------------------------------------------
function getSupabaseClient() {
    if (supabaseClient) return supabaseClient;
    const sbUrl = (window.APP_SETTINGS && window.APP_SETTINGS.supabaseUrl)
        ? window.APP_SETTINGS.supabaseUrl
        : "https://heypjrfnuiazhfgcvoyg.supabase.co";
    const sbAnonKey = (window.APP_SETTINGS && window.APP_SETTINGS.supabaseAnonKey)
        ? window.APP_SETTINGS.supabaseAnonKey
        : "";

    if (window.supabase && sbAnonKey) {
        try {
            supabaseClient = window.supabase.createClient(sbUrl, sbAnonKey);
        } catch (e) {
            console.warn("Supabase init notice:", e);
        }
    }
    return supabaseClient;
}

// Pull latest data from Supabase Cloud (Only on user click)
async function pullFromSupabaseCloud() {
    const client = getSupabaseClient();
    if (!client) {
        alert("Supabase credentials not configured in appsettings.js.");
        return;
    }

    const headerBtn = document.getElementById('header-sync-btn');
    if (headerBtn) headerBtn.innerHTML = `<i class="fa-solid fa-spinner fa-spin text-xs"></i> <span>Pulling...</span>`;

    try {
        const { data, error } = await client
            .from('portfolio')
            .select('data')
            .eq('id', 1)
            .maybeSingle();

        if (error) throw error;

        if (data && data.data && typeof data.data === 'object' && !isPortfolioEmpty(data.data)) {
            state = data.data;
            localStorage.setItem('family_wealth_state', JSON.stringify(state));
            initDashboard(true);
            updateDiskSyncBadge("Cloud Data Synced", true);
            showNotificationBanner("☁️ Successfully pulled latest portfolio data from Supabase Cloud!", false, null, 'cloud');
        } else {
            showNotificationBanner("ℹ️ Cloud has no saved data yet. Use 'Push to Cloud' to upload your current portfolio.", false, null, 'cloud');
        }
    } catch (err) {
        console.error("Supabase pull error:", err);
        showNotificationBanner(`⚠️ Cloud pull failed: ${err.message || 'Check connection'}`, true, null, 'cloud');
    } finally {
        if (headerBtn) headerBtn.innerHTML = `<i class="fa-solid fa-arrows-rotate text-xs"></i> <span>Sync Data</span>`;
    }
}

// Push current data to Supabase Cloud (Only on user click)
async function pushToSupabaseCloud() {
    const client = getSupabaseClient();
    if (!client) {
        alert("Supabase credentials not configured in appsettings.js.");
        return;
    }

    const headerBtn = document.getElementById('header-sync-btn');
    if (headerBtn) headerBtn.innerHTML = `<i class="fa-solid fa-spinner fa-spin text-xs"></i> <span>Saving...</span>`;

    try {
        const { error } = await client
            .from('portfolio')
            .upsert({ id: 1, data: state, updated_at: new Date().toISOString() });

        if (error) throw error;

        updateDiskSyncBadge("Saved to Supabase Cloud", true);
        showNotificationBanner("☁️ Current portfolio successfully saved to Supabase Cloud!", false, null, 'cloud');
    } catch (err) {
        console.error("Supabase push error:", err);
        showNotificationBanner(`⚠️ Cloud save failed: ${err.message || 'Check connection'}`, true, null, 'cloud');
    } finally {
        if (headerBtn) headerBtn.innerHTML = `<i class="fa-solid fa-arrows-rotate text-xs"></i> <span>Sync Data</span>`;
    }
}

// Master Sync Cloud Function (Header button & auto-load sync)
async function syncCloudData(isAutoLoad = false) {
    const client = getSupabaseClient();
    if (!client) {
        if (!isAutoLoad) syncWithDiskFile();
        return;
    }

    const headerBtn = document.getElementById('header-sync-btn');
    if (headerBtn) headerBtn.innerHTML = `<i class="fa-solid fa-spinner fa-spin text-xs"></i> <span>Syncing...</span>`;

    try {
        const { data, error } = await client
            .from('portfolio')
            .select('data')
            .eq('id', 1)
            .maybeSingle();

        if (error) throw error;

        const localHasData = !isPortfolioEmpty(state);
        const cloudHasData = data && data.data && !isPortfolioEmpty(data.data);

        if (localHasData && !cloudHasData) {
            // Upload current local data to cloud
            await client.from('portfolio').upsert({ id: 1, data: state, updated_at: new Date().toISOString() });
            updateDiskSyncBadge("Uploaded to Cloud", true);
            showNotificationBanner("☁️ Your current portfolio has been uploaded to Supabase Cloud!", false, null, 'cloud');
        } else if (cloudHasData) {
            // Pull from cloud
            state = data.data;
            localStorage.setItem('family_wealth_state', JSON.stringify(state));
            initDashboard(true);
            updateDiskSyncBadge("Cloud Data Synced", true);
            showNotificationBanner("☁️ Pulled latest portfolio data from Supabase Cloud!", false, null, 'cloud');
        } else {
            updateDiskSyncBadge("Cloud Connected", true);
            if (!isAutoLoad) {
                showNotificationBanner("☁️ Cloud database connected and ready.", false, null, 'cloud');
            }
        }
    } catch (err) {
        console.error("Supabase sync error:", err);
        showNotificationBanner(`⚠️ Cloud sync error: ${err.message || 'Check connection'}`, true, null, 'cloud');
    } finally {
        if (headerBtn) headerBtn.innerHTML = `<i class="fa-solid fa-arrows-rotate text-xs"></i> <span>Sync Data</span>`;
    }
}

function getApiSaveUrl() {
    return (window.location.protocol === 'http:' || window.location.protocol === 'https:')
        ? '/api/save'
        : 'http://localhost:3000/api/save';
}

function getApiDataUrl() {
    return (window.location.protocol === 'http:' || window.location.protocol === 'https:')
        ? '/api/data'
        : 'http://localhost:3000/api/data';
}

async function autoSaveToDisk() {
    // Local storage is updated in saveAndRecalculate()
    // Optional local Node.js server save if running locally
    if (window.location.protocol === 'http:' || window.location.protocol === 'https:') {
        try {
            fetch(getApiSaveUrl(), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(state)
            }).catch(() => { });
        } catch (e) { }
    }

    // Native File System Access handle if active
    if (diskFileHandle) {
        try {
            const writable = await diskFileHandle.createWritable();
            await writable.write(JSON.stringify(state, null, 2));
            await writable.close();
        } catch (e) { }
    }
}

async function syncWithDiskFile() {
    if (getSupabaseClient()) {
        await syncCloudData();
        return;
    }

    // Native File System Access API fallback
    if ('showSaveFilePicker' in window) {
        try {
            diskFileHandle = await window.showSaveFilePicker({
                suggestedName: 'portfolio_data.json',
                types: [{
                    description: 'JSON Portfolio Data',
                    accept: { 'application/json': ['.json'] }
                }]
            });
            const writable = await diskFileHandle.createWritable();
            await writable.write(JSON.stringify(state, null, 2));
            await writable.close();
            updateDiskSyncBadge(`Linked: ${diskFileHandle.name}`, true);
            showNotificationBanner(`📁 Direct disk sync active with <strong>${diskFileHandle.name}</strong>!`, false, null, 'backup');
            return;
        } catch (err) {
            if (err.name !== 'AbortError') {
                exportData();
                return;
            }
        }
    } else {
        exportData();
    }
}

function updateDiskSyncBadge(msg, isSuccess = true) {
    const textEl = document.getElementById('disk-sync-text');
    if (textEl) textEl.innerText = msg;
    const headerBtn = document.getElementById('header-sync-btn');
    if (headerBtn) {
        headerBtn.title = msg;
        const icon = headerBtn.querySelector('i');
        if (icon) {
            icon.className = isSuccess ? "fa-solid fa-check text-xs" : "fa-solid fa-floppy-disk text-xs";
            setTimeout(() => {
                icon.className = "fa-solid fa-floppy-disk text-xs";
            }, 2500);
        }
    }
}

function importDataFromFile(event) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function (e) {
        try {
            const imported = JSON.parse(e.target.result);
            if (typeof imported === 'object' && imported !== null) {
                state.goldGrams = imported.goldGrams !== undefined ? imported.goldGrams : 0;
                state.goldPurity = imported.goldPurity || '22K';
                state.goldCustomRate = imported.goldCustomRate || 0;
                state.savings = imported.savings !== undefined ? imported.savings : 0;
                state.fd = imported.fd !== undefined ? imported.fd : 0;
                state.fds = Array.isArray(imported.fds) ? imported.fds : [];
                state.rds = Array.isArray(imported.rds) ? imported.rds : [];
                state.lic = Array.isArray(imported.lic) ? imported.lic : [];
                state.mutualFunds = Array.isArray(imported.mutualFunds) ? imported.mutualFunds : [];
                state.stocks = Array.isArray(imported.stocks) ? imported.stocks : [];

                localStorage.setItem('family_wealth_state', JSON.stringify(state));
                initDashboard();
                autoSaveToDisk();
                showNotificationBanner(`📂 Portfolio successfully restored from <strong>${file.name}</strong>!`, false, null, 'backup');
            } else {
                alert("The selected file is not a valid portfolio JSON file.");
            }
        } catch (err) {
            alert("Error reading JSON file: " + err.message);
        }
    };
    reader.readAsText(file);
    event.target.value = '';
}

function exportData() {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(state, null, 2));
    const dlAnchorElem = document.createElement('a');
    dlAnchorElem.setAttribute("href", dataStr);
    dlAnchorElem.setAttribute("download", "portfolio_data.json");
    dlAnchorElem.click();
    showNotificationBanner("💾 Downloaded latest <strong>portfolio_data.json</strong> backup to your computer!", false, null, 'backup');
}
