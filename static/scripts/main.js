// static/scripts/main.js  (aggiornato)
// Inizializza la mappa TomTom
tt.setProductInfo("TrafficApp", "1.0");
const apiKey = 'OBpg2V8lVkAL7JN7VAhRCRPV39f3mAMS';

// Stato corrente e storico
let currentCity = 'Roma';
let historyData = JSON.parse(localStorage.getItem('progetto_finale') || '[]');

// Crea la mappa
const map = tt.map({
  key: apiKey,
  container: 'map',
  center: [12.4964, 41.9028],
  zoom: 11,
  traffic: { flow: true }
});

// Bounding boxes per città
const cityCoordinates = {
  "Roma": [12.4964, 41.9028], "Milano": [9.19, 45.4642], "Napoli": [14.2681, 40.8518],
  "Torino": [7.6869, 45.0703], "Palermo": [13.3615, 38.1157], "Bologna": [11.3426, 44.4949]
};
const cityBBoxes = {
  "Roma": [41.6, 12.2, 42.1, 12.7], "Milano": [45.35, 8.9, 45.6, 9.3],
  "Napoli": [40.75, 14.1, 40.95, 14.35], "Torino": [44.95, 7.55, 45.15, 7.8],
  "Palermo": [38.05, 13.25, 38.2, 13.45], "Bologna": [44.42, 11.25, 44.55, 11.45]
};

const incidentCategoryLabels = {
  0: "Unknown",
  1: "Accident",
  2: "Fog",
  3: "Dangerous Conditions",
  4: "Rain",
  5: "Ice",
  6: "Roadworks",
  7: "Wind",
  8: "Lane Closed",
  9: "Lane Closed",
  10: "Road Closed",
  11: "Traffic Jam",
  12: "Detour",
  13: "Cluster",
  14: "Broken Down Vehicle",
  15: "Objects on Road",
  16: "Animal on Road",
  17: "People on Road",
  18: "Vehicle Wrong Direction",
  19: "Rescue Operation",
  20: "Slippery Road",
  21: "Poor Visibility",
  22: "Fire",
  23: "Long Term Roadworks",
  24: "Narrow Lanes",
  25: "Other"
};

let incidentMarkers = [];
function clearMarkers() {
  incidentMarkers.forEach(m => m.remove());
  incidentMarkers = [];
}

function drawBBoxArea(bbox) {
  map.once('idle', () => {
    const [minLat, minLon, maxLat, maxLon] = bbox;
    const polygon = {
      type: 'Feature',
      geometry: { type: 'Polygon', coordinates: [[
        [minLon, minLat], [minLon, maxLat], [maxLon, maxLat], [maxLon, minLat], [minLon, minLat]
      ]]
    }};
    if (map.getLayer('bbox')) map.removeLayer('bbox');
    if (map.getSource('bbox')) map.removeSource('bbox');
    map.addSource('bbox', { type: 'geojson', data: polygon });
  });
}

// Salva un'istanza nello storico (localStorage + POST al server)
function saveHistoryEntry(entry) {
  // → Salvataggio in localStorage come prima
  historyData.push(entry);
  localStorage.setItem('progetto_finale', JSON.stringify(historyData));

  // → Mappo le proprietà in snake_case e INVIO al server Flask
  const payload = {
    city:             entry.city,
    start_point:      entry.start,
    end_point:        entry.end,
    distance:         entry.distance,
    duration:         entry.duration,
    current_speed:    entry.currentSpeed,
    free_flow_speed:  entry.freeFlowSpeed,
    congestion_level: entry.level,
    incident_count:   entry.incidentCount,
    roadworks_count:  entry.roadworksCount,
    co2_estimate:     entry.co2
  };

  fetch('/save_history', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  })
  .then(res => {
    if (!res.ok) throw new Error(res.statusText);
    return res.json();
  })
  .then(json => console.log('Salvato su DB:', json.status))
  .catch(err => console.error('Errore salvataggio DB:', err));
}

//C02
function calculateCO2(currentSpeed, congestionLevel, bbox) {
  const [minLat, minLon, maxLat, maxLon] = bbox;
  const earthRadiusKm = 6371;
  const latDiff = maxLat - minLat;
  const lonDiff = maxLon - minLon;
  const avgLat = (maxLat + minLat) / 2;
  
  const areaKm2 = Math.abs(latDiff * (Math.PI / 180) * earthRadiusKm * lonDiff * (Math.PI / 180) * earthRadiusKm * Math.cos(avgLat * Math.PI / 180));
  
  let congestionFactor = 1;
  if (congestionLevel === "Alta") congestionFactor = 1.5;
  else if (congestionLevel === "Moderata") congestionFactor = 1.2;

  const emissions = areaKm2 * (100 / currentSpeed) * congestionFactor * 0.2;
  
  return emissions.toFixed(2);
}


function updateSidebar(current, freeFlow, level, total, works, bbox) {
  document.getElementById('currentSpeed').textContent = current.toFixed(1);
  document.getElementById('freeFlowSpeed').textContent = freeFlow.toFixed(1);
  document.getElementById('congestionLevel').textContent = level;
  document.getElementById('incidentCount').textContent = total;
  document.getElementById('roadworksCount').textContent = works;
  document.getElementById('co2Estimate').textContent = calculateCO2(current, level, bbox) + ' kg';
  document.getElementById('lastUpdate').textContent = new Date().toLocaleString();
}

