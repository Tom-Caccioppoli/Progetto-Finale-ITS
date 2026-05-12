-- Crea la tabella history con tutti i campi necessari
CREATE TABLE IF NOT EXISTS history (
    id SERIAL PRIMARY KEY,
    city VARCHAR(100),
    start_point VARCHAR(255),
    end_point VARCHAR(255),
    distance DECIMAL,
    duration DECIMAL,
    current_speed DECIMAL,
    free_flow_speed DECIMAL,
    congestion_level VARCHAR(50),
    incident_count INTEGER,
    roadworks_count INTEGER,
    co2_estimate DECIMAL,
    request_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);