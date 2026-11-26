-- LifeLink Blood Donation Appointment Scheduling and Management System
-- MySQL 8.0+
-- Create/import this file using phpMyAdmin, MySQL Workbench, or the MySQL CLI.

CREATE DATABASE IF NOT EXISTS lifelink_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE lifelink_db;

-- 1. User accounts and roles
CREATE TABLE users (
    user_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    full_name VARCHAR(150) NOT NULL,
    email VARCHAR(190) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    contact_number VARCHAR(30),
    role ENUM('donor', 'admin', 'medical_staff') NOT NULL DEFAULT 'donor',
    account_status ENUM('active', 'inactive', 'suspended') NOT NULL DEFAULT 'active',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- 2. Donor-specific information
CREATE TABLE donors (
    donor_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL UNIQUE,
    date_of_birth DATE,
    sex ENUM('female', 'male', 'other', 'prefer_not_to_say'),
    blood_type ENUM('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-') NULL,
    address TEXT,
    emergency_contact_name VARCHAR(150),
    emergency_contact_number VARCHAR(30),
    privacy_consent BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_donors_user FOREIGN KEY (user_id)
        REFERENCES users(user_id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 3. Appointment schedules created by administrators
CREATE TABLE schedules (
    schedule_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    schedule_date DATE NOT NULL,
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    capacity SMALLINT UNSIGNED NOT NULL,
    slot_status ENUM('available', 'closed') NOT NULL DEFAULT 'available',
    created_by BIGINT UNSIGNED,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_schedules_admin FOREIGN KEY (created_by)
        REFERENCES users(user_id) ON DELETE SET NULL,
    CONSTRAINT chk_schedule_time CHECK (end_time > start_time),
    CONSTRAINT chk_schedule_capacity CHECK (capacity > 0),
    UNIQUE KEY uq_schedule_slot (schedule_date, start_time, end_time)
) ENGINE=InnoDB;

-- 4. Donor appointment bookings
CREATE TABLE appointments (
    appointment_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    reference_code VARCHAR(40) NOT NULL UNIQUE,
    donor_id BIGINT UNSIGNED NOT NULL,
    schedule_id BIGINT UNSIGNED NOT NULL,
    appointment_status ENUM(
        'pending', 'confirmed', 'rescheduled', 'cancelled',
        'checked_in', 'completed', 'no_show', 'rejected'
    ) NOT NULL DEFAULT 'pending',
    qr_token_hash VARCHAR(255) UNIQUE,
    notes VARCHAR(500),
    reviewed_by BIGINT UNSIGNED,
    reviewed_at DATETIME,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_appointments_donor FOREIGN KEY (donor_id)
        REFERENCES donors(donor_id),
    CONSTRAINT fk_appointments_schedule FOREIGN KEY (schedule_id)
        REFERENCES schedules(schedule_id),
    CONSTRAINT fk_appointments_reviewer FOREIGN KEY (reviewed_by)
        REFERENCES users(user_id) ON DELETE SET NULL,
    INDEX idx_appointments_schedule_status (schedule_id, appointment_status),
    INDEX idx_appointments_donor_date (donor_id, created_at)
) ENGINE=InnoDB;

-- 5. Preliminary donor pre-screening questionnaire.
-- This is NOT a medical clearance or final eligibility decision.
CREATE TABLE pre_screening (
    screening_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    appointment_id BIGINT UNSIGNED NOT NULL,
    submitted_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    answers JSON NOT NULL,
    acknowledgement BOOLEAN NOT NULL DEFAULT FALSE,
    reviewed_by BIGINT UNSIGNED,
    review_notes VARCHAR(1000),
    CONSTRAINT fk_prescreen_appointment FOREIGN KEY (appointment_id)
        REFERENCES appointments(appointment_id) ON DELETE CASCADE,
    CONSTRAINT fk_prescreen_reviewer FOREIGN KEY (reviewed_by)
        REFERENCES users(user_id) ON DELETE SET NULL,
    INDEX idx_prescreen_appointment (appointment_id)
) ENGINE=InnoDB;

-- 6. Actual visit / donation outcome recorded by authorized medical staff
CREATE TABLE donation_records (
    donation_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    appointment_id BIGINT UNSIGNED NOT NULL UNIQUE,
    donor_id BIGINT UNSIGNED NOT NULL,
    recorded_by BIGINT UNSIGNED NOT NULL,
    screening_outcome ENUM('eligible', 'deferred', 'not_completed') NOT NULL,
    donation_outcome ENUM('donated', 'not_donated') NOT NULL,
    donation_date DATE NOT NULL,
    volume_ml SMALLINT UNSIGNED,
    clinical_notes TEXT,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_donation_appointment FOREIGN KEY (appointment_id)
        REFERENCES appointments(appointment_id),
    CONSTRAINT fk_donation_donor FOREIGN KEY (donor_id)
        REFERENCES donors(donor_id),
    CONSTRAINT fk_donation_staff FOREIGN KEY (recorded_by)
        REFERENCES users(user_id),
    CONSTRAINT chk_donation_volume CHECK (volume_ml IS NULL OR volume_ml > 0),
    INDEX idx_donation_donor_date (donor_id, donation_date)
) ENGINE=InnoDB;

-- 7. On-site queue / check-in information
CREATE TABLE queue_entries (
    queue_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    appointment_id BIGINT UNSIGNED NOT NULL UNIQUE,
    queue_number INT UNSIGNED NOT NULL,
    queue_status ENUM('waiting', 'serving', 'finished', 'skipped') NOT NULL DEFAULT 'waiting',
    checked_in_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    called_at DATETIME,
    completed_at DATETIME,
    CONSTRAINT fk_queue_appointment FOREIGN KEY (appointment_id)
        REFERENCES appointments(appointment_id) ON DELETE CASCADE,
    UNIQUE KEY uq_queue_number_per_day (queue_number, checked_in_at)
) ENGINE=InnoDB;

-- 8. Notifications for users
CREATE TABLE notifications (
    notification_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NOT NULL,
    title VARCHAR(150) NOT NULL,
    message TEXT NOT NULL,
    notification_type ENUM('appointment', 'announcement', 'reminder', 'system') NOT NULL DEFAULT 'system',
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_notifications_user FOREIGN KEY (user_id)
        REFERENCES users(user_id) ON DELETE CASCADE,
    INDEX idx_notifications_user_read (user_id, is_read, created_at)
) ENGINE=InnoDB;

-- 9. Center announcements
CREATE TABLE announcements (
    announcement_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    title VARCHAR(180) NOT NULL,
    content TEXT NOT NULL,
    published_by BIGINT UNSIGNED NOT NULL,
    publish_status ENUM('draft', 'published', 'archived') NOT NULL DEFAULT 'draft',
    published_at DATETIME,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_announcements_author FOREIGN KEY (published_by)
        REFERENCES users(user_id),
    INDEX idx_announcements_status_date (publish_status, published_at)
) ENGINE=InnoDB;

-- 10. Audit trail for important account and system actions
CREATE TABLE audit_logs (
    log_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED,
    action VARCHAR(120) NOT NULL,
    entity_type VARCHAR(80),
    entity_id BIGINT UNSIGNED,
    details JSON,
    ip_address VARCHAR(45),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_audit_user FOREIGN KEY (user_id)
        REFERENCES users(user_id) ON DELETE SET NULL,
    INDEX idx_audit_user_date (user_id, created_at),
    INDEX idx_audit_entity (entity_type, entity_id)
) ENGINE=InnoDB;

-- NOTE:
-- 1. Insert accounts through a backend application and hash passwords with
--    Argon2id or bcrypt. Never store plain-text passwords.
-- 2. Enforce role permissions in the backend on every protected operation.
-- 3. Before confirming a booking, use a database transaction and lock the
--    selected schedule row (SELECT ... FOR UPDATE), count active bookings,
--    and confirm only if count < capacity. This prevents overbooking.
-- 4. Generate QR tokens securely in the backend. Store only a token hash;
--    do not put medical information in the QR code.
-- 5. Preliminary questionnaire answers must not be treated as medical clearance.
--    Qualified medical staff make the final eligibility decision.
-- 6. Restrict access to pre-screening answers and clinical notes to authorized staff.
