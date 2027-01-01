const LANGUAGE_KEY = "healthTrackerLanguage";
const EXACT_NORMALIZE_PAIRS = [
  ["Zaloguj", "Zaloguj się"],
  ["Połącz z Firestore", "Zaloguj się"],
  ["Połącz z bazą pomiarów", "Zaloguj się"],
  ["Dobowy mocz", "Mocz"],
  ["Wyloguj", "Wyloguj się"]
];
const NORMALIZE_PAIRS = [
  ["Patient Record Access", "Dostęp do dziennika pacjenta"],
  ["Sign in with your Firebase device/patient credentials to view live telemetry.", "Zaloguj się danymi konta Firebase, aby wyświetlić pomiary."],
  ["Connect to Firestore", "Zaloguj się"],
  ["Automated Peritoneal Dialysis Telemetry", "Automatyczny dziennik dializy otrzewnowej"],
  ["Automated Peritoneal Dialysis Log", "Dziennik dializy otrzewnowej"],
  ["24h Net Ultrafiltration", "UF netto z ostatnich 24 h"],
  ["Last 24 hours sum", "Suma z ostatnich 24 godzin"],
  ["Last Exchange UF", "UF z ostatniej wymiany"],
  ["No drain recorded yet", "Brak zarejestrowanego drenażu"],
  ["Avg Catheter Flow", "Średni przepływ przez cewnik"],
  ["Outflow patency indicator", "Wskaźnik drożności odpływu"],
  ["Active Dwell Bag", "Masa ostatniego świeżego worka"],
  ["Latest fresh fill mass", "Masa ostatniego świeżego worka"],
  ["Ultrafiltration & Catheter Flow Trends", "Trendy UF i przepływu przez cewnik"],
  ["Recent drain cycles (chronological)", "Ostatnie drenaże w kolejności chronologicznej"],
  ["Patient Exchange Log", "Dziennik wymian pacjenta"],
  ["Drains Only", "Tylko drenaże"],
  ["Fresh Bags", "Świeże worki"],
  ["Date & Time", "Data i godzina"],
  ["Measured Weight", "Zważona masa"],
  ["Prev Fresh", "Poprzedni świeży worek"],
  ["Net UF", "UF netto"],
  ["Drain Time", "Czas drenażu"],
  ["Flow Rate", "Przepływ"],
  ["Sign Out", "Wyloguj się"],
  ["Page navigation", "Nawigacja stron"],
  ["All", "Wszystkie"],
  ["Step", "Etap"],
  ["Waiting for records...", "Oczekiwanie na rekordy..."],
  ["1,5% Glukoza", "1,5% glukoza"],
  ["Authentication failed:", "Błąd logowania:"],
  ["Error loading Firestore data:", "Błąd odczytu Firestore:"],
  ["No records match this filter.", "Brak rekordów dla wybranego filtra."],
  ["No UF drains or urine in last 24h", "Brak drenaży i moczu w ostatnich 24h"],
  ["Across", "Z"],
  ["Authentication failed", "Błąd logowania"],
  ["Error loading Firestore data", "Błąd odczytu Firestore"],
  ["drain(s)", "drenaży"],
  ["in last 24h", "w ostatnich 24h"],
  ["Urine only", "Tylko mocz"],
  ["record(s)", "pomiarów"],
  ["Mean of last", "Średnia z ostatnich"],
  ["No UF drains or urine", "Brak drenaży i moczu"],
  ["Net UF (ml)", "UF netto (ml)"],
  ["Catheter Flow (ml/min)", "Przepływ przez cewnik (ml/min)"],
  ["Flow (ml/min)", "Przepływ (ml/min)"],
  ["No records", "Brak rekordów"],
  ["No drain recorded yet", "Brak zarejestrowanego drenażu"],
  ["Dashboard", "Panel"],
  ["Stats", "Statystyki"],
  ["Simulate", "Symulacja"],
  ["Weight", "Waga"],
  ["Report", "Raport"],
  ["Urine", "Mocz"],
  ["Edit", "Edycja"],
  ["Email", "E-mail"],
  ["Email konta", "Adres e-mail konta"],
  ["E-mail konta", "Adres e-mail konta"],
  ["Net UF", "UF netto"],
  ["Suma Net UF", "Suma UF netto"],
  ["Śr. UF / dobę", "Średnie UF na dobę"],
  ["Śr. UF / wymianę", "Średnie UF na wymianę"],
  ["Śr. Czas Drenażu", "Średni czas drenażu"],
  ["Śr. Przepływ", "Średni przepływ"],
  ["Waga delta", "Zmiana masy"],
  ["por.", "poranna"],
  ["Poprz.", "Poprzedni"],
  ["Wybierz dzień", "Wybierz dzień"],
  ["Pomiary z wybranego dnia", "Pomiary z wybranego dnia"],
  ["Dobowy mocz", "Mocz"],
  ["UF", "UF"],
  ["Trendy Ultrafiltracji i Przepływu", "Trendy UF i przepływu"],
  ["Statystyki Okresowe (Podsumowanie dla Lekarza)", "Statystyki okresowe — podsumowanie dla lekarza"],
  ["Historia Pojedynczych Pomiarów", "Historia pomiarów"],
  ["Wszystkie Pomiary Wagi Pacjenta", "Wszystkie pomiary masy ciała"],
];

const ENGLISH_TO_POLISH = [
  ["Sign in", "Zaloguj się"],
  ["Password", "Hasło"],
  ["Export CSV", "Eksport CSV"],
  ["Loading...", "Ładowanie..."],
  ["records", "rekordów"],
  ["measurements", "pomiarów"],
  ["entries", "wpisów"],
  ["record", "rekord"],
  ["measurement", "pomiar"],
  ["Sign-in error:", "Błąd logowania:"],
  ["Firestore read error:", "Błąd odczytu Firestore:"],
  ["Firestore error:", "Błąd Firestore:"],
  ["Failed to read", "Nie udało się odczytać"],
  ["No records", "Brak rekordów"],
  ["No measurements", "Brak pomiarów"],
  ["No data", "Brak danych"]
];