async function loadData(city, coords) {
  currentCity = city;
  map.flyTo({ center: coords, zoom: 12 });
  const bbox = cityBBoxes[city];
  drawBBoxArea(bbox);

  // URL per dati
  const [minLat, minLon, maxLat, maxLon] = bbox;
  const flowUrl = `https://api.tomtom.com/traffic/services/4/flowSegmentData/absolute/10/json?point=${coords[1]},${coords[0]}&unit=KMPH&key=${apiKey}`;
  const incidentUrl = `https://api.tomtom.com/traffic/services/5/incidentDetails?bbox=${minLon},${minLat},${maxLon},${maxLat}&key=${apiKey}&language=it-IT`;

  try {
    const [flowData, incidentData] = await Promise.all([fetch(flowUrl), fetch(incidentUrl)]).then(res => Promise.all(res.map(r => r.json())));
    const flow = flowData.flowSegmentData;
    const current = flow.currentSpeed || 0;
    const freeFlow = flow.freeFlowSpeed || 1;
    const ratio = current / freeFlow;
    const level = ratio > 0.8 ? 'Bassa' : ratio > 0.5 ? 'Moderata' : 'Alta';

    const incidents = incidentData.incidents || [];
    let totalCount = 0, roadworksCount = 0;
    const markers = [];
    incidents.forEach(inc => {
      const cat = inc.properties.iconCategory;
      const label = incidentCategoryLabels[cat] || 'Evento';
      const coordsList = inc.geometry.coordinates;
      if (inc.geometry.type === 'Point') markers.push({ coord: coordsList, cat, label });
      else if (inc.geometry.type === 'LineString') coordsList.forEach(c => markers.push({ coord: c, cat, label }));
      totalCount++;
      if (cat === 6) roadworksCount++;
    });

function getDistance(coordA, coordB) {
  const toRad = deg => deg * Math.PI / 180;
  const [lng1, lat1] = coordA;
  const [lng2, lat2] = coordB;
  const R = 6371000; // raggio Terra in metri
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat/2) ** 2 +
            Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
            Math.sin(dLng/2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c; // distanza in metri
}

// 2) Filtro "uno sì, uno no" per marker troppo vicini
const minDistance = 200; // soglia in metri
let lastAddedCoord = null;
let toggle = true; // alterna aggiunta o salto
const filteredMarkers = markers.filter(item => {
  if (!lastAddedCoord) {
    // primo marker: lo aggiungiamo sempre
    lastAddedCoord = item.coord;
    return true;
  }
  const d = getDistance(lastAddedCoord, item.coord);
  if (d < minDistance) {
    // troppo vicino: alterniamo
    toggle = !toggle;
    if (toggle) {
      lastAddedCoord = item.coord;
      return true;
    }
    return false;
  } else {
    // sufficientemente lontano: aggiungiamo e resettiamo alternanza
    lastAddedCoord = item.coord;
    toggle = true;
    return true;
  }
});

// 3) Usa filteredMarkers anziché markers
clearMarkers();
filteredMarkers.forEach(item => {
  const marker = new tt.Marker({ color: item.cat === 6 ? 'orange' : 'red' })
    .setLngLat(item.coord)
    .setPopup(new tt.Popup({ offset: 30 }).setText(item.label))
    .addTo(map);
  incidentMarkers.push(marker);
});

    updateSidebar(current, freeFlow, level, totalCount, roadworksCount, bbox);
    // Salvataggio storico a ogni caricamento
    saveHistoryEntry({
      timestamp: new Date().toISOString(),
      city,
      currentSpeed: current,
      freeFlowSpeed: freeFlow,
      level,
      incidentCount: totalCount,
      roadworksCount,
      co2: calculateCO2(current, level, bbox)
    });
  } catch (e) {
    console.error('Errore caricamento dati:', e);
  }
}

// Cambio città
document.getElementById('citySelect').addEventListener('change', e => loadData(e.target.value, cityCoordinates[e.target.value]));

// Calcola percorso
function calculateRoute() {
  const startStreet = document.getElementById("start").value;
  const endStreet = document.getElementById("end").value;
  const city = document.getElementById("citySelect").value;
  const fullStart = `${startStreet}, ${city}, Italia`;
  const fullEnd = `${endStreet}, ${city}, Italia`;

  Promise.all([
      tt.services.fuzzySearch({ key: apiKey, query: fullStart }),
      tt.services.fuzzySearch({ key: apiKey, query: fullEnd })
  ])
  .then(([startResult, endResult]) => {
      const startPos = startResult.results[0].position;
      const endPos = endResult.results[0].position;

      return tt.services.calculateRoute({
          key: apiKey,
          traffic: true,
          locations: [startPos, endPos]
      });
  })
  .then(routeData => {
      const geoJson = {
          type: "Feature",
          geometry: {
              type: "LineString",
              coordinates: routeData.toGeoJson().features[0].geometry.coordinates
          }
      };

      if (map.getLayer('route')) map.removeLayer('route');
      if (map.getSource('route')) map.removeSource('route');

      map.addSource('route', { type: 'geojson', data: geoJson });

      map.addLayer({
          id: 'route',
          type: 'line',
          source: 'route',
          paint: {
              'line-color': '#4a90e2',
              'line-width': 5
          }
      });

      const summary = routeData.routes[0].summary;
      alert(`🚗 Distanza: ${(summary.lengthInMeters / 1000).toFixed(2)} km\n🕒 Durata stimata: ${(summary.travelTimeInSeconds / 60).toFixed(1)} minuti`);

  })
  .catch(err => {
      console.error("Errore nel calcolo del percorso:", err);
      alert("Errore nel calcolo del percorso. Verifica i nomi delle vie.");
  });
}

// Caricamento iniziale + aggiornamento e salvataggio automatico ogni 5 minuti
document.addEventListener('DOMContentLoaded', () => {
  loadData(currentCity, cityCoordinates[currentCity]);
  setInterval(() => {
    loadData(currentCity, cityCoordinates[currentCity]);
  }, 5 * 60 * 1000); // ogni 5 minuti
});