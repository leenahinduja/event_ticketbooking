-- Run this file on BOTH databases: ticket_booking and ticket_booking_test

CREATE TABLE IF NOT EXISTS users (
    id          BIGINT AUTO_INCREMENT PRIMARY KEY,
    name        VARCHAR(100) NOT NULL,
    email       VARCHAR(150) NOT NULL UNIQUE,
    password    VARCHAR(100) NOT NULL,              -- BCrypt hash only
    role        VARCHAR(10)  NOT NULL DEFAULT 'USER',
    created_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_users_role CHECK (role IN ('USER', 'ADMIN'))
);

CREATE TABLE IF NOT EXISTS events (
    id               BIGINT AUTO_INCREMENT PRIMARY KEY,
    event_code       VARCHAR(30)   NOT NULL UNIQUE,
    name             VARCHAR(150)  NOT NULL,
    venue            VARCHAR(150)  NOT NULL,
    category         VARCHAR(30)   NOT NULL,
    event_date_time  DATETIME      NOT NULL,
    ticket_price     DECIMAL(10,2) NOT NULL,
    seats_available  INT           NOT NULL,
    CONSTRAINT chk_events_price CHECK (ticket_price >= 0),
    CONSTRAINT chk_events_seats CHECK (seats_available >= 0)
);

CREATE TABLE IF NOT EXISTS bookings (
    id           BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id      BIGINT        NOT NULL,
    event_id     BIGINT        NOT NULL,
    tickets      INT           NOT NULL,
    total_price  DECIMAL(12,2) NOT NULL,
    booked_at    DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
    status       VARCHAR(10)   NOT NULL DEFAULT 'CONFIRMED',
    CONSTRAINT fk_bookings_user  FOREIGN KEY (user_id)  REFERENCES users (id),
    CONSTRAINT fk_bookings_event FOREIGN KEY (event_id) REFERENCES events (id),
    CONSTRAINT chk_bookings_tickets CHECK (tickets >= 1),
    CONSTRAINT chk_bookings_status  CHECK (status IN ('CONFIRMED', 'CANCELLED'))
);
