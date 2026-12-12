/* =========================================================
   SUWADATA PROFILE MODULE
   Loads profile data and saves name, phone, and image changes.
========================================================= */

// Firebase imports: Authentication, Firestore, and profile APIs.
import { auth, db } from "./firebase.js";
import {
  onAuthStateChanged,
  updateProfile,
  signOut
} from "https://www.gstatic.com/firebasejs/12.1.0/firebase-auth.js";
import {
  doc,
  getDoc,
  setDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/12.1.0/firebase-firestore.js";

// =========================================================
// LOCAL STORAGE AND PROFILE HELPERS
// These keys keep the profile synchronized with the rest of the app.
// =========================================================

// Storage key used by the dashboard for the currently signed-in user.
const CURRENT_USER_KEY = "fintechapp_current_user";
// Storage key used for the locally cached list of users.
const USERS_KEY = "fintechapp_users";

// Read the active user safely so malformed browser data does not stop the page.
function getCurrentUser() {
  try {
    return JSON.parse(localStorage.getItem(CURRENT_USER_KEY) || "null");
  } catch (_) {
    return null;
  }
}

// Save the current user object to local storage.
function saveCurrentUser(user) {
  localStorage.setItem(CURRENT_USER_KEY, JSON.stringify(user));
}

// Update the locally stored users list with the latest user information.
function updateStoredUsers(user) {
  try {
    const users = JSON.parse(localStorage.getItem(USERS_KEY) || "[]");
    const index = users.findIndex((entry) =>
      (user.uid && entry.uid === user.uid) ||
      (user.email && String(entry.email).toLowerCase() === String(user.email).toLowerCase())
    );
    if (index >= 0) {
      users[index] = { ...users[index], ...user };
    } else {
      users.push(user);
    }
    localStorage.setItem(USERS_KEY, JSON.stringify(users));
  } catch (_) {}
}

// =========================================================
// PROFILE DATA FORMATTERS
// Functions to format and display profile data.
// =========================================================

// Get the first initial of the user's name, or "U" if not available.
function firstNameInitial(name) {
  return String(name || "U").trim().charAt(0).toUpperCase() || "U";
}

// Set the user's avatar image or initial in the avatar element.
function setAvatar(imageUrl, name) {
  const avatar = document.getElementById("avatar");
  avatar.innerHTML = "";
  avatar.classList.toggle("has-image", Boolean(imageUrl));
  if (imageUrl) {
    const img = document.createElement("img");
    img.src = imageUrl;
    img.alt = name || "Profile photo";
    avatar.appendChild(img);
  } else {
    avatar.textContent = firstNameInitial(name);
  }
}

// Set the text content of an element by its ID.
function setText(id, value) {
  const element = document.getElementById(id);
  if (element) element.textContent = value || "—";
}

// Format the member since date for display.
function formatMemberSince(createdAt) {
  if (!createdAt) return "Nov 2026";
  const date = createdAt.toDate ? createdAt.toDate() : new Date(createdAt);
  return Number.isNaN(date.getTime())
    ? "Nov 2026"
    : date.toLocaleDateString("en-US", { month: "short", year: "numeric" });
}

// =========================================================
// PROFILE LOADING
// Firebase data is preferred, with local storage as a fallback.
// =========================================================

async function loadProfile(firebaseUser) {
  const localUser = getCurrentUser() || {};
  let profile = {
    uid: firebaseUser?.uid || localUser.uid,
    email: firebaseUser?.email || localUser.email || "",
    name: firebaseUser?.displayName || localUser.name || localUser.fullName || "User",
    phone: localUser.phone || "",
    photoURL: firebaseUser?.photoURL || localUser.photoURL || "",
    accountNumber: localUser.accountNo || localUser.accountNumber || ""
  };

  if (firebaseUser && db) {
    try {
      const snap = await getDoc(doc(db, "users", firebaseUser.uid));
      if (snap.exists()) {
        profile = { ...profile, ...snap.data() };
        profile.name = profile.fullName || firebaseUser.displayName || profile.name;
        profile.photoURL = profile.photoURL || firebaseUser.photoURL || "";
        const phone = String(profile.phone || "").replace(/\D/g, "");
        profile.phone = phone;
        profile.accountNumber = phone || profile.accountNumber;
      }
    } catch (error) {
      console.warn("Unable to load Firestore profile:", error);
    }
  }

  saveCurrentUser(profile);
  setText("userName", profile.name);
  setText("fullname", profile.name);
  setText("userEmail", profile.email);
  setText("userPhone", profile.phone);
  const displayAccountNumber = String(profile.accountNumber || profile.phone || "").replace(/\D/g, "");
  const formattedAccountNumber = displayAccountNumber.startsWith("0")
    ? displayAccountNumber.slice(1)
    : displayAccountNumber;

  setText("accountNumber", /^0+$/.test(formattedAccountNumber) ? "Not available" : formattedAccountNumber);
  setText("memberSince", formatMemberSince(profile.createdAt));
  setAvatar(profile.photoURL, profile.name);

  document.getElementById("editName").value = profile.name;
  document.getElementById("editPhone").value = profile.phone;
  document.getElementById("previewAvatar").src = profile.photoURL || "";
  document.getElementById("previewAvatar").style.display = profile.photoURL ? "block" : "none";

  window.currentProfile = profile;
}

// =========================================================
// IMAGE PROCESSING
// Validates, resizes, and converts images before they are saved.
// =========================================================

async function resizeImage(file) {
  if (!file.type.startsWith("image/")) throw new Error("Please select an image file.");
  if (file.size > 8 * 1024 * 1024) throw new Error("Image must be smaller than 8 MB.");

  const imageUrl = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("Unable to read the selected image."));
    reader.readAsDataURL(file);
  });

  const image = await new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Unable to load the selected image."));
    img.src = imageUrl;
  });

  const size = 300;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d");
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, size, size);

  const scale = Math.max(size / image.width, size / image.height);
  const width = image.width * scale;
  const height = image.height * scale;
  context.drawImage(image, (size - width) / 2, (size - height) / 2, width, height);
  return canvas.toDataURL("image/jpeg", 0.82);
}

