document.addEventListener('DOMContentLoaded', () => {
  fetch('/get_history')
    .then(res => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.json();
    })
    .then(data => {
      console.log('Dati ricevuti per il grafico:', data);

      const tableBody = document.getElementById('historyData');
      tableBody.innerHTML = '';

      const labels = [];
      const co2Values = [];

      data.forEach(entry => {
        // ✂️ Salta se co2_estimate è null o NaN
        if (entry.co2_estimate === null || isNaN(entry.co2_estimate)) return;

        const row = document.createElement('tr');
        row.innerHTML = `
          <td>${entry.request_time}</td>
          <td>${entry.city}</td>
          <td>${entry.current_speed?.toFixed(1) ?? '-'}</td>
          <td>${entry.congestion_level ?? '-'}</td>
          <td>${entry.incident_count}</td>
          <td>${entry.roadworks_count}</td>
          <td>${entry.co2_estimate}</td>
        `;
        tableBody.appendChild(row);

        labels.push(entry.request_time);
        co2Values.push(parseFloat(entry.co2_estimate));
      });

      const canvas = document.getElementById("co2Chart");
      if (canvas && co2Values.length > 0) {
        const ctx = canvas.getContext("2d");

        if (window.co2ChartInstance) {
          window.co2ChartInstance.destroy();
        }

        window.co2ChartInstance = new Chart(ctx, {
          type: "line",
          data: {
            labels: labels,
            datasets: [{
              label: "CO₂ (kg)",
              data: co2Values,
              backgroundColor: "rgba(8, 136, 72, 0.5)",
              borderColor: "rgb(24, 202, 202)",
              borderWidth: 2,
              tension: 0.3
            }]
          },
          options: {
            responsive: true,
            scales: {
              y: {
                beginAtZero: true,
                suggestedMax: Math.max(...co2Values) * 1.1
              }
            }
          }
        });
      } else {
        console.warn("Nessun dato valido per il grafico.");
      }
    })
    .catch(err => console.error('Errore caricamento storico:', err));
});
