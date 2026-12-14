import app, { firebaseConfig, auth } from "./firebase.js";
import { signInWithEmailAndPassword } from "https://www.gstatic.com/firebasejs/12.1.0/firebase-auth.js";
import { getMessaging, getToken, onMessage } from "https://www.gstatic.com/firebasejs/9.23.0/firebase-messaging.js";

// --- Firebase Cloud Messaging (FCM) setup ---
// Set your public VAPID key here (from Firebase Console -> Cloud Messaging -> Web Push certificates)
const FCM_VAPID_KEY = 'BOSRm2Tinesi_ZWQs3p4-GNf41krhTxjjfqXhq6s10MAlZa3kRTV_wLT2g1QMluiDHQIC234dBEHoikgz2tG-rc';

let messaging = null;
if (window.firebaseConfigInvalid) {
  console.warn('Firebase config invalid — disabling FCM in app.js');
} else {
  try {
    messaging = getMessaging(app);
  } catch (e) {
    console.warn('FCM messaging not available in this environment', e);
  }
}

async function initFCM() {
  if (!messaging) return;
  if (!('serviceWorker' in navigator)) return console.warn('No serviceWorker support');

  try {
    // register service worker at root
    const reg = await navigator.serviceWorker.register('/firebase-messaging-sw.js');
    console.log('Service worker registered for FCM', reg);

    // Pass Firebase config to the service worker so it can initialize
    try {
      const worker = reg.installing || reg.waiting || reg.active || navigator.serviceWorker.controller;
      if (worker) {
        worker.postMessage({ type: 'INIT_FIREBASE', config: firebaseConfig });
      }
    } catch (e) {
      console.warn('Failed to post INIT_FIREBASE to SW', e);
    }

    const permission = await Notification.requestPermission();
    if (permission !== 'granted') {
      console.warn('Notification permission not granted');
      return;
    }

    if (!FCM_VAPID_KEY || FCM_VAPID_KEY.includes('<PUT_YOUR')) {
      console.warn('FCM_VAPID_KEY is empty — add your VAPID key to app.js to enable push token retrieval');
      return;
    }

    const registration = await navigator.serviceWorker.getRegistration();
    const token = await getToken(messaging, { vapidKey: FCM_VAPID_KEY, serviceWorkerRegistration: registration });
    window._fcmToken = token;
    try { if (typeof updateTokenUI === 'function') updateTokenUI(); } catch(e) { /* ignore */ }
    console.log('FCM registration token:', token);
    // Optionally send token to your server here
  } catch (err) {
    console.error('Failed to initialize FCM', err);
  }
}

// handle messages when app in foreground
if (messaging) {
  onMessage(messaging, (payload) => {
    console.log('FCM message received in foreground:', payload);
    const text = (payload.notification && payload.notification.body) || payload.data?.message || 'New notification';
    Notificati(text, 'info');
    pushNotification(text, 'info');
  });
}

const balanceElement = document.getElementById("amount");
const accountNameElement = document.getElementById("accountName");
const accountNoElement = document.getElementById("accountNo");
const transactionHistoryElement =
  document.getElementById("transactionHistory");
const emptyHistoryElement =
  document.getElementById("transactionHistoryEmpty");

const STORAGE_KEY_PREFIX = "fintechapp_";
const USERS_KEY = `${STORAGE_KEY_PREFIX}users`;
const CURRENT_USER_KEY = `${STORAGE_KEY_PREFIX}current_user`;


/* =========================================================
   CURRENCY
========================================================= */

function formatCurrency(value) {
  const number = Number(value);

  if (!Number.isFinite(number)) {
    return "₦ 0.00";
  }

  return `₦ ${number.toLocaleString("en-NG", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`;
}


/* =========================================================
   LOCAL STORAGE
   Temporary storage for development.
   We will replace this with Firebase.
========================================================= */

function getStoredUsers() {
  const storedUsers = localStorage.getItem(USERS_KEY);

  if (!storedUsers) {
    return [];
  }

  try {
    const parsed = JSON.parse(storedUsers);

    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    console.error("Unable to read users:", error);
    return [];
  }
}


function saveUsers(users) {
  localStorage.setItem(
    USERS_KEY,
    JSON.stringify(users)
  );
}


