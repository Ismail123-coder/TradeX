# ◆ TradeX

**AI-powered paper trading and stock market forecasting platform for Indian equities.**

*Powered by TradeX Intelligence (TXI) — Intelligent Forecasts. Informed Decisions.*

TradeX is a full-stack educational platform that combines a simulated trading environment, market data, portfolio management, and machine-learning forecasts. Users can practise trading with ₹10,00,000 in virtual funds without depositing real money.

> **Project status:** Local application features are reported working. The project has not yet been confirmed production-ready. Deployment, full security review, and remaining production checks are deferred.

## Features

- **Authentication:** account registration, login, email OTP verification, session-based access, and password recovery interfaces.
- **Dashboard:** market overview, portfolio summary, and AI forecast preview.
- **Markets:** supported Indian stocks, search, filters, stock details, and candlestick charts.
- **Watchlist:** save and monitor selected stocks.
- **Paper trading:** simulated buy/sell orders, virtual balance, order history, holdings, positions, funds, and transaction records.
- **Portfolio analysis:** invested value, current value, profit/loss, and returns.
- **TradeX Intelligence:** one- and five-trading-day forecasts, estimated prices, predicted returns, market direction, and upward-movement probability when available.
- **Forecast evaluation:** saved predictions, historical outcomes, direction accuracy, return errors, and prediction history.

## Technology stack

| Layer | Technologies |
| --- | --- |
| Frontend | React.js (Create React App), JavaScript, Bootstrap, CSS, React Router, Axios, Font Awesome, Lightweight Charts |
| Backend | Node.js, Express.js, REST APIs |
| Database | MongoDB Atlas, Mongoose |
| Authentication | bcryptjs, express-session, connect-mongo, Nodemailer (email OTP) |
| Security middleware | Helmet, CORS, express-rate-limit |
| Market data | Yahoo Finance, yahoo-finance2, yfinance |
| AI/ML | Python, FastAPI, pandas, NumPy, scikit-learn, joblib |
| Version control | Git and GitHub |

## System architecture

```mermaid
flowchart TD
    U[User] --> F[React frontend]
    F -->|REST API and session cookie| B[Node.js / Express backend]
    B --> D[(MongoDB Atlas)]
    B --> Y[Yahoo Finance market data]
    B --> E[Email SMTP service]
    B -->|Forecast and evaluation requests| M[Python / FastAPI ML service]
    M --> H[Historical market data]
    M --> A[Trained ML artifacts]
```

The Express backend owns authentication, paper-trading business logic, and database operations. The Python service handles feature preparation, inference, and historical data used for forecast evaluation. MongoDB stores application records, sessions, and forecast history. The browser communicates with the backend rather than directly accessing the ML service or database.

## Project structure

Main directories (selected paths; not an exhaustive file inventory):

```text
TradeX/
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── components/
│   │   ├── config/
│   │   │   └── aiBranding.js
│   │   ├── hooks/
│   │   ├── pages/
│   │   │   ├── dashboard/
│   │   │   ├── market/
│   │   │   ├── holdings/
│   │   │   ├── orders/
│   │   │   ├── funds/
│   │   │   └── predictions/
│   │   └── services/
│   └── package.json
├── backend/
│   ├── config/
│   ├── controllers/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   ├── services/
│   ├── index.js
│   └── package.json
├── ml-service/
│   ├── services/
│   └── main.py
├── .gitignore
└── README.md
```

## Local setup

### Prerequisites

- Node.js and npm (use the versions compatible with the checked-in lockfiles and installed dependencies; the project was developed using Node.js 24).
- Python 3.14 (the development ML environment) or a compatible version supported by the project's pinned packages and trained artifacts.
- Git, MongoDB Atlas access, and email SMTP credentials for OTP delivery.
- The trained ML artifacts and any required feature inputs. Generated datasets and model artifacts may be excluded from Git; provision them separately using the project's training workflow or trusted local copies. Do not assume that a fresh clone contains them.

### 1. Clone the repository

