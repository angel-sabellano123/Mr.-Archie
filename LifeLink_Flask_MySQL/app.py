import os
from datetime import date, datetime, timedelta
from functools import wraps

import mysql.connector
from flask import Flask, render_template, request, redirect, url_for, session, flash
from werkzeug.security import generate_password_hash, check_password_hash

app = Flask(__name__)
app.secret_key = os.getenv("FLASK_SECRET_KEY", "CHANGE-THIS-TO-A-LONG-RANDOM-SECRET")

DB_CONFIG = {
    "host": os.getenv("DB_HOST", "localhost"),
    "user": os.getenv("DB_USER", "root"),
    "password": os.getenv("DB_PASSWORD", ""),
    "database": os.getenv("DB_NAME", "lifelink_db"),
}

def get_db():
    return mysql.connector.connect(**DB_CONFIG)

def login_required(view):
    @wraps(view)
    def wrapped(*args, **kwargs):
        if "user_id" not in session:
            flash("Please log in to continue.", "error")
            return redirect(url_for("login"))
        return view(*args, **kwargs)
    return wrapped

def role_required(*roles):
    def decorator(view):
        @wraps(view)
        def wrapped(*args, **kwargs):
            if "user_id" not in session:
                flash("Please log in to continue.", "error")
                return redirect(url_for("login"))
            if session.get("role") not in roles:
                flash("You are not authorized to access that page.", "error")
                return redirect(url_for("dashboard"))
            return view(*args, **kwargs)
        return wrapped
    return decorator

@app.context_processor
def inject_user():
    return {"current_user": session.get("full_name"), "current_role": session.get("role")}

@app.route("/")
def home():
    return render_template("index.html")

@app.route("/register", methods=["GET", "POST"])
def register():
    if request.method == "POST":
        full_name = request.form.get("full_name", "").strip()
        email = request.form.get("email", "").strip().lower()
        contact = request.form.get("contact", "").strip()
        password = request.form.get("password", "")
        confirm = request.form.get("confirm_password", "")
        birth_date = request.form.get("birth_date") or None
        blood_type = request.form.get("blood_type") or None
        address = request.form.get("address", "").strip()
        consent = request.form.get("consent") == "on"

        if not all([full_name, email, contact, password, confirm, birth_date, address]):
            flash("Please complete all required fields.", "error")
        elif len(password) < 8:
            flash("Password must be at least 8 characters.", "error")
        elif password != confirm:
            flash("Passwords do not match.", "error")
        elif not consent:
            flash("Please accept the privacy notice to register.", "error")
        else:
            conn = get_db()
            cur = conn.cursor()
            try:
                cur.execute(
                    """INSERT INTO users (full_name, email, password_hash, contact_number, role)
                       VALUES (%s, %s, %s, %s, 'donor')""",
                    (full_name, email, generate_password_hash(password), contact),
                )
                user_id = cur.lastrowid
                cur.execute(
                    """INSERT INTO donors (user_id, date_of_birth, blood_type, address, privacy_consent)
                       VALUES (%s, %s, %s, %s, TRUE)""",
                    (user_id, birth_date, blood_type, address),
                )
                conn.commit()
                flash("Your donor account was created. You can now log in.", "success")
                return redirect(url_for("login"))
            except mysql.connector.IntegrityError:
                conn.rollback()
                flash("That email address is already registered.", "error")
            finally:
                cur.close()
                conn.close()
    return render_template("register.html")

@app.route("/login", methods=["GET", "POST"])
def login():
    if request.method == "POST":
        email = request.form.get("email", "").strip().lower()
        password = request.form.get("password", "")
        conn = get_db()
        cur = conn.cursor(dictionary=True)
        cur.execute(
            """SELECT user_id, full_name, email, password_hash, role, account_status
               FROM users WHERE email=%s""", (email,)
        )
        user = cur.fetchone()
        cur.close()
        conn.close()
        if user and user["account_status"] == "active" and check_password_hash(user["password_hash"], password):
            session.clear()
            session["user_id"] = user["user_id"]
            session["full_name"] = user["full_name"]
            session["email"] = user["email"]
            session["role"] = user["role"]
            return redirect(url_for("dashboard"))
        flash("Invalid email or password, or the account is inactive.", "error")
    return render_template("login.html")

@app.route("/logout")
def logout():
    session.clear()
    flash("You have been logged out.", "success")
    return redirect(url_for("home"))