/* =========================================================
   ACCOUNT NUMBER
========================================================= */

  // Provide a lightweight notification fallback used by index.html
  // Notification storage keys
  const NOTIF_KEY = `${STORAGE_KEY_PREFIX}notifications`;

  function readStoredNotifications() {
    try {
      const raw = localStorage.getItem(NOTIF_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch (e) {
      return [];
    }
  }

  function saveStoredNotifications(list) {
    localStorage.setItem(NOTIF_KEY, JSON.stringify(list));
  }

  function updateBadge() {
    const badge = document.getElementById('notification-badge');
    if (!badge) return;
    const list = readStoredNotifications();
    const unread = list.filter(n => !n.read).length;
    if (unread > 0) {
      badge.style.display = 'inline-block';
      badge.textContent = unread > 99 ? '99+' : String(unread);
    } else {
      badge.style.display = 'none';
    }
  }

  function pushNotification(message = 'No notifications', type = 'info') {
    const list = readStoredNotifications();
    const entry = {
      id: Date.now() + Math.random().toString(36).slice(2,6),
      message,
      type,
      time: new Date().toISOString(),
      read: false
    };
    list.unshift(entry);
    saveStoredNotifications(list);
    updateBadge();
    // show transient toast as before
    showToast(entry);
  }

  function showToast(entry) {
    let container = document.getElementById('notification-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'notification-container';
      document.body.appendChild(container);
    }

    const notification = document.createElement('div');
    notification.className = `notification ${entry.type}`;

    const icon = document.createElement('span');
    icon.className = 'icon';
    const iconMap = {
      info: 'fa-solid fa-bell',
      success: 'fa-solid fa-circle-check',
      error: 'fa-solid fa-triangle-exclamation',
      warn: 'fa-solid fa-exclamation'
    };
    const i = document.createElement('i');
    i.className = iconMap[entry.type] || iconMap.info;
    icon.appendChild(i);

    const text = document.createElement('div');
    text.className = 'message';
    text.textContent = entry.message;

    notification.appendChild(icon);
    notification.appendChild(text);
    container.appendChild(notification);
    requestAnimationFrame(() => notification.classList.add('show'));
    setTimeout(() => {
      notification.classList.remove('show');
      setTimeout(() => notification.remove(), 300);
    }, 4000);
  }

  // Expose for usage: create a new notification
  function Notificati(message = 'No notifications', type = 'info') {
    pushNotification(message, type);
  }

  window.Notificati = Notificati;

  // Notification center (dropdown)
  function renderNotificationCenter() {
    let panel = document.getElementById('notification-center');
    if (!panel) {
      panel = document.createElement('div');
      panel.id = 'notification-center';
      document.body.appendChild(panel);
    }
    const list = readStoredNotifications();
    if (list.length === 0) {
      panel.innerHTML = '<div class="nc-empty">No notifications</div>';
      return;
    }

    panel.innerHTML = `
      <div class="nc-header">Notifications <button id="nc-clear" class="btn secondary">Clear</button></div>
      <ul class="nc-list">
        ${list.map(n => `
          <li class="nc-item ${n.read ? 'read' : 'unread'}">
            <div class="nc-item-left"><i class="fa-solid fa-bell"></i></div>
            <div class="nc-item-body">
              <div class="nc-msg">${escapeHtml(n.message)}</div>
              <div class="nc-time">${new Date(n.time).toLocaleString()}</div>
            </div>
          </li>
        `).join('')}
      </ul>
    `;

    const clearBtn = panel.querySelector('#nc-clear');
    if (clearBtn) {
      clearBtn.addEventListener('click', () => {
        saveStoredNotifications([]);
        renderNotificationCenter();
        updateBadge();
      });
    }
  }

  function toggleNotificationCenter() {
    let panel = document.getElementById('notification-center');
    if (panel && panel.classList.contains('open')) {
      panel.classList.remove('open');
      return;
    }
    renderNotificationCenter();
    panel = document.getElementById('notification-center');
    panel.classList.add('open');
    // mark all as read
    const list = readStoredNotifications().map(n => ({...n, read:true}));
    saveStoredNotifications(list);
    updateBadge();
  }

  window.toggleNotificationCenter = toggleNotificationCenter;

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

// Fallback generator for accounts when a user doesn't already have a stored account number.
function generateAccountNumber() {
  const existingUsers = getStoredUsers();
  const existingNumbers = new Set(
    existingUsers
      .map((user) => String(user.accountNo || user.accountNumber || ""))
      .filter(Boolean)
  );

  let candidate = "";

  do {
    const base = 1000000000;
    const randomSuffix = Math.floor(Math.random() * 900000000);
    candidate = String(base + randomSuffix);
  } while (existingNumbers.has(candidate));

  return candidate;
}


/* =========================================================
   CURRENT USER
========================================================= */

function getCurrentUser() {
  const raw = localStorage.getItem(
    CURRENT_USER_KEY
  );

  if (!raw) {
    return null;
  }

  try {
    return JSON.parse(raw);
  } catch (error) {
    console.error("Unable to read current user:", error);
    return null;
  }
}


// Keep the current user record consistent across the app by storing both accountNo and accountNumber.
function saveCurrentUser(user) {
  const phone = String(user.phone || user.accountNo || user.accountNumber || "").replace(/\D/g, "");
  const accountNumber = phone && !/^0+$/.test(phone)
    ? (phone.startsWith("0") ? phone.slice(1) : phone)
    : "";

  const normalizedUser = {
    ...user,
    phone,
    accountNo: accountNumber,
    accountNumber
  };

  localStorage.setItem(
    CURRENT_USER_KEY,
    JSON.stringify(normalizedUser)
  );

  return normalizedUser;
}


/* =========================================================
   USER STORAGE KEYS
========================================================= */

// Balance and history are stored per account so each user keeps their own wallet record.
function getUserBalanceKey(user) {
  const accountKey = user.accountNo || user.accountNumber || user.phone || "guest";
  return `${STORAGE_KEY_PREFIX}balance_${accountKey}`;
}


function getUserHistoryKey(user) {
  const accountKey = user.accountNo || user.accountNumber || user.phone || "guest";
  return `${STORAGE_KEY_PREFIX}history_${accountKey}`;
}


/* =========================================================
   LOGIN PROTECTION
========================================================= */

function requireLogin() {
  const currentUser = getCurrentUser();

  if (!currentUser) {
    window.location.href = "login.html";
    return false;
  }

  return true;
}


/* =========================================================
   LOGIN
========================================================= */

async function loginUser(identifier, password) {
  if (!identifier || !password) {
    return { success: false, message: 'Please enter both email and password.' };
  }

  // Prefer Firebase Authentication when configured
  if (!window.firebaseConfigInvalid && typeof auth !== 'undefined' && auth) {
    // Require an email for Firebase auth (no username fallback)
    const email = identifier.trim();
    if (!email.includes('@')) {
      return { success: false, message: 'Please sign in with your email address.' };
    }

    try {
      const userCredential = await signInWithEmailAndPassword(auth, email, password);
      const user = userCredential.user;

      const appUser = {
        uid: user.uid,
        email: user.email,
        name: user.displayName || '',
        phone: '',
        accountNo: '',
        accountNumber: ''
      };

      // Merge saved signup/profile data so the Firebase login keeps phone and account number.
      const localProfile = getStoredUsers().find((entry) =>
        String(entry.email || '').toLowerCase() === String(user.email || '').toLowerCase()
      ) || getCurrentUser() || {};
      appUser.phone = localProfile.phone || localProfile.accountNo || localProfile.accountNumber || "";
      appUser.accountNo = appUser.phone;
      appUser.accountNumber = appUser.phone;

      saveCurrentUser(appUser);

      return { success: true };
    } catch (err) {
      return { success: false, message: err.message || 'Authentication failed.' };
    }
  }

  // Fallback: previous localStorage-based login (keeps compatibility when Firebase not configured)
  const users = getStoredUsers();

  const normalizedIdentifier = identifier.trim().toLowerCase();

  const user = users.find((entry) => {
    const email = String(entry.email || '').toLowerCase();
    const name = String(entry.name || '').toLowerCase();
    return email === normalizedIdentifier || name === normalizedIdentifier;
  });

  if (!user) {
    return { success: false, message: 'User not found. Please sign up first.' };
  }

  if (user.password !== password) {
    return { success: false, message: 'Incorrect password. Please try again.' };
  }

  const normalizedUser = saveCurrentUser({
    ...user,
    accountNo: user.accountNo || user.accountNumber || generateAccountNumber()
  });

  return { success: true, user: normalizedUser };
}


/* =========================================================
   SIGN UP
========================================================= */

// NOTE: Signup is handled by `signup.html` via Firebase Authentication.
// The previous localStorage-based signupUser helper was removed
// to avoid storing secrets on the client. If you need a fallback
// for offline development, reintroduce a controlled helper here.


/* =========================================================
   LOAD BALANCE
========================================================= */

function loadState() {

  const currentUser = getCurrentUser();

  if (!currentUser) {

    updateBalanceDisplay(0);

    if (accountNameElement) {
      accountNameElement.textContent = "Guest";
    }

    if (accountNoElement) {
      accountNoElement.textContent = "0000000000";
    }

    return 0;
  }

  const storedBalance =
    localStorage.getItem(
      getUserBalanceKey(currentUser)
    );

  let balance = 0;

  if (storedBalance !== null) {

    const parsedBalance =
      parseFloat(storedBalance);

    balance =
      Number.isNaN(parsedBalance)
        ? 0
        : parsedBalance;
  }

  if (accountNameElement) {
    accountNameElement.textContent =
      currentUser.name || currentUser.email || "User";
  }

  if (accountNoElement) {
    accountNoElement.textContent = getUserAccountNumber(currentUser);
  }

  updateBalanceDisplay(balance);

  if (storedBalance === null) {
    saveBalance(balance);
  }

  return balance;
}

function syncBalanceFromStorage() {
  const currentUser = getCurrentUser();

  if (!currentUser) {
    updateBalanceDisplay(0);
    if (accountNameElement) {
      accountNameElement.textContent = "Guest";
    }
    if (accountNoElement) {
      accountNoElement.textContent = "0000000000";
    }
    return 0;
  }

  const balanceKey = getUserBalanceKey(currentUser);
  const storedBalance = localStorage.getItem(balanceKey);
  const balance = storedBalance === null ? 0 : Number.parseFloat(storedBalance) || 0;

  if (accountNameElement) {
    accountNameElement.textContent = currentUser.name || currentUser.email || "User";
  }

  if (accountNoElement) {
    accountNoElement.textContent = currentUser.accountNo || "0000000000";
  }

  updateBalanceDisplay(balance);
  return balance;
}

function attachRealtimeBalanceSync() {
  const currentUser = getCurrentUser();

  if (!currentUser) {
    return;
  }

  const balanceKey = getUserBalanceKey(currentUser);

  window.addEventListener("storage", (event) => {
    if (!event.key) {
      return;
    }

    if (event.key === balanceKey || event.key === CURRENT_USER_KEY) {
      syncBalanceFromStorage();
    }
  });

  if (window.__fintech_balance_interval) {
    clearInterval(window.__fintech_balance_interval);
  }

  window.__fintech_balance_interval = setInterval(() => {
    const activeUser = getCurrentUser();
    if (!activeUser) {
      return;
    }

    const userKey = getUserBalanceKey(activeUser);
    const storedBalance = localStorage.getItem(userKey);
    const currentBalance = storedBalance === null ? 0 : Number.parseFloat(storedBalance) || 0;
    const visibleBalance = document.getElementById("amount")?.textContent || "";

    if (visibleBalance && !visibleBalance.includes(formatCurrency(currentBalance).replace("₦ ", ""))) {
      syncBalanceFromStorage();
    }
  }, 1500);
}


/* =========================================================
   TRANSACTION HISTORY
========================================================= */

function loadHistory() {

  const currentUser = getCurrentUser();

  if (!currentUser) {
    renderTransactionHistory([]);
    return [];
  }

  const storedHistory =
    localStorage.getItem(
      getUserHistoryKey(currentUser)
    );

  let history = [];

  if (storedHistory) {

    try {

      const parsed =
        JSON.parse(storedHistory);

      if (Array.isArray(parsed)) {
        history = parsed;
      }

    } catch (error) {

      console.error(
        "Unable to load transaction history:",
        error
      );

      history = [];
    }
  }

  renderTransactionHistory(history);

  return history;
}


function saveBalance(amount) {

  const currentUser = getCurrentUser();

  if (!currentUser) {
    return;
  }

  const safeAmount = Number(amount).toFixed(2);

  localStorage.setItem(
    getUserBalanceKey(currentUser),
    safeAmount
  );

  window.dispatchEvent(
    new CustomEvent("balance:updated", {
      detail: {
        amount: Number(safeAmount),
        user: currentUser
      }
    })
  );
}


function saveHistory(history) {

  const currentUser = getCurrentUser();

  if (!currentUser) {
    return;
  }

  localStorage.setItem(
    getUserHistoryKey(currentUser),
    JSON.stringify(history)
  );
}


/* =========================================================
   RENDER HISTORY
========================================================= */

function renderTransactionHistory(history) {

  if (
    !transactionHistoryElement ||
    !emptyHistoryElement
  ) {
    return;
  }

  if (history.length === 0) {

    transactionHistoryElement.innerHTML = "";

    emptyHistoryElement.style.display = "block";

    return;
  }

  emptyHistoryElement.style.display = "none";

  transactionHistoryElement.innerHTML =
    history
      .map((record) => {

        const amount =
          Number(record.amount) || 0;

        const balanceAfter =
          Number(record.balanceAfter) || 0;

        return `
          <li class="history-item">

            <div class="history-top">

              <span class="history-type">
                ${record.type}
              </span>

              <span class="history-amount">
                ${formatCurrency(amount)}
              </span>

            </div>

            <div class="history-details">

              <span>
                ${record.date}
              </span>

              <span>
                Balance after:
                ${formatCurrency(balanceAfter)}
              </span>

            </div>

          </li>
        `;
      })
      .join("");
}


/* =========================================================
   RECORD TRANSACTION
========================================================= */

function recordTransaction(
  type,
  amount,
  balanceAfter
) {

  const history = loadHistory();

  const newRecord = {

    id:
      `TX-${Date.now()}-${Math.floor(
        Math.random() * 10000
      )}`,

    type,

    amount:
      Number(amount).toFixed(2),

    date:
      new Date().toLocaleString(),

    balanceAfter:
      Number(balanceAfter).toFixed(2),

    status: "SUCCESS"
  };

  history.unshift(newRecord);

  saveHistory(history);

  renderTransactionHistory(history);
}


/* =========================================================
   UPDATE BALANCE DISPLAY
========================================================= */

function updateBalanceDisplay(amount) {

  if (balanceElement) {

    balanceElement.textContent =
      formatCurrency(amount);
  }
}


/* =========================================================
   ADD MONEY
   Opens the funding account modal instead of calling a prompt or unreliable payment link.
========================================================= */

// Initialize a Flutterwave wallet top-up request and redirect the user to the hosted payment page.
function addMoney() {

  openFundingModal();
}


/* =========================================================
   FUNDING MODAL
   Opens a SmartCash-style wallet funding account screen.
========================================================= */

function openFundingModal() {
  if (!requireLogin()) return;

  const user = getCurrentUser();
  const accountNumber = getUserAccountNumber(user);
  const accountName = user?.name || user?.fullName || user?.email || "SUWA DATA User";

  const modal = document.getElementById("fundingModal");
  if (!modal) return;

  const accountNumberElement = document.getElementById("fundingAccountNumber");
  const accountNameElement = document.getElementById("fundingAccountName");
  if (accountNumberElement) accountNumberElement.textContent = accountNumber;
  if (accountNameElement) accountNameElement.textContent = accountName;

  modal.classList.add("open");
  modal.setAttribute("aria-hidden", "false");

  modal.querySelector(".funding-confirm")?.focus();
}

function closeFundingModal() {
  const modal = document.getElementById("fundingModal");
  if (!modal) return;
  modal.classList.remove("open");
  modal.setAttribute("aria-hidden", "true");
}

async function copyFundingAccount() {
  const accountNumber = document.getElementById("fundingAccountNumber")?.textContent || "";

  try {
    await navigator.clipboard.writeText(accountNumber);
    const button = document.getElementById("copyFundingAccount");
    if (button) {
      button.textContent = "Copied";
      setTimeout(() => { button.textContent = "Copy"; }, 1500);
    }
  } catch (_) {
    alert(`Account number: ${accountNumber}`);
  }
}

function confirmWalletFunding() {
  const amountInput = document.getElementById("fundingAmount");
  const amount = Number(amountInput?.value);

  if (!Number.isFinite(amount) || amount <= 0) {
    alert("Please enter a valid wallet funding amount.");
    amountInput?.focus();
    return;
  }

  const user = getCurrentUser();
  if (!user) {
    requireLogin();
    return;
  }

  const button = document.querySelector(".funding-confirm");
  if (button) {
    button.disabled = true;
    button.textContent = "Opening secure payment...";
  }

  fetch("/api/wallet/initialize", {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      amount,
      email: user.email,
      phone: user.phone || user.accountNo || user.accountNumber,
      fullName: user.name || user.fullName || user.email,
      redirectUrl: `${window.location.origin}/api/flutterwave/callback`
    })
  })
    .then(async (response) => {
      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to start Flutterwave payment.");
      }

      const paymentLink = result.data?.link;
      if (!paymentLink) {
        throw new Error("Flutterwave did not return a payment link.");
      }

      window.location.assign(paymentLink);
    })
    .catch((error) => {
      console.error(error);
      alert(error.message || "Unable to start wallet funding.");

      if (button) {
        button.disabled = false;
        button.textContent = "Continue to Secure Payment";
      }
    });
}


