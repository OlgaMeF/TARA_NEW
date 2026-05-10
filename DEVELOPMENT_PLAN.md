Phase 1: Projekt-Setup & Infrastruktur (Fundament)
Ziel: Das Grundgerüst der Applikation und die Datenbankverbindung stehen.

- [x] Next.js Initialisierung: npx create-next-app@latest (TypeScript, Tailwind, App Router).

- [x] Abhängigkeiten installieren: better-sqlite3, next-auth, lucide-react, xlsx, pdfmake, @tanstack/react-table.

- [x] Datenbank-Setup: Erstellung von lib/db.ts. Implementierung der Initialisierungsfunktion, die beim ersten Start automatisch die benötigten SQLite-Tabellen (users, projects, assets, threats, asset_property_impacts, attack_paths) anlegt.

Phase 2: Authentifizierung & Basis-Layout
Ziel: Das System ist geschützt und besitzt eine funktionierende Navigation.

- [x] API: Setup von NextAuth (app/api/auth/[...nextauth]/route.ts) mit einem Credentials-Provider (E-Mail/Passwort) gegen die users Tabelle.

- [x] UI: Erstellung der Login-Seite (/login).

- [x] Layout: Bau der globalen Navigation (components/AppNav.tsx) und Integration eines Session-Checks, der unautorisierte Nutzer zum Login umleitet.

Phase 3: Schritt 1 – Projektmanagement (Dashboard)
Ziel: Nutzer können TARA-Projekte anlegen und auswählen.

- [x] API: Erstellung der REST-Routen (/api/projects) für GET, POST und DELETE.

- [x] UI: Bau des Dashboards (app/page.tsx), das alle Projekte auflistet.

- [x] UI: Modal/Formular zum Anlegen eines neuen Projekts (Eingabe von Name, Item Boundary, Operational Environment).

Phase 4: Wizard-Grundgerüst & Schritt 2 – Assets
Ziel: Der Stepper funktioniert und Systemkomponenten können erfasst werden.

- [x] UI-State: Erstellung der Stepper-Navigation (app/tara/page.tsx), die die Projekt-ID aus der URL liest und zwischen Schritt 1 bis 6 umschaltet.

- [x] API: Endpunkte für Assets (/api/assets).

- [x] UI: Bau der AssetTable.tsx. Wichtig: Einbau der clientseitigen Validierung (Wenn "Cybersecurity-Relevant" = No, ist das Textfeld "Justification" ein Pflichtfeld).

Phase 5: Schritt 3 – Threat Identification & Impact
Ziel: Bedrohungen werden nach STRIDE identifiziert und der Schaden (SFOP) wird bewertet.

- [x] API: Endpunkte für threats und asset_property_impacts.

- [x] UI: Formular zur Zuweisung von STRIDE-Bedrohungen zu den zuvor angelegten Assets.

- [x] UI: Dropdowns für die Impact-Bewertung (Safety, Financial, Operational, Privacy) pro Asset von S0 bis S3.

Phase 6: Schritt 4 – Attack Path Analysis (Annex G)
Ziel: Modellierung der Angriffspfade und Erfassung der ISO-Parameter.

- [x] API: GET/POST `/api/attack-path`, DELETE `/api/attack-path/[id]` zur Speicherung der ISO-Parameter (ohne Risk Treatment).

- [x] UI: Slider-Komponente (`AttackSliders`) für die 5 Feasibility-Parameter (Elapsed Time, Expertise, Knowledge of Item, Window of Opportunity, Equipment).

- [x] Logik: `lib/risk.ts` – Summe der fünf Parameter (0–25) und Feasibility-Rating (High, Medium, Low, Very Low).

Phase 7: Schritt 5 – Risk Assessment & Treatment
Ziel: Matrix-Berechnung und Risikobehandlungsentscheidungen.

- [x] Logik: Auslesen des maximalen Impact-Wertes (aus Schritt 3) und Kreuzen mit dem Feasibility-Rating (aus Schritt 4) anhand der ISO-Matrix in lib/risk.ts, um den "Risk Value" (1-5) und "CAL" zu berechnen.

- [x] UI: Visualisierung der farbigen Risikomatrix (Heatmap).

- [x] UI/API: Dropdown für das Risk Treatment (Reduce, Retain, Avoid, Share); PUT `/api/attack-path/[id]` mit Validierung.

- [x] Validierung: Zwingende Eingabefelder einbauen (Wenn Reduce -> Cybersecurity Goal Pflicht; Wenn Retain -> Cybersecurity Claim Pflicht).

Phase 8: Schritt 6 – Export & Audit-Report
Ziel: Nachvollziehbare Dokumentation generieren (Clause 15).

- [x] Daten-Aggregation: Erstellung der lib/taraReportData.ts, die alle SQL-Tabellen per JOIN zu einer flachen Struktur (Traceability-Liste) zusammenführt.

- [x] Excel-Export: Endpunkt /api/export/excel mit SheetJS erstellen.

- [x] PDF-Export: Endpunkt /api/export/pdf mit pdfmake erstellen (inklusive separater Tabellen für Goals und Claims als Handover-Dokumente).

ES muss in weiteren noch hinzugefügt automatische vorschlag von damage scenario und vorgelegte bibliotek mit auswahl von scenarios

CYbercecurity goal oder clain soll teilweise authomatoach generiert werden