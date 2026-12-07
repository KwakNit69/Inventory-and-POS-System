(() => {
    "use strict";

    const file = window.location.pathname.split("/").filter(Boolean).pop()?.toLowerCase() || "admin-dashboard.html";
    const currentPage = file.endsWith(".html") ? file : `${file}.html`;

    document.querySelectorAll("#sidebarNav .nav-item").forEach(item => {
        const active = (item.dataset.page || "").toLowerCase() === currentPage;
        item.classList.toggle("active", active);
        if (active) item.setAttribute("aria-current", "page");
        else item.removeAttribute("aria-current");
    });

    for (const id of ["settingsLink", "helpLink"]) {
        document.getElementById(id)?.addEventListener("click", event => event.preventDefault());
    }
})();
