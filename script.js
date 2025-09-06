// Pink Ocean ASOS Weather Map Viewer - Clean Version Without Filters
class PinkWeatherMap {
    constructor() {
        this.map = null;
        this.stations = [];
        this.filteredStations = [];
        this.weatherData = new Map();
        this.markers = [];
        this.charts = {};
        this.apiBaseUrl = 'https://sfc.windbornesystems.com';
        this.loadedStations = new Set();
        this.isLoading = false;
        
        // Weather condition colors based on geographic location
        this.conditionColors = {
            'hot': '#ff69b4',        // Pink - Hot regions
            'warm': '#ff8c00',       // Orange - Warm regions
            'cool': '#32cd32',       // Green - Cool regions
            'cold': '#4169e1'        // Blue - Cold regions
        };
        
        this.init();
    }

    async init() {
        this.showLoading(true, 'Initializing map...');
        await this.initializeMap();
        await this.loadStations();
        this.addStationMarkers();
        this.setupEventListeners();
        this.showLoading(false);
    }

    initializeMap() {
        // Initialize Leaflet map centered on the US
        this.map = L.map('map').setView([39.8283, -98.5795], 4);
        
        // Add custom pink ocean tiles
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '© OpenStreetMap contributors',
            maxZoom: 18
        }).addTo(this.map);
        
        // Custom map styling for pink ocean
        this.addPinkOceanStyling();
        
        console.log('Pink ocean map initialized! 🌸');
    }

    addPinkOceanStyling() {
        // Add custom CSS for pink ocean effect
        const style = document.createElement('style');
        style.textContent = `
            .leaflet-container {
                background: #ffe4e1 !important;
            }
            .leaflet-tile-pane {
                filter: hue-rotate(300deg) saturate(1.5) brightness(1.2);
            }
        `;
        document.head.appendChild(style);
    }

    async loadStations() {
        try {
            const response = await fetch(`${this.apiBaseUrl}/stations`);
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }
            this.stations = await response.json();
            this.filteredStations = [...this.stations];
            console.log(`Loaded ${this.stations.length} weather stations`);
        } catch (error) {
            console.error('Error loading stations:', error);
            this.showError('Failed to load weather stations. Please try again.');
        }
    }

    // Load weather data only when a station is clicked
    async loadStationWeatherData(stationId) {
        if (this.loadedStations.has(stationId)) {
            return this.weatherData.get(stationId);
        }
        
        try {
            const response = await fetch(`${this.apiBaseUrl}/historical_weather?station=${stationId}`);
            if (response.ok) {
                const weatherData = await response.json();
                if (weatherData && weatherData.points && weatherData.points.length > 0) {
                    this.weatherData.set(stationId, weatherData.points);
                    this.loadedStations.add(stationId);
                    return weatherData.points;
                }
            }
        } catch (error) {
            console.debug(`Failed to load weather for station ${stationId}:`, error);
        }
        return null;
    }

    // Categorize stations by geographic location
    determineStationCategory(station) {
        const lat = station.latitude;
        
        // Categorize by latitude
        if (lat > 60) {
            return 'cold'; // High latitude = cold
        } else if (lat > 45) {
            return 'cool'; // Mid-high latitude = cool
        } else if (lat > 30) {
            return 'warm'; // Mid latitude = warm
        } else {
            return 'hot'; // Low latitude = hot
        }
    }

    // Determine weather condition from actual data
    determineWeatherCondition(weatherData) {
        if (!weatherData || weatherData.length === 0) return 'clear';
        
        const latest = weatherData[weatherData.length - 1];
        const temp = latest.temperature || 0;
        const windSpeed = this.calculateWindSpeed(latest.wind_x || 0, latest.wind_y || 0);
        const precip = latest.precip || 0;
        const dewpoint = latest.dewpoint || 0;
        
        // Calculate humidity from temperature and dewpoint
        const humidity = this.calculateHumidity(temp, dewpoint);
        
        // Categorize based on weather data
        if (precip > 0.1) {
            return 'precip';
        } else if (windSpeed > 15) {
            return 'windy';
        } else if (windSpeed < 3) {
            return 'calm';
        } else if (humidity > 80) {
            return 'humid';
        } else if (humidity < 30) {
            return 'dry';
        } else if (temp > 80) {
            return 'hot';
        } else if (temp < 32) {
            return 'cold';
        } else if (temp > 60) {
            return 'warm';
        } else {
            return 'cool';
        }
    }

    calculateHumidity(temp, dewpoint) {
        if (temp === dewpoint) return 100;
        if (temp < dewpoint) return 100;
        return Math.max(0, Math.min(100, 100 - (temp - dewpoint) * 5));
    }

    getMarkerColor(condition) {
        return this.conditionColors[condition] || '#ffc0cb';
    }

    addStationMarkers() {
        // Clear existing markers
        this.markers.forEach(marker => this.map.removeLayer(marker));
        this.markers = [];

        this.filteredStations.forEach(station => {
            if (station.latitude && station.longitude) {
                // Use geographic categorization for initial color
                const category = this.determineStationCategory(station);
                const color = this.getMarkerColor(category);
                
                // Create appropriately sized markers
                const marker = L.circleMarker([station.latitude, station.longitude], {
                    radius: 8,
                    fillColor: color,
                    color: '#fff',
                    weight: 2,
                    opacity: 1,
                    fillOpacity: 0.8,
                    className: `weather-marker ${category}`
                });

                const stationName = station.station_name || 'Unknown Station';
                const location = this.getLocationInfo(station);

                marker.bindPopup(`
                    <div class="station-popup">
                        <h4>${stationName}</h4>
                        <p><strong>ID:</strong> ${station.station_id}</p>
                        <p><strong>Location:</strong> ${location}</p>
                        <p><strong>Region:</strong> ${category.toUpperCase()}</p>
                        <p><strong>Status:</strong> Click to load weather data</p>
                        <button onclick="pinkWeatherMap.loadStationDetails('${station.station_id}')" 
                                class="load-details-btn">Load Weather Data</button>
                    </div>
                `);

                marker.on('click', () => {
                    this.loadStationDetails(station.station_id);
                });

                marker.addTo(this.map);
                this.markers.push(marker);
            }
        });
    }

    getLocationInfo(station) {
        const name = station.station_name || '';
        const lat = station.latitude;
        const lng = station.longitude;
        
        let location = name || 'Unknown Location';
        if (lat && lng) {
            location += ` (${lat.toFixed(4)}, ${lng.toFixed(4)})`;
        }
        
        return location;
    }

    async loadStationDetails(stationId) {
        this.showLoading(true, 'Loading weather data...');
        
        const weatherData = await this.loadStationWeatherData(stationId);
        this.displayStationDetails(stationId, weatherData);
        
        // Update marker color based on actual weather condition
        this.updateMarkerColor(stationId, weatherData);
        
        this.showLoading(false);
    }

    updateMarkerColor(stationId, weatherData) {
        const condition = this.determineWeatherCondition(weatherData);
        const color = this.getMarkerColor(condition);
        
        // Find and update the marker
        const station = this.stations.find(s => s.station_id === stationId);
        if (!station) return;
        
        const marker = this.markers.find(m => 
            Math.abs(m.getLatLng().lat - station.latitude) < 0.001 &&
            Math.abs(m.getLatLng().lng - station.longitude) < 0.001
        );
        
        if (marker) {
            marker.setStyle({
                fillColor: color,
                className: `weather-marker ${condition}`
            });
        }
    }

    displayStationDetails(stationId, weatherData) {
        const station = this.stations.find(s => s.station_id === stationId);
        const stationInfo = document.getElementById('stationInfo');
        const chartsSection = document.getElementById('chartsSection');
        
        if (weatherData && weatherData.length > 0) {
            const latestData = weatherData[weatherData.length - 1];
            const condition = this.determineWeatherCondition(weatherData);
            const locationInfo = this.getLocationInfo(station);
            
            // Calculate wind speed and direction
            const windSpeed = this.calculateWindSpeed(latestData.wind_x || 0, latestData.wind_y || 0);
            const windDirection = this.calculateWindDirection(latestData.wind_x || 0, latestData.wind_y || 0);
            const humidity = this.calculateHumidity(latestData.temperature || 0, latestData.dewpoint || 0);
            
            stationInfo.innerHTML = `
                <div class="station-content">
                    <h4>${station ? station.station_name : 'Unknown Station'}</h4>
                    <div class="station-details">
                        <p><strong>Station ID:</strong> ${stationId}</p>
                        <p><strong>Location:</strong> ${locationInfo}</p>
                        <p><strong>Network:</strong> ${station ? station.station_network : 'Unknown'}</p>
                        <p><strong>Elevation:</strong> ${station && station.elevation ? `${station.elevation}m` : 'Unknown'}</p>
                        <p><strong>Timezone:</strong> ${station ? station.timezone : 'Unknown'}</p>
                    </div>
                    <div class="weather-metrics">
                        <div class="weather-metric">
                            <strong>🌡️ Temperature:</strong>
                            <span class="weather-value">${latestData.temperature ? `${latestData.temperature}°F` : 'N/A'}</span>
                        </div>
                        <div class="weather-metric">
                            <strong>💨 Wind Speed:</strong>
                            <span class="weather-value">${windSpeed.toFixed(1)} mph</span>
                        </div>
                        <div class="weather-metric">
                            <strong>🧭 Wind Direction:</strong>
                            <span class="weather-value">${windDirection}°</span>
                        </div>
                        <div class="weather-metric">
                            <strong>💧 Dewpoint:</strong>
                            <span class="weather-value">${latestData.dewpoint ? `${latestData.dewpoint}°F` : 'N/A'}</span>
                        </div>
                        <div class="weather-metric">
                            <strong>💧 Humidity:</strong>
                            <span class="weather-value">${humidity.toFixed(1)}%</span>
                        </div>
                        <div class="weather-metric">
                            <strong>👁️ Visibility:</strong>
                            <span class="weather-value">${latestData.visibility ? `${latestData.visibility} mi` : 'N/A'}</span>
                        </div>
                        <div class="weather-metric">
                            <strong>🔽 Pressure:</strong>
                            <span class="weather-value">${latestData.pressure ? `${latestData.pressure} inHg` : 'N/A'}</span>
                        </div>
                        <div class="weather-metric">
                            <strong>🌧️ Precipitation:</strong>
                            <span class="weather-value">${latestData.precip ? `${latestData.precip} in` : 'N/A'}</span>
                        </div>
                        <div class="weather-metric">
                            <strong>⏰ Last Updated:</strong>
                            <span class="weather-value">${new Date(latestData.timestamp || Date.now()).toLocaleString()}</span>
                        </div>
                    </div>
                </div>
            `;
            
            // Show charts section and create charts
            chartsSection.style.display = 'block';
            this.createCharts(weatherData);
        } else {
            stationInfo.innerHTML = `
                <div class="station-content">
                    <p class="placeholder">No weather data available for this station.</p>
                    <p><strong>Station ID:</strong> ${stationId}</p>
                    <p><strong>Location:</strong> ${station ? this.getLocationInfo(station) : 'Unknown'}</p>
                </div>
            `;
            chartsSection.style.display = 'none';
        }
    }

    calculateWindSpeed(windX, windY) {
        return Math.sqrt(windX * windX + windY * windY);
    }

    calculateWindDirection(windX, windY) {
        const radians = Math.atan2(windY, windX);
        const degrees = (radians * 180 / Math.PI + 360) % 360;
        return Math.round(degrees);
    }

    createCharts(weatherData) {
        // Prepare data for 7-day history
        const sevenDaysAgo = new Date();
        sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
        
        const recentData = weatherData.filter(data => 
            new Date(data.timestamp) >= sevenDaysAgo
        );
        
        const labels = recentData.map(data => 
            new Date(data.timestamp).toLocaleDateString()
        );
        
        // Temperature Chart
        this.createTemperatureChart(labels, recentData);
        
        // Wind Chart
        this.createWindChart(labels, recentData);
        
        // Pressure Chart
        this.createPressureChart(labels, recentData);
    }

    createTemperatureChart(labels, data) {
        const ctx = document.getElementById('temperatureChart').getContext('2d');
        
        if (this.charts.temperature) {
            this.charts.temperature.destroy();
        }
        
        this.charts.temperature = new Chart(ctx, {
            type: 'line',
            data: {
                labels: labels,
                datasets: [{
                    label: 'Temperature (°F)',
                    data: data.map(d => d.temperature || 0),
                    borderColor: '#ff69b4',
                    backgroundColor: 'rgba(255, 105, 180, 0.1)',
                    tension: 0.4,
                    fill: true
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        display: false
                    }
                },
                scales: {
                    y: {
                        beginAtZero: false,
                        grid: {
                            color: '#ffb6c1'
                        }
                    },
                    x: {
                        grid: {
                            color: '#ffb6c1'
                        }
                    }
                }
            }
        });
    }

    createWindChart(labels, data) {
        const ctx = document.getElementById('windChart').getContext('2d');
        
        if (this.charts.wind) {
            this.charts.wind.destroy();
        }
        
        this.charts.wind = new Chart(ctx, {
            type: 'line',
            data: {
                labels: labels,
                datasets: [{
                    label: 'Wind Speed (mph)',
                    data: data.map(d => this.calculateWindSpeed(d.wind_x || 0, d.wind_y || 0)),
                    borderColor: '#32cd32',
                    backgroundColor: 'rgba(50, 205, 50, 0.1)',
                    tension: 0.4,
                    fill: true
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        display: false
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        grid: {
                            color: '#ffb6c1'
                        }
                    },
                    x: {
                        grid: {
                            color: '#ffb6c1'
                        }
                    }
                }
            }
        });
    }

    createPressureChart(labels, data) {
        const ctx = document.getElementById('pressureChart').getContext('2d');
        
        if (this.charts.pressure) {
            this.charts.pressure.destroy();
        }
        
        this.charts.pressure = new Chart(ctx, {
            type: 'line',
            data: {
                labels: labels,
                datasets: [
                    {
                        label: 'Pressure (inHg)',
                        data: data.map(d => d.pressure || 0),
                        borderColor: '#4169e1',
                        backgroundColor: 'rgba(65, 105, 225, 0.1)',
                        tension: 0.4,
                        fill: true,
                        yAxisID: 'y'
                    },
                    {
                        label: 'Dewpoint (°F)',
                        data: data.map(d => d.dewpoint || 0),
                        borderColor: '#ff8c00',
                        backgroundColor: 'rgba(255, 140, 0, 0.1)',
                        tension: 0.4,
                        fill: true,
                        yAxisID: 'y1'
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        display: true,
                        position: 'top'
                    }
                },
                scales: {
                    y: {
                        type: 'linear',
                        display: true,
                        position: 'left',
                        grid: {
                            color: '#ffb6c1'
                        }
                    },
                    y1: {
                        type: 'linear',
                        display: true,
                        position: 'right',
                        grid: {
                            drawOnChartArea: false,
                        }
                    },
                    x: {
                        grid: {
                            color: '#ffb6c1'
                        }
                    }
                }
            }
        });
    }

    setupEventListeners() {
        // Search functionality
        document.getElementById('searchInput').addEventListener('input', (e) => {
            this.filterStations(e.target.value);
        });

        // Control buttons
        document.getElementById('refreshBtn').addEventListener('click', () => {
            this.refreshData();
        });

        document.getElementById('centerBtn').addEventListener('click', () => {
            this.map.setView([39.8283, -98.5795], 4);
        });
    }

    async refreshData() {
        this.showLoading(true, 'Refreshing data...');
        this.weatherData.clear();
        this.loadedStations.clear();
        this.addStationMarkers();
        this.showLoading(false);
    }

    filterStations(searchTerm) {
        const term = searchTerm.toLowerCase();
        this.filteredStations = this.stations.filter(station => 
            (station.station_name && station.station_name.toLowerCase().includes(term)) ||
            (station.station_id && station.station_id.toLowerCase().includes(term)) ||
            (station.station_network && station.station_network.toLowerCase().includes(term))
        );
        this.addStationMarkers();
    }

    showLoading(show, message = 'Loading...') {
        const indicator = document.getElementById('loadingIndicator');
        const progressText = indicator.querySelector('p');
        
        if (show) {
            if (progressText) {
                progressText.textContent = message;
            }
            indicator.classList.add('show');
        } else {
            indicator.classList.remove('show');
        }
    }

    showError(message) {
        alert(message);
    }
}

// Initialize the pink weather map when the page loads
let pinkWeatherMap;
document.addEventListener('DOMContentLoaded', () => {
    pinkWeatherMap = new PinkWeatherMap();
});