/* =========================================================
   SUWA DATA INVESTMENT
   Keeps investments inside the app and validates wallet balance.
========================================================= */

function openInvestmentModal() {
  if (!requireLogin()) return;

  const modal = document.getElementById("investmentModal");
  if (!modal) return;

  document.getElementById("investmentAmount").value = "";
  modal.classList.add("open");
  modal.setAttribute("aria-hidden", "false");
  document.getElementById("investmentAmount").focus();
}

function closeInvestmentModal() {
  const modal = document.getElementById("investmentModal");
  if (!modal) return;

  modal.classList.remove("open");
  modal.setAttribute("aria-hidden", "true");
}

function confirmInvestment() {
  if (!requireLogin()) return;

  const amountInput = document.getElementById("investmentAmount");
  const amount = Number(amountInput?.value);

  if (!Number.isFinite(amount) || amount <= 0) {
    alert("Please enter a valid investment amount.");
    amountInput?.focus();
    return;
  }

  const currentBalance = loadState();
  if (amount > currentBalance) {
    alert("Insufficient wallet balance for this investment.");
    amountInput?.focus();
    return;
  }

  const newBalance = currentBalance - amount;
  saveBalance(newBalance);
  updateBalanceDisplay(newBalance);
  recordTransaction("SUWA DATA Investment", amount, newBalance);
  closeInvestmentModal();
  alert(`Investment of ${formatCurrency(amount)} submitted successfully.`);
}


