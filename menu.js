import { ACCESS_PAGES } from "./auth-access.js";

const navigation = document.querySelector(
  'nav[aria-label="Nawigacja stron"], nav[aria-label="Page navigation"]'
);
if (!navigation) throw new Error("Missing page navigation.");

const linkContainer = navigation.querySelector(".top-nav-links") ?? navigation;
linkContainer.replaceChildren();
const currentPage = window.location.pathname.split("/").pop();
const usesCustomNavigation = linkContainer.classList.contains("top-nav-links");
const pagesById = new Map(ACCESS_PAGES.map(page => [page.id, page]));
const pressurePageIds = [
  "cisnienie.htm",
  "cisnienie_hd.htm",
  "cisnienie_dzien.htm",
  "cisnienie_dzien_3d.htm"
];
const visitPageIds = [
  "raport.htm",
  "raport_clean.htm",
  "pd_schedule.htm",
  "UF_calc.htm"
];
const pressurePageIdSet = new Set(pressurePageIds);
const visitPageIdSet = new Set(visitPageIds);
const menuItems = [];
let pressureGroupAdded = false;
let visitGroupAdded = false;

ACCESS_PAGES.forEach(page => {
  if (visitPageIdSet.has(page.id)) {
    if (!visitGroupAdded) {
      menuItems.push({
        label: "Wizyta",
        pages: visitPageIds.map(id => pagesById.get(id)).filter(Boolean)
      });
      visitGroupAdded = true;
    }
    return;
  }
  if (pressurePageIdSet.has(page.id)) {
    if (!pressureGroupAdded) {
      menuItems.push({
        label: "Ciśnienie",
        pages: pressurePageIds.map(id => pagesById.get(id)).filter(Boolean)
      });
      pressureGroupAdded = true;
    }
    return;
  }
  if (page.id === "edit.htm") {
    menuItems.push({
      label: "Administracja",
      pages: [
        { id: "admin.htm", label: "Administracja" },
        { id: "signup.htm", label: "Rejestracja" },
        page,
        { ...pagesById.get("import.htm"), label: "Importuj" }
      ]
    });
    return;
  }
  if (page.id === "import.htm") return;
  menuItems.push(page);
});

function createLink(page, isSubmenu = false) {
  const link = document.createElement("a");
  link.href = page.id;
  link.textContent = page.label;
  if (!usesCustomNavigation || isSubmenu) {
    link.className = page.id === currentPage
      ? "px-2.5 py-1 rounded-md bg-sky-600 text-white font-medium"
      : "px-2.5 py-1 rounded-md text-slate-300 hover:bg-slate-800 hover:text-white transition";
  }
  if (page.id === currentPage) {
    link.setAttribute("aria-current", "page");
    if (usesCustomNavigation) link.classList.add("active");
  }
  return link;
}

for (const item of menuItems) {
  if (!("pages" in item)) {
    linkContainer.append(createLink(item));
    continue;
  }

  const group = document.createElement("details");
  group.className = "health-tracker-menu-group";
  group.dataset.menuGroup = "";
  const hasCurrentPage = item.pages.some(page => page.id === currentPage);
  group.open = hasCurrentPage;

  const summary = document.createElement("summary");
  summary.className = "health-tracker-menu-summary";
  if (hasCurrentPage) summary.classList.add("health-tracker-menu-summary-active");
  summary.textContent = item.label;

  const submenu = document.createElement("div");
  submenu.className = "health-tracker-menu-submenu";
  item.pages.forEach(page => submenu.append(createLink(page, true)));

  group.append(summary, submenu);
  linkContainer.append(group);
}

const menuStyles = document.createElement("style");
menuStyles.textContent = `
  nav[aria-label] .hidden { display: none !important; }
  .health-tracker-menu-group { position: relative; }
  .health-tracker-menu-summary {
    display: block;
    list-style: none;
    cursor: pointer;
    user-select: none;
    color: #cbd5e1;
    border-radius: 6px;
    padding: 5px 10px;
    font-size: 12px;
    font-weight: 500;
    white-space: nowrap;
  }
  .health-tracker-menu-summary::-webkit-details-marker { display: none; }
  .health-tracker-menu-summary::after { content: " ▾"; font-size: 10px; }
  .health-tracker-menu-summary:hover { background: #1e293b; color: #fff; }
  .health-tracker-menu-summary-active { background: #0284c7; color: #fff; }
  .health-tracker-menu-submenu {
    display: none;
    position: absolute;
    top: calc(100% + 4px);
    left: 0;
    z-index: 1000;
    min-width: 12rem;
    padding: 4px;
    border: 1px solid #334155;
    border-radius: 8px;
    background: #020617;
    box-shadow: 0 12px 24px rgb(0 0 0 / 35%);
  }
  .health-tracker-menu-group[open] > .health-tracker-menu-submenu {
    display: flex;
    flex-direction: column;
  }
  .health-tracker-menu-submenu a { display: block; white-space: nowrap; }
  .top-nav-links .health-tracker-menu-submenu a {
    color: #cbd5e1;
    text-decoration: none;
    font-size: 12px;
    font-weight: 500;
    padding: 5px 10px;
    border-radius: 6px;
  }
  .top-nav-links .health-tracker-menu-submenu a:hover { background: #1e293b; color: #fff; }
  .top-nav-links .health-tracker-menu-submenu a.active { background: #0284c7; color: #fff; }
  @media (max-width: 640px) {
    .health-tracker-menu-submenu { left: auto; right: 0; max-width: calc(100vw - 2rem); }
  }
`;
document.head.append(menuStyles);

const toggleTarget = linkContainer;
toggleTarget.id ||= "health-tracker-page-navigation";

const toggle = document.createElement("button");
toggle.type = "button";
toggle.className = "health-tracker-menu-toggle";
toggle.setAttribute("aria-controls", toggleTarget.id);
Object.assign(toggle.style, {
  color: "#e2e8f0",
  backgroundColor: "#0f172a",
  border: "1px solid #334155",
  borderRadius: "0.5rem",
  padding: "0.375rem 0.75rem",
  fontSize: "0.75rem",
  cursor: "pointer",
  flexShrink: "0"
});

const setMenuVisible = visible => {
  toggleTarget.hidden = !visible;
  toggle.setAttribute("aria-expanded", String(visible));
  toggle.textContent = visible ? "Schowaj menu" : "Pokaż menu";
};

setMenuVisible(!toggleTarget.hidden);
toggle.addEventListener("click", () => setMenuVisible(toggleTarget.hidden));

if (toggleTarget === navigation) {
  navigation.parentElement.insertBefore(toggle, navigation);
} else {
  navigation.insertBefore(toggle, toggleTarget);
}
