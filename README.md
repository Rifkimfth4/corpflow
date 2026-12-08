# CorpFlow — Enterprise IT Helpdesk & Procurement Approval System

**CorpFlow** is a full-stack internal operations portal designed to streamline IT support ticketing and multi-level procurement approvals within corporate environments. Built with Role-Based Access Control (RBAC), immutable audit logging, and instant Excel/PDF reporting.

## Key Features

* **Role-Based Access Control (RBAC):** Strict separation of duties and JWT-secured API endpoints across three corporate roles (`STAFF`, `MANAGER`, and `ADMIN`).
* **Multi-Level Procurement Workflow:** Staff submit item or software license requests with business justifications, department Managers review and authorize budgets (`Approve` / `Reject`), and IT/GA Admins fulfill approved orders (`Completed`).
* **IT Helpdesk & SLA Priority Tracking:** Categorized issue reporting (`HARDWARE`, `SOFTWARE`, `NETWORK`, `ACCESS`) with priority levels (`LOW` to `URGENT`) and ticket lifecycle management (`OPEN` → `IN_PROGRESS` → `RESOLVED`).
* **Immutable Audit Trail:** Automatic timestamped activity logging recording every creation, status update, and budget approval decision for internal compliance.
* **Operational Reporting:** One-click export of filtered ticket and procurement records into `.xlsx` (Excel) and `.pdf` formats.
* **1-Click Recruiter Demo Access:** Instant role-switching on the login screen to test end-to-end workflows without manual account registration.

## Screenshots

### 1-Click Recruiter Demo & Sign-In
![Login Screen](screenshots/login.png)

### Executive Overview & Real-Time Audit Feed
![Dashboard Overview](screenshots/overview.png)

### Multi-Level Procurement Approval Workflow
![Procurement Workflow](screenshots/procurement.png)

### Immutable Audit Trail Modal
![Audit Trail Logs](screenshots/audit-modal.png)

## Tech Stack

* **Frontend:** React, TypeScript, Vite, Tailwind CSS, Lucide Icons, SheetJS (`xlsx`), `jsPDF` + `jspdf-autotable`
* **Backend:** Node.js, Express.js, TypeScript, Prisma ORM
* **Database:** SQLite (development) / PostgreSQL-ready schema
* **Security:** JSON Web Tokens (JWT), `bcryptjs` password hashing, custom RBAC authorization middleware

## Role & Permission Matrix

| Role | Capabilities & Access Scope |
| :--- | :--- |
| **Staff** | Create IT helpdesk tickets, submit procurement requests, view personal request statuses, and inspect audit logs. |
| **Manager** | Review department procurement requests, approve or reject budget allocations with notes, and monitor team activity. |
| **Admin (IT/GA)** | Manage all incoming IT tickets (`In Progress` / `Resolved`), execute approved procurements (`Completed`), and export Excel/PDF reports. |

## Local Setup & Installation

### 1. Clone Repository
```bash
git clone [https://github.com/Rifkimfth4/corpflow.git](https://github.com/Rifkimfth4/corpflow.git)
cd corpflow
```

### 2. Backend Setup
```bash
cd backend
npm install
npx prisma db push
npm run seed
npm run dev
```
*The API server runs on `http://localhost:5000`.*

### 3. Frontend Setup
Open a new terminal in the root directory:
```bash
cd frontend
npm install
npm run dev
```
*The web application runs on `http://localhost:5173`.*

## Demo Credentials

Use the **1-Click Demo Login** buttons on the sign-in page or log in manually with:

| Role | Name | Email | Password |
| :--- | :--- | :--- | :--- |
| **Staff** | Budi Santoso | `staff@corpflow.id` | `demo123` |
| **Manager** | Rina Wijaya | `manager@corpflow.id` | `demo123` |
| **Admin IT/GA** | Andi Pratama | `admin@corpflow.id` | `demo123` |