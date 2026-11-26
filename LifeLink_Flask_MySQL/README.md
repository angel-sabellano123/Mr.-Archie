# LifeLink — Flask + MySQL version

This version replaces the browser-only localStorage demo with a Flask backend and MySQL database.
It includes server-side login, password hashing, session-based role checks, donor registration,
donor appointment requests, admin schedule creation and appointment confirmation/rejection,
and medical staff check-in and donation outcome recording.

## Requirements
- Python 3.10+
- XAMPP (MySQL) or another MySQL 8.0+ server

## Setup
1. Start MySQL in XAMPP.
2. Open phpMyAdmin at http://localhost/phpmyadmin.
3. Import `database.sql`. This creates the `lifelink_db` database and its tables.
4. Open a terminal in this project folder.
5. Create and activate a virtual environment:
   - Windows: `py -m venv venv`
   - Windows PowerShell: `venv\\Scripts\\Activate.ps1`
6. Install packages: `pip install -r requirements.txt`
7. Configure environment variables (or edit DB_CONFIG in app.py for a local school project):
   - DB_HOST=localhost
   - DB_USER=root
   - DB_PASSWORD= (blank only if your local XAMPP MySQL root has no password)
   - DB_NAME=lifelink_db
   - FLASK_SECRET_KEY=use-a-long-random-secret
8. Create the first admin account by registering a donor account through the site, then run this SQL in phpMyAdmin:
   `UPDATE users SET role='admin' WHERE email='your-admin-email@example.com';`
   Create a medical staff account by registering another account, then:
   `UPDATE users SET role='medical_staff' WHERE email='your-medical-email@example.com';`
9. Run: `python app.py`
10. Open http://127.0.0.1:5000

## Role access
- donor: register, log in, view available schedules, request appointments, view own bookings
- admin: create schedules, confirm or reject pending appointment requests, view all bookings
- medical_staff: view confirmed/check-in appointments, check donors in, record screening and donation outcomes

## Important notes
- Passwords are hashed with Werkzeug's password hashing utilities, not stored as plain text.
- Authorization is checked on server routes; hiding a page or button is not security.
- Booking uses a transaction and locks the schedule row before checking capacity to reduce overbooking.
- This is a school-project starter, not a production clinical system. Add CSRF protection, HTTPS,
  secure cookie settings, password reset, audit logging for all sensitive actions, stronger input
  validation, backup procedures, privacy notices, and access review before real deployment.
- Medical eligibility decisions must be made by qualified medical professionals. The online
  registration and preliminary questionnaire must never be treated as medical clearance.
- QR appointment check-in, notifications, and pre-screening form are planned next steps and are
  not implemented in this initial Flask integration.
