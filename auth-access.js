import { doc, getDoc, setDoc, Timestamp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const ADMIN_EMAIL = "chajtek@wp.pl";
const ALLOWED_DOMAIN = "@umw.edu.pl";
const ACCESS_REQUESTS_COLLECTION = "access_requests";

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
  if (email === ADMIN_EMAIL && user.emailVerified) return null;
  if (email?.endsWith(ALLOWED_DOMAIN) && user.emailVerified) return null;

  const requestRef = doc(db, ACCESS_REQUESTS_COLLECTION, user.uid);
  let requestSnapshot;
  try {
    requestSnapshot = await getDoc(requestRef);
  } catch (error) {
    return `Nie udało się sprawdzić akceptacji konta: ${error.message}`;
  }

  if (requestSnapshot.exists()) {
    const status = requestSnapshot.data().status;
    if (status === "approved") return null;
    if (status === "rejected") return "Administrator odrzucił prośbę o dostęp. Skontaktuj się z administratorem.";
    if (status === "pending") {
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

  try {
    await setDoc(requestRef, {
      email: user.email,
      status: "pending",
      created_at: Timestamp.now()
    });
  } catch (error) {
    return `Nie udało się wysłać prośby o dostęp: ${error.message}`;
  }
  return "Wysłano prośbę o dostęp. Konto będzie dostępne po akceptacji administratora.";
}
