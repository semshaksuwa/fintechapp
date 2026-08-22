import { initializeApp } from "https://www.gstatic.com/firebasejs/12.2.1/firebase-app.js";

const firebaseConfig = {
  apiKey: "AIzaSyDpeyMB0qPIbpflqE-8qPIbpflqE-8qKhwxjR9mcujwAU",
  authDomain: "suwadata-6d4f3.firebaseapp.com",
  projectId: "suwadata-6d4f3",
  storageBucket: "suwadata-6d4f3.firebasestorage.app",
  messagingSenderId: "975964553666",
  appId: "1:975964553666:web:c2c1e0897b645575ced65b"
};

initializeApp(firebaseConfig);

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

function generateAccountNumber() {
  const base = 1000000000;
  const randomSuffix = Math.floor(
    Math.random() * 900000000
  );

  return String(base + randomSuffix);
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


function saveCurrentUser(user) {
  localStorage.setItem(
    CURRENT_USER_KEY,
    JSON.stringify(user)
  );
}


/* =========================================================
   USER STORAGE KEYS
========================================================= */

function getUserBalanceKey(user) {
  return `${STORAGE_KEY_PREFIX}balance_${user.accountNo}`;
}


function getUserHistoryKey(user) {
  return `${STORAGE_KEY_PREFIX}history_${user.accountNo}`;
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

function loginUser(identifier, password) {
  const users = getStoredUsers();

  const normalizedIdentifier =
    identifier.trim().toLowerCase();

  const user = users.find((entry) => {

    const email =
      String(entry.email || "").toLowerCase();

    const name =
      String(entry.name || "").toLowerCase();

    return (
      email === normalizedIdentifier ||
      name === normalizedIdentifier
    );
  });

  if (!user) {
    return {
      success: false,
      message: "User not found. Please sign up first."
    };
  }

  if (user.password !== password) {
    return {
      success: false,
      message: "Incorrect password. Please try again."
    };
  }

  saveCurrentUser(user);

  return {
    success: true
  };
}


/* =========================================================
   SIGN UP
========================================================= */

function signupUser(name, email, password) {

  const users = getStoredUsers();

  const normalizedEmail =
    email.trim().toLowerCase();

  if (
    users.some(
      (entry) =>
        String(entry.email).toLowerCase() ===
        normalizedEmail
    )
  ) {
    return {
      success: false,
      message:
        "An account with that email already exists."
    };
  }

  const newUser = {
    name: name.trim(),
    email: normalizedEmail,
    password,
    accountNo: generateAccountNumber()
  };

  users.push(newUser);

  saveUsers(users);
  saveCurrentUser(newUser);

  return {
    success: true
  };
}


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
      currentUser.name;
  }

  if (accountNoElement) {
    accountNoElement.textContent =
      currentUser.accountNo;
  }

  updateBalanceDisplay(balance);

  if (storedBalance === null) {
    saveBalance(balance);
  }

  return balance;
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

  localStorage.setItem(
    getUserBalanceKey(currentUser),
    Number(amount).toFixed(2)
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
   TEMPORARY LOCAL VERSION
========================================================= */

function addMoney() {

  if (!requireLogin()) {
    return;
  }

  const input =
    prompt(
      "Enter amount to credit your account:"
    );

  if (input === null) {
    return;
  }

  const amount =
    parseFloat(input);

  if (
    Number.isNaN(amount) ||
    amount <= 0
  ) {

    alert(
      "Please enter a valid positive amount."
    );

    return;
  }

  const currentBalance =
    loadState();

  const newBalance =
    currentBalance + amount;

  saveBalance(newBalance);

  updateBalanceDisplay(newBalance);

  recordTransaction(
    "Credit",
    amount,
    newBalance
  );

  alert(
    `Your account has been credited with ${formatCurrency(amount)}.`
  );
}


/* =========================================================
   WITHDRAW CASH
   TEMPORARY LOCAL VERSION
========================================================= */

function withdrawCash() {

  if (!requireLogin()) {
    return;
  }

  const input =
    prompt(
      "Enter amount to withdraw from your account:"
    );

  if (input === null) {
    return;
  }

  const amount =
    parseFloat(input);

  if (
    Number.isNaN(amount) ||
    amount <= 0
  ) {

    alert(
      "Please enter a valid positive amount."
    );

    return;
  }

  const currentBalance =
    loadState();

  if (amount > currentBalance) {

    alert(
      "Insufficient balance. Please enter a smaller amount."
    );

    return;
  }

  const newBalance =
    currentBalance - amount;

  saveBalance(newBalance);

  updateBalanceDisplay(newBalance);

  recordTransaction(
    "Withdrawal",
    amount,
    newBalance
  );

  alert(
    `You have withdrawn ${formatCurrency(amount)}.`
  );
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

    loadState();

    loadHistory();
  }
}


/* =========================================================
   GLOBAL FUNCTIONS
   Keeps your existing HTML working.
========================================================= */

window.addMoney =
  addMoney;

window.withdrawCash =
  withdrawCash;

window.logout =
  logout;

window.loginUser =
  loginUser;

window.signupUser =
  signupUser;

window.requireLogin =
  requireLogin;

window.loadHistory =
  loadHistory;

window.initializeDashboard =
  initializeDashboard;


/* =========================================================
   PAGE LOAD
========================================================= */

window.addEventListener(
  "DOMContentLoaded",
  () => {

    loadState();

    loadHistory();

  }
);