```powershell
git clone https://github.com/Ismail123-coder/TradeX.git
cd TradeX
```

If the repository is private, authenticate with a GitHub account that has access. Skip cloning if you already have the local project.

### 2. Backend configuration

Create `backend/.env` locally. Example variable names from the development configuration (replace placeholders with actual values):

```dotenv
PORT=3002
NODE_ENV=development
FRONTEND_URL=http://localhost:3000
MONGO_URL=<your-mongodb-connection-string>
SESSION_SECRET=<strong-random-secret>
OTP_SECRET=<strong-random-secret>
EMAIL_USER=<smtp-email-address>
EMAIL_PASS=<smtp-app-password-or-credential>
ML_SERVICE_URL=http://127.0.0.1:8000
```

Use independent random values for secrets. Keep them private; the session secret must be at least 32 characters in the security-hardened backend. Configure the MongoDB Atlas network access and database user appropriately. Check the current backend configuration for any additional required variables.

From the repository root:

```powershell
cd backend
npm ci
npm start
```

If the lockfile is not available, use `npm install` instead. For development only, use the project’s configured npm start script. The backend is expected at `http://localhost:3002`.

### 3. ML service setup

In a separate PowerShell terminal, from the repository root:

```powershell
cd ml-service
python -m venv .venv
.\.venv\Scripts\Activate.ps1
```

Install the project's pinned Python dependencies (if `requirements.txt` is present):

```powershell
python -m pip install -r requirements.txt
```

If the dependency manifest or trained artifacts are missing, restore them from the development environment before starting the service. Use matching library versions to load the trained models; never load untrusted serialized artifacts.

```powershell
python -m uvicorn main:app --host 127.0.0.1 --port 8000
```

The ML service is expected at `http://127.0.0.1:8000`. It is an internal service in the intended architecture.

### 4. Frontend setup

Create `frontend/.env` locally:

```dotenv
REACT_APP_API_URL=http://localhost:3002
```

In another PowerShell terminal, from the repository root:

```powershell
cd frontend
npm ci
npm start
```

If the lockfile is unavailable, use `npm install`. Open `http://localhost:3000`. Keep all three services running while using the full application.

### 5. Build frontend for production

```powershell
cd frontend
npm run build
```

Run this from the repository root. The optimized output is generated in `frontend/build/`. A production build is not itself proof of production security or successful deployment.

## Local services and selected API endpoints

| Service | URL |
| --- | --- |
| React frontend | `http://localhost:3000` |
| Express backend | `http://localhost:3002` |
| FastAPI ML service | `http://127.0.0.1:8000` |

Selected backend endpoints from the implemented prediction and health routes:

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/health` | Backend health check |
| GET | `/api/predictions` | Available forecasts |
| GET | `/api/predictions/health` | ML service health |
| GET | `/api/predictions/models` | Technical model metadata for research/debugging |
| GET | `/api/predictions/history` | Saved forecasts with filters and pagination |
| GET | `/api/predictions/performance` | Aggregated evaluated forecast outcomes |
| GET | `/api/predictions/:symbol` | Forecast for a supported stock |

Prediction endpoints require an authenticated session. Application route groups also include `/api/auth`, `/api/market`, `/api/watchlist`, and `/api/trading`. Consult the current route files for full endpoint definitions and request/response contracts.

## Paper-trading workflow

1. Register or log in and complete email OTP verification as required.
2. Access the dashboard with a virtual trading balance of ₹10,00,000.
3. Explore supported stocks or add stocks to the watchlist.
4. Submit simulated buy or sell orders through the trading interface.
5. Review orders, holdings, positions, funds, and transactions.
6. Explore TradeX Intelligence forecasts and evaluated outcomes.

All balances and orders are simulated. TradeX does not execute orders on a real exchange or accept real trading deposits. Market-session order restrictions were deferred; do not assume the simulator enforces every real-market trading rule.

## TradeX Intelligence (TXI)

TXI is the user-facing brand of the platform's machine-learning forecasting system. TXI 1.0 is a product branding version, not the technical model artifact version.

### Forecasting pipeline

```mermaid
flowchart LR
    A[Historical stock data] --> B[Data validation and preprocessing]
    B --> C[Feature engineering]
    C --> D[Trained ML models]
    D --> E[1-day and 5-day forecasts]
    E --> F[FastAPI inference API]
    F --> G[Express backend]
    G --> H[MongoDB forecast history]
    G --> I[React TXI interface]
    H --> J[Outcome evaluation]
    J --> K[Forecast performance metrics]
