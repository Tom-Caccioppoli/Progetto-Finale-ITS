from flask import Flask, request, jsonify, render_template
import psycopg2

app = Flask(__name__)

# Connessione al database PostgreSQL
conn = psycopg2.connect(
    dbname="progetto_finale",
    user="postgres",
    password="postgres",
    host="localhost",
    port=5432
)

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/history')
def history():
    return render_template('history.html')

@app.route('/save_history', methods=['POST'])
def save_history():
    data = request.json
    with conn.cursor() as cur:
        cur.execute("""
            INSERT INTO history
            (city, start_point, end_point, distance, duration, current_speed,
             free_flow_speed, congestion_level, incident_count, roadworks_count, co2_estimate)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
        """, (
            data.get('city'),
            data.get('start'),
            data.get('end'),
            data.get('distance'),
            data.get('duration'),
            data.get('current_speed'),
            data.get('free_flow_speed'),
            data.get('congestion_level'),
            data.get('incident_count'),
            data.get('roadworks_count'),
            data.get('co2_estimate')
        ))
        conn.commit()
    return jsonify({"status": "saved"}), 200

@app.route('/get_history', methods=['GET'])
def get_history():
    cur = conn.cursor()
    cur.execute("""
        SELECT
          city,
          start_point,
          end_point,
          distance,
          duration,
          current_speed,
          free_flow_speed,
          congestion_level,
          incident_count,
          roadworks_count,
          co2_estimate,
          request_time
        FROM history
        ORDER BY request_time DESC
    """)
    rows = cur.fetchall()
    history_list = []

    for row in rows:
        history_list.append({
            "city":              row[0],
            "start":             row[1] or None,
            "end":               row[2] or None,
            "distance":          float(row[3]) if row[3] is not None else None,
            "duration":          float(row[4]) if row[4] is not None else None,
            "current_speed":     float(row[5]) if row[5] is not None else None,
            "free_flow_speed":   float(row[6]) if row[6] is not None else None,
            "congestion_level":  row[7] or None,
            "incident_count":    int(row[8])   if row[8] is not None else None,
            "roadworks_count":   int(row[9])   if row[9] is not None else None,
            "co2_estimate":      float(row[10]) if row[10] is not None else None,
            "request_time":      row[11].isoformat()
        })

    return jsonify(history_list)

if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5000, debug=True)
