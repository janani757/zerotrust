# zerotrust

# TRUSTCARE – Zero Trust Healthcare Security Platform

A secure, intelligent healthcare network platform built using Zero Trust security principles. TrustCare provides identity-based access control, multi-factor authentication, medical record protection, AI-powered threat detection, emergency access management, and tamper-evident audit tracking.

## 🚀 Live Deployment

- **Frontend:** https://zerotrust-e51k.vercel.app/
- **Backend API:** https://zerotrust-8kie.onrender.com
- **API Documentation (Swagger):** https://zerotrust-8kie.onrender.com/docs
- **GitHub Repository:** https://github.com/janani757/zerotrust

## 🛡️ Key Features

### 1. Zero Trust Authentication
- Secure user registration and login.
- JWT-based authentication.
- Role-based access control.
- Identity verification for protected resources.

### 2. Multi-Factor Authentication (MFA)
- MFA setup and verification.
- Additional authentication security.
- User MFA status management.

### 3. Trusted Device Management
- Device registration.
- Device trust evaluation.
- Secure device-based access management.

### 4. Medical Record Security
- Protected medical record management.
- Role-based access restrictions.
- Secure healthcare information handling.

### 5. Clinical Assignments
- Doctor-patient assignment management.
- Controlled access to assigned patient information.
- Clinical relationship management.

### 6. AI-Powered Threat Detection
- Threat scanning and monitoring.
- Security alert management.
- Threat summary and analysis.

### 7. Emergency Access Management
- Controlled emergency access grants.
- Emergency access revocation.
- Security-focused access tracking.

### 8. Tamper-Evident Audit Chain
- Security event tracking.
- Audit chain verification.
- Traceable security activities.

### 9. Recruiter Demo Workspace
- Dedicated recruiter demo experience.
- Nine interactive demo sections.
- Synthetic sample healthcare data.
- Simulated threat scanning and emergency access.
- Read-only demonstration of sample records and audit events.
- Separate demo session without production account privileges.

## 🧰 Technology Stack

**Frontend**
- React.js
- Vite
- JavaScript
- CSS

**Backend**
- Python
- FastAPI
- SQLAlchemy
- Pydantic
- JWT Authentication

**Database**
- PostgreSQL

**Security**
- Zero Trust Architecture
- Role-Based Access Control (RBAC)
- Multi-Factor Authentication
- Trusted Device Management
- Audit Logging

**Deployment**
- Vercel – Frontend
- Render – Backend
- GitHub – Version Control

## 🏗️ System Architecture

```text
                 USER
                   |
                   v
          React + Vite Frontend
                   |
                   v
           FastAPI Backend
                   |
       +-----------+-----------+
       |           |           |
       v           v           v
 Authentication  Security   Healthcare
    & MFA        Engine     Management
       |           |           |
       +-----------+-----------+
                   |
                   v
              PostgreSQL
                   |
                   v
          Audit & Threat Tracking
```

## ⚙️ Run Locally

### 1. Clone Repository

```bash
git clone https://github.com/janani757/zerotrust.git
cd zerotrust
```

### 2. Backend Setup

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
$env:PYTHONPATH = (Get-Location).Path
python -m uvicorn backend.app.main:app --reload --host 127.0.0.1 --port 8000
```

Backend: http://127.0.0.1:8000

Swagger: http://127.0.0.1:8000/docs

### 3. Frontend Setup

Open another terminal:

```powershell
cd frontend
npm install
npm run dev
```

Frontend: http://localhost:5173

## 🔐 Security Highlights

- Identity-based authentication and authorization.
- Role-based healthcare resource access.
- MFA-enabled authentication workflow.
- Trusted device registration.
- Security event auditing.
- Emergency access control.
- Separate, isolated recruiter demo experience.

## 🎯 Project Objective

The main objective of TrustCare is to strengthen healthcare application security by implementing Zero Trust principles. The platform ensures that access to healthcare resources is controlled through authentication, authorization, device trust, and continuous security monitoring.

## 👩‍💻 Developed By

**Janani K.**  
BE – Computer Science and Engineering  
Coimbatore Institute of Engineering and Technology

GitHub: https://github.com/janani757

---

**Project:** Zero Trust Healthcare Security Platform  
**Category:** Cybersecurity | Healthcare Technology | Full Stack Development | AI Security