```

- Initial supported stocks: RELIANCE, TCS, INFY, HDFCBANK and ITC (NSE).
- Features include historical returns, moving averages, momentum indicators, volatility, and volume-related signals.
- The training approach uses chronological data splits and walk-forward evaluation rather than random time-series splits.
- Forecasts are based on completed historical market sessions, not live executable prices.
- Individual algorithm names are hidden from the main user interface; underlying technical metadata remains available for research and debugging.
- The historical training/holdout performance panel was removed from the main Predictions page. The actual stored forecast performance and prediction history remain visible.

### Forecast evaluation

| Metric | Meaning |
| --- | --- |
| Directional accuracy | Percentage of evaluated forecasts with the correct upward/non-upward direction |
| MAE | Mean absolute return prediction error, expressed in percentage points for stored forecast evaluation |
| RMSE | Root mean squared return prediction error, expressed in percentage points for stored forecast evaluation |
| Pending | Forecast has not yet received a valid evaluated outcome |
| Unverifiable | Outcome cannot be reliably established |

Evaluation uses historical adjusted closing prices for actual returns. Estimated prices are reference-based estimates and may not be directly comparable with provider closing prices. Forecasts are grouped by horizon, technical model version, and timing category. Prospective timing means a forecast was generated and saved before its first target session opened; it does not independently establish training provenance or out-of-sample validity. Retrospective forecasts are kept separate.

No accuracy or profitability figure is claimed here without measured evidence. The exchange calendar coverage used for evaluation must be maintained before production operation.

## Security and data handling

- Password hashing, server-side sessions backed by MongoDB, and email OTP authentication are part of the implemented design.
- HTTP security headers, CORS restrictions, and API rate limiting are used in the backend.
- Never commit `.env` files, credentials, private keys, user data, `node_modules`, Python virtual environments, or generated build outputs.
- Store secrets only on the server. Frontend `REACT_APP_*` values are public at build time.
- Before public deployment, finish authentication/session review, CSRF protections, rate-limit coverage, dependency audits, HTTPS/cookie configuration, data-provider licensing checks, and private ML service networking.

## Testing and current status

The frontend production build was reported as `Compiled successfully` during local development. The project owner subsequently confirmed that local application functionality was working. This is not an independently executed test suite or a security certification.

Suggested smoke tests before deployment:

- Registration, email OTP, login/logout, protected routes and recovery flow.
- Market search, watchlist, charts and historical data states.
- Simulated orders, virtual funds, holdings and transaction consistency.
- TXI one- and five-day forecasts, refresh, unavailable data, saved history and evaluated outcomes.
- Responsive layouts, error handling, production build, and dependency/security checks.

## Limitations and future work

- Educational paper trading only; no real-money trading or investment advice.
- Initial AI forecasting coverage is limited to supported NSE stocks, not the entire NSE/BSE universe.
- Data may be delayed, unavailable, or revised by the provider; verify reliability and licensing before production use.
- Market-session order restrictions, remaining security/performance hardening, extended calendar coverage, and deployment are pending or deferred.
- Historical forecast performance does not guarantee future accuracy or trading profitability.

## Repository

[TradeX on GitHub](https://github.com/Ismail123-coder/TradeX)

No open-source license is asserted by this README. Refer to the repository's LICENSE file if one is provided.

---

**◆ TradeX** — Powered by **TradeX Intelligence**

*Intelligent Forecasts. Informed Decisions.*