const POLISH_TO_ENGLISH = [
  ["Zestawienie jest rejestrem pomiarów z danego dnia kalendarzowego; nie zastępuje zaleceń personelu medycznego dotyczących zbiórki 24-godzinnej.", "This is a log of measurements from the selected calendar day; it does not replace medical staff guidance for a 24-hour collection."],
  ["Zaloguj się danymi konta Firebase połączonego z wagą M5Stack.", "Sign in with the Firebase account connected to the M5Stack scale."],
  ["Zaloguj się kontem Firebase, aby wyświetlić statystyki.", "Sign in with your Firebase account to view statistics."],
  ["Zaloguj się kontem Firebase, aby wyświetlić wykres.", "Sign in with your Firebase account to view the chart."],
  ["Zaloguj się kontem Firebase, aby wyświetlić pomiary.", "Sign in with your Firebase account to view measurements."],
  ["Zaloguj się kontem Firebase, aby zapisywać pomiary.", "Sign in with your Firebase account to save measurements."],
  ["Zaloguj się kontem Firebase, aby edytować lub usuwać pomiary.", "Sign in with your Firebase account to edit or delete measurements."],
  ["Zaloguj się kontem Firebase, aby odczytać zarejestrowane pomiary.", "Sign in with your Firebase account to view recorded measurements."],
  ["Zaloguj się kontem uprawnionym do zapisu w kolekcji weights.", "Sign in with an account authorized to write to the weights collection."],
  ["Dostęp do dziennika pacjenta", "Patient log access"],
  ["Dostęp do dziennika wagi", "Weight log access"],
  ["Dostęp do dziennika moczu", "Urine log access"],
  ["Dostęp do rejestru płynów", "Fluid log access"],
  ["Dostęp do pomiarów ciśnienia", "Blood pressure access"],
  ["Dostęp do rekordów", "Record access"],
  ["Dostęp do importu danych", "Data import access"],
  ["Dostęp do bilansu", "Balance access"],
  ["Nawigacja stron", "Page navigation"],
  ["Język interfejsu", "Interface language"],
  ["Automatyczny dziennik dializy otrzewnowej", "Automated peritoneal dialysis log"],
  ["Automatyczny Dziennik Dializy Otrzewnowej (85 kg / CAPD)", "Automated peritoneal dialysis log (85 kg / CAPD)"],
  ["Dziennik dializy otrzewnowej", "Peritoneal dialysis log"],
  ["Dobowa karta zbiórki moczu", "Daily urine collection chart"],
  ["Dobowy Raport Dializy Otrzewnowej (CAPD)", "Daily peritoneal dialysis report (CAPD)"],
  ["PD Monitor — Administracja kontami", "PD Monitor — Account administration"],
  ["PD Monitor — Automated Peritoneal Dialysis Log", "PD Monitor — Automated peritoneal dialysis log"],
  ["PD Monitor — Bilans UF", "PD Monitor — UF balance"],
  ["PD Monitor — Ciśnienie HD", "PD Monitor — HD blood pressure"],
  ["PD Monitor — Ciśnienie krwi", "PD Monitor — Blood pressure"],
  ["PD Monitor — Ciśnienie w ciągu dnia", "PD Monitor — Blood pressure throughout the day"],
  ["PD Monitor — Dobowy zbiór moczu", "PD Monitor — Daily urine collection"],
  ["PD Monitor — Dziennik Dializy Otrzewnowej", "PD Monitor — Peritoneal dialysis log"],
  ["PD Monitor — Edycja rekordów", "PD Monitor — Edit records"],
  ["PD Monitor — Import danych", "PD Monitor — Data import"],
  ["PD Monitor — Utwórz konto", "PD Monitor — Create account"],
  ["PD Monitor — Waga Pacjenta", "PD Monitor — Patient weight"],
  ["PD Monitor — Wypite płyny", "PD Monitor — Fluid intake"],
  ["Monitorowanie Wagi Pacjenta", "Patient weight monitor"],
  ["Wykres Wagi Pacjenta i Linia Trendu", "Patient weight chart and trend line"],
  ["Statystyki Tygodnia i Miesiąca", "Weekly and monthly statistics"],
  ["Podsumowanie zmian masy ciała w okresach", "Summary of weight changes by period"],
  ["Szacunkowy bilans w wybranym okresie", "Estimated balance for the selected period"],
  ["Agregacja bilansu ultrafiltracji oraz drożności cewnika", "Aggregation of ultrafiltration balance and catheter patency"],
  ["Widok poszczególnych drenaży", "Individual drain view"],
  ["Wykresy płynów i moczu", "Fluid and urine charts"],
  ["Wartości wyszarzone pokazują drugi rodzaj pomiaru dla porównania.", "Greyed values show the other measurement type for comparison."],
  ["Średnia obejmuje 7 dni kończących się datą ostatniego pomiaru.", "The average covers the 7 days ending on the date of the latest measurement."],
  ["Poranne: pierwszy pomiar danego dnia; pozostałe przedziały: średnia ze wszystkich pomiarów.", "Morning: the first measurement of each day; other ranges: the average of all measurements."],
  ["Porównanie pierwszego i ostatniego pomiaru masy w wybranym okresie.", "Comparison of the first and last weight measurements in the selected period."],
  ["Dobowy zbiór moczu", "Daily urine collection"],
  ["Rejestr wypitych płynów", "Fluid intake log"],
  ["Import danych pacjenta", "Patient data import"],
  ["Import danych", "Data import"],
  ["Raport Dializy Otrzewnowej (CAPD)", "Peritoneal dialysis report (CAPD)"],
  ["Raport Dializy (CAPD)", "Dialysis report (CAPD)"],
  ["Bilans płynów — dane do omówienia przy HD/PD", "Fluid balance — data to discuss for HD/PD"],
  ["Statystyki ciśnienia krwi", "Blood pressure statistics"],
  ["Ciśnienie w ciągu dnia", "Blood pressure throughout the day"],
  ["Wieczorne ciśnienie w dniach dializy i bez dializy", "Evening blood pressure on dialysis and non-dialysis days"],
  ["Edycja rekordów", "Edit records"],
  ["Administracja dostępem", "Access administration"],
  ["Administracja kontami", "Account administration"],
  ["Utwórz konto", "Create account"],
  ["Rejestracja konta", "Account registration"],
  ["Prośby o dostęp", "Access requests"],
  ["Zweryfikowane konta @umw.edu.pl są dopuszczane automatycznie.", "Verified @umw.edu.pl accounts are granted access automatically."],
  ["Po rejestracji potwierdź adres e-mail. Zweryfikowane konta @umw.edu.pl uzyskują dostęp automatycznie; pozostałe wymagają akceptacji administratora.", "Verify your email after registering. Verified @umw.edu.pl accounts get access automatically; other accounts require administrator approval."],
  ["Konto spoza domeny po weryfikacji e-maila poprosi o dostęp przy pierwszym logowaniu. Administrator musi je zaakceptować.", "After email verification, accounts outside the domain request access on first sign-in. An administrator must approve them."],
  ["Konto już istnieje, ale nie jest zweryfikowane?", "Already have an account that is not verified?"],
  ["Zaloguj się tutaj, aby wysłać ponownie link weryfikacyjny.", "Sign in here to resend the verification link."],
  ["Wyślij ponownie link", "Resend verification link"],
  ["Utwórz konto i wyślij weryfikację", "Create account and send verification"],
  ["Wyślij ponownie wiadomość weryfikacyjną", "Resend verification email"],
  ["Ten adres jest już zweryfikowany. Możesz zalogować się do panelu.", "This email is already verified. You can sign in to the dashboard."],
  ["Zaloguj się danymi konta Firebase, aby wyświetlić pomiary.", "Sign in with your Firebase account to view measurements."],
  ["Zaloguj się ponownie, aby wysłać wiadomość weryfikacyjną.", "Sign in again to resend the verification email."],
  ["Zaloguj się kontem Firebase, aby wyświetlić raport dobowy.", "Sign in with your Firebase account to view the daily report."],
  ["Zaloguj się danymi konta Firebase połączonego z wagą M5Stack.", "Sign in with the Firebase account connected to the M5Stack scale."],
  ["Wysłano nowy link weryfikacyjny. Kliknij go, a następnie zaloguj się ponownie.", "A new verification link was sent. Open it, then sign in again."],
  ["Sprawdź pocztę i potwierdź adres; potem zaloguj się na stronie.", "Check your email and verify the address, then sign in to the site."],
  ["Hasła nie są zgodne.", "The passwords do not match."],
  ["Panel dostępny wyłącznie dla zweryfikowanego konta administratora.", "This panel is only available to the verified administrator account."],
  ["Weryfikacja adresu e-mail wymagana.", "Email verification is required."],
  ["Konto oczekuje na akceptację administratora.", "Your account is awaiting administrator approval."],
  ["Potwierdź adres e-mail; konto oczekuje na akceptację administratora.", "Verify your email address; your account is awaiting administrator approval."],
  ["Konto Firebase nie ma przypisanego adresu e-mail.", "This Firebase account has no email address."],
  ["Wysłano prośbę o dostęp. Konto będzie dostępne po akceptacji administratora.", "Access request sent. The account will be available after administrator approval."],
  ["Potwierdź adres e-mail, a następnie zaloguj się ponownie.", "Verify your email address, then sign in again."],
  ["Administrator odrzucił prośbę o dostęp. Skontaktuj się z administratorem.", "The administrator denied the access request. Contact the administrator."],
  ["Nieprawidłowy status konta. Skontaktuj się z administratorem.", "Invalid account status. Contact the administrator."],
  ["Dostęp", "Access"],
  ["Panel", "Dashboard"],
  ["Statystyki", "Statistics"],
  ["Symulacja", "Simulation"],
  ["Waga", "Weight"],
  ["Ciśnienie", "Blood pressure"],
  ["Ciśnienie HD", "HD blood pressure"],
  ["Ciśnienie — doba", "Daily blood pressure"],
  ["Bilans UF", "UF balance"],
  ["Raport", "Report"],
  ["Dobowy mocz", "Daily urine"],
  ["Mocz", "Urine"],
  ["Edycja", "Edit"],
  ["Import", "Import"],
  ["Płyny", "Fluids"],
  ["Rejestracja", "Sign up"],
  ["Administracja", "Administration"],
  ["Dostęp do bilansu", "Balance access"],
  ["Zaloguj się", "Sign in"],
  ["Zaloguj", "Sign in"],
  ["Połącz z bazą pomiarów", "Connect to measurement database"],
  ["Wyloguj się", "Sign out"],
  ["E-mail", "Email"],
  ["Adres e-mail konta", "Account email"],
  ["Hasło", "Password"],
  ["Powtórz hasło", "Confirm password"],
  ["Ładowanie...", "Loading..."],
  ["Ładowanie pomiarów...", "Loading measurements..."],
  ["Ładowanie wpisów...", "Loading entries..."],
  ["Ładowanie próśb...", "Loading requests..."],
  ["Ładowanie rekordów...", "Loading records..."],
  ["Oczekiwanie na dane...", "Waiting for data..."],
  ["Oczekiwanie na rekordy...", "Waiting for records..."],
  ["Oczekiwanie na dane z Firestore...", "Waiting for Firestore data..."],
  ["Oczekiwanie na pomiary...", "Waiting for measurements..."],
  ["Wczytywanie danych...", "Loading data..."],
  ["Brak pomiaru", "No measurement"],
  ["Brak zapisanych pomiarów", "No saved measurements"],
  ["Brak zarejestrowanego drenażu", "No drain recorded"],
  ["Brak drenaży i moczu w ostatnich 24h", "No drains or urine in the last 24 hours"],
  ["Brak zakończonych drenaży do agregacji.", "No completed drains to aggregate."],
  ["Brak rekordów dla wybranego filtra.", "No records for the selected filter."],
  ["Brak pomiarów wagi pacjenta", "No patient weight measurements"],
  ["Wybierz dzień", "Select a day"],
  ["Wybierz okres", "Select a period"],
  ["Początek okresu", "Period start"],
  ["Koniec okresu", "Period end"],
  ["Przelicz okres", "Calculate period"],
  ["Przelicz", "Calculate"],
  ["Zakres", "Range"],
  ["Wykres", "Chart"],
  ["Wypite płyny", "Fluid intake"],
  ["Oddany mocz", "Urine output"],
  ["Zarejestrowane UF", "Recorded UF"],
  ["Bilans netto z dziennika", "Net balance from the log"],
  ["Zmiana masy pacjenta", "Patient weight change"],
  ["Ostatnie ciśnienie — kontekst", "Latest blood pressure — context"],
  ["Masa wybranego okresu względem średnich", "Weight in the selected period compared with averages"],
  ["Średnia — wybrany okres", "Average — selected period"],
  ["Delta względem 7 dni", "Difference from 7-day average"],
  ["Delta względem 30 dni", "Difference from 30-day average"],
  ["Ostatnie 7 dni", "Last 7 days"],
  ["Ostatnie 30 dni", "Last 30 days"],
  ["Ostatnie 90 dni", "Last 90 days"],
  ["Ostatni rok", "Last year"],
  ["Cała historia", "All history"],
  ["Wszystkie", "All"],
  ["Tylko drenaże", "Drains only"],
  ["Świeże worki", "Fresh bags"],
  ["Poranne (do 10:00)", "Morning (before 10:00)"],
  ["Inne", "Other"],
  ["Tygodniowo", "Weekly"],
  ["Miesięcznie", "Monthly"],
  ["Tygodniowe (ISO)", "Weekly (ISO)"],
  ["Miesięczne", "Monthly"],
  ["Okres", "Period"],
  ["Dni / Wymiany", "Days / exchanges"],
  ["Suma UF netto", "Total net UF"],
  ["Średnie UF na dobę", "Average UF per day"],
  ["Średnie UF na wymianę", "Average UF per exchange"],
  ["Średni czas drenażu", "Average drain time"],
  ["Średni przepływ", "Average flow"],
  ["Śr. poranna", "Morning average"],
  ["Śr. ogółem", "Overall average"],
  ["Min / Max", "Min / max"],
  ["Zmiana (poranna)", "Change (morning)"],
  ["Zakres (Max − Min)", "Range (max − min)"],
  ["Liczba pomiarów", "Number of measurements"],
  ["Liczba dni na wykresie", "Days on chart"],
  ["Liczba odczytów", "Number of readings"],
  ["Pomiary / Dni", "Measurements / days"],
  ["Wymiany", "Exchanges"],
  ["Wymiana 1", "Exchange 1"],
  ["Wymiana 2", "Exchange 2"],
  ["Wymiana 3", "Exchange 3"],
  ["Wymiana 4", "Exchange 4"],
  ["Wlew / Drenaż / UF", "Fill / drain / UF"],
  ["Wlew / Drenaż / UF / Śr. przepływ", "Fill / drain / UF / average flow"],
  ["Suma moczu", "Total urine output"],
  ["Suma parametrów wymiany", "Exchange parameter totals"],
  ["Użyte płyny", "Solutions used"],
  ["Płyny wypite", "Drinks consumed"],
  ["Dzień", "Day"],
  ["Płyn dializacyjny:", "Dialysis solution:"],
  ["vs poprzedni dzień", "vs. previous day"],
  ["Ostatnia por.:", "Latest morning:"],
  ["Śr. 7d (por.):", "7-day average (morning):"],
  ["Śr. przepływ cewnika (30d)", "Average catheter flow (30 days)"],
  ["Średni bilans dobowy (ml/d)", "Average daily balance (ml/day)"],
  ["Średnia UF (7 dni / 30 dni)", "Average UF (7 days / 30 days)"],
  ["Delta = średnia masa w wybranym okresie minus średnia z ostatnich 7 lub 30 dni.", "Difference = average weight in the selected period minus the average for the last 7 or 30 days."],
  ["Zmiana (por.)", "Change (morning)"],
  ["Zaloguj się ponownie", "Sign in again"],
  ["Wysłano ponownie wiadomość weryfikacyjną.", "The verification email was sent again."],
  ["Tętno", "Pulse"],
  ["uderzeń/min", "beats/min"],
  ["Objętość próbek —", "Sample volume —"],
  ["Każdy wiersz zapisuje pełny rekord", "Each row stores a complete record"],
  ["Jeśli mocz", "If urine"],
  ["jest większy od 0, powstaje dodatkowy rekord", "is greater than 0, an additional record is created"],
  ["zgodny z formatem", "in the format"],
  ["Ciśnienie trafi do", "Blood pressure will be imported into"],
  ["obie sekcje wagi do", "both weight sections into"],
  ["obie tabele wagi do", "both weight tables into"],
  ["Wiersze błędu urządzenia", "Device error rows"],
  ["są pomijane.", "are skipped."],
  ["Dwie tabele wagi mogą zawierać te same pomiary; oba zestawy zostaną zaimportowane.", "The two weight tables may contain the same measurements; both sets will be imported."],
  ["Akceptowane są kolumny oddzielone tabulatorem lub spacjami oraz przecinek albo kropka dziesiętna. Godziny są interpretowane w lokalnej strefie czasowej przeglądarki. Do bazy trafi wyłącznie waga skorygowana i czas.", "Tab- or space-separated columns are accepted, with either a comma or period as the decimal separator. Times use the browser's local time zone. Only adjusted weight and time are saved."],
  ["Najlepiej wklej dane z arkusza (tabulatory zachowują puste komórki). Spacje tysięcy, np. 2 300, są obsługiwane. Puste objętości są traktowane jako 0, a pusty ciężar właściwy lub typ UF jako brak wartości. Godziny są lokalne. Każdy wiersz zapisuje fluid_balance, a przy moczu > 0 także osobny pomiar urine zgodny z M5Stack.", "Paste data from a spreadsheet when possible (tabs preserve empty cells). Spaces in thousands, e.g. 2 300, are supported. Empty volumes count as 0; empty specific gravity or UF type is treated as missing. Times are local. Each row saves fluid_balance and, when urine is greater than 0, a separate urine measurement in the M5Stack format."],
  ["Kolekcja:", "Collection:"],
  [", obie sekcje wagi do", ", and both weight sections into"],
  ["do bazy trafi", "will be saved to the database"],
  ["Przecinek albo kropka dziesiętna", "Comma or period as decimal separator"],
  ["Okres", "Period"],
  ["bilans obliczono z", "balance calculated from"],
  ["zapisów.", "records."],
  ["Od średniej 7 dni:", "From 7-day average:"],
  ["Odchylenie od średniej 7 dni:", "Deviation from 7-day average:"],
  ["Średnia z", "Average of"],
  ["w 7 dniach kończących się ostatnim odczytem.", "over the 7 days ending with the latest reading."],
  ["dni", "days"],
  ["dniach", "days"],
  ["według pory dnia", "by time of day"],
  ["Nie udało się usunąć rekordu", "Could not delete record"],
  ["Nie udało się zapisać zmian", "Could not save changes"],
  ["Nie wprowadzono zmian.", "No changes were made."],
  ["Nie udało się zapisać płynu", "Could not save fluid"],
  ["Błąd zapisu moczu", "Error saving urine"],
  ["Błąd zapisu symulacji", "Error saving simulation"],
  ["Błąd usuwania symulacji", "Error deleting simulation"],
  ["Błąd odczytu wykresów", "Error loading charts"],
  ["Błąd odczytu bilansu", "Error reading balance"],
  ["Nie udało się odczytać dzisiejszych wpisów.", "Could not read today's entries."],
  ["Nie udało się pobrać pomiarów ciśnienia.", "Could not fetch blood pressure measurements."],
  ["Wybierz prawidłowy okres; jego początek musi być wcześniejszy niż koniec.", "Select a valid period; its start must be before its end."],
  ["Błąd odczytu", "Read error"],
  ["Brak danych ciśnienia w kolekcji.", "No blood pressure data in the collection."],
  ["Brak pomiarów", "No measurements"],
  ["Za mało pomiarów", "Not enough measurements"],
  ["Do porównania potrzeba co najmniej dwóch pomiarów masy pacjenta w wybranym okresie.", "At least two patient weight measurements in the selected period are needed for comparison."],
  ["Okres", "Period"],
  ["Zapisano", "Saved"],
  ["Wysłano ponownie", "Sent again"],
  ["Nie udało się wysłać wiadomości", "Could not send email"],
  ["Zapisano zmiany w rekordzie", "Saved changes to record"],
  ["Usuń bezpowrotnie", "Delete permanently"],
  ["Do porównania", "For comparison"],
  ["Zmiana vs poprz.", "Change vs. previous"],
  ["Poprzedni świeży", "Previous fresh bag"],
  ["Poprzedni świeży worek", "Previous fresh bag"],
  ["Waga (kg)", "Weight (kg)"],
  ["Obwód łydki", "Calf circumference"],
  ["Pomiar obwodu łydki", "Calf circumference measurement"],
  ["Obwód łydki (cm)", "Calf circumference (cm)"],
  ["Obwód (cm)", "Circumference (cm)"],
  ["Historia obwodu łydki", "Calf circumference history"],
  ["Zaloguj się kontem Firebase, aby zapisać pomiar obwodu łydki.", "Sign in with your Firebase account to save a calf circumference measurement."],
  ["Wpisz obwód w centymetrach. Domyślnie pokazany jest poprzedni pomiar.", "Enter the circumference in centimeters. The previous measurement is shown by default."],
  ["Dodaj pomiar", "Add measurement"],
  ["Łydka:", "Calf:"],
  ["Brak pomiarów obwodu łydki.", "No calf circumference measurements."],
  ["Wprowadź prawidłowy obwód od 0,1 do 100 cm.", "Enter a valid circumference between 0.1 and 100 cm."],
  ["Zapisano obwód łydki:", "Calf circumference saved:"],
  ["Nie udało się zapisać obwodu łydki:", "Could not save calf circumference:"],
  ["Zapisz pomiar", "Save measurement"],
  ["Domyślnie wpisana jest masa z poprzedniego pomiaru.", "The previous measurement is filled in by default."],
  ["Wprowadź prawidłową masę od 0,001 do 250 kg.", "Enter a valid weight between 0.001 and 250 kg."],
  ["Zapisano pomiar:", "Saved measurement:"],
  ["Nie udało się zapisać pomiaru wagi:", "Could not save weight measurement:"],
  ["Waga (g)", "Weight (g)"],
  ["Waga pacjenta:", "Patient weight:"],
  ["Czas drenażu", "Drain time"],
  ["Przepływ", "Flow"],
  ["Etap", "Stage"],
  ["Typ", "Type"],
  ["Step", "Stage"],
  ["ml / dobę", "ml / day"],
  ["1,5% glukoza (1,22 Ca)", "1.5% glucose (1.22 Ca)"],
  ["Rekordy pomiarów", "Measurement records"],
  ["Wskaźnik drożności odpływu", "Outflow patency indicator"],
  ["Masa ostatniego świeżego worka", "Latest fresh bag weight"],
  ["Ostatnie drenaże w kolejności chronologicznej", "Recent drain cycles in chronological order"],
  ["Trendy UF i przepływu", "UF and flow trends"],
  ["Trendy UF i przepływu przez cewnik", "UF and catheter flow trends"],
  ["Wszystkie pomiary masy ciała", "All patient weight measurements"],
  ["Śr. 7d (poranna):", "7-day average (morning):"],
  ["Zmierzona masa", "Measured weight"],
  ["Automatyczny Dziennik Dializy Otrzewnowej", "Automated peritoneal dialysis log"],
  ["0 pomiarów", "0 measurements"],
  ["0 rekordów", "0 records"],
  ["0 wpisów", "0 entries"],
  ["30 pom.", "30 readings"],
  ["Odchylenie od średniej 7 dni: —", "Deviation from 7-day average: —"],
  ["Średnia 7 dni: —", "7-day average: —"],
  ["Średnia 30 dni: —", "30-day average: —"],
  ["Ładowanie danych...", "Loading data..."],
  ["Kolekcja: weights", "Collection: weights"],
  ["+ Symuluj 30 dni (UF ~1L/d)", "+ Simulate 30 days (UF ~1L/day)"],
  ["Tylko mocz", "Urine only"],
  ["Pojedyncze wymiany", "Individual exchanges"],
  ["Ostatnie 20 zarejestrowanych drenaży", "Last 20 recorded drains"],
  ["Ostatnie 12 tygodni kalendarzowych", "Last 12 calendar weeks"],
  ["Ostatnie 12 miesięcy", "Last 12 months"],
  ["Podsumowanie Tygodniowe", "Weekly summary"],
  ["Podsumowanie Miesięczne", "Monthly summary"],
  ["Trendy Ultrafiltracji i Przepływu", "Ultrafiltration and flow trends"],
  ["Podsumowanie Tygodniowe (Suma UF + mocz i Śr. Przepływ)", "Weekly summary (total UF + urine and average flow)"],
  ["Podsumowanie Miesięczne (Suma UF + mocz i Śr. Przepływ)", "Monthly summary (total UF + urine and average flow)"],
  ["Trendy Ultrafiltracji i Przepływu (Pojedyncze wymiany)", "Ultrafiltration and flow trends (individual exchanges)"],
  ["Suma UF + mocz i Śr. Przepływ", "Total UF + urine and average flow"],
  ["Przepływ cewnika", "Catheter flow"],
  ["Przepływ przez cewnik", "Flow through the catheter"],
  ["Tylko drenaże", "Drains only"],
  ["Wygenerować statystyczne pomiary z ostatnich 30 dni (4 wymiany manualne/dobę, pacjent 85 kg, UF ~1000 ml/d)?", "Generate sample measurements for the last 30 days (4 manual exchanges/day, 85 kg patient, UF ~1000 ml/day)?"],
  ["Generowanie i wysyłanie 240 pomiarów do Firestore (proszę czekać)...", "Generating and sending 240 measurements to Firestore (please wait)..."],
  ["Gotowe! Dodano", "Done! Added"],
  ["Błąd zapisu symulacji:", "Error saving simulation:"],
  ["Usunąć wszystkie wygenerowane dane symulacyjne (prawdziwe pomiary z M5Stack pozostaną nietknięte)?", "Delete all generated sample data (real M5Stack measurements will remain untouched)?"],
  ["Usuwanie rekordów symulacyjnych...", "Deleting sample records..."],
  ["Brak danych symulacyjnych do usunięcia.", "No sample data to delete."],
  ["Usunięto", "Deleted"],
  ["rekordów symulacyjnych.", "sample records."],
  ["Zupa", "Soup"],
  ["Szklanka", "Glass"],
  ["Duży kubek", "Large mug"],
  ["Usunąć bezpowrotnie rekord", "Permanently delete record"],
  ["Zaimportować", "Import"],
  ["do kolekcji", "to collection"],
  ["partiach", "batches"],
  ["wierszy", "rows"],
  ["zapis w", "saved in"],
  ["Błąd usuwania symulacji:", "Error deleting sample data:"],
  ["Tylko mocz", "Urine only"],
  ["Z", "From"],
  ["w ostatnich 24h", "in the last 24 hours"],
  ["ostatnich 24h", "last 24 hours"],
  ["pom.", "readings"],
  ["pomiarów z", "measurements from"],
  ["drenaży (30 dni)", "drains (30 days)"],
  ["Średni bilans dobowy PD + mocz (ml/d)", "Average daily PD balance + urine (ml/day)"],
  ["Brak zapisanych pomiarów wagi pacjenta (event_type: patient_weight).", "No patient weight measurements saved (event_type: patient_weight)."],
  ["Brak pomiarów wagi pacjenta do agregacji.", "No patient weight measurements to aggregate."],
  ["Brak pomiarów dla wybranego filtra.", "No measurements for the selected filter."],
  ["Waga poranna (do 10:00)", "Morning weight (before 10:00)"],
  ["Inne pomiary", "Other measurements"],
  ["Linia trendu (waga poranna)", "Trend line (morning weight)"],
  ["Zmiana (poranna)", "Change (morning)"],
  ["Zmiana (por.)", "Change (morning)"],
  ["Trend średniej dobowej", "Daily average trend"],
  ["Po tabletce 9–11", "After medication 9–11"],
  ["Poranne 6–9 (pierwsze)", "Morning 6–9 (first reading)"],
  ["Nocne 23–6", "Night 23–6"],
  ["Dializa (poniedziałek–środa)", "Dialysis (Monday–Wednesday)"],
  ["Bez dializy (czwartek–niedziela)", "No dialysis (Thursday–Sunday)"],
  ["Wczytano", "Loaded"],
  ["wykonano w przedziale", "were taken between"],
  ["Wyświetlono", "Displayed"],
  ["Błąd zapisu moczu:", "Error saving urine:"],
  ["Błąd zapisu:", "Save error:"],
  ["Podaj ciężar właściwy jako liczbę nie mniejszą niż 1000.", "Enter specific gravity as a number of at least 1000."],
  ["Zapisywanie pomiaru...", "Saving measurement..."],
  ["Ciężar właściwy:", "Specific gravity:"],
  ["Wpisy —", "Entries —"],
  ["Wpisy — ${selectedDay}", "Entries — ${selectedDay}"],
  ["Błąd odczytu wykresów:", "Error loading charts:"],
  ["Zapisywanie:", "Saving:"],
  ["Dodano:", "Added:"],
  ["Nie udało się zapisać płynu:", "Could not save fluid:"],
  ["Nie udało się odczytać dzisiejszych wpisów.", "Could not read today's entries."],
  ["Za mało pomiarów", "Not enough measurements"],
  ["Do porównania potrzeba co najmniej dwóch pomiarów masy pacjenta w wybranym okresie.", "At least two patient weight measurements in the selected period are needed for comparison."],
  ["Brak danych ciśnienia w kolekcji.", "No blood pressure data in the collection."],
  ["Nie udało się pobrać pomiarów ciśnienia.", "Could not fetch blood pressure measurements."],
  ["Wybierz prawidłowy okres; jego początek musi być wcześniejszy niż koniec.", "Select a valid period; its start must be before its end."],
  ["Ładowanie bilansu...", "Loading balance..."],
  ["Błąd odczytu bilansu:", "Error reading balance:"],
  ["Błąd odczytu", "Read error"],
  ["Uwzględniono", "Included"],
  ["pomiarów PD/moczu i", "PD/urine measurements and"],
  ["wpisów płynów z", "fluid entries from"],
  ["pobranych", "retrieved"],
  ["dni w raporcie", "days in the report"],
  ["pomiarów PD/moczu z", "PD/urine measurements from"],
  ["Brak zakończonych drenaży ani pomiarów moczu w kolekcji", "No completed drains or urine measurements in collection"],
  ["Brak zakończonych drenaży, pomiarów moczu ani wpisów płynów w kolekcji", "No completed drains, urine measurements, or fluid entries in collection"],
  ["Popraw błędne wiersze", "Fix invalid rows"],
  ["import jest zablokowany.", "import is blocked."],
  ["Nie znaleziono poprawnych rekordów.", "No valid records found."],
  ["Nie znaleziono wierszy do importu.", "No rows to import."],
  ["Gotowe:", "Ready:"],
  ["rekordów w kolekcjach", "records in collections"],
  ["wierszy;", "rows;"],
  ["zapis w", "saved in"],
  ["partiach.", "batches."],
  ["Duplikaty czasu zostaną zaimportowane osobno.", "Duplicate timestamps will be imported separately."],
  ["Import wagi pacjenta", "Import patient weight"],
  ["Import ciśnienia krwi", "Import blood pressure"],
  ["Import płynów i bilansu", "Import fluids and balance"],
  ["Wklej kolumny: data i godzina, waga (kg), waga skorygowana (kg).", "Paste columns: date and time, weight (kg), adjusted weight (kg)."],
  ["Wklej cały eksport: sekcję ciśnienia oraz obie sekcje wagi. Wiersze są rozpoznawane po nagłówkach.", "Paste the complete export: the blood pressure section and both weight sections. Rows are identified by their headers."],
  ["Wklej kolumny: data i godzina, płyny (ml), typ płynu, mocz (ml), ciężar właściwy, UF (ml), typ UF, bilans (ml).", "Paste columns: date and time, fluids (ml), fluid type, urine (ml), specific gravity, UF (ml), UF type, balance (ml)."],
  ["Tryb importu zmieniony. Przygotuj podgląd ponownie.", "Import type changed. Prepare the preview again."],
  ["Dane zmienione — ponownie przygotuj podgląd przed importem.", "Data changed — prepare the preview again before importing."],
  ["Zapisywanie rekordów w Firestore...", "Saving records to Firestore..."],
  ["Drukuj raport (A4)", "Print report (A4)"],
  ["Zmiana (poranna):", "Change (morning):"],
  ["Zmiana (poranna)", "Change (morning)"],
  ["Zmiana masy", "Weight change"],
  ["Masa pacjenta:", "Patient weight:"],
  ["Espresso", "Espresso"],
  ["Waga pacjenta", "Patient weight"],
  ["Pacjent", "Patient"],
  ["Waga / łydka / rano (06:00–08:30) / min. (08:30–10:00)", "Weight / calf / morning pressure (06:00–08:30) / minimum pressure (08:30–10:00)"],
  ["Waga:", "Weight:"],
  ["Rano:", "Morning:"],
  ["Min.:", "Min.:"],
  ["Połącz z bazą pomiarów", "Connect to measurement database"],
  ["Połącz z Firestore", "Connect to Firestore"],
  ["Zalogowano. Wklej dane i przygotuj podgląd.", "Signed in. Paste data and prepare a preview."],
  ["Trwa zapisywanie danych symulacyjnych do Firestore...", "Saving simulated data to Firestore..."],
  ["Usuń symulację", "Delete simulation"],
  ["Drukuj raport (A4)", "Print report (A4)"],
  ["Eksport CSV", "Export CSV"],
  ["Eksport CSV (Wszystko)", "Export CSV (all)"],
  ["Ostatni świeży worek", "Latest fresh bag"],
  ["Ostatnie ciśnienie — kontekst", "Latest blood pressure — context"],
  ["UF z ostatnich 24h", "UF in the last 24 hours"],
  ["Suma z ostatnich 24 godzin", "Total for the last 24 hours"],
  ["Obliczanie statystyk...", "Calculating statistics..."],
  ["Wybierz okres.", "Select a period."],
  ["0 rekordów wczytano", "0 records loaded"],
  ["płyny − mocz − zmierzone UF", "fluid intake − urine output − measured UF"],
  ["Wybierz objętość.", "Select a volume."],
  ["Dodaj oddany mocz", "Add urine output"],
  ["Ciężar właściwy", "Specific gravity"],
  ["Ciężar właściwy: brak.", "Specific gravity: none."],
  ["start 1010, krok 1", "starts at 1010, step 1"],
  ["Zapisz ciężar właściwy", "Save specific gravity"],
  ["Objętość próbek — wybrany dzień", "Sample volume — selected day"],
  ["Objętość pojedyncza i narastająca", "Individual and cumulative volume"],
  ["Suma dobowa", "Daily total"],
  ["Suma dobowa — 7 dni", "Daily totals — 7 days"],
  ["Zapisane porcje płynów", "Saved fluid servings"],
  ["Wpisy z wybranego dnia", "Entries for the selected day"],
  ["Dzisiejsze wpisy", "Today's entries"],
  ["Godzina", "Time"],
  ["Godzina pomiaru", "Measurement time"],
  ["Data i godzina", "Date and time"],
  ["Data pomiaru", "Measurement date"],
  ["Typ zdarzenia", "Event type"],
  ["Masa / wartość", "Weight / value"],
  ["Masa (kg)", "Weight (kg)"],
  ["Masa (g)", "Weight (g)"],
  ["Wartość", "Value"],
  ["ID dokumentu", "Document ID"],
  ["Akcje", "Actions"],
  ["Kolekcja weights", "Collection: weights"],
  ["Rodzaj importu", "Import type"],
  ["Waga pacjenta", "Patient weight"],
  ["Płyny i bilans", "Fluids and balance"],
  ["Ciśnienie krwi", "Blood pressure"],
  ["Dane do wklejenia", "Data to paste"],
  ["Przygotuj podgląd JSON", "Prepare JSON preview"],
  ["Importuj do Firestore", "Import to Firestore"],
  ["Podgląd importu", "Import preview"],
  ["JSON przygotowany do importu", "JSON prepared for import"],
  ["Dodaj wypity płyn", "Add fluid intake"],
  ["Jedno kliknięcie zapisuje porcję z aktualnym czasem.", "One click saves a serving with the current time."],
  ["Wykresy płynów i moczu", "Fluid and urine charts"],
  ["Każdy słupek oznacza zapisany pomiar.", "Each bar represents a saved measurement."],
  ["Siedem kolejnych dni kończących się wybraną datą.", "Seven consecutive days ending on the selected date."],
  ["Płyn", "Fluid"],
  ["Objętość", "Volume"],
  ["Objętość moczu", "Urine volume"],
  ["Suma narastająca", "Cumulative total"],
  ["Nr", "No."],
  ["Decyzja", "Decision"],
  ["Data prośby", "Request date"],
  ["Dodaj istniejące konto", "Add an existing account"],
  ["UID Firebase", "Firebase UID"],
  ["UID", "UID"],
  ["Zezwól", "Grant access"],
  ["Akceptuj", "Approve"],
  ["Odrzuć", "Reject"],
  ["Logowanie administratora", "Administrator sign-in"],
  ["Logowanie do Firebase", "Firebase sign-in"],
  ["Logowanie do Firebase", "Firebase sign-in"],
  ["Dla kont, które nie złożyły prośby, np. konta urządzenia. UID znajdziesz w Firebase Authentication.", "For accounts that have not requested access, such as a device account. Find its UID in Firebase Authentication."],
  ["Wybrane dni", "Selected days"],
  ["Skurczowe (mmHg)", "Systolic (mmHg)"],
  ["Rozkurczowe (mmHg)", "Diastolic (mmHg)"],
  ["Tętno (uderzeń/min)", "Pulse (beats/min)"],
  ["Tętno (/min)", "Pulse (/min)"],
  ["Ciśnienie skurczowe", "Systolic blood pressure"],
  ["Ciśnienie rozkurczowe", "Diastolic blood pressure"],
  ["Widok 3D", "3D view"],
  ["Widok 2D", "2D view"],
  ["Widok z góry 2D", "Top-down 2D view"],
  ["Powierzchnia 3D", "3D surface"],
  ["Wybierz parametr", "Choose a metric"],
  ["Widok 3D pokazuje powierzchnię; widok 2D z góry: X — data, Y — godzina, kolor — wybrana wartość. Między odczytami wartości są interpolowane, a poza ich zakresem utrzymują się na poziomie najbliższego odczytu.", "The 3D view shows a surface; the top-down 2D view uses X for date, Y for time, and color for the selected value. Values are interpolated between readings and held at the nearest reading outside their range."],
  ["Mapa ciśnienia od góry", "Top-down blood pressure map"],
  ["Ciśnienie 3D — doba", "3D blood pressure — daily view"],
  ["Oś Z: dzień pomiaru", "Z-axis: measurement day"],
  ["Oś X: godzina lokalna; oś Y: wybrana wartość pomiaru; oś Z: dzień pomiaru.", "X-axis: local time; Y-axis: selected measurement; Z-axis: measurement day."],
  ["Mapa łączy dni i godziny w jedną powierzchnię; między odczytami interpoluje wartości, a poza ich zakresem utrzymuje najbliższy odczyt.", "The map joins days and hours into one surface; values are interpolated between readings and held at the nearest reading outside their range."],
  ["Dzień pomiaru", "Measurement day"],
  ["Trójwymiarowy wykres ciśnienia", "Three-dimensional blood pressure chart"],
  ["Zważona masa", "Measured weight"],
  ["Wskaźnik drożności odpływu", "Outflow patency indicator"],
  ["Ciśnienie według pory pomiaru", "Blood pressure by measurement time"],
  ["Ciśnienie według godziny pomiaru", "Blood pressure by measurement hour"],
  ["Ciśnienie od 17:00 do 21:00", "Blood pressure from 17:00 to 21:00"],
  ["Ciśnienie skurczowe 17:00–21:00", "Systolic blood pressure 17:00–21:00"],
  ["Ciśnienie skurczowe według pory dnia", "Systolic blood pressure by time of day"],
  ["Podsumowanie pomiarów wieczornych", "Summary of evening measurements"],
  ["Średnie skurczowe", "Average systolic"],
  ["Średnie rozkurczowe", "Average diastolic"],
  ["Średnie tętno", "Average pulse"],
  ["Średnie według przedziału", "Averages by time range"],
  ["Lista pomiarów ciśnienia", "Blood pressure readings"],
  ["Sortowanie: od najnowszego do najstarszego.", "Sorted newest to oldest."],
  ["Przedział godzinowy", "Time of day"],
  ["Wszystkie godziny", "All hours"],
  ["Brak pomiarów dla wybranego przedziału godzinowego.", "No readings for the selected time range."],
  ["Poranne 6–9 (pierwsze)", "Morning 6–9 (first)"],
  ["Po tabletce 9–11", "After medication 9–11"],
  ["11–13", "11–13"],
  ["13–15", "13–15"],
  ["15–18", "15–18"],
  ["18–20", "18–20"],
  ["20–23", "20–23"],
  ["Nocne 23–6", "Night 23–6"],
  ["Grupa dni", "Day group"],
  ["Pora", "Time of day"],
  ["Wartości w przedziałach są średnimi dziennymi; poranny przedział używa pierwszego pomiaru z danego dnia.", "Values in each range are daily averages; the morning range uses the first measurement of each day."],
  ["Każdy dzień jest osobną serią; punkty łączą pomiary z tego samego dnia.", "Each day is a separate series; points connect measurements from the same day."],
  ["Średnie dzienne dla poniedziałku–środy (dni dializy) i czwartku–niedzieli (bez dializy).", "Daily averages for Monday–Wednesday (dialysis days) and Thursday–Sunday (non-dialysis days)."],
  ["Osiem serii odpowiada przedziałom pomiaru; linia przerywana pokazuje trend średniej dobowej.", "Eight series represent measurement time ranges; the dashed line shows the daily-average trend."],
  ["Średnie obejmują wszystkie pomiary z wybranego zakresu, wykonane od 17:00 włącznie do 21:00 wyłącznie.", "Averages include all measurements in the selected range from 17:00 inclusive to 21:00 exclusive."],
  ["Oś X: godzina lokalna (00:00–24:00); oś Y: wybrana wartość pomiaru.", "X-axis: local time (00:00–24:00); Y-axis: selected measurement."],
  ["Linie przerywane pokazują osobny trend dla każdej grupy dni.", "Dashed lines show a separate trend for each day group."],
  ["Linia przerywana pokazuje trend średniej dobowej.", "The dashed line shows the daily-average trend."],
  ["Tygodniowe (ISO)", "Weekly (ISO)"],
  ["Początek okresu", "Period start"],
  ["Koniec okresu", "Period end"],
  ["Edytuj rekord", "Edit record"],
  ["Anuluj", "Cancel"],
  ["Zapisz zmiany", "Save changes"],
  ["Odśwież listę", "Refresh list"],
  ["Wczytaj kolejne rekordy", "Load more records"],
  ["Wczytaj też rekordy bez daty", "Also load records without a date"],
  ["Możesz wczytać także rekordy bez daty.", "You can also load records without a date."],
  ["Możesz pobrać kolejną stronę chronologiczną.", "You can load the next chronological page."],
  ["Pola proste można edytować; pola złożone są tylko do podglądu.", "Simple fields can be edited; complex fields are read-only."],
  ["Zupa", "Soup"],
  ["Szklanka", "Glass"],
  ["Duży kubek", "Large mug"],
  ["Gotowe do zapisu.", "Ready to save."],
  ["Wpisy zapisywane są jako `fluid_balance`. Ta strona zlicza je w dziennym podsumowaniu; pozostałe statystyki nie agregują jeszcze tych wpisów.", "Entries are saved as `fluid_balance`. This page includes them in the daily summary; other statistics do not aggregate these entries yet."],
  ["To orientacyjny bilans zapisanych danych, nie zalecenie ani dawka UF do ustawienia. Zmiana masy i ciśnienie są pokazane oddzielnie jako kontekst; nie są używane do automatycznej korekty UF. Decyzję o terapii podejmuj z personelem prowadzącym.", "This is an indicative balance of recorded data, not a recommendation or UF dose. Weight change and blood pressure are shown separately for context and are not used to automatically adjust UF. Discuss treatment decisions with your care team."],
  ["Wybierz okres między pomiarami lub sesjami do porównania.", "Select a period between measurements or sessions to compare."],
  ["Pomiary według lokalnej daty i godziny zapisu.", "Measurements by local recording date and time."],
  ["Wybierz objętość. Zapis otrzymuje bieżącą godzinę i pojawi się dla dzisiejszej daty.", "Choose a volume. The entry uses the current time and appears under today's date."],
  ["Zapisz ciężar właściwy", "Save specific gravity"],
  ["Zapisano", "Saved"],
  ["Nie udało się", "Could not"],
  ["Błąd logowania:", "Sign-in error:"],
  ["Błąd odczytu z bazy:", "Database read error:"],
  ["Błąd odczytu Firestore:", "Firestore read error:"],
  ["Błąd Firestore:", "Firestore error:"],
  ["Błąd odczytu:", "Read error:"],
  ["Nie udało się odczytać pomiarów.", "Could not read measurements."],
  ["Nie udało się odczytać danych.", "Could not read data."],
  ["Nie udało się wysłać linku weryfikacyjnego:", "Could not send verification link:"],
  ["Nie udało się utworzyć konta:", "Could not create account:"],
  ["Nie udało się odświeżyć statusu konta:", "Could not refresh account status:"],
  ["Nie udało się sprawdzić akceptacji konta:", "Could not check account approval:"],
  ["Nie udało się wysłać prośby o dostęp:", "Could not send access request:"],
  ["Nie udało się wysłać wiadomości:", "Could not send email:"],
  ["Konto utworzono, ale wysłanie wiadomości weryfikacyjnej nie powiodło się:", "Account created, but the verification email could not be sent:"],
  ["Konto", "Account"],
  ["Zezwolono na dostęp dla", "Granted access to"],
  ["Zaktualizowano dostęp dla", "Updated access for"],
  ["Zaimportowano", "Imported"],
  ["Zapisano zmiany w rekordzie", "Saved changes to record"],
  ["Liczba", "Number of"],
  ["oczekujących próśb", "pending requests"],
  ["Nie udało się zmienić dostępu:", "Could not update access:"],
  ["Nie udało się dodać konta:", "Could not add account:"],
  ["Błąd odczytu próśb:", "Error reading requests:"],
  ["Zaimportowano", "Imported"],
  ["Importuj", "Import"],
  ["Zapisano zmiany", "Changes saved"],
  ["Usunięto rekord", "Deleted record"],
  ["Konto", "Account"],
  ["Wczytano", "Loaded"],
  ["Ładowanie", "Loading"],
  ["Wszystkie pomiary", "All measurements"],
  ["Pomiary", "Measurements"],
  ["rekordów", "records"],
  ["rekord", "record"],
  ["pomiarów", "measurements"],
  ["pomiary", "measurements"],
  ["pomiar", "measurement"],
  ["wpisów", "entries"],
  ["wpisy", "entries"],
  ["wpis", "entry"],
  ["drenaży", "drains"],
  ["drenaże", "drains"],
  ["drenaż", "drain"],
  ["próśb", "requests"],
  ["prośby", "requests"],
  ["wybranego", "selected"],
  ["wybranej", "selected"],
  ["wybrany", "selected"],
  ["ostatnich", "last"],
  ["oczekujących próśb", "pending requests"],
  ["moczu", "urine"],
  ["mocz", "urine"],
  ["płynów", "fluids"],
  ["płyny", "fluids"],
  ["płyn", "fluid"],
  ["ciśnienia", "blood pressure"],
  ["ciśnienie", "blood pressure"],
  ["wagi", "weight"],
  ["masy", "weight"],
  ["waga", "weight"],
  ["brak", "none"],
  ["Brak", "No"],
  ["Suma:", "Total:"],
  ["Ostatnie", "Last"],
  ["średnia", "average"],
  ["Średnia", "Average"],
  ["mocz", "urine"],
  ["Mocz", "Urine"],
  ["płyny", "fluids"],
  ["Płyny", "Fluids"],
  ["ciśnienie", "blood pressure"],
  ["Ciśnienie", "Blood pressure"],
  ["waga", "weight"],
  ["Waga", "Weight"]
];