/* =========================================================
   LOGOUT
========================================================= */

function logout() {

  localStorage.removeItem(
    CURRENT_USER_KEY
  );

  window.location.href =
    "login.html";
}


/* =========================================================
   DASHBOARD INITIALIZATION
========================================================= */

function initializeDashboard() {

  if (requireLogin()) {

    repairCurrentUserAccountNumber();
    updateNavbarProfile();
    syncBalanceFromStorage();
    attachRealtimeBalanceSync();
    loadHistory();
  }
}


/* =========================================================
   GLOBAL FUNCTIONS
   Keeps your existing HTML working.
========================================================= */

window.addMoney =
  addMoney;

window.initializeWalletTopup =
  addMoney;

window.withdrawCash =
  withdrawCash;

window.logout =
  logout;

window.loginUser = loginUser;

window.requireLogin =
  requireLogin;

window.loadHistory =
  loadHistory;

window.initializeDashboard =
  initializeDashboard;

window.openFundingModal = openFundingModal;
window.closeFundingModal = closeFundingModal;
window.copyFundingAccount = copyFundingAccount;
window.confirmWalletFunding = confirmWalletFunding;
window.openCardFundingModal = openCardFundingModal;
window.closeCardFundingModal = closeCardFundingModal;
window.closeCardOtpModal = closeCardOtpModal;
window.submitCardFunding = submitCardFunding;
window.submitCardOtp = submitCardOtp;
window.openInvestmentModal = openInvestmentModal;
window.closeInvestmentModal = closeInvestmentModal;
window.confirmInvestment = confirmInvestment;
window.openManualFundingModal = openManualFundingModal;
window.closeManualFundingModal = closeManualFundingModal;
window.submitManualFunding = submitManualFunding;
window.openPayTvModal = openPayTvModal;
window.closePayTvModal = closePayTvModal;
window.submitPayTvRequest = submitPayTvRequest;
window.openBettingModal = openBettingModal;
window.closeBettingModal = closeBettingModal;
window.submitBettingRequest = submitBettingRequest;
window.openEducationModal = openEducationModal;
window.closeEducationModal = closeEducationModal;
window.submitEducationRequest = submitEducationRequest;


