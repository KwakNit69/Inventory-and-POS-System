import { onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/12.16.0/firebase-auth.js";
import { doc, getDoc } from "https://www.gstatic.com/firebasejs/12.16.0/firebase-firestore.js";
import { auth, db } from "./firebase-config.js";

const requestedRole = new URL(import.meta.url).searchParams.get("role") || "admin";
const isStaffRoute = requestedRole === "staff";
const loginUrl = isStaffRoute ? "../login.html?role=staff" : "login.html?role=admin";
const staffHomeUrl = isStaffRoute ? "dashboard.html" : "STAFF/dashboard.html";
const adminHomeUrl = isStaffRoute ? "../admin-dashboard.html" : "admin-dashboard.html";
let handled = false;

function redirect(url) {
    window.location.replace(url);
}

function normalizeRole(value) {
    return String(value || "").trim().toLowerCase();
}

async function authorize(user) {
    if (!user) {
        redirect(loginUrl);
        return;
    }

    try {
        const profileSnapshot = await getDoc(doc(db, "users", user.uid));
        if (!profileSnapshot.exists()) {
            await signOut(auth);
            redirect(loginUrl);
            return;
        }

        const profile = profileSnapshot.data();
        const role = normalizeRole(profile.role);
        const status = normalizeRole(profile.status);
        const active = status === "active";
        const admin = ["admin", "administrator", "administrator / admin"].includes(role);
        const staff = ["staff", "cashier", "staff / cashier"].includes(role);

        if (!active || (!admin && !staff)) {
            await signOut(auth);
            redirect(loginUrl);
            return;
        }

        if (isStaffRoute && !staff && admin) {
            redirect(adminHomeUrl);
            return;
        }
        if (!isStaffRoute && !admin && staff) {
            redirect(staffHomeUrl);
            return;
        }

        document.documentElement.classList.remove("auth-pending");
    } catch (error) {
        console.error("Page authorization check failed:", error);
        try {
            await signOut(auth);
        } catch (signOutError) {
            console.error("Could not clear unauthorized session:", signOutError);
        }
        redirect(loginUrl);
    }
}

onAuthStateChanged(auth, user => {
    if (handled) return;
    handled = true;
    void authorize(user);
});