const ATTRIBUTE_NAMES = ["aria-label", "placeholder", "title", "alt", "value"];
const originalText = new WeakMap();
const originalAttributes = new WeakMap();
const originalChartCallbacks = new WeakMap();
let activeLanguage = "pl";

function makeReplacer(pairs) {
  const map = new Map(pairs);
  const alternatives = [...map.keys()]
    .sort((a, b) => b.length - a.length)
    .map(value => `(?<![\\p{L}\\p{N}_])${value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}\\p{N}_])`);
  const matcher = new RegExp(alternatives.join("|"), "gu");
  return value => value.replace(matcher, match => map.get(match));
}

const normalizeAliases = makeReplacer(NORMALIZE_PAIRS);
const normalizeEnglish = makeReplacer(ENGLISH_TO_POLISH);
const translateToEnglish = makeReplacer(POLISH_TO_ENGLISH);
const englishToPolish = makeReplacer(POLISH_TO_ENGLISH.map(([polish, english]) => [english, polish]));
const exactNormalization = new Map(EXACT_NORMALIZE_PAIRS);

function canonicalize(value) {
  const exact = exactNormalization.get(value) ?? value;
  return normalizeEnglish(englishToPolish(normalizeAliases(exact)));
}

function localize(value, language = activeLanguage) {
  const normalized = canonicalize(String(value));
  if (language !== "en") return normalized;
  return translateDynamic(translateToEnglish(normalized));
}