/* =========================================================
   PAGE LOAD
========================================================= */

window.addEventListener(
  "DOMContentLoaded",
  () => {
    const page = window.location.pathname.split("/").pop() || "index.html";
    const protectedPages = new Set([
      "index.html",
      "profile.html",
      "transactions.html",
      "airtime.html",
      "data.html",
      "electricity.html"
    ]);
    const authPages = new Set(["login.html", "signup.html"]);
    const currentUser = getCurrentUser();

    if (!currentUser && protectedPages.has(page)) {
      window.location.replace("login.html");
      return;
    }

    if (currentUser && authPages.has(page)) {
      window.location.replace("index.html");
      return;
    }

    processWalletPaymentReturn();
    syncBalanceFromStorage();
    attachRealtimeBalanceSync();

    loadHistory();

    // refresh notification badge from storage
    try { updateBadge(); } catch (e) { /* ignore */ }

    // initialize Firebase Cloud Messaging (register SW, request permission)
    try { if (typeof initFCM === 'function') initFCM(); } catch (e) { console.warn('initFCM failed', e); }

    // process any wallet payment callbacks
    try { processWalletPaymentReturn(); } catch (e) { console.warn('processWalletPaymentReturn failed', e); }
  }
);

window.addEventListener("focus", () => {
  syncBalanceFromStorage();
});

