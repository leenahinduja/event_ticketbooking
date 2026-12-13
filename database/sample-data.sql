-- Sample upcoming events for demo/local exploration.
-- Run ONCE on the development database (ticket_booking) ONLY. Never run on ticket_booking_test.

INSERT INTO events (event_code, name, venue, category, event_date_time, ticket_price, seats_available) VALUES
    ('SMP001', 'Arijit Live Under the Stars', 'DY Patil Stadium, Navi Mumbai', 'concert', '2027-02-14 19:30:00', 2499.00, 180),
    ('SMP002', 'India Cloud & AI Summit', 'BIEC Convention Centre, Bengaluru', 'conference', '2027-03-08 09:30:00', 1499.00, 120),
    ('SMP003', 'Mumbai vs Chennai T20 Clash', 'Wankhede Stadium, Mumbai', 'sports', '2027-03-22 19:00:00', 1200.00, 8),
    ('SMP004', 'Mughal-e-Azam Stage Musical', 'NCPA Jamshed Bhabha Theatre, Mumbai', 'theatre', '2027-04-05 18:30:00', 1850.00, 65),
    ('SMP005', 'Delhi Indie Rock Night', 'Jawaharlal Nehru Stadium, New Delhi', 'concert', '2027-04-18 20:00:00', 899.00, 6),
    ('SMP006', 'Deccan Stand-Up Special', 'Shilpakala Vedika, Hyderabad', 'comedy', '2027-05-02 20:00:00', 599.00, 90),
    ('SMP007', 'Monsoon Craft & Music Fest', 'Palace Grounds, Bengaluru', 'festival', '2027-06-12 16:00:00', 750.00, 240),
    ('SMP008', 'FinTech Leaders Conclave', 'Jio World Convention Centre, Mumbai', 'conference', '2027-07-10 10:00:00', 2999.00, 75);
