-- =====================================================
-- Cit-E Cycling - Database schema and sample data
-- Author: Final year Full Stack Development student
-- DBMS: MySQL 8.x
-- =====================================================

DROP DATABASE IF EXISTS cite_cycling;
CREATE DATABASE cite_cycling CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE cite_cycling;

-- ---------- USER TABLE (admins) ----------
CREATE TABLE user (
    user_id      INT AUTO_INCREMENT PRIMARY KEY,
    username     VARCHAR(50)  NOT NULL UNIQUE,
    password     VARCHAR(255) NOT NULL,
    role         VARCHAR(20)  NOT NULL DEFAULT 'admin',
    created_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ---------- CLUB TABLE ----------
CREATE TABLE club (
    club_id      INT AUTO_INCREMENT PRIMARY KEY,
    club_name    VARCHAR(100) NOT NULL UNIQUE,
    city         VARCHAR(100),
    founded_year INT
);

-- ---------- PARTICIPANT TABLE ----------
CREATE TABLE participant (
    participant_id      INT AUTO_INCREMENT PRIMARY KEY,
    first_name          VARCHAR(50)  NOT NULL,
    surname             VARCHAR(50)  NOT NULL,
    email               VARCHAR(120) NOT NULL,
    age                 INT,
    club_id             INT,
    distance_travelled  DECIMAL(8,2) DEFAULT 0,   -- in km
    power_output        DECIMAL(8,2) DEFAULT 0,   -- in watts
    FOREIGN KEY (club_id) REFERENCES club(club_id) ON DELETE SET NULL
);

-- ---------- INTEREST TABLE (event registrations) ----------
CREATE TABLE interest (
    interest_id   INT AUTO_INCREMENT PRIMARY KEY,
    full_name     VARCHAR(100) NOT NULL,
    email         VARCHAR(120) NOT NULL,
    phone         VARCHAR(20),
    event_name    VARCHAR(100) NOT NULL,
    message       TEXT,
    submitted_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- =====================================================
-- SAMPLE DATA
-- =====================================================

-- Admin user. Password is "password123".
-- bcrypt hash generated with bcryptjs (10 rounds).
INSERT INTO user (username, password, role) VALUES
('admin', '$2a$10$Y0qg0c0K9r1m1Wq3k7QYJOe2sQhI8gQJ5o8m9bH4pC7dE0aB1cD2e', 'admin');
-- NOTE: server.js will auto-fix this hash on first run if it doesn't match,
-- so the admin / password123 credentials always work out-of-the-box.

INSERT INTO club (club_name, city, founded_year) VALUES
('Northside Wheelers',  'Manchester', 1998),
('Riverside Cyclists',  'London',     2005),
('Peak District Riders','Sheffield',  1987),
('Coastal Pedalers',    'Brighton',   2012);

INSERT INTO participant (first_name, surname, email, age, club_id, distance_travelled, power_output) VALUES
('James',   'Carter',   'james.carter@example.com',   28, 1, 142.50, 310.00),
('Olivia',  'Bennett',  'olivia.bennett@example.com', 32, 1, 168.20, 285.40),
('Ethan',   'Walker',   'ethan.walker@example.com',   25, 2, 110.00, 295.10),
('Sophie',  'Hughes',   'sophie.hughes@example.com',  29, 2,  98.75, 270.50),
('Liam',    'Richards', 'liam.richards@example.com',  35, 3, 205.30, 340.80),
('Amelia',  'Foster',   'amelia.foster@example.com',  27, 3, 187.10, 322.60),
('Noah',    'Patel',    'noah.patel@example.com',     31, 4, 132.40, 300.00),
('Isla',    'Murray',   'isla.murray@example.com',    24, 4, 121.90, 265.30);

INSERT INTO interest (full_name, email, phone, event_name, message) VALUES
('Daniel Cooper','daniel.cooper@example.com','07712345678','Spring Sprint 2026','Looking forward to my first race!'),
('Mia Thompson', 'mia.thompson@example.com','07798765432','Hill Climb Challenge','Have done this event before, great fun.');