// =========================================================
// PAYMENT CALLBACK HANDLER
// Processes a verified Flutterwave result and credits the wallet once.
// =========================================================

function processWalletPaymentReturn() {
  const params = new URLSearchParams(window.location.search);
  const walletStatus = params.get("wallet_status");

  if (!walletStatus) {
    return;
  }

  if (walletStatus === "successful") {
    const amount = Number(params.get("amount"));
    const txRef = params.get("tx_ref");

    if (Number.isFinite(amount) && amount > 0 && txRef) {
      const processedKey = `fintechapp_wallet_processed_${txRef}`;

      if (!localStorage.getItem(processedKey)) {
        const currentUser = getCurrentUser();

        if (currentUser) {
          const currentBalance = loadState();
          const newBalance = currentBalance + amount;

          saveBalance(newBalance);
          recordTransaction("Wallet Top-up", amount, newBalance);
          updateBalanceDisplay(newBalance);
          localStorage.setItem(processedKey, "true");
          alert(`Wallet funded successfully. ${formatCurrency(amount)} added.`);
        } else {
          alert("Please log in again to receive your wallet credit.");
        }
      }
    } else {
      alert("The payment response could not be verified.");
    }
  } else {
    alert("Wallet funding was cancelled or failed.");
  }

  params.delete("wallet_status");
  params.delete("amount");
  params.delete("tx_ref");
  const cleanQuery = params.toString();
  window.history.replaceState({}, document.title, `${window.location.pathname}${cleanQuery ? `?${cleanQuery}` : ""}`);
}

window.processWalletPaymentReturn = processWalletPaymentReturn;

// =========================================================
// WITHDRAW CASH
// Allows a logged-in user to withdraw from their local wallet.
// =========================================================

function withdrawCash() {
  if (!requireLogin()) return;

  const input = prompt("Enter amount to withdraw:");
  if (input === null) return;

  const amount = Number(input);
  if (!Number.isFinite(amount) || amount <= 0) {
    alert("Please enter a valid positive amount.");
    return;
  }

  const currentBalance = loadState();
  if (amount > currentBalance) {
    alert("Insufficient balance. Please enter a smaller amount.");
    return;
  }

  const newBalance = currentBalance - amount;
  saveBalance(newBalance);
  updateBalanceDisplay(newBalance);
  recordTransaction("Withdrawal", amount, newBalance);
  alert(`You have withdrawn ${formatCurrency(amount)}.`);
}

// =========================================================
// NAVBAR PROFILE
// Shows the signed-in user's name and image before Logout.
// =========================================================

function updateNavbarProfile() {
  const user = getCurrentUser();
  const avatar = document.getElementById("navProfileAvatar");

  if (!avatar) return;

  const name = user?.name || user?.fullName || user?.email || "User";
  const initial = String(name).trim().charAt(0).toUpperCase() || "U";

  avatar.replaceChildren();
  avatar.textContent = initial;

  if (typeof user?.photoURL === "string" && user.photoURL.trim()) {
    const image = document.createElement("img");
    image.src = user.photoURL;
    image.alt = name;
    image.addEventListener("error", () => {
      avatar.replaceChildren();
      avatar.textContent = initial;
    });
    avatar.replaceChildren(image);
  }
}

window.updateNavbarProfile = updateNavbarProfile;

// =========================================================
// USER ACCOUNT NUMBER
// SmartCash-style wallet account numbers use the user's phone number.
// =========================================================

function getUserAccountNumber(user) {
  if (!user) return "0000000000";

  const phone = String(user.phone || user.accountNo || user.accountNumber || "0000000000").trim();
  return phone.startsWith("0") ? phone.slice(1) : phone;
}

// =========================================================
// ACCOUNT NUMBER MIGRATION
// Repairs old placeholder account numbers using the user's phone.
// =========================================================

function repairCurrentUserAccountNumber() {
  const currentUser = getCurrentUser();
  if (!currentUser) return null;

  const localProfile = getStoredUsers().find((entry) =>
    (currentUser.email && String(entry.email || '').toLowerCase() === String(currentUser.email).toLowerCase()) ||
    (currentUser.uid && entry.uid === currentUser.uid)
  );

  const phone = String(
    currentUser.phone ||
    localProfile?.phone ||
    currentUser.accountNo ||
    currentUser.accountNumber ||
    ""
  ).replace(/\D/g, "");

  const isPlaceholder = !phone || /^0+$/.test(phone) || /^000/.test(phone);
  if (isPlaceholder) return currentUser;

  const repaired = saveCurrentUser({
    ...currentUser,
    phone,
    accountNo: phone,
    accountNumber: phone
  });

  return repaired;
}

