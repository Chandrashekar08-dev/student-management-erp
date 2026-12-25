# EduPulse Student ERP — Windows Setup Script
# Run in PowerShell from the student-erp root folder: .\setup.ps1

Write-Host "=== Setting up EduPulse Backend (Django + DRF + MySQL) ===" -ForegroundColor Cyan
Set-Location backend

if (-not (Test-Path ".env")) {
    Copy-Item ".env.example" ".env"
    Write-Host "Created backend\.env from .env.example — update DB credentials before using MySQL." -ForegroundColor Yellow
}

if (-not (Test-Path "venv")) {
    python -m venv venv
}

.\venv\Scripts\Activate.ps1
pip install --upgrade pip
pip install -r requirements.txt

python manage.py makemigrations erp
python manage.py migrate
python manage.py seed_erp

Set-Location ..

Write-Host "=== Setting up EduPulse Frontend (React + Vite + Tailwind) ===" -ForegroundColor Cyan
Set-Location frontend
npm install
Set-Location ..

Write-Host "`nSetup complete!" -ForegroundColor Green
Write-Host "Start Backend : cd backend; .\venv\Scripts\Activate.ps1; python manage.py runserver"
Write-Host "Start Frontend: cd frontend; npm run dev"