@app.route("/dashboard")
@login_required
def dashboard():
    role = session["role"]
    conn = get_db()
    cur = conn.cursor(dictionary=True)
    if role == "donor":
        cur.execute(
            """SELECT a.appointment_id, a.reference_code, a.appointment_status,
                      s.schedule_date, s.start_time, s.end_time
               FROM appointments a
               JOIN donors d ON d.donor_id=a.donor_id
               JOIN schedules s ON s.schedule_id=a.schedule_id
               WHERE d.user_id=%s ORDER BY s.schedule_date DESC, s.start_time DESC""",
            (session["user_id"],),
        )
        appointments = cur.fetchall()
        cur.execute(
            """SELECT schedule_id, schedule_date, start_time, end_time, capacity
               FROM schedules WHERE slot_status='available' AND schedule_date >= CURDATE()
               ORDER BY schedule_date, start_time"""
        )
        schedules = cur.fetchall()
        cur.close(); conn.close()
        return render_template("dashboard.html", appointments=appointments, schedules=schedules)
    elif role == "admin":
        cur.execute(
            """SELECT a.appointment_id, a.reference_code, a.appointment_status,
                      u.full_name, s.schedule_date, s.start_time, s.end_time
               FROM appointments a JOIN donors d ON d.donor_id=a.donor_id
               JOIN users u ON u.user_id=d.user_id
               JOIN schedules s ON s.schedule_id=a.schedule_id
               ORDER BY s.schedule_date DESC, s.start_time DESC"""
        )
        appointments = cur.fetchall()
        cur.execute("SELECT schedule_id, schedule_date, start_time, end_time, capacity, slot_status FROM schedules ORDER BY schedule_date, start_time")
        schedules = cur.fetchall()
        cur.close(); conn.close()
        return render_template("dashboard.html", appointments=appointments, schedules=schedules)
    else:
        cur.execute(
            """SELECT a.appointment_id, a.reference_code, a.appointment_status,
                      u.full_name, s.schedule_date, s.start_time, s.end_time
               FROM appointments a JOIN donors d ON d.donor_id=a.donor_id
               JOIN users u ON u.user_id=d.user_id
               JOIN schedules s ON s.schedule_id=a.schedule_id
               WHERE a.appointment_status IN ('confirmed','checked_in')
               ORDER BY s.schedule_date, s.start_time"""
        )
        appointments = cur.fetchall()
        cur.close(); conn.close()
        return render_template("dashboard.html", appointments=appointments, schedules=[])

@app.route("/book", methods=["POST"])
@login_required
@role_required("donor")
def book():
    schedule_id = request.form.get("schedule_id", type=int)
    if not schedule_id:
        flash("Please choose an available schedule.", "error")
        return redirect(url_for("dashboard"))

    conn = get_db()
    cur = conn.cursor(dictionary=True)
    try:
        conn.start_transaction()
        cur.execute("SELECT * FROM schedules WHERE schedule_id=%s FOR UPDATE", (schedule_id,))
        slot = cur.fetchone()
        if not slot or slot["slot_status"] != "available" or slot["schedule_date"] < date.today():
            raise ValueError("This schedule is not available.")
        cur.execute(
            """SELECT COUNT(*) AS booked FROM appointments
               WHERE schedule_id=%s AND appointment_status IN ('pending','confirmed','checked_in')""",
            (schedule_id,),
        )
        if cur.fetchone()["booked"] >= slot["capacity"]:
            raise ValueError("This time slot is already full.")
        cur.execute("SELECT donor_id FROM donors WHERE user_id=%s", (session["user_id"],))
        donor = cur.fetchone()
        ref = "LL-" + datetime.now().strftime("%y%m%d%H%M%S") + str(session["user_id"])
        cur.execute(
            """INSERT INTO appointments (reference_code, donor_id, schedule_id, appointment_status)
               VALUES (%s, %s, %s, 'pending')""",
            (ref, donor["donor_id"], schedule_id),
        )
        conn.commit()
        flash("Appointment request submitted. Please wait for confirmation.", "success")
    except (ValueError, mysql.connector.Error) as exc:
        conn.rollback()
        flash(str(exc) if isinstance(exc, ValueError) else "Unable to book this slot. Please try again.", "error")
    finally:
        cur.close(); conn.close()
    return redirect(url_for("dashboard"))