// =========================================================
// CARD FUNDING MODAL
// Implements browser-side card funding and OTP validation.
// =========================================================

let pendingCardFlwRef = "";
let pendingCardTxRef = "";

function openCardFundingModal() {
  if (!requireLogin()) return;

  closeFundingModal();
  const modal = document.getElementById("cardFundingModal");
  if (!modal) return;

  document.getElementById("cardFundingAmount").value = "";
  document.getElementById("cardNumber").value = "";
  document.getElementById("cardCvv").value = "";
  document.getElementById("cardExpiryMonth").value = "";
  document.getElementById("cardExpiryYear").value = "";
  document.getElementById("cardPin").value = "";
  modal.classList.add("open");
  modal.setAttribute("aria-hidden", "false");
}

function closeCardFundingModal() {
  const modal = document.getElementById("cardFundingModal");
  if (!modal) return;
  modal.classList.remove("open");
  modal.setAttribute("aria-hidden", "true");
}

function closeCardOtpModal() {
  const modal = document.getElementById("cardOtpModal");
  if (!modal) return;
  modal.classList.remove("open");
  modal.setAttribute("aria-hidden", "true");
}

function creditVerifiedWalletPayment(amount, txRef) {
  const normalizedAmount = Number(amount);
  if (!Number.isFinite(normalizedAmount) || normalizedAmount <= 0 || !txRef) return false;

  const processedKey = `fintechapp_wallet_processed_${txRef}`;
  if (localStorage.getItem(processedKey)) return true;

  const currentUser = getCurrentUser();
  if (!currentUser) {
    alert("Please log in again before this payment can be credited.");
    return false;
  }

  const newBalance = loadState() + normalizedAmount;
  saveBalance(newBalance);
  recordTransaction("Wallet Top-up", normalizedAmount, newBalance);
  updateBalanceDisplay(newBalance);
  localStorage.setItem(processedKey, "true");
  alert(`Wallet funded successfully. ${formatCurrency(normalizedAmount)} added.`);
  return true;
}

async function submitCardFunding() {
  const user = getCurrentUser();
  if (!user) {
    requireLogin();
    return;
  }

  const amount = Number(document.getElementById("cardFundingAmount")?.value);
  const cardNumber = String(document.getElementById("cardNumber")?.value || "").replace(/\D/g, "");
  const cvv = String(document.getElementById("cardCvv")?.value || "").replace(/\D/g, "");
  const expiryMonth = document.getElementById("cardExpiryMonth")?.value;
  const expiryYear = document.getElementById("cardExpiryYear")?.value;
  const pin = String(document.getElementById("cardPin")?.value || "").replace(/\D/g, "");

  if (!Number.isFinite(amount) || amount <= 0) {
    alert("Enter a valid funding amount.");
    return;
  }
  if (!cardNumber || !cvv || !expiryMonth || !expiryYear) {
    alert("Complete all card details.");
    return;
  }

  const button = document.querySelector("#cardFundingModal .funding-confirm");
  if (button) {
    button.disabled = true;
    button.textContent = "Charging card...";
  }

  try {
    const response = await fetch("/api/wallet/card-charge", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        amount,
        email: user.email,
        phone: user.phone || user.accountNo || user.accountNumber,
        fullName: user.name || user.fullName || user.email,
        cardNumber,
        cvv,
        expiryMonth,
        expiryYear,
        pin
      })
    });

    const result = await response.json();

    if (result.status === "otp_required") {
      pendingCardFlwRef = result.flw_ref;
      pendingCardTxRef = result.tx_ref;
      document.getElementById("cardOtpDescription").textContent =
        result.processor_response || "Enter the OTP sent to you.";

      closeCardFundingModal();

      const otpModal = document.getElementById("cardOtpModal");
      otpModal.classList.add("open");
      otpModal.setAttribute("aria-hidden", "false");
      document.getElementById("cardOtp").focus();
      return;
    }

    if (!response.ok || !result.success) {
      throw new Error(result.message || "Card charge failed.");
    }

    creditVerifiedWalletPayment(result.amount, result.tx_ref);
    closeCardFundingModal();

  } catch (error) {
    console.error(error);
    alert(error.message || "Unable to process card payment.");
  } finally {
    if (button) {
      button.disabled = false;
      button.textContent = "Charge Card";
    }
  }
}

async function submitCardOtp() {
  const otp = String(document.getElementById("cardOtp")?.value || "").trim();

  if (!otp) {
    alert("Enter the OTP.");
    return;
  }
  if (!pendingCardFlwRef) {
    alert("Payment reference missing. Please charge the card again.");
    return;
  }

  const button = document.querySelector("#cardOtpModal .funding-confirm");
  if (button) {
    button.disabled = true;
    button.textContent = "Validating...";
  }

  try {
    const response = await fetch("/api/wallet/card-charge/validate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        otp,
        flw_ref: pendingCardFlwRef
      })
    });

    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(result.message || "OTP validation failed.");
    }

    creditVerifiedWalletPayment(
      result.amount,
      result.tx_ref || pendingCardTxRef
    );

    pendingCardFlwRef = "";
    pendingCardTxRef = "";
    closeCardOtpModal();

  } catch (error) {
    console.error(error);
    alert(error.message || "Unable to validate OTP.");
  } finally {
    if (button) {
      button.disabled = false;
      button.textContent = "Validate OTP";
    }
  }
}

