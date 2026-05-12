const apiKey = 'OBpg2V8lVkAL7JN7VAhRCRPV39f3mAMS';
const map = tt.map({
    key: apiKey,
    container: 'map',
    center: [12.4964, 41.9028],
    zoom: 11,
    traffic: { flow: true }
});

const cityCoordinates = {
    "Roma": [12.4964, 41.9028], "Milano": [9.19, 45.4642], "Napoli": [14.2681, 40.8518],
    "Torino": [7.6869, 45.0703], "Palermo": [13.3615, 38.1157], "Bologna": [11.3426, 44.4949]
};

const cityBBoxes = {
    "Roma": [41.6, 12.2, 42.1, 12.7], "Milano": [45.35, 8.9, 45.6, 9.3],
    "Napoli": [40.75, 14.1, 40.95, 14.35], "Torino": [44.95, 7.55, 45.15, 7.8],
    "Palermo": [38.05, 13.25, 38.2, 13.45], "Bologna": [44.42, 11.25, 44.55, 11.45]
};

// Etichette per gli incidenti e lavori
const incidentCategoryLabels = {
    1: 'Incidente',
    2: 'Pericolo',
    3: 'Traffico intenso',
    4: 'Veicolo fermo',
    5: 'Fortissimo ingorgo',
    6: 'Lavori in corso'
};

let incidentMarkers = [];
function clearMarkers() {
    incidentMarkers.forEach(marker => marker.remove());
    incidentMarkers = [];
}

function calculateCO2(currentSpeed, congestionLevel, bbox) {
    const [minLat, minLon, maxLat, maxLon] = bbox;
    const earthRadiusKm = 6371;
    const latDiff = maxLat - minLat;
    const lonDiff = maxLon - minLon;
    const avgLat = (maxLat + minLat) / 2;
    const areaKm2 = Math.abs(
        latDiff * (Math.PI / 180) * earthRadiusKm *
        lonDiff * (Math.PI / 180) * earthRadiusKm *
        Math.cos(avgLat * Math.PI / 180)
    );
    let congestionFactor = (congestionLevel === 'Alta') ? 1.5 :
        (congestionLevel === 'Moderata') ? 1.2 : 1;
    return (areaKm2 * (100 / currentSpeed) * congestionFactor * 0.2).toFixed(2);
}

function updateSidebar(currentSpeed, freeFlowSpeed, congestion, incidentCount, roadworksCount, bbox) {
    document.getElementById("currentSpeed").textContent = currentSpeed.toFixed(1);
    document.getElementById("freeFlowSpeed").textContent = freeFlowSpeed.toFixed(1);
    document.getElementById("congestionLevel").textContent = congestion;
    document.getElementById("incidentCount").textContent = incidentCount;
    document.getElementById("roadworksCount").textContent = roadworksCount;
    document.getElementById("co2Estimate").textContent = calculateCO2(currentSpeed, congestion, bbox) + " kg";
    document.getElementById("lastUpdate").textContent = new Date().toLocaleString();
}

function addIncidentMarkers(incidents) {
    clearMarkers();
    incidents.forEach(i => {
        if (i.geometry?.type === 'Point') {
            const [lon, lat] = i.geometry.coordinates;
            const cat = i.properties.iconCategory;
            const label = incidentCategoryLabels[cat] || '';
            const popup = new tt.Popup({ offset: 30 }).setText(label);
            const marker = new tt.Marker({ color: cat === 6 ? 'orange' : 'red' })
                .setLngLat([lon, lat])
                .setPopup(popup)
                .addTo(map);
            incidentMarkers.push(marker);
        }
    });
}

function loadData(city, coords) {
    map.flyTo({ center: coords, zoom: 12 });
    const bbox = cityBBoxes[city];
    const [minLat, minLon, maxLat, maxLon] = bbox;
    const flowUrl = `https://api.tomtom.com/traffic/services/4/flowSegmentData/absolute/10/json?point=${coords[1]},${coords[0]}&unit=KMPH&key=${apiKey}`;
    const incidentUrl = `https://api.tomtom.com/traffic/services/5/incidentDetails?bbox=${minLon},${minLat},${maxLon},${maxLat}&key=${apiKey}&language=it-IT`;

    Promise.all([
        fetch(flowUrl).then(res => res.json()),
        fetch(incidentUrl).then(res => res.json())
    ])
    .then(([flowData, incidentData]) => {
        const flow = flowData.flowSegmentData;
        const current = flow.currentSpeed || 0;
        const freeFlow = flow.freeFlowSpeed || 1;
        const ratio = current / freeFlow;
        let congestionLevel = 'Alta';
        if (ratio > 0.8) congestionLevel = 'Bassa';
        else if (ratio > 0.5) congestionLevel = 'Moderata';

        const incidents = incidentData.incidents || [];
        const roadworksCount = incidents.filter(i => i.properties.iconCategory === 6).length;
        addIncidentMarkers(incidents);
        updateSidebar(current, freeFlow, congestionLevel, incidents.length, roadworksCount, bbox);
    })
    .catch(err => console.error("Errore nel caricamento dati:", err));
}

document.getElementById("citySelect").addEventListener("change", e => {
    loadData(e.target.value, cityCoordinates[e.target.value]);
});

loadData("Roma", cityCoordinates["Roma"]);