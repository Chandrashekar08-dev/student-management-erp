# EduPulse — ERP-Based Integrated Student Management System

A complete, modern, responsive college/university ERP built with **React + Tailwind CSS + Recharts** on the frontend, **Python Django REST Framework + JWT** on the backend, and **MySQL** as the database.

---

## Key Features & Modules

1. **Admin Dashboard** — Total students, faculty, courses, departments, attendance trends, fee collection vs pending dues, academic grade distribution, recent activity logs, and announcements.
2. **Student Management** — Admission & registration, photo upload, search/filter/pagination, edit/view profiles, department/course/semester allocation, and **printable Digital ID Cards with QR codes**.
3. **Faculty Management** — Faculty directory & registration, subject allocation, and weekly teaching schedule view.
4. **Attendance Management** — Daily subject-wise marking (`Present`, `Absent`, `Leave`), bulk save, attendance percentage calculation, monthly reports, and automated **low-attendance alerts (< 75%)**.
5. **Academic Management** — Departments, courses, semesters, subjects, classrooms/labs, and **automatic clash-free timetable generation** (checks faculty, room, and section clashes).
6. **Examination & Results** — Exam scheduling, bulk marks entry, automatic letter grade & GPA calculation (10-point scale), student result sheets with **downloadable PDF**, and performance analytics charts.
7. **Fee Management** — Fee structures, batch invoice generation, payment recording, **downloadable PDF fee receipts**, and due-date reminders.
8. **Assignment Management** — Faculty creates assignments, students upload submissions, deadline tracking, grading, and feedback.
9. **Library Management** — Book inventory, availability tracking, issue/return workflow, due dates, and automatic overdue fine calculation.
10. **Parent Portal** — View linked student's attendance, exam results/GPA, fee status, predictive score, and campus announcements.
11. **Notifications** — Categorized inbox (exam, attendance, assignment, fee, library, announcement), unread badge, mark read/all read, and Admin/Faculty broadcast composer.
12. **Smart Analytics** — Weighted predictive performance engine using historical marks, attendance rate, trend slope, and assignment timeliness to flag at-risk students with actionable support recommendations.

### UI & Architecture Highlights
- Consistent **blue & white** modern ERP design with **Dark / Light mode** toggle
- Collapsible sidebar navigation & responsive mobile/desktop layouts
- Role-based JWT authentication with automatic refresh-token rotation
- Search, filtering, pagination, loading spinners, validation, toast notifications, and clear error messages

---

## Demo Accounts

Run `python manage.py seed_erp` to populate realistic sample data for all 4 roles:

| Role | Username | Password |
| :--- | :--- | :--- |
| **Admin** | `admin` | `Admin@123` |
| **Faculty** | `faculty` | `Faculty@123` |
| **Student** | `student` | `Student@123` |
| **Parent** | `parent` | `Parent@123` |

*(The login page also provides one-click buttons to auto-fill each demo role.)*

---

## Prerequisites

- **Python 3.10+**
- **Node.js 18+** & npm
- **MySQL 8.0+** (or set `USE_SQLITE=True` in `backend/.env` for instant local preview without MySQL)

---

## Project Structure

```text
student-erp/
├── backend/
│   ├── erp_project/        # Django settings, PyMySQL driver shim, URLs, WSGI/ASGI
│   ├── erp/                # Models, serializers, permissions, views, analytics,
│   │                       # timetable generator, PDF utilities, seed command & tests
│   ├── database_setup.sql  # MySQL database initialization script
│   ├── requirements.txt
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── api/            # Axios JWT client + auto-refresh + file download helper
│   │   ├── components/     # Layout, ProtectedRoute, DigitalIdCard, UI library
│   │   ├── context/        # AuthContext & ThemeContext
│   │   └── pages/          # All 14 ERP module & portal screens
│   └── package.json
├── setup.ps1               # Windows setup script
└── setup.sh                # macOS/Linux setup script
```

---

## Installation & Setup

### 1. Create the MySQL Database

Open MySQL CLI or MySQL Workbench and run `backend/database_setup.sql`:

```sql
CREATE DATABASE IF NOT EXISTS student_erp_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;
```

### 2. Backend Setup (Django REST Framework)

```bash
cd backend
cp .env.example .env          # On Windows: copy .env.example .env
# Edit .env with your MySQL DB_USER and DB_PASSWORD (or set USE_SQLITE=True for quick testing)

python -m venv venv
# Windows PowerShell:
.\venv\Scripts\Activate.ps1
# macOS / Linux:
# source venv/bin/activate

pip install -r requirements.txt
python manage.py makemigrations erp
python manage.py migrate
python manage.py seed_erp
python manage.py runserver
```

Backend API will run at: `http://127.0.0.1:8000/api/`

### 3. Frontend Setup (React + Vite + Tailwind)

Open a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Frontend will run at: `http://localhost:5173`

*(Vite automatically proxies `/api` and `/media` to `http://127.0.0.1:8000`.)*

---

## Running Automated Tests

```bash
cd backend
python manage.py test erp
```

The test suite verifies:
- JWT login & role payload
- Strict RBAC enforcement (students cannot mutate admin resources)
- Admin dashboard KPIs & Smart Analytics endpoint
- Auto-timetable generation & clash detection
- Exam result auto-grading & GPA result sheet calculation
- Fee payment recording & invoice status updates
- Library book issue & return stock tracking
- Parent portal linked-student scoping
- Bulk attendance marking & summary calculation

To verify the production frontend build:

```bash
cd frontend
npm run build
```

---

## Key REST API Endpoints

| Module | Endpoint |
| :--- | :--- |
| Auth | `POST /api/auth/login/`, `POST /api/auth/refresh/`, `GET/PATCH /api/auth/me/`, `POST /api/auth/change-password/` |
| Dashboard | `GET /api/dashboard/` |
| Students | `CRUD /api/students/`, `GET /api/students/<id>/qr-card/`, `GET /api/students/<id>/analytics/` |
| Faculty | `CRUD /api/faculty/`, `GET /api/faculty/<id>/schedule/`, `CRUD /api/allocations/` |
| Academics | `CRUD /api/departments/`, `/api/courses/`, `/api/semesters/`, `/api/subjects/`, `/api/rooms/` |
| Timetable | `CRUD /api/timetable/`, `POST /api/timetable/auto-generate/` |
| Attendance | `CRUD /api/attendance/`, `POST /api/attendance/bulk-mark/`, `GET /api/attendance/summary/`, `POST /api/attendance/send-low-alerts/` |
| Exams | `CRUD /api/exams/`, `CRUD /api/results/`, `POST /api/results/bulk-enter/`, `GET /api/results/result-sheet/?student=<id>&format=pdf` |
| Fees | `CRUD /api/fee-structures/`, `POST /api/fee-structures/<id>/generate-invoices/`, `CRUD /api/fee-invoices/`, `POST /api/fee-invoices/send-reminders/`, `CRUD /api/fee-payments/`, `GET /api/fee-payments/<id>/receipt/` |
| Assignments | `CRUD /api/assignments/`, `POST /api/assignments/<id>/submit/`, `GET /api/assignments/<id>/submissions/`, `POST /api/submissions/<id>/grade/` |
| Library | `CRUD /api/books/`, `CRUD /api/book-issues/`, `POST /api/book-issues/<id>/return/` |
| Parent Portal | `GET /api/parent-portal/` |
| Notifications | `CRUD /api/notifications/`, `POST /api/notifications/<id>/mark-read/`, `POST /api/notifications/mark-all-read/` |
| Smart Analytics | `GET /api/smart-analytics/` |

---

## Notes on PyMySQL
`backend/erp_project/__init__.py` configures **PyMySQL** as the pure-Python MySQL driver, avoiding C-compiler build issues commonly encountered with `mysqlclient` on Windows.