function translateDynamic(value) {
  return value
    .replace(/\bw (\d+) partiach\b/gu, "in $1 batches")
    .replace(/\bw (\d+) dniach\b/gu, "over $1 days")
    .replace(/\bw (\d+) tygodniach\b/gu, "over $1 weeks")
    .replace(/\bw (\d+) pomiarach\b/gu, "across $1 measurements");
}

function shouldSkipTextNode(node) {
  return node.parentElement?.closest("script, style, noscript, textarea, pre, code") !== null;
}

function translateTextNode(node) {
  if (shouldSkipTextNode(node)) return;
  const value = node.nodeValue ?? "";
  let source = originalText.get(node);
  if (source === undefined || value !== localize(source)) {
    source = canonicalize(value);
    originalText.set(node, source);
  }
  const translated = localize(source);
  if (translated !== value) node.nodeValue = translated;
}

function translateAttribute(element, name) {
  const value = element.getAttribute(name);
  if (value === null) return;
  let values = originalAttributes.get(element);
  if (!values) {
    values = new Map();
    originalAttributes.set(element, values);
  }
  let source = values.get(name);
  if (source === undefined || value !== localize(source)) {
    source = canonicalize(value);
    values.set(name, source);
  }
  const translated = localize(source);
  if (translated !== value) element.setAttribute(name, translated);
}

