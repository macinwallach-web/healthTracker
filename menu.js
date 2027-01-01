import { ACCESS_PAGES } from "./auth-access.js";

const navigation = document.querySelector(
  'nav[aria-label="Nawigacja stron"], nav[aria-label="Page navigation"]'
);
if (!navigation) throw new Error("Missing page navigation.");

const linkContainer = navigation.querySelector(".top-nav-links") ?? navigation;
const pages = [
  ...ACCESS_PAGES,
  { id: "signup.htm", label: "Rejestracja" },
  { id: "admin.htm", label: "Administracja" }
];
linkContainer.replaceChildren();
const currentPage = window.location.pathname.split("/").pop();
const usesCustomNavigation = linkContainer.classList.contains("top-nav-links");

pages.forEach(page => {
  const link = document.createElement("a");
  link.href = page.id;
  link.textContent = page.label;
  if (!usesCustomNavigation) {
    link.className = page.id === currentPage
      ? "px-2.5 py-1 rounded-md bg-sky-600 text-white font-medium"
      : "px-2.5 py-1 rounded-md text-slate-300 hover:bg-slate-800 hover:text-white transition";
  }
  if (page.id === currentPage) {
    link.setAttribute("aria-current", "page");
    if (usesCustomNavigation) link.classList.add("active");
  }
  linkContainer.append(link);
});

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
