import { onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/12.16.0/firebase-auth.js";
import { doc, getDoc } from "https://www.gstatic.com/firebasejs/12.16.0/firebase-firestore.js";
import { auth, db } from "./firebase-config.js";

const requestedRole = new URL(import.meta.url).searchParams.get("role") || "admin";
const isStaffRoute = requestedRole === "staff";
const appBase = new URL("../", import.meta.url);
const loginUrl = new URL(`login.html?role=${isStaffRoute ? "staff" : "admin"}`, appBase).href;
const staffHomeUrl = new URL("STAFF/dashboard.html", appBase).href;
const adminHomeUrl = new URL("admin-dashboard.html", appBase).href;
let checkSequence = 0;
let authUnsubscribe = null;

function redirect(url) {
    if (window.self !== window.top) window.top.location.replace(url);
    else window.location.replace(url);
}

function routeAuthorizedPageIntoShell() {
    const pathname = window.location.pathname;
    let file = pathname.split("/").filter(Boolean).pop()?.toLowerCase() || "";
    if (file === "admin-app.html" || file === "staff-app.html" || file === "test.html") return false;
    // Netlify may serve a clean URL such as /products for products.html.
    if (file && !/\.html$/i.test(file)) file += ".html";
    const page = isStaffRoute ? `STAFF/${file}` : file;
    const shell = new URL(isStaffRoute ? "staff-app.html" : "admin-app.html", appBase);
    shell.searchParams.set("page", page);
    redirect(shell.href);
    return true;
}

function normalizeRole(value) {
    return String(value || "").trim().toLowerCase();
}

async function authorize(user, checkId) {
    if (checkId !== checkSequence) return;
    if (!user) { redirect(loginUrl); return; }
    try {
        const profileSnapshot = await getDoc(doc(db, "users", user.uid));
        if (checkId !== checkSequence) return;
        if (!profileSnapshot.exists()) { await signOut(auth); redirect(loginUrl); return; }
        const profile = profileSnapshot.data();
        const role = normalizeRole(profile.role);
        const active = normalizeRole(profile.status) === "active";
        const admin = ["admin", "administrator", "administrator / admin"].includes(role);
        const staff = ["staff", "cashier", "staff / cashier"].includes(role);
        if (!active || (!admin && !staff)) { await signOut(auth); redirect(loginUrl); return; }
        if (isStaffRoute && !staff && admin) { redirect(adminHomeUrl); return; }
        if (!isStaffRoute && !admin && staff) { redirect(staffHomeUrl); return; }
        if (window.self === window.top && routeAuthorizedPageIntoShell()) return;
        document.documentElement.classList.remove("auth-pending");
    } catch (error) {
        console.error("Page authorization check failed:", error);
        try { await signOut(auth); } catch (signOutError) { console.error("Could not clear unauthorized session:", signOutError); }
        redirect(loginUrl);
    }
}

function verifyCurrentSession() {
    ++checkSequence;
    document.documentElement.classList.add("auth-pending");
    if (authUnsubscribe) { authUnsubscribe(); authUnsubscribe = null; }
    authUnsubscribe = onAuthStateChanged(auth, user => {
        const checkId = ++checkSequence;
        document.documentElement.classList.add("auth-pending");
        void authorize(user, checkId);
    });
}

window.addEventListener("pagehide", () => document.documentElement.classList.add("auth-pending"));
window.addEventListener("pageshow", event => { if (event.persisted) verifyCurrentSession(); });
verifyCurrentSession();
