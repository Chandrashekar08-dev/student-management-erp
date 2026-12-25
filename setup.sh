#!/usr/bin/env bash
set -e

echo "=== Setting up EduPulse Backend ==="
cd backend
[ ! -f .env ] && cp .env.example .env
[ ! -d venv ] && python3 -m venv venv
source venv/bin/activate
pip install --upgrade pip
pip install -r requirements.txt
python manage.py makemigrations erp
python manage.py migrate
python manage.py seed_erp
cd ..

echo "=== Setting up EduPulse Frontend ==="
cd frontend
npm install
cd ..

echo "Done! Start backend: cd backend && source venv/bin/activate && python manage.py runserver"
echo "Start frontend: cd frontend && npm run dev"
