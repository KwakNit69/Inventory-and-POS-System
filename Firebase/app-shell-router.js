import { signOut } from "https://www.gstatic.com/firebasejs/12.16.0/firebase-auth.js";
import { auth } from "./firebase-config.js";

const role = new URL(import.meta.url).searchParams.get("role") || "admin";
const isStaff = role === "staff";
const frame = document.getElementById("app-content");
const workspaceView = document.getElementById("workspaceView");
const appBase = new URL("./", location.href);
const allowedPages = isStaff
    ? new Set(["STAFF/dashboard.html", "STAFF/inventory.html", "STAFF/pos.html", "STAFF/sales.html", "STAFF/products.html", "STAFF/cash-flow.html"])
    : new Set(["admin-dashboard.html", "inventory.html", "pos.html", "sales.html", "products.html", "cash-flow.html", "pending-transactions.html", "reports.html", "staff.html", "categories.html"]);
const defaultPage = isStaff ? "STAFF/dashboard.html" : "admin-dashboard.html";
let currentPage = normalizePage(new URLSearchParams(location.search).get("page")) || defaultPage;

function normalizePage(value) {
    if (!value) return null;
    let page = decodeURIComponent(String(value)).replaceAll("\\", "/").replace(/^\/+/, "");
    // Netlify Pretty URLs may expose products.html as /products.
    if (!/\.html$/i.test(page)) page += ".html";
    if (isStaff && !page.startsWith("STAFF/")) page = `STAFF/${page}`;
    const match = [...allowedPages].find(allowed => allowed.toLowerCase() === page.toLowerCase());
    return match || null;
}

function pageFromPath(pathname) {
    const segments = pathname.split("/").filter(Boolean);
    if (!segments.length) return null;
    if (isStaff) {
        const staffIndex = segments.lastIndexOf("STAFF");
        return staffIndex >= 0 ? segments.slice(staffIndex).join("/") : `STAFF/${segments.at(-1)}`;
    }
    return segments.at(-1);
}

function updateAddress(page, push) {
    const next = new URL(location.href);
    next.searchParams.set("page", page);
    if (push) history.pushState({ page }, "", next);
    else history.replaceState({ page }, "", next);
}

function navigateFrame(page) {
    if (!frame) return;
    workspaceView?.classList.add("is-loading");
    frame.src = new URL(page, appBase).href;
}

function setActiveLink(page) {
    const pageName = page.split("/").pop().toLowerCase();
    const selector = isStaff ? ".staff-navigation a" : "#sidebarNav .nav-item";
    document.querySelectorAll(selector).forEach(link => {
        const target = (link.dataset.page || link.getAttribute("href") || "").split("/").pop().toLowerCase();
        const active = target === pageName;
        link.classList.toggle("active", active);
        if (active) link.setAttribute("aria-current", "page");
        else link.removeAttribute("aria-current");
    });
}

function loadPage(value, push = true) {
    const page = normalizePage(value);
    if (!page || !frame) return false;
    if (page === currentPage && frame.getAttribute("src")) return true;
    currentPage = page;
    setActiveLink(page);
    updateAddress(page, push);
    navigateFrame(page);
    return true;
}

document.getElementById("sidebar-container")?.addEventListener("click", event => {
    const link = event.target.closest("a[href]");
    if (!link || link.id === "logoutLink" || link.target === "_blank" || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    const target = new URL(link.href, location.href);
    if (target.origin !== location.origin || target.hash && target.pathname === location.pathname) return;
    const page = pageFromPath(target.pathname);
    if (!normalizePage(page)) return;
    event.preventDefault();
    loadPage(page);
});

document.getElementById("logoutLink")?.addEventListener("click", async event => {
    event.preventDefault();
    const link = event.currentTarget;
    link.setAttribute("aria-disabled", "true");
    try {
        await signOut(auth);
        sessionStorage.clear();
        for (const key of ["userName", "userRole", "userEmail", "userUid", "selectedRole"]) localStorage.removeItem(key);
        location.replace("login.html?role=admin");
    } catch (error) {
        console.error("Logout error:", error);
        link.removeAttribute("aria-disabled");
        alert("Unable to log out. Please try again.");
    }
});


window.addEventListener("app:navigate", event => loadPage(event.detail?.page));
window.addEventListener("popstate", event => {
    currentPage = normalizePage(event.state?.page || new URLSearchParams(location.search).get("page")) || defaultPage;
    setActiveLink(currentPage);
    navigateFrame(currentPage);
});

frame?.addEventListener("load", () => {
    workspaceView?.classList.remove("is-loading");
    try {
        // Show the same transition for navigations started by page links or
        // window.location changes inside the workspace iframe.
        frame.contentWindow.addEventListener("beforeunload", () => {
            workspaceView?.classList.add("is-loading");
        }, { once: true });
        const childUrl = new URL(frame.contentWindow.location.href);
        if (childUrl.origin !== location.origin) return;
        const candidate = normalizePage(pageFromPath(childUrl.pathname));
        if (candidate) {
            if (candidate !== currentPage) { currentPage = candidate; updateAddress(currentPage, true); }
            setActiveLink(currentPage);
        } else if (childUrl.pathname.endsWith("/login.html") || childUrl.pathname.endsWith("/index.html")) {
            location.replace(childUrl.href);
        }
    } catch (error) {
        console.error("Could not read the current workspace page:", error);
    }
});

updateAddress(currentPage, false);
setActiveLink(currentPage);
navigateFrame(currentPage);
