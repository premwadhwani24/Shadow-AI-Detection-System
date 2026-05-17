# 🌑 Shadow-AI Detection System
*Monitor, detect, and secure employee AI usage across your organization.*

A full-stack cybersecurity platform designed to track employee interactions with Generative AI tools (like ChatGPT, Claude, and Gemini), enforce usage policies, and detect high-risk data sharing (such as API keys and passwords) in real-time.

![FastAPI](https://img.shields.io/badge/FastAPI-009688?style=for-the-badge&logo=fastapi&logoColor=white) ![Python](https://img.shields.io/badge/Python_3.10+-3776AB?style=for-the-badge&logo=python&logoColor=white) ![SQLite](https://img.shields.io/badge/SQLite-003B57?style=for-the-badge&logo=sqlite&logoColor=white) ![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)

---

## ✨ Features

### 🛡️ Dashboard & Analytics
| Feature | Description |
| :--- | :--- |
| **Real-Time Overview** | High-level statistics of total AI interactions, risk breakdowns (Low, Medium, High), and active unresolved alerts. |
| **Platform Distribution** | Track which AI platforms (ChatGPT, Claude, Hugging Face, etc.) are being used the most within the organization. |
| **Monthly Reporting** | Auto-generated insights highlighting total interactions, platform breakdowns, and critical high-risk incidents. |

### 🚨 Risk Detection Engine
| Feature | Description |
| :--- | :--- |
| **Telemetry Ingestion** | Real-time capturing of AI prompt snippets and data transfer metrics from installed organizational agents. |
| **Sensitive Data Scanning** | Regex-based detection engine that flags API keys (e.g., OpenAI keys), passwords, and confidential organizational markers in prompts. |
| **Dynamic Risk Scoring** | Automatically categorizes prompts into Low, Medium (e.g., massive data transfers), or High Risk (e.g., credential leaks). |
| **Automated Alerts** | Generates immediate alerts for high-risk activities or when users attempt to bypass blocked policies. |

### 🔐 Policy Enforcement
| Feature | Description |
| :--- | :--- |
| **Service Catalog** | Pre-seeded database of popular AI services with baseline risk assessments. |
| **Granular Access Control** | Administrators can instantly set policies (Allowed, Restricted, Blocked) on a per-domain basis (e.g., block `huggingface.co`). |
| **Agent Action Syncing** | Policy updates are enforced on the client side, instructing monitoring agents to block access to restricted domains. |

### ⚙️ Organization Management
| Feature | Description |
| :--- | :--- |
| **Admin Authentication** | Secure role-based login to protect sensitive telemetry and policy controls. |
| **Guided Setup** | Streamlined onboarding to configure organization name, industry, and confirm agent installation. |
| **Activity Logging** | Complete audit trail of all AI usage, including timestamps, URLs, prompt snippets, and actions taken. |

---

## 🏗️ Tech Stack

```
Shadoo_AI/
├── frontend/                # Vanilla JavaScript + HTML/CSS
│   ├── index.html           # Main dashboard UI
│   ├── styles.css           # Styling and layout
│   └── app.js               # API integration and dynamic rendering
│
└── backend/                 # Python FastAPI
    ├── main.py              # Core application, endpoints, and DB init
    ├── shadow_ai.db         # SQLite Database (auto-generated)
    └── requirements.txt     # Python dependencies
```

---

## 🚀 Getting Started

### Prerequisites
- **Python 3.10+**

### 1. Clone the repository
```bash
git clone https://github.com/your-username/Shadoo_AI.git
cd Shadoo_AI
```

### 2. Backend Setup
The backend handles both the API operations and serves the frontend dashboard statically.

```bash
cd backend

# Install dependencies
pip install fastapi uvicorn pydantic

# Start the server (this will auto-create the SQLite database)
python main.py
```
*App runs at `http://localhost:8000`*
*Swagger API docs at `http://localhost:8000/docs`*

---

## 📡 API Reference

### Telemetry & Ingestion
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `POST` | `/api/telemetry` | Ingest agent telemetry, evaluate risk, and log the interaction |

### Dashboard & Logs
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/stats` | Get aggregate statistics for the dashboard |
| `GET` | `/api/logs` | Fetch recent activity logs (supports limiting) |
| `GET` | `/api/alerts` | List all active risk alerts |
| `GET` | `/api/reports/monthly`| Get monthly interaction and platform breakdowns |

### Policy Management
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/services` | List all tracked AI services and their active policies |
| `POST` | `/api/policies` | Update or create a usage policy for a specific domain |

### Authentication & Setup
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `POST` | `/api/login` | Authenticate an admin or user |
| `POST` | `/api/setup` | Initialize the organization profile and confirm agent setup |

---

## 🚢 Deployment

| Component | Platform | Notes |
| :--- | :--- | :--- |
| **Full Stack** | Render / Railway / Heroku | Since the FastAPI app mounts and serves the static `frontend` directory, the entire system can be deployed as a single web service. |

**Production Run Command:**
```bash
uvicorn main:app --host 0.0.0.0 --port $PORT
```

---

## 🤝 Contributing

Pull requests are welcome! Please open an issue first to discuss what you'd like to change or add.

*Made with ❤️ for secure enterprise AI integration.*