@app.route("/admin/schedules", methods=["POST"])
@login_required
@role_required("admin")
def create_schedule():
    schedule_date = request.form.get("schedule_date")
    start_time = request.form.get("start_time")
    end_time = request.form.get("end_time")
    capacity = request.form.get("capacity", type=int)
    try:
        if not schedule_date or not start_time or not end_time or not capacity or capacity < 1:
            raise ValueError()
        conn = get_db()
        cur = conn.cursor()
        cur.execute(
            """INSERT INTO schedules (schedule_date, start_time, end_time, capacity, created_by)
               VALUES (%s, %s, %s, %s, %s)""",
            (schedule_date, start_time, end_time, capacity, session["user_id"]),
        )
        conn.commit()
        cur.close(); conn.close()
        flash("Schedule created successfully.", "success")
    except ValueError:
        flash("Enter a valid date, time, and capacity.", "error")
    except mysql.connector.Error:
        flash("Could not create schedule. Check that the time slot does not already exist.", "error")
    return redirect(url_for("dashboard"))

@app.route("/admin/appointment/<int:appointment_id>/<action>", methods=["POST"])
@login_required
@role_required("admin")
def update_appointment(appointment_id, action):
    status_map = {"confirm": "confirmed", "reject": "rejected"}
    if action not in status_map:
        flash("Invalid appointment action.", "error")
        return redirect(url_for("dashboard"))
    conn = get_db()
    cur = conn.cursor()
    cur.execute(
        """UPDATE appointments SET appointment_status=%s, reviewed_by=%s, reviewed_at=NOW()
           WHERE appointment_id=%s AND appointment_status='pending'""",
        (status_map[action], session["user_id"], appointment_id),
    )
    conn.commit()
    changed = cur.rowcount
    cur.close(); conn.close()
    flash("Appointment updated." if changed else "No pending appointment was found.", "success" if changed else "error")
    return redirect(url_for("dashboard"))

@app.route("/medical/appointment/<int:appointment_id>/checkin", methods=["POST"])
@login_required
@role_required("medical_staff")
def checkin(appointment_id):
    conn = get_db()
    cur = conn.cursor()
    cur.execute(
        """UPDATE appointments SET appointment_status='checked_in'
           WHERE appointment_id=%s AND appointment_status='confirmed'""",
        (appointment_id,),
    )
    conn.commit()
    changed = cur.rowcount
    cur.close(); conn.close()
    flash("Donor checked in." if changed else "Only confirmed appointments can be checked in.", "success" if changed else "error")
    return redirect(url_for("dashboard"))

@app.route("/medical/appointment/<int:appointment_id>/record", methods=["POST"])
@login_required
@role_required("medical_staff")
def record_donation(appointment_id):
    screening = request.form.get("screening_outcome")
    outcome = request.form.get("donation_outcome")
    volume = request.form.get("volume_ml", type=int)
    if screening not in ("eligible", "deferred", "not_completed") or outcome not in ("donated", "not_donated"):
        flash("Select valid screening and donation outcomes.", "error")
        return redirect(url_for("dashboard"))
    if outcome == "donated" and (not volume or volume < 1):
        flash("Enter the recorded donation volume.", "error")
        return redirect(url_for("dashboard"))
    conn = get_db()
    cur = conn.cursor(dictionary=True)
    try:
        conn.start_transaction()
        cur.execute("SELECT donor_id FROM appointments WHERE appointment_id=%s AND appointment_status='checked_in' FOR UPDATE", (appointment_id,))
        appt = cur.fetchone()
        if not appt:
            raise ValueError("Appointment must be checked in before recording its outcome.")
        cur.execute(
            """INSERT INTO donation_records
               (appointment_id, donor_id, recorded_by, screening_outcome, donation_outcome, donation_date, volume_ml)
               VALUES (%s, %s, %s, %s, %s, CURDATE(), %s)""",
            (appointment_id, appt["donor_id"], session["user_id"], screening, outcome, volume if outcome == "donated" else None),
        )
        cur.execute("UPDATE appointments SET appointment_status='completed' WHERE appointment_id=%s", (appointment_id,))
        conn.commit()
        flash("Visit outcome saved.", "success")
    except (ValueError, mysql.connector.Error) as exc:
        conn.rollback()
        flash(str(exc) if isinstance(exc, ValueError) else "Could not save the visit outcome.", "error")
    finally:
        cur.close(); conn.close()
    return redirect(url_for("dashboard"))

if __name__ == "__main__":
    app.run(debug=True)
