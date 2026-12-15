# Hospital Management System

Applicazione web full stack per la gestione operativa di una struttura ospedaliera: pazienti, medici, reparti, letti, ricoveri, visite, esami clinici e report.

Il progetto include un frontend React, un'API REST Express e uno schema MySQL/MariaDB versionato tramite migration SQL. L'accesso è protetto da JWT e differenziato in base al ruolo dell'utente.

> Il software è pensato per sviluppo, studio e dimostrazione. Non è pronto, senza ulteriori verifiche tecniche e normative, per trattare dati sanitari reali.

## Indice

- [Funzionalità principali](#funzionalità-principali)
- [Architettura e tecnologie](#architettura-e-tecnologie)
- [Requisiti](#requisiti)
- [Avvio rapido](#avvio-rapido)
- [Database e migration](#database-e-migration)
- [Account dimostrativi](#account-dimostrativi)
- [Ruoli e accessi](#ruoli-e-accessi)
- [Regole applicative importanti](#regole-applicative-importanti)
- [Comandi disponibili](#comandi-disponibili)
- [API principali](#api-principali)
- [Struttura del progetto](#struttura-del-progetto)
- [Risoluzione dei problemi](#risoluzione-dei-problemi)
- [Indicazioni per la produzione](#indicazioni-per-la-produzione)

## Funzionalità principali

- Anagrafica dei pazienti, ricerca per codice fiscale e cancellazione logica.
- Anamnesi strutturata con condizioni, allergie, procedure e note cliniche.
- Gestione dei medici, delle specializzazioni e dello stato attivo/inattivo.
- Gestione di reparti, primari, capienza autorizzata e assegnazioni del personale.
- Inventario dei letti con stati disponibile, occupato e in manutenzione.
- Ricovero con assegnazione automatica del letto, trasferimento e dimissione.
- Pianificazione delle visite e registrazione dell'esito.
- Catalogo degli esami, prescrizione, refertazione e storico.
- Dashboard e report aggregati su occupazione, ricoveri, esami, pazienti e medici.
- Interfaccia e autorizzazioni differenziate per ruolo.

## Architettura e tecnologie

| Livello | Tecnologie |
| --- | --- |
| Frontend | React 18, TypeScript, React Router, Axios |
| Backend | Node.js, Express, TypeScript |
| Database | MySQL o MariaDB tramite `mysql2` |
| Autenticazione | JWT HS256, access token e refresh token |
| Password | bcrypt |
| Validazione | Joi |
| Test | Jest, ts-jest, React Scripts |
| Logging | Winston con transaction ID per richiesta |

Il frontend comunica con l'API tramite JSON. Axios aggiunge automaticamente l'access token presente nel `localStorage` all'header:

```http
Authorization: Bearer <access-token>
```

## Requisiti

- Node.js 18 o superiore; Node.js 20 è consigliato.
- npm.
- MySQL 8 oppure MariaDB 10.4 o superiore.
- Su Windows è possibile usare XAMPP e phpMyAdmin.

Configurazione locale predefinita:

| Servizio | Indirizzo |
| --- | --- |
| Frontend | `http://localhost:3001` |
| Backend | `http://localhost:3000` |
| Health check | `http://localhost:3000/api/health` |
| Database | `127.0.0.1:3306` |
| phpMyAdmin con XAMPP | `http://localhost/phpmyadmin` |

## Avvio rapido

### 1. Crea il database

Avvia MySQL/MariaDB e crea un database vuoto:

```sql
CREATE DATABASE hospital_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;
```

Le migration creano le tabelle, ma il database `hospital_db` deve esistere prima dell'esecuzione.

### 2. Configura le variabili d'ambiente

Da PowerShell, nella cartella principale del progetto:

```powershell
Copy-Item backend\.env.example backend\.env
Copy-Item frontend\.env.example frontend\.env
```

Configurazione minima consigliata per `backend/.env`:

```env
NODE_ENV=development
PORT=3000
HOST=0.0.0.0

DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=root
DB_PASSWORD=
DB_NAME=hospital_db
DB_CONNECTION_LIMIT=10
DB_WAIT_FOR_CONNECTIONS=true
DB_QUEUE_LIMIT=0
DB_ENABLE_KEEP_ALIVE=true

JWT_SECRET=sostituisci_con_una_chiave_lunga_e_casuale
JWT_REFRESH_SECRET=sostituisci_con_un_altra_chiave_lunga_e_casuale
JWT_EXPIRATION=15m
JWT_REFRESH_EXPIRATION=7d

BCRYPT_ROUNDS=10
CORS_ORIGIN=http://localhost:3001
LOG_LEVEL=debug
LOG_FILE=logs/hospital.log
```

Configurazione di `frontend/.env`:

```env
PORT=3001
REACT_APP_API_URL=http://localhost:3000
REACT_APP_DEBUG=false
```

`REACT_APP_API_URL` non deve terminare con `/api`: i servizi frontend aggiungono già il prefisso agli endpoint.

Non pubblicare i file `.env`, le password del database o le chiavi JWT. Dopo ogni modifica a un file `.env`, riavvia il processo interessato.

### 3. Installa le dipendenze

Il backend e il frontend hanno dipendenze e lockfile separati:

```powershell
cd backend
npm ci

cd ..\frontend
npm ci
```

### 4. Applica le migration

```powershell
cd ..\backend
npm run migrate
```

Per aggiungere anche gli account e i dati dimostrativi, imposta prima nel file `backend/.env`:

```env
SEED_DEMO_DATA=true
```

Poi esegui `npm run migrate`. Senza questa variabile, il comando aggiorna solamente lo schema.

### 5. Avvia l'applicazione

Apri due terminali.

Backend:

```powershell
cd backend
npm run dev
```

Frontend:

```powershell
cd frontend
npm start
```

Apri `http://localhost:3001` e verifica l'API su `http://localhost:3000/api/health`. Una risposta corretta ha questa forma:

```json
{
  "status": "ok",
  "timestamp": "2026-09-07T10:00:00.000Z",
  "environment": "development"
}
```

## Database e migration

La fonte ufficiale dello schema è la cartella `backend/src/migrations`. Il runner:

1. crea la tabella `schema_migrations`;
2. applica in ordine i file numerati non ancora registrati;
3. salva nome, checksum e data di applicazione;
4. interrompe l'esecuzione se una migration già applicata è stata modificata.

Non modificare una migration già eseguita. Ogni variazione allo schema deve essere introdotta da un nuovo file SQL con numero progressivo.

Le migration più recenti includono:

- `031_track_doctor_deactivation.sql`: memorizza la data di disattivazione del medico;
- `032_allow_text_exam_reference_limits.sql`: consente riferimenti minimi e massimi alfanumerici;
- `033_limit_doctor_to_one_ward.sql`: limita ogni medico a un solo reparto.

### Dump SQL presente nel repository

Il file `hospital_db.sql` è uno snapshot storico generato il 15 luglio 2026. Non rappresenta lo schema corrente e non contiene le modifiche più recenti, incluse le migration `031–033`.

Per una nuova installazione usa un database vuoto e `npm run migrate`. Conserva il dump soltanto per consultazione o recupero di dati legacy, dopo aver effettuato un backup e pianificato l'allineamento dello schema.

## Account dimostrativi

Questi account vengono creati solo quando `SEED_DEMO_DATA=true`:

| Ruolo | Email | Password |
| --- | --- | --- |
| Amministratore | `admin@hospital.com` | `admin123` |
| Direttore sanitario | `director@hospital.com` | `director123` |
| Primario | `head.doctor@hospital.com` | `doctor123` |
| Medico | `doctor@hospital.com` | `password123` |
| Infermiere | `nurse@hospital.com` | `nurse123` |
| Receptionist | `receptionist@hospital.com` | `receptionist123` |

Sono credenziali esclusivamente dimostrative. Non abilitarle o riutilizzarle in un ambiente reale.

Il seed aggiunge inoltre specializzazioni, reparti, letti, medici, pazienti, tipi di esame e alcuni eventi clinici di esempio. Le operazioni principali usano inserimenti idempotenti per evitare duplicazioni durante esecuzioni successive.

## Ruoli e accessi

| Ruolo | Moduli mostrati nell'interfaccia |
| --- | --- |
| Amministratore | Tutti i moduli |
| Direttore sanitario | Medici, reparti, esami e report |
| Primario | Pazienti, medici, reparti, ricoveri, visite, esami e report |
| Medico | Pazienti, ricoveri, visite ed esami |
| Infermiere | Pazienti, ricoveri, visite ed esami |
| Receptionist | Pazienti, visite ed esami |

Tutti i ruoli possono accedere alla modifica della propria password. La visibilità del frontend non sostituisce l'autorizzazione: le operazioni sensibili sono controllate anche dalle route backend tramite RBAC.

La registrazione pubblica permette i ruoli non amministrativi previsti dal validatore. La creazione di un account amministratore avviene tramite l'endpoint protetto `POST /api/auth/register`.

### Medici disattivati

Un medico o primario disattivato può ancora autenticarsi, ma visualizza il messaggio **“La tua posizione è stata disattivata”** e opera in modalità limitata.

Può:

- consultare solamente i pazienti assegnati prima della disattivazione;
- visualizzare i propri ricoveri, visite ed esami precedenti alla disattivazione;
- completare i task già assegnati: dimissione, esito visita e referto esame;
- usare logout e modifica password.

Non può creare nuove attività cliniche, consultare altri pazienti o accedere ai moduli amministrativi.

## Regole applicative importanti

### Medici e reparti

- Ogni medico può essere assegnato a un solo reparto.
- Nel form di ricovero, selezionando un medico già assegnato viene preselezionato automaticamente il suo reparto.
- Un medico inattivo non può essere assegnato a un reparto o promosso a primario.
- Il primario deve essere già assegnato al reparto.
- Il numero massimo di medici di un reparto, primario compreso, è `ceil(capienza / 5)`.
- Prima di rimuovere un primario dal reparto occorre nominarne un altro.

### Pazienti e ricoveri

- Codice fiscale ed eventuale email del paziente devono essere univoci.
- Un paziente deceduto non può ricevere nuove attività cliniche.
- Un paziente non può avere più ricoveri attivi contemporaneamente.
- Un nuovo ricovero assegna automaticamente un letto disponibile.
- Un letto occupato non può essere impostato manualmente come disponibile o in manutenzione.
- La dimissione non può essere futura né precedente al ricovero o all'assegnazione del letto.
- Un trasferimento ordinario richiede un letto disponibile nella destinazione.
- Primario e amministratore possono forzare un trasferimento senza letto, fornendo una motivazione; l'eccezione viene tracciata.

### Visite ed esami

- L'esito di una visita non può essere registrato prima dell'orario previsto.
- I riferimenti minimo e massimo degli esami accettano numeri o testo, per esempio `4`, `< 5`, `negativo` o `non rilevabile`.
- Se i riferimenti sono definiti nel tipo di esame, il referto li eredita e non può sovrascriverli.
- Se uno dei riferimenti non è presente nel catalogo, può essere inserito durante la refertazione.
- Il controllo `minimo ≤ massimo` viene applicato quando entrambi i riferimenti sono valori numerici.

## Comandi disponibili

### Backend

Eseguire dalla cartella `backend`:

```powershell
npm run dev        # avvio in sviluppo con riavvio automatico
npm run migrate    # applicazione delle migration ed eventuale seed demo
npm run typecheck  # verifica TypeScript senza generare file
npm run build      # compilazione in backend/dist
npm start          # avvio della versione compilata
npm test           # test Jest, quando sono presenti suite backend
npm run test:watch # test Jest in modalità watch
npm run lint       # analisi ESLint dei file TypeScript
```

Il runner Jest del backend è configurato, ma al momento non sono presenti file `*.test.ts` o `*.spec.ts` in `backend`. Il comando diventerà parte della verifica obbligatoria non appena verranno aggiunte suite backend.

### Frontend

Eseguire dalla cartella `frontend`:

```powershell
npm start                    # server di sviluppo
npm run build                # build ottimizzata in frontend/build
npm test -- --watchAll=false # test non interattivi
```

Verifica minima consigliata prima di consegnare una modifica:

```powershell
cd backend
npm run typecheck
npm run build

cd ..\frontend
npm run build
npm test -- --watchAll=false
```

## API principali

Tutte le risorse applicative usano il prefisso `/api`. Salvo le eccezioni indicate, è richiesto un access token valido.

| Area | Metodo e percorso | Descrizione |
| --- | --- | --- |
| Sistema | `GET /api/health` | Stato dell'API, pubblico |
| Autenticazione | `POST /api/auth/login` | Accesso, pubblico |
| Autenticazione | `POST /api/auth/signup` | Registrazione, pubblico |
| Autenticazione | `POST /api/auth/refresh` | Rinnovo access token, pubblico |
| Autenticazione | `GET /api/auth/me` | Utente corrente |
| Autenticazione | `POST /api/auth/change-password` | Cambio password |
| Pazienti | `/api/patients` | Elenco, creazione e aggiornamento |
| Pazienti | `GET /api/patients/:id/history` | Storico clinico aggregato |
| Anamnesi | `/api/patients/:id/anamnesis` | Lettura e aggiornamento anamnesi |
| Medici | `/api/doctors` | Anagrafica e stato dei medici |
| Medici | `GET /api/doctors/:id/wards` | Reparto assegnato al medico |
| Specializzazioni | `GET /api/specializations` | Catalogo pubblico |
| Reparti | `/api/wards` | Reparti e capienza |
| Reparti | `/api/wards/:id/doctors` | Medici assegnati |
| Reparti | `PUT /api/wards/:id/head-doctor` | Nomina del primario |
| Letti | `/api/beds` | Creazione e gestione dei letti |
| Letti | `GET /api/beds/ward/:wardId` | Letti del reparto |
| Ricoveri | `/api/admissions` | Creazione ed elenco ricoveri |
| Ricoveri | `PUT /api/admissions/:id/discharge` | Dimissione |
| Ricoveri | `PUT /api/admissions/:id/transfer` | Trasferimento |
| Visite | `/api/visits` | Pianificazione, elenco ed esiti |
| Visite | `GET /api/visits/doctors/:id/available-slots` | Slot disponibili |
| Esami | `/api/exam-types` | Catalogo dei tipi di esame |
| Esami | `/api/exam-requests` | Prescrizioni pendenti |
| Esami | `PUT /api/exam-requests/:id/result` | Refertazione |
| Esami | `GET /api/patients/:id/exams` | Storico esami del paziente |
| Report | `/api/reports/*` | Indicatori e dashboard |

Le risposte riuscite seguono normalmente questa struttura:

```json
{
  "success": true,
  "data": {}
}
```

Gli errori applicativi includono un codice e un messaggio utilizzabile dal frontend:

```json
{
  "error": "VALIDATION_ERROR",
  "message": "Descrizione dell'errore"
}
```

## Struttura del progetto

```text
hospital-management/
├── backend/
│   ├── src/
│   │   ├── config/          configurazione applicativa e database
│   │   ├── controllers/     adattamento HTTP
│   │   ├── middleware/      autenticazione, RBAC, validazione ed errori
│   │   ├── migrations/      schema SQL versionato e migration runner
│   │   ├── models/          query e mapping dei dati
│   │   ├── routes/          endpoint Express
│   │   ├── services/        regole e flussi applicativi
│   │   ├── types/           tipi condivisi del backend
│   │   ├── validators/      schemi Joi
│   │   └── server.ts        entry point
│   ├── tests/
│   ├── .env.example
│   └── package.json
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── components/      componenti riutilizzabili
│   │   ├── config/          matrice dei moduli per ruolo
│   │   ├── context/         sessione e autenticazione
│   │   ├── hooks/           logica React condivisa
│   │   ├── pages/           schermate applicative
│   │   ├── services/        client API e mapping delle risposte
│   │   ├── App.tsx          routing
│   │   └── theme.css        tema globale
│   ├── .env.example
│   └── package.json
├── database/                SQL di supporto e viste
├── scripts/                 utility SQL e manutenzione
├── hospital_db (5).sql      snapshot legacy, non schema corrente
└── README.md
```

Il `package.json` nella cartella principale contiene soltanto dipendenze di test generiche. Per sviluppare e avviare l'applicazione usa i package separati di `backend` e `frontend`.

## Risoluzione dei problemi

### `connect ECONNREFUSED 127.0.0.1:3306`

Il backend non raggiunge il database:

1. verifica che MySQL sia avviato;
2. controlla la porta mostrata da XAMPP o dal servizio MariaDB;
3. confrontala con `DB_PORT`;
4. usa `DB_HOST=127.0.0.1`;
5. riavvia il backend dopo la modifica di `.env`.

Se sul computer sono installati più server MySQL/MariaDB, accertati che utente, password e porta appartengano alla stessa istanza.

### `Unknown database 'hospital_db'`

Il runner non crea il database. Esegui il comando SQL indicato in [Crea il database](#1-crea-il-database), quindi rilancia `npm run migrate`.

### Errore di checksum delle migration

Una migration già registrata in `schema_migrations` è stata modificata. Ripristina il file originale e crea una nuova migration numerata per la modifica desiderata. Non aggiornare manualmente il checksum.

### Il frontend non comunica con il backend

Verifica che:

- `http://localhost:3000/api/health` risponda;
- `REACT_APP_API_URL=http://localhost:3000`;
- `CORS_ORIGIN=http://localhost:3001`;
- frontend e backend siano stati riavviati dopo le modifiche agli `.env`;
- il browser non stia usando un access token scaduto.

### La porta `3000` è occupata

Cambia `PORT` nel backend e aggiorna `REACT_APP_API_URL` con la stessa porta. Se cambi la porta del frontend, aggiorna anche `CORS_ORIGIN`.

### `401 Unauthorized`

L'access token è assente, scaduto o non valido. Effettua nuovamente il login. Se l'errore si presenta subito, verifica che `JWT_SECRET` non cambi tra l'emissione e la verifica del token.

### `403 Forbidden`

L'utente è autenticato ma non autorizzato all'operazione. Controlla il ruolo richiesto dalla route. Per un medico disattivato, una risposta con codice `POSITION_DISABLED` è il comportamento previsto fuori dal perimetro storico consentito.

### Nessun letto disponibile

Controlla dalla pagina **Reparti** che esista almeno un letto disponibile. I letti occupati o in manutenzione non possono essere assegnati.

### Un medico non appare nell'assegnazione al reparto

Il medico deve essere attivo e privo di un'altra assegnazione. Ogni medico può appartenere a un solo reparto; rimuovi prima l'assegnazione esistente, purché non sia il primario corrente.

### Il reparto del medico non compare nel nuovo ricovero

Verifica che il medico sia assegnato al reparto nella pagina **Reparti**. Se l'assegnazione esiste, il form di ricovero la seleziona automaticamente.

## Indicazioni per la produzione

Prima di utilizzare il progetto in un ambiente reale è necessario almeno:

- disabilitare o proteggere la registrazione pubblica e il seed demo;
- sostituire tutte le credenziali dimostrative;
- usare chiavi JWT casuali, robuste e gestite tramite secret manager;
- servire frontend e backend esclusivamente tramite HTTPS;
- limitare CORS alle origini necessarie;
- applicare rate limiting, protezioni HTTP e una politica sicura per i token;
- definire autorizzazioni granulari coerenti con l'organizzazione;
- proteggere log, backup e dati a riposo;
- predisporre backup verificati e procedure di disaster recovery;
- implementare audit, conservazione e cancellazione conformi alla normativa applicabile;
- eseguire test automatici, revisione di sicurezza e verifica privacy prima del rilascio.

---

Ultimo aggiornamento: 7 settembre 2026.