function translateElement(element) {
  for (const name of ATTRIBUTE_NAMES) translateAttribute(element, name);
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  let node;
  while ((node = walker.nextNode())) translateTextNode(node);
}

function translateChartText(value) {
  if (typeof value === "string") return localize(value);
  if (Array.isArray(value)) return value.map(translateChartText);
  return value;
}

function translateCharts() {
  const charts = window.Chart?.instances;
  if (!charts) return;
  for (const chart of Object.values(charts)) {
    let changed = false;
    if (Array.isArray(chart.data?.labels)) {
      const labels = chart.data.labels.map(translateChartText);
      if (labels.some((label, index) => label !== chart.data.labels[index])) {
        chart.data.labels = labels;
        changed = true;
      }
    }
    for (const dataset of chart.data?.datasets ?? []) {
      if (typeof dataset.label === "string") {
        const label = translateChartText(dataset.label);
        if (label !== dataset.label) {
          dataset.label = label;
          changed = true;
        }
      }
    }
    const options = chart.options ?? {};
    for (const title of [options.plugins?.title, options.scales?.x?.title, options.scales?.y?.title]) {
      if (title && title.text !== undefined) {
        const text = translateChartText(title.text);
        if (JSON.stringify(text) !== JSON.stringify(title.text)) {
          title.text = text;
          changed = true;
        }
      }
    }
    const callbacks = options.plugins?.tooltip?.callbacks;
    if (callbacks) {
      for (const [key, callback] of Object.entries(callbacks)) {
        if (typeof callback !== "function" || callback.i18nWrapped) continue;
        const source = originalChartCallbacks.get(callback) ?? callback;
        const wrapper = function (...args) {
          return translateChartText(source.apply(this, args));
        };
        wrapper.i18nWrapped = true;
        originalChartCallbacks.set(wrapper, source);
        callbacks[key] = wrapper;
      }
    }
    if (changed) chart.update("none");
  }
}

function setLanguage(language) {
  activeLanguage = language === "en" ? "en" : "pl";
  localStorage.setItem(LANGUAGE_KEY, activeLanguage);
  document.documentElement.lang = activeLanguage;
  document.querySelectorAll("[data-language-selector]").forEach(select => {
    select.value = activeLanguage;
  });
  translateElement(document.documentElement);
  translateCharts();
}

window.healthTrackerI18n = {
  get language() {
    return activeLanguage;
  },
  get locale() {
    return activeLanguage === "en" ? "en-US" : "pl-PL";
  },
  translate(value) {
    return localize(value);
  }
};

function addLanguageSelector() {
  const navigation = document.querySelector('nav[aria-label]');
  if (!navigation) throw new Error("Cannot find navigation for language selector.");
  const select = document.createElement("select");
  select.dataset.languageSelector = "true";
  select.setAttribute("aria-label", "Język interfejsu");
  select.className = "ml-1 rounded-md border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-slate-200";
  select.innerHTML = '<option value="pl">PL</option><option value="en">ENG</option>';
  select.addEventListener("change", () => setLanguage(select.value));
  navigation.append(select);
}

const savedLanguage = localStorage.getItem(LANGUAGE_KEY);
activeLanguage = savedLanguage === "en" ? "en" : "pl";
addLanguageSelector();
document.documentElement.lang = activeLanguage;
translateElement(document.documentElement);

const observer = new MutationObserver(records => {
  for (const record of records) {
    if (record.type === "characterData") translateTextNode(record.target);
    if (record.type === "attributes" && ATTRIBUTE_NAMES.includes(record.attributeName)) {
      translateAttribute(record.target, record.attributeName);
    }
    for (const node of record.addedNodes ?? []) {
      if (node.nodeType === Node.TEXT_NODE) translateTextNode(node);
      else if (node.nodeType === Node.ELEMENT_NODE) translateElement(node);
    }
  }
  translateCharts();
});
observer.observe(document.body, {
  subtree: true,
  childList: true,
  characterData: true,
  attributes: true,
  attributeFilter: [...ATTRIBUTE_NAMES, "width", "height", "style"]
});
