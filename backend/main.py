from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
import sqlite3
from typing import List, Optional
from datetime import datetime
import re
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
import os

app = FastAPI(title="Shadow-AI Detection API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Ensure DB is created in the backend directory
DB_FILE = os.path.join(os.path.dirname(__file__), "shadow_ai.db")

def init_db():
    conn = sqlite3.connect(DB_FILE)
    c = conn.cursor()
    
    # Activity Logs
    c.execute('''
        CREATE TABLE IF NOT EXISTS activity_logs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
            user_id TEXT,
            url TEXT,
            service_name TEXT,
            data_transfer_size INTEGER,
            prompt_snip TEXT,
            risk_level TEXT,
            action_taken TEXT
        )
    ''')
    
    # Organization Settings
    c.execute('''
        CREATE TABLE IF NOT EXISTS organization (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT,
            industry TEXT,
            agent_installed BOOLEAN DEFAULT 0
        )
    ''')
    
    # Known AI Services
    c.execute('''
        CREATE TABLE IF NOT EXISTS ai_services (
            domain TEXT PRIMARY KEY,
            name TEXT,
            baseline_risk TEXT
        )
    ''')
    
    # Policies
    c.execute('''
        CREATE TABLE IF NOT EXISTS policies (
            domain TEXT PRIMARY KEY,
            action TEXT -- Allowed, Restricted, Blocked
        )
    ''')
    
    # Alerts
    c.execute('''
        CREATE TABLE IF NOT EXISTS alerts (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
            log_id INTEGER,
            severity TEXT,
            message TEXT,
            resolved BOOLEAN DEFAULT 0
        )
    ''')
    
    # Seed AI Services if empty
    c.execute('SELECT COUNT(*) FROM ai_services')
    if c.fetchone()[0] == 0:
        services = [
            ('chatgpt.com', 'ChatGPT', 'Medium'),
            ('claude.ai', 'Claude', 'Medium'),
            ('github.com/copilot', 'GitHub Copilot', 'Low'),
            ('gemini.google.com', 'Google Gemini', 'Medium'),
            ('huggingface.co', 'Hugging Face', 'High')
        ]
        c.executemany('INSERT INTO ai_services (domain, name, baseline_risk) VALUES (?, ?, ?)', services)
        
    conn.commit()
    conn.close()

# Initialize Database
init_db()

# Models
class TelemetryData(BaseModel):
    user_id: str
    url: str
    domain: str
    data_transfer_size: int
    user_input: Optional[str] = None
    action_taken: str

class PolicyUpdate(BaseModel):
    domain: str
    action: str

class LoginRequest(BaseModel):
    username: str
    password: str

class OrgSetup(BaseModel):
    name: str
    industry: str

# Endpoints
@app.post("/api/telemetry")
def ingest_telemetry(data: TelemetryData):
    conn = sqlite3.connect(DB_FILE)
    c = conn.cursor()
    
    # Try to identify service
    c.execute("SELECT name FROM ai_services WHERE domain = ?", (data.domain,))
    row = c.fetchone()
    service_name = row[0] if row else "Unknown AI Service"
    
    # Evaluate policy
    c.execute("SELECT action FROM policies WHERE domain = ?", (data.domain,))
    policy_row = c.fetchone()
    policy_action = policy_row[0] if policy_row else "Allowed"
    
    if policy_action == "Blocked":
        data.action_taken = "Blocked"

    # Risk Detection Engine
    computed_risk = "Low"
    prompt_snip = ""
    
    user_input = data.user_input
    if user_input:
        prompt_snip = user_input[:100] + "..." if len(user_input) > 100 else user_input  # type: ignore
        input_text = user_input.lower()
        
        # High Risk Patterns (Passwords, API Keys, Confidential markers)
        high_risk_patterns = [
            r'password\s*[:=]\s*\w+',
            r'api[_-]?key\s*[:=]\s*\w+',
            r'sk-[a-zA-Z0-9]{32,}', # OpenAI-style key
            r'confidential', r'internal use only', r'proprietary'
        ]
        
        is_high_risk = any(re.search(pattern, input_text) for pattern in high_risk_patterns)
        
        if is_high_risk:
            computed_risk = "High"
        elif len(user_input) > 500:
            computed_risk = "Medium" # Large data sharing
            
    # Override user's client-side risk level with our server-computed one
    final_risk = computed_risk
    
    # Insert Log
    c.execute('''
        INSERT INTO activity_logs (user_id, url, service_name, data_transfer_size, prompt_snip, risk_level, action_taken)
        VALUES (?, ?, ?, ?, ?, ?, ?)
    ''', (data.user_id, data.url, service_name, data.data_transfer_size, prompt_snip, final_risk, data.action_taken))
    
    log_id = c.lastrowid
    
    # Generate Alert if High Risk or Blocked but attempted
    if final_risk == "High" or (policy_action == "Blocked" and data.action_taken != "Blocked"):
        # Format the exact requested alert message
        alert_msg = f"⚠️ Shadow AI Activity Detected – User: {data.user_id}, Platform: {service_name}, Risk: {final_risk}"
        c.execute('''
            INSERT INTO alerts (log_id, severity, message)
            VALUES (?, ?, ?)
        ''', (log_id, final_risk, alert_msg))
        
    conn.commit()
    conn.close()
    
    return {"status": "success", "policy_action": policy_action, "computed_risk": final_risk}

@app.get("/api/stats")
def get_stats():
    conn = sqlite3.connect(DB_FILE)
    conn.row_factory = sqlite3.Row
    c = conn.cursor()
    
    c.execute("SELECT COUNT(*) as total FROM activity_logs")
    total_events = c.fetchone()['total']
    
    c.execute("SELECT risk_level, COUNT(*) as count FROM activity_logs GROUP BY risk_level")
    rows = c.fetchall()
    risk_breakdown = { "Low": 0, "Medium": 0, "High": 0 }
    for row in rows:
        if row['risk_level'] in risk_breakdown:
            risk_breakdown[row['risk_level']] = row['count']
    
    c.execute("SELECT COUNT(*) as total FROM alerts WHERE resolved = 0")
    active_alerts = c.fetchone()['total']
    
    c.execute("SELECT COUNT(DISTINCT user_id) as users FROM activity_logs")
    unique_users = c.fetchone()['users']
    
    c.execute("SELECT service_name, COUNT(*) as count FROM activity_logs GROUP BY service_name ORDER BY count DESC LIMIT 3")
    top_platforms = [{"name": row['service_name'], "count": row['count']} for row in c.fetchall()]
    
    conn.close()
    return {
        "total_events": total_events,
        "risk_breakdown": risk_breakdown,
        "active_alerts": active_alerts,
        "unique_users": unique_users,
        "top_platforms": top_platforms
    }

@app.get("/api/logs")
def get_logs(limit: int = 50):
    conn = sqlite3.connect(DB_FILE)
    conn.row_factory = sqlite3.Row
    c = conn.cursor()
    c.execute("SELECT * FROM activity_logs ORDER BY timestamp DESC LIMIT ?", (limit,))
    logs = [dict(row) for row in c.fetchall()]
    conn.close()
    return logs

@app.get("/api/alerts")
def get_alerts():
    conn = sqlite3.connect(DB_FILE)
    conn.row_factory = sqlite3.Row
    c = conn.cursor()
    c.execute("""
        SELECT a.id, a.timestamp, a.severity, a.message, a.resolved, l.url, l.user_id 
        FROM alerts a 
        LEFT JOIN activity_logs l ON a.log_id = l.id 
        ORDER BY a.timestamp DESC
    """)
    alerts = [dict(row) for row in c.fetchall()]
    conn.close()
    return alerts

@app.get("/api/services")
def get_services():
    conn = sqlite3.connect(DB_FILE)
    conn.row_factory = sqlite3.Row
    c = conn.cursor()
    c.execute("SELECT s.domain, s.name, s.baseline_risk, p.action FROM ai_services s LEFT JOIN policies p ON s.domain = p.domain")
    services = [dict(row) for row in c.fetchall()]
    # Fill default "Allowed" for null policies
    for s in services:
        if not s['action']:
            s['action'] = 'Allowed'
    conn.close()
    return services

@app.post("/api/policies")
def update_policy(policy: PolicyUpdate):
    conn = sqlite3.connect(DB_FILE)
    c = conn.cursor()
    c.execute('''
        INSERT INTO policies (domain, action) VALUES (?, ?)
        ON CONFLICT(domain) DO UPDATE SET action=excluded.action
    ''', (policy.domain, policy.action))
    conn.commit()
    conn.close()
    return {"status": "success"}

@app.post("/api/login")
def login(creds: LoginRequest):
    if creds.username == "Admin" and creds.password == "Admin123":
        return {"status": "success", "role": "admin"}
    elif creds.username and creds.password:
        return {"status": "success", "role": "user", "username": creds.username}
    
    raise HTTPException(status_code=401, detail="Invalid Credentials")

@app.post("/api/setup")
def setup_org(data: OrgSetup):
    conn = sqlite3.connect(DB_FILE)
    c = conn.cursor()
    c.execute("DELETE FROM organization") # Only keep one org per instance
    c.execute("INSERT INTO organization (name, industry, agent_installed) VALUES (?, ?, ?)", (data.name, data.industry, True))
    conn.commit()
    conn.close()
    return {"status": "success", "message": "Monitoring Agent Installed & Associated System Setup"}

@app.get("/api/reports/monthly")
def get_monthly_report():
    conn = sqlite3.connect(DB_FILE)
    conn.row_factory = sqlite3.Row
    c = conn.cursor()
    
    # Simple count logic (ignores actual date boundaries for the purpose of the demo, assumes all logs are recent)
    c.execute("SELECT COUNT(*) as total FROM activity_logs")
    total_interactions = c.fetchone()['total']
    
    c.execute("SELECT service_name, COUNT(*) as count FROM activity_logs GROUP BY service_name")
    breakdown = [{"platform": row['service_name'], "count": row['count']} for row in c.fetchall()]
    
    c.execute("SELECT COUNT(*) as high_risks FROM activity_logs WHERE risk_level = 'High'")
    high_risks = c.fetchone()['high_risks']
    
    conn.close()
    
    return {
        "total_interactions": total_interactions,
        "breakdown": breakdown,
        "high_risk_incidents": high_risks
    }

# Serve Frontend Dashboard
FRONTEND_DIR = os.path.join(os.path.dirname(__file__), "..", "frontend")
if os.path.exists(FRONTEND_DIR):
    app.mount("/", StaticFiles(directory=FRONTEND_DIR, html=True), name="frontend")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