/* =========================================================
   MANUAL FUNDING MODAL
   For recording offline or manual wallet top-ups by the user.
========================================================= */

function openManualFundingModal() {
  if (!requireLogin()) return;

  closeFundingModal();

  const modal = document.getElementById("manualFundingModal");
  if (!modal) return;

  const user = getCurrentUser();
  document.getElementById("fundingAccountNumber").textContent = getUserAccountNumber(user);
  document.getElementById("fundingAccountName").textContent =
    user?.name || user?.fullName || user?.email || "SUWA DATA User";
  document.getElementById("manualFundingAmount").value = "";
  document.getElementById("manualTransferReference").value = "";

  modal.classList.add("open");
  modal.setAttribute("aria-hidden", "false");
  document.getElementById("manualFundingAmount").focus();
}

function closeManualFundingModal() {
  const modal = document.getElementById("manualFundingModal");
  if (!modal) return;
  modal.classList.remove("open");
  modal.setAttribute("aria-hidden", "true");
}

function submitManualFunding() {
  if (!requireLogin()) return;

  const amount = Number(document.getElementById("manualFundingAmount")?.value);
  const reference = String(document.getElementById("manualTransferReference")?.value || "").trim();

  if (!Number.isFinite(amount) || amount <= 0) {
    alert("Enter a valid transferred amount.");
    document.getElementById("manualFundingAmount")?.focus();
    return;
  }

  const normalizedReference = reference || `MANUAL-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
  const processedKey = `fintechapp_wallet_processed_${normalizedReference}`;

  if (localStorage.getItem(processedKey)) {
    alert("This manual transfer has already been credited.");
    closeManualFundingModal();
    return;
  }

  const currentBalance = loadState();
  const newBalance = currentBalance + amount;
  const requestId = normalizedReference;

  saveBalance(newBalance);
  updateBalanceDisplay(newBalance);

  const history = loadHistory();
  history.unshift({
    id: requestId,
    type: "Manual Wallet Funding",
    amount: amount.toFixed(2),
    date: new Date().toLocaleString(),
    balanceAfter: newBalance.toFixed(2),
    status: "SUCCESS",
    reference: normalizedReference
  });

  saveHistory(history);
  renderTransactionHistory(history);
  localStorage.setItem(processedKey, "true");

  try {
    pushNotification(`Manual funding of ${formatCurrency(amount)} was credited successfully.`, "success");
  } catch (_) {}

  closeManualFundingModal();
  alert(`Wallet funded successfully. ${formatCurrency(amount)} added. Reference: ${requestId}`);
}


/* =========================================================
   PAYTV, BETTING, AND EDUCATION PLACEHOLDERS
   Validates the UI now and shows users that provider APIs are pending.
========================================================= */

function openServiceModal(modalId) {
  if (!requireLogin()) return;
  const modal = document.getElementById(modalId);
  if (!modal) return;
  modal.classList.add("open");
  modal.setAttribute("aria-hidden", "false");
}

function closeServiceModal(modalId) {
  const modal = document.getElementById(modalId);
  if (!modal) return;
  modal.classList.remove("open");
  modal.setAttribute("aria-hidden", "true");
}

function openPayTvModal() { openServiceModal("payTvModal"); }
function closePayTvModal() { closeServiceModal("payTvModal"); }
function openBettingModal() { openServiceModal("bettingModal"); }
function closeBettingModal() { closeServiceModal("bettingModal"); }
function openEducationModal() { openServiceModal("educationModal"); }
function closeEducationModal() { closeServiceModal("educationModal"); }

function submitPayTvRequest() {
  const provider = document.getElementById("payTvProvider")?.value;
  const customer = document.getElementById("payTvCustomer")?.value.trim();
  if (!provider || !customer) {
    alert("Please select a provider and enter your customer number.");
    return;
  }
  alert(`${provider} integration is coming soon. Your details have not been submitted.`);
}

function submitBettingRequest() {
  const provider = document.getElementById("bettingProvider")?.value;
  const customer = document.getElementById("bettingCustomer")?.value.trim();
  const amount = Number(document.getElementById("bettingAmount")?.value);
  if (!provider || !customer || !Number.isFinite(amount) || amount < 100) {
    alert("Please complete all betting wallet details with a minimum amount of ₦100.");
    return;
  }
  alert(`${provider} integration is coming soon. No wallet debit was made.`);
}

function submitEducationRequest() {
  const provider = document.getElementById("educationProvider")?.value;
  const quantity = Number(document.getElementById("educationQuantity")?.value);
  if (!provider || !Number.isInteger(quantity) || quantity < 1) {
    alert("Please select an exam provider and enter a valid quantity.");
    return;
  }
  alert(`${provider} integration is coming soon. No wallet debit was made.`);
}