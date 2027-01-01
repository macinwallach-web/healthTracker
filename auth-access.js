import { doc, getDoc, setDoc, Timestamp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const ADMIN_EMAIL = "chajtek@wp.pl";
const ALLOWED_DOMAIN = "@umw.edu.pl";
const ACCESS_REQUESTS_COLLECTION = "access_requests";

export const ACCESS_PAGES = [
  { id: "index.htm", label: "Panel" },
  { id: "stats.htm", label: "Statystyki" },
  { id: "simulate.htm", label: "Symulacja" },
  { id: "pd_schedule.htm", label: "Harmonogram PD" },
  { id: "weight.htm", label: "Waga pacjenta" },
  { id: "calf.htm", label: "Obwód łydki" },
  { id: "cisnienie.htm", label: "Ciśnienie" },
  { id: "cisnienie_hd.htm", label: "Ciśnienie HD" },
  { id: "cisnienie_dzien.htm", label: "Ciśnienie — doba" },
  { id: "cisnienie_dzien_3d.htm", label: "Ciśnienie — 3D" },
  { id: "health_events.htm", label: "Zdarzenia zdrowotne" },
  { id: "UF_calc.htm", label: "Bilans UF" },
  { id: "raport.htm", label: "Raport" },
  { id: "raport_clean.htm", label: "Raport — wlew z harmonogramu" },
  { id: "urine.htm", label: "Dobowy mocz" },
  { id: "edit.htm", label: "Edycja" },
  { id: "korekta.htm", label: "Korekta zabiegu" },
  { id: "import.htm", label: "Import" },
  { id: "fluids.htm", label: "Płyny" }
];

export const WRITE_PERMISSIONS = [
  { id: "pd", label: "Dane PD (wpływ, drenaż, płukanie)" },
  { id: "patient_weight", label: "Masa pacjenta" },
  { id: "calf_circumference", label: "Obwód łydki" },
  { id: "urine", label: "Mocz" },
  { id: "fluid_balance", label: "Wypite płyny" },
  { id: "blood_pressure", label: "Ciśnienie tętnicze" },
  { id: "device_weight", label: "Pomiary z wagi urządzenia" },
  { id: "other_weights", label: "Inne / starsze wpisy" },
  { id: "pd_schedule", label: "Harmonogram płynów PD" },
  { id: "health_events", label: "Całodniowe zdarzenia zdrowotne" }
];

function applyPermissions(data, isAdmin = false) {
  const permissionsConfigured = data?.permissions_configured === true;
  const visiblePages = isAdmin || !permissionsConfigured
    ? ACCESS_PAGES.map(page => page.id)
    : (Array.isArray(data.visible_pages) ? data.visible_pages : [])
      .filter(page => ACCESS_PAGES.some(knownPage => knownPage.id === page));
  const writableData = isAdmin || !permissionsConfigured
    ? WRITE_PERMISSIONS.map(permission => permission.id)
    : (Array.isArray(data.write_permissions) ? data.write_permissions : [])
      .filter(permission => WRITE_PERMISSIONS.some(knownPermission => knownPermission.id === permission));

  window.healthTrackerPermissions = {
    visiblePages,
    writableData,
    canWriteData: permission => isAdmin || writableData.includes(permission)
  };
  document.querySelectorAll("[data-write-permission]").forEach(element => {
    element.classList.toggle("hidden", !window.healthTrackerPermissions.canWriteData(element.dataset.writePermission));
  });

  document.querySelectorAll("a[href]").forEach(link => {
    const url = new URL(link.href, window.location.href);
    const pageId = url.pathname.split("/").pop();
    if (pageId === "admin.htm") {
      link.classList.toggle("hidden", !isAdmin);
    } else if (ACCESS_PAGES.some(page => page.id === pageId)) {
      link.classList.toggle("hidden", !visiblePages.includes(pageId));
    }
  });
  document.querySelectorAll("[data-menu-group]").forEach(group => {
    const hasVisiblePage = [...group.querySelectorAll("a[href]")]
      .some(link => !link.classList.contains("hidden"));
    group.classList.toggle("hidden", !hasVisiblePage);
  });

  const currentPage = window.location.pathname.split("/").pop();
  if (ACCESS_PAGES.some(page => page.id === currentPage) && !visiblePages.includes(currentPage)) {
    const firstVisiblePage = ACCESS_PAGES.find(page => visiblePages.includes(page.id));
    if (!firstVisiblePage) {
      return "Administrator nie udostępnił temu kontu żadnej zakładki.";
    }
    window.location.replace(new URL(firstVisiblePage.id, window.location.href).href);
  }
  return null;
}

export function setAccessMessage(message) {
  const element = document.getElementById("login-error");
  if (!element) throw new Error("Missing login error message element.");
  element.textContent = message ?? "";
  element.classList.toggle("hidden", !message);
  element.style.display = message ? "block" : "none";
}

export async function getAccessMessage(user, db) {
  try {
    await user.reload();
    await user.getIdToken(true);
  } catch (error) {
    return `Nie udało się odświeżyć statusu konta: ${error.message}`;
  }

  const email = user.email?.trim().toLowerCase();
  const isAdmin = email === ADMIN_EMAIL && user.emailVerified;
  if (isAdmin) return applyPermissions(null, true);

  const isAllowedDomain = email?.endsWith(ALLOWED_DOMAIN) && user.emailVerified;
  const requestRef = doc(db, ACCESS_REQUESTS_COLLECTION, user.uid);
  let requestSnapshot;
  try {
    requestSnapshot = await getDoc(requestRef);
  } catch (error) {
    return `Nie udało się sprawdzić akceptacji konta: ${error.message}`;
  }

  if (requestSnapshot.exists()) {
    const requestData = requestSnapshot.data();
    if (requestData.status === "approved") {
      if (requestData.require_email_verified === true && !user.emailVerified) {
        return "Potwierdź adres e-mail, aby korzystać z konta.";
      }
      return applyPermissions(requestData);
    }
    if (requestData.status === "rejected") {
      return "Administrator odrzucił prośbę o dostęp. Skontaktuj się z administratorem.";
    }
    if (requestData.status === "pending") {
      return user.emailVerified
        ? "Konto oczekuje na akceptację administratora."
        : "Potwierdź adres e-mail; konto oczekuje na akceptację administratora.";
    }
    return "Nieprawidłowy status konta. Skontaktuj się z administratorem.";
  }

  if (!user.emailVerified) {
    return "Potwierdź adres e-mail, a następnie zaloguj się ponownie.";
  }
  if (!email) {
    return "Konto Firebase nie ma przypisanego adresu e-mail.";
  }

  const status = isAllowedDomain ? "approved" : "pending";
  try {
    await setDoc(requestRef, {
      email: user.email,
      status,
      created_at: Timestamp.now()
    });
  } catch (error) {
    return `Nie udało się utworzyć profilu dostępu: ${error.message}`;
  }

  if (status === "pending") {
    return "Wysłano prośbę o dostęp. Konto będzie dostępne po akceptacji administratora.";
  }
  return applyPermissions({ status });
}