// =========================================================
// PROFILE EDITING FUNCTIONS
// Functions to open, close, and save the profile edit form.
// =========================================================

// Open the profile editing modal and focus on the name input.
function openEditProfile() {
  document.getElementById("editProfileModal").classList.add("open");
  document.getElementById("editName").focus();
}

// Close the profile editing modal and reset the image input.
function closeEditProfile() {
  document.getElementById("editProfileModal").classList.remove("open");
  document.getElementById("editImage").value = "";
}

// =========================================================
// PROFILE SAVE
// Updates Firebase Authentication, Firestore, and local storage.
// =========================================================

async function saveProfile(event) {
  event.preventDefault();
  const saveButton = document.getElementById("saveProfileButton");
  const name = document.getElementById("editName").value.trim();
  const phone = document.getElementById("editPhone").value.trim();
  const imageFile = document.getElementById("editImage").files[0];

  if (!name) {
    alert("Please enter your name.");
    return;
  }

  saveButton.disabled = true;
  saveButton.textContent = "Saving...";

  try {
    let photoURL = window.currentProfile?.photoURL || "";
    if (imageFile) photoURL = await resizeImage(imageFile);

    if (auth?.currentUser) {
      await updateProfile(auth.currentUser, { displayName: name, photoURL });
      await setDoc(doc(db, "users", auth.currentUser.uid), {
        uid: auth.currentUser.uid,
        fullName: name,
        name,
        email: auth.currentUser.email,
        phone,
        photoURL,
        updatedAt: serverTimestamp()
      }, { merge: true });
    }

    const updated = {
      ...(getCurrentUser() || {}),
      uid: auth?.currentUser?.uid,
      email: auth?.currentUser?.email || getCurrentUser()?.email,
      name,
      fullName: name,
      phone,
      photoURL
    };
    saveCurrentUser(updated);
    updateStoredUsers(updated);
    window.currentProfile = updated;

    setText("userName", name);
    setText("fullname", name);
    setText("userPhone", phone);
    setAvatar(photoURL, name);
    closeEditProfile();
  } catch (error) {
    console.error(error);
    alert(error.message || "Unable to save profile.");
  } finally {
    saveButton.disabled = false;
    saveButton.textContent = "Save Changes";
  }
}

// =========================================================
// ACCOUNT NUMBER COPY AND LOGOUT
// =========================================================

async function copyAccountNumber() {
  const text = document.getElementById("accountNumber")?.textContent || "";
  try {
    await navigator.clipboard.writeText(text);
    alert("Account number copied.");
  } catch (_) {
    alert(text);
  }
}

// Log out the current user and redirect to the login page.
async function logout() {
  localStorage.removeItem(CURRENT_USER_KEY);
  if (auth?.currentUser) {
    try { await signOut(auth); } catch (_) {}
  }
  window.location.href = "login.html";
}

// =========================================================
// EVENT LISTENERS AND INITIALIZATION
// Set up event listeners and load the profile on page load.
// =========================================================

window.openEditProfile = openEditProfile;
window.closeEditProfile = closeEditProfile;
window.saveProfile = saveProfile;
window.copyAcc = copyAccountNumber;
window.logout = logout;

window.addEventListener("DOMContentLoaded", () => {
  document.getElementById("editProfileForm")?.addEventListener("submit", saveProfile);
  document.getElementById("editImage")?.addEventListener("change", async (event) => {
    const file = event.target.files[0];
    if (!file) return;
    try {
      const preview = await resizeImage(file);
      const previewAvatar = document.getElementById("previewAvatar");
      previewAvatar.src = preview;
      previewAvatar.style.display = "block";
    } catch (error) {
      alert(error.message);
    }
  });

  document.getElementById("editProfileModal")?.addEventListener("click", (event) => {
    if (event.target.id === "editProfileModal") closeEditProfile();
  });
});

if (auth) {
  onAuthStateChanged(auth, (user) => loadProfile(user));
} else {
  loadProfile(null);
}
