import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { MapContainer, TileLayer, CircleMarker, Popup, useMap, useMapEvents } from 'react-leaflet';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, AreaChart, Area, PieChart, Pie, Cell, LineChart, Line, RadialBarChart, RadialBar } from 'recharts';
import { format, formatDistanceToNow, subDays, subHours, isAfter, differenceInHours, startOfDay, startOfWeek, startOfMonth } from 'date-fns';
import { motion, AnimatePresence } from 'framer-motion';
import 'leaflet/dist/leaflet.css';

// USGS Earthquake API endpoints
const USGS_API = {
  hour: 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_hour.geojson',
  day: 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_day.geojson',
  week: 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_week.geojson',
  month: 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_month.geojson',
};

// Regions configuration
const REGIONS = {
  bayarea: {
    name: 'San Francisco Bay Area',
    bounds: { minLat: 36.8, maxLat: 38.5, minLng: -123.0, maxLng: -121.0 },
    center: [37.7749, -122.4194],
    zoom: 8,
    description: 'Home to the San Andreas Fault',
    riskLevel: 'high',
  },
  california: {
    name: 'California',
    bounds: { minLat: 32.5, maxLat: 42.0, minLng: -124.5, maxLng: -114.0 },
    center: [36.7783, -119.4179],
    zoom: 6,
    description: 'Most seismically active US state',
    riskLevel: 'high',
  },
  world: {
    name: 'Worldwide',
    bounds: null,
    center: [20, 0],
    zoom: 2,
    description: 'Global seismic activity',
    riskLevel: 'varies',
  },
  japan: {
    name: 'Japan',
    bounds: { minLat: 24, maxLat: 46, minLng: 122, maxLng: 146 },
    center: [36.2048, 138.2529],
    zoom: 5,
    description: 'Pacific Ring of Fire hotspot',
    riskLevel: 'extreme',
  },
  pacific: {
    name: 'Pacific Ring of Fire',
    bounds: { minLat: -60, maxLat: 60, minLng: 100, maxLng: -60 },
    center: [0, 180],
    zoom: 2,
    description: '75% of world\'s earthquakes',
    riskLevel: 'extreme',
  },
  alaska: {
    name: 'Alaska',
    bounds: { minLat: 51, maxLat: 71, minLng: -180, maxLng: -130 },
    center: [64.2008, -152.4937],
    zoom: 4,
    description: 'Most seismically active US region',
    riskLevel: 'extreme',
  },
  indonesia: {
    name: 'Indonesia',
    bounds: { minLat: -11, maxLat: 6, minLng: 95, maxLng: 141 },
    center: [-2.5489, 118.0149],
    zoom: 4,
    description: 'Major tectonic plate boundary',
    riskLevel: 'extreme',
  },
  chile: {
    name: 'Chile',
    bounds: { minLat: -56, maxLat: -17, minLng: -76, maxLng: -66 },
    center: [-35.6751, -71.543],
    zoom: 4,
    description: 'Nazca-South American plate boundary',
    riskLevel: 'extreme',
  },
  mediterranean: {
    name: 'Mediterranean',
    bounds: { minLat: 30, maxLat: 46, minLng: -10, maxLng: 40 },
    center: [38, 15],
    zoom: 4,
    description: 'African-Eurasian plate collision zone',
    riskLevel: 'high',
  },
  newzealand: {
    name: 'New Zealand',
    bounds: { minLat: -48, maxLat: -33, minLng: 165, maxLng: 179 },
    center: [-40.9006, 174.886],
    zoom: 5,
    description: 'Pacific-Australian plate boundary',
    riskLevel: 'high',
  },
};

// Get magnitude color
const getMagnitudeColor = (mag) => {
  if (mag < 2.5) return '#4ecdc4';
  if (mag < 4.5) return '#ffe66d';
  if (mag < 6.0) return '#ff6b35';
  if (mag < 7.0) return '#e63946';
  return '#9b2c2c';
};

const getMagnitudeClass = (mag) => {
  if (mag < 2.5) return 'low';
  if (mag < 4.5) return 'medium';
  if (mag < 6.0) return 'high';
  if (mag < 7.0) return 'extreme';
  return 'catastrophic';
};

const getRiskColor = (level) => {
  switch (level) {
    case 'low': return '#4ecdc4';
    case 'moderate': return '#ffe66d';
    case 'high': return '#ff6b35';
    case 'extreme': return '#e63946';
    default: return '#6c6d7a';
  }
};

// Calculate risk score based on historical data
const calculateRiskScore = (earthquakes, lat, lng, radius = 100) => {
  const nearby = earthquakes.filter((eq) => {
    const [eLng, eLat] = eq.geometry.coordinates;
    const distance = Math.sqrt(Math.pow(eLat - lat, 2) + Math.pow(eLng - lng, 2)) * 111; // rough km
    return distance <= radius;
  });

  if (nearby.length === 0) return { score: 0, level: 'low', nearby: 0, avgMag: 0, maxMag: 0 };

  const totalMagnitude = nearby.reduce((sum, eq) => sum + (eq.properties.mag || 0), 0);
  const avgMag = totalMagnitude / nearby.length;
  const maxMag = Math.max(...nearby.map((eq) => eq.properties.mag || 0));
  
  // Risk formula considering frequency, average magnitude, and max magnitude
  const frequencyScore = Math.min(nearby.length / 10, 10) * 2;
  const avgMagScore = avgMag * 3;
  const maxMagScore = maxMag * 2;
  const recencyScore = nearby.filter(eq => 
    isAfter(new Date(eq.properties.time), subDays(new Date(), 7))
  ).length * 0.5;
  
  const score = Math.min(Math.round(frequencyScore + avgMagScore + maxMagScore + recencyScore), 100);
  
  let level = 'low';
  if (score > 70) level = 'extreme';
  else if (score > 50) level = 'high';
  else if (score > 25) level = 'moderate';

  return { score, level, nearby: nearby.length, avgMag: avgMag.toFixed(1), maxMag: maxMag.toFixed(1) };
};

// Map center controller
function ChangeMapView({ center, zoom }) {
  const map = useMap();
  useEffect(() => {
    map.setView(center, zoom);
  }, [center, zoom, map]);
  return null;
}

// Click handler for map
function MapClickHandler({ onClick }) {
  useMapEvents({
    click: (e) => {
      onClick(e.latlng);
    },
  });
  return null;
}

// Custom chart tooltip
const CustomTooltip = ({ active, payload, label }) => {
  if (active && payload && payload.length) {
    return (
      <div style={{
        background: 'var(--bg-card)',
        border: '1px solid var(--border-color)',
        borderRadius: '8px',
        padding: '10px 14px',
        boxShadow: 'var(--shadow-lg)',
      }}>
        <p style={{ color: 'var(--text-primary)', fontWeight: 600, marginBottom: '4px' }}>{label}</p>
        <p style={{ color: 'var(--accent-primary)', fontFamily: 'var(--font-mono)' }}>
          {payload[0].value} earthquakes
        </p>
      </div>
    );
  }
  return null;
};

// Risk gauge component
const RiskGauge = ({ score, level }) => {
  const gaugeData = [{ value: score, fill: getRiskColor(level) }];
  
  return (
    <div className="risk-gauge">
      <ResponsiveContainer width="100%" height={180}>
        <RadialBarChart
          cx="50%"
          cy="50%"
          innerRadius="60%"
          outerRadius="100%"
          barSize={20}
          data={gaugeData}
          startAngle={180}
          endAngle={0}
        >
          <RadialBar
            background={{ fill: 'var(--bg-tertiary)' }}
            dataKey="value"
            cornerRadius={10}
          />
        </RadialBarChart>
      </ResponsiveContainer>
      <div className="risk-score">
        <span className="score-value" style={{ color: getRiskColor(level) }}>{score}</span>
        <span className="score-label">Risk Score</span>
      </div>
    </div>
  );
};

function App() {
  const [earthquakes, setEarthquakes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [timeFilter, setTimeFilter] = useState('week');
  const [region, setRegion] = useState('bayarea');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedQuake, setSelectedQuake] = useState(null);
  const [showPrediction, setShowPrediction] = useState(false);
  const [clickedLocation, setClickedLocation] = useState(null);
  const [activeTab, setActiveTab] = useState('overview');
  const [lastUpdated, setLastUpdated] = useState(null);

  // Fetch earthquake data
  const fetchEarthquakes = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(USGS_API[timeFilter]);
      if (!response.ok) throw new Error('Failed to fetch data');
      const data = await response.json();
      setEarthquakes(data.features);
      setLastUpdated(new Date());
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [timeFilter]);

  useEffect(() => {
    fetchEarthquakes();
    // Refresh every 2 minutes
    const interval = setInterval(fetchEarthquakes, 2 * 60 * 1000);
    return () => clearInterval(interval);
  }, [fetchEarthquakes]);

  // Filter earthquakes by region and search
  const filteredEarthquakes = useMemo(() => {
    let filtered = earthquakes;

    // Filter by region
    const regionConfig = REGIONS[region];
    if (regionConfig.bounds) {
      const { minLat, maxLat, minLng, maxLng } = regionConfig.bounds;
      filtered = filtered.filter((eq) => {
        const [lng, lat] = eq.geometry.coordinates;
        return lat >= minLat && lat <= maxLat && lng >= minLng && lng <= maxLng;
      });
    }

    // Filter by search query
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter((eq) =>
        eq.properties.place?.toLowerCase().includes(query)
      );
    }

    return filtered;
  }, [earthquakes, region, searchQuery]);

  // Calculate risk for clicked location
  const locationRisk = useMemo(() => {
    if (!clickedLocation) return null;
    return calculateRiskScore(earthquakes, clickedLocation.lat, clickedLocation.lng);
  }, [earthquakes, clickedLocation]);

  // Enhanced statistics calculations
  const stats = useMemo(() => {
    const now = new Date();
    const quakes = filteredEarthquakes;

    // Magnitude ranges
    const micro = quakes.filter((eq) => eq.properties.mag < 2.0).length;
    const minor = quakes.filter((eq) => eq.properties.mag >= 2.0 && eq.properties.mag < 4.0).length;
    const light = quakes.filter((eq) => eq.properties.mag >= 4.0 && eq.properties.mag < 5.0).length;
    const moderate = quakes.filter((eq) => eq.properties.mag >= 5.0 && eq.properties.mag < 6.0).length;
    const strong = quakes.filter((eq) => eq.properties.mag >= 6.0 && eq.properties.mag < 7.0).length;
    const major = quakes.filter((eq) => eq.properties.mag >= 7.0).length;

    // Find max magnitude earthquake
    const maxMagQuake = quakes.reduce((max, eq) => 
      (eq.properties.mag || 0) > (max?.properties?.mag || 0) ? eq : max, null);
    const maxMag = maxMagQuake?.properties?.mag || 0;

    // Time period counts
    const lastHour = quakes.filter((eq) => isAfter(new Date(eq.properties.time), subHours(now, 1))).length;
    const today = quakes.filter((eq) => isAfter(new Date(eq.properties.time), startOfDay(now))).length;
    const thisWeek = quakes.filter((eq) => isAfter(new Date(eq.properties.time), startOfWeek(now))).length;
    const thisMonth = quakes.filter((eq) => isAfter(new Date(eq.properties.time), startOfMonth(now))).length;
    
    // Significant earthquakes (M4.5+)
    const significant = quakes.filter((eq) => eq.properties.mag >= 4.5).length;

    // Average magnitude
    const avgMag = quakes.length > 0
      ? (quakes.reduce((sum, eq) => sum + (eq.properties.mag || 0), 0) / quakes.length).toFixed(2)
      : 0;

    // Average depth
    const avgDepth = quakes.length > 0
      ? (quakes.reduce((sum, eq) => sum + (eq.geometry.coordinates[2] || 0), 0) / quakes.length).toFixed(1)
      : 0;

    // Deepest earthquake
    const deepest = Math.max(...quakes.map(eq => eq.geometry.coordinates[2] || 0));

    // Shallowest felt earthquake
    const feltQuakes = quakes.filter(eq => eq.properties.felt);
    const shallowest = feltQuakes.length > 0 
      ? Math.min(...feltQuakes.map(eq => eq.geometry.coordinates[2] || 0))
      : 0;

    // Earthquakes per hour (rate)
    const hoursSinceEarliest = quakes.length > 0
      ? differenceInHours(now, new Date(Math.min(...quakes.map(eq => eq.properties.time))))
      : 1;
    const ratePerHour = (quakes.length / Math.max(hoursSinceEarliest, 1)).toFixed(1);

    return {
      total: quakes.length,
      micro,
      minor,
      light,
      moderate,
      strong,
      major,
      maxMag: maxMag.toFixed(1),
      maxMagQuake,
      lastHour,
      today,
      thisWeek,
      thisMonth,
      significant,
      avgMag,
      avgDepth,
      deepest: deepest.toFixed(1),
      shallowest: shallowest.toFixed(1),
      ratePerHour,
    };
  }, [filteredEarthquakes]);

  // Chart data - earthquakes by day
  const chartData = useMemo(() => {
    const days = {};
    filteredEarthquakes.forEach((eq) => {
      const day = format(new Date(eq.properties.time), 'MMM dd');
      days[day] = (days[day] || 0) + 1;
    });
    return Object.entries(days)
      .map(([name, count]) => ({ name, count }))
      .slice(-7);
  }, [filteredEarthquakes]);

  // Hourly activity data
  const hourlyData = useMemo(() => {
    const hours = {};
    const now = new Date();
    for (let i = 23; i >= 0; i--) {
      const hour = format(subHours(now, i), 'HH:00');
      hours[hour] = 0;
    }
    
    filteredEarthquakes
      .filter(eq => isAfter(new Date(eq.properties.time), subHours(now, 24)))
      .forEach((eq) => {
        const hour = format(new Date(eq.properties.time), 'HH:00');
        if (hours[hour] !== undefined) hours[hour]++;
      });
    
    return Object.entries(hours).map(([name, count]) => ({ name, count }));
  }, [filteredEarthquakes]);

  // Magnitude distribution data
  const magnitudeData = useMemo(() => [
    { name: '< 2.0', value: stats.micro, color: '#3b9a8f' },
    { name: '2.0-4.0', value: stats.minor, color: '#4ecdc4' },
    { name: '4.0-5.0', value: stats.light, color: '#ffe66d' },
    { name: '5.0-6.0', value: stats.moderate, color: '#ff9f43' },
    { name: '6.0-7.0', value: stats.strong, color: '#ff6b35' },
    { name: '7.0+', value: stats.major, color: '#e63946' },
  ], [stats]);

  // Depth distribution
  const depthData = useMemo(() => {
    const shallow = filteredEarthquakes.filter(eq => eq.geometry.coordinates[2] < 70).length;
    const intermediate = filteredEarthquakes.filter(eq => eq.geometry.coordinates[2] >= 70 && eq.geometry.coordinates[2] < 300).length;
    const deep = filteredEarthquakes.filter(eq => eq.geometry.coordinates[2] >= 300).length;
    
    return [
      { name: 'Shallow (0-70km)', value: shallow, color: '#4ecdc4' },
      { name: 'Intermediate (70-300km)', value: intermediate, color: '#ffe66d' },
      { name: 'Deep (300km+)', value: deep, color: '#ff6b35' },
    ];
  }, [filteredEarthquakes]);

  // Handle map click for prediction
  const handleMapClick = useCallback((latlng) => {
    setClickedLocation(latlng);
    setShowPrediction(true);
  }, []);

  // Check if earthquake is recent (within last hour)
  const isRecent = (time) => isAfter(new Date(time), subHours(new Date(), 1));

  return (
    <div className="app">
      {/* Header */}
      <header className="header">
        <div className="logo">
          <div className="logo-icon">
            <span className="pulse-ring"></span>
            🌋
          </div>
          <div className="logo-text">
            <h1>Seismo<span>Scope</span></h1>
            <div className="tagline">Real-time Earthquake Intelligence</div>
          </div>
        </div>
        
        <div className="header-controls">
          <div className="search-container">
            <span className="search-icon">🔍</span>
            <input
              type="text"
              className="search-input"
              placeholder="Search location..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <div className="time-filters">
            {['hour', 'day', 'week', 'month'].map((period) => (
              <button
                key={period}
                className={`time-btn ${timeFilter === period ? 'active' : ''}`}
                onClick={() => setTimeFilter(period)}
              >
                {period === 'hour' ? '1h' : period === 'day' ? '24h' : period === 'week' ? '7d' : '30d'}
              </button>
            ))}
          </div>

          <select
            className="region-select"
            value={region}
            onChange={(e) => setRegion(e.target.value)}
          >
            <optgroup label="Americas">
              <option value="bayarea">🌉 San Francisco Bay Area</option>
              <option value="california">☀️ California</option>
              <option value="alaska">🏔️ Alaska</option>
              <option value="chile">🇨🇱 Chile</option>
            </optgroup>
            <optgroup label="Asia-Pacific">
              <option value="japan">🗾 Japan</option>
              <option value="indonesia">🌴 Indonesia</option>
              <option value="newzealand">🥝 New Zealand</option>
              <option value="pacific">🔥 Pacific Ring of Fire</option>
            </optgroup>
            <optgroup label="Other">
              <option value="mediterranean">🏛️ Mediterranean</option>
              <option value="world">🌍 Worldwide</option>
            </optgroup>
          </select>

          {lastUpdated && (
            <div className="last-updated">
              <span className="live-dot"></span>
              Updated {formatDistanceToNow(lastUpdated, { addSuffix: true })}
            </div>
          )}
        </div>
      </header>

      {/* Main Content */}
      <main className="main-content">
        {/* Map Section */}
        <section className="map-section">
          <div className="map-header">
            <div className="region-info">
              <h2>{REGIONS[region].name}</h2>
              <p>{REGIONS[region].description}</p>
            </div>
            <div className={`region-risk-badge ${REGIONS[region].riskLevel}`}>
              {REGIONS[region].riskLevel.toUpperCase()} RISK
            </div>
          </div>
          
          <div className="map-container">
            <MapContainer
              center={REGIONS[region].center}
              zoom={REGIONS[region].zoom}
              scrollWheelZoom={true}
              style={{ height: '100%', width: '100%' }}
            >
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              <ChangeMapView center={REGIONS[region].center} zoom={REGIONS[region].zoom} />
              <MapClickHandler onClick={handleMapClick} />
              
              {filteredEarthquakes.map((eq) => {
                const [lng, lat, depth] = eq.geometry.coordinates;
                const mag = eq.properties.mag || 0;
                const recent = isRecent(eq.properties.time);
                return (
                  <CircleMarker
                    key={eq.id}
                    center={[lat, lng]}
                    radius={Math.max(mag * 3, 4)}
                    fillColor={getMagnitudeColor(mag)}
                    color={recent ? '#fff' : getMagnitudeColor(mag)}
                    weight={recent ? 2 : 1}
                    opacity={recent ? 1 : 0.8}
                    fillOpacity={recent ? 0.8 : 0.6}
                    className={recent ? 'recent-quake' : ''}
                    eventHandlers={{
                      click: () => setSelectedQuake(eq),
                    }}
                  >
                    <Popup>
                      <div className="popup-content">
                        <div className="popup-title">{eq.properties.place}</div>
                        <div className="popup-magnitude" style={{ color: getMagnitudeColor(mag) }}>
                          M {mag.toFixed(1)}
                        </div>
                        <div className="popup-details">
                          <div>📍 Depth: {depth?.toFixed(1)} km</div>
                          <div>🕐 {format(new Date(eq.properties.time), 'PPpp')}</div>
                          <div>⏱️ {formatDistanceToNow(new Date(eq.properties.time), { addSuffix: true })}</div>
                          {eq.properties.felt && <div>👥 Felt: {eq.properties.felt} reports</div>}
                          {eq.properties.tsunami === 1 && <div className="tsunami-warning">🌊 Tsunami Warning!</div>}
                        </div>
                      </div>
                    </Popup>
                  </CircleMarker>
                );
              })}

              {/* Clicked location marker for prediction */}
              {clickedLocation && (
                <CircleMarker
                  center={[clickedLocation.lat, clickedLocation.lng]}
                  radius={15}
                  fillColor="#a855f7"
                  color="#a855f7"
                  weight={3}
                  opacity={1}
                  fillOpacity={0.3}
                />
              )}
            </MapContainer>
          </div>
          
          {/* Map Legend & Controls */}
          <div className="map-overlay">
            <div className="legend-section">
              <h4>Magnitude Scale</h4>
              <div className="legend-items">
                <div className="legend-item">
                  <span className="legend-dot" style={{ background: '#4ecdc4' }}></span>
                  &lt; 2.5
                </div>
                <div className="legend-item">
                  <span className="legend-dot" style={{ background: '#ffe66d' }}></span>
                  2.5-4.5
                </div>
                <div className="legend-item">
                  <span className="legend-dot" style={{ background: '#ff6b35' }}></span>
                  4.5-6.0
                </div>
                <div className="legend-item">
                  <span className="legend-dot" style={{ background: '#e63946' }}></span>
                  6.0+
                </div>
              </div>
            </div>
            <div className="map-instructions">
              <span>💡 Click anywhere on map to analyze seismic risk</span>
            </div>
          </div>

          {/* Quick Stats Bar */}
          <div className="quick-stats">
            <div className="quick-stat">
              <span className="quick-stat-value">{stats.total}</span>
              <span className="quick-stat-label">Total Events</span>
            </div>
            <div className="quick-stat">
              <span className="quick-stat-value">{stats.lastHour}</span>
              <span className="quick-stat-label">Last Hour</span>
            </div>
            <div className="quick-stat">
              <span className="quick-stat-value highlight">{stats.significant}</span>
              <span className="quick-stat-label">M4.5+ Events</span>
            </div>
            <div className="quick-stat">
              <span className="quick-stat-value">{stats.maxMag}</span>
              <span className="quick-stat-label">Max Magnitude</span>
            </div>
            <div className="quick-stat">
              <span className="quick-stat-value">{stats.ratePerHour}/hr</span>
              <span className="quick-stat-label">Frequency</span>
            </div>
          </div>
        </section>

        {/* Sidebar */}
        <aside className="sidebar">
          {/* Prediction Panel */}
          <AnimatePresence>
            {showPrediction && clickedLocation && locationRisk && (
              <motion.div
                className="prediction-panel"
                initial={{ opacity: 0, y: -20, height: 0 }}
                animate={{ opacity: 1, y: 0, height: 'auto' }}
                exit={{ opacity: 0, y: -20, height: 0 }}
              >
                <div className="panel-header">
                  <h3>🎯 Seismic Risk Analysis</h3>
                  <button className="close-btn" onClick={() => setShowPrediction(false)}>✕</button>
                </div>
                <div className="location-coords">
                  📍 {clickedLocation.lat.toFixed(4)}°, {clickedLocation.lng.toFixed(4)}°
                </div>
                
                <RiskGauge score={locationRisk.score} level={locationRisk.level} />
                
                <div className={`risk-level-badge ${locationRisk.level}`}>
                  {locationRisk.level.toUpperCase()} RISK
                </div>
                
                <div className="risk-details">
                  <div className="risk-detail">
                    <span className="detail-label">Nearby Earthquakes</span>
                    <span className="detail-value">{locationRisk.nearby}</span>
                  </div>
                  <div className="risk-detail">
                    <span className="detail-label">Average Magnitude</span>
                    <span className="detail-value">M{locationRisk.avgMag}</span>
                  </div>
                  <div className="risk-detail">
                    <span className="detail-label">Max Magnitude</span>
                    <span className="detail-value">M{locationRisk.maxMag}</span>
                  </div>
                </div>
                
                <div className="prediction-note">
                  <strong>Note:</strong> This analysis is based on recent seismic activity within 100km radius. 
                  Earthquake prediction remains scientifically uncertain.
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {loading ? (
            <div className="loading">
              <div className="loading-spinner"></div>
              <span className="loading-text">Loading seismic data...</span>
            </div>
          ) : error ? (
            <div className="error">
              <div className="error-title">⚠️ Error Loading Data</div>
              <div className="error-message">{error}</div>
              <button className="retry-btn" onClick={fetchEarthquakes}>Retry</button>
            </div>
          ) : (
            <>
              {/* Tab Navigation */}
              <div className="tab-nav">
                <button 
                  className={`tab-btn ${activeTab === 'overview' ? 'active' : ''}`}
                  onClick={() => setActiveTab('overview')}
                >
                  📊 Overview
                </button>
                <button 
                  className={`tab-btn ${activeTab === 'stats' ? 'active' : ''}`}
                  onClick={() => setActiveTab('stats')}
                >
                  📈 Statistics
                </button>
                <button 
                  className={`tab-btn ${activeTab === 'list' ? 'active' : ''}`}
                  onClick={() => setActiveTab('list')}
                >
                  📋 Activity
                </button>
              </div>

              {activeTab === 'overview' && (
                <>
                  {/* Stats Grid */}
                  <motion.div 
                    className="stats-grid"
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.4 }}
                  >
                    <div className="stat-card highlight">
                      <div className="stat-icon">🌍</div>
                      <div className="stat-content">
                        <div className="stat-label">Total Earthquakes</div>
                        <div className="stat-value accent">{stats.total}</div>
                      </div>
                    </div>
                    <div className="stat-card">
                      <div className="stat-icon">⚡</div>
                      <div className="stat-content">
                        <div className="stat-label">Max Magnitude</div>
                        <div className="stat-value">{stats.maxMag}</div>
                      </div>
                    </div>
                    <div className="stat-card">
                      <div className="stat-icon">📏</div>
                      <div className="stat-content">
                        <div className="stat-label">Avg Magnitude</div>
                        <div className="stat-value">{stats.avgMag}</div>
                      </div>
                    </div>
                    <div className="stat-card">
                      <div className="stat-icon">⬇️</div>
                      <div className="stat-content">
                        <div className="stat-label">Avg Depth (km)</div>
                        <div className="stat-value">{stats.avgDepth}</div>
                      </div>
                    </div>
                  </motion.div>

                  {/* Time Period Stats */}
                  <motion.div 
                    className="time-stats"
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.4, delay: 0.1 }}
                  >
                    <h4>Earthquake Count</h4>
                    <div className="time-stats-grid">
                      <div className="time-stat">
                        <div className="time-period">Last Hour</div>
                        <div className="time-value">{stats.lastHour}</div>
                      </div>
                      <div className="time-stat">
                        <div className="time-period">Today</div>
                        <div className="time-value">{stats.today}</div>
                      </div>
                      <div className="time-stat">
                        <div className="time-period">This Week</div>
                        <div className="time-value">{stats.thisWeek}</div>
                      </div>
                      <div className="time-stat">
                        <div className="time-period">This Month</div>
                        <div className="time-value">{stats.thisMonth}</div>
                      </div>
                    </div>
                  </motion.div>

                  {/* Hourly Activity Chart */}
                  <motion.div 
                    className="chart-card"
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.4, delay: 0.2 }}
                  >
                    <div className="chart-header">
                      <span className="chart-title">⏰ 24-Hour Activity</span>
                    </div>
                    <div className="chart-container">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={hourlyData}>
                          <defs>
                            <linearGradient id="colorHourly" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="#4ecdc4" stopOpacity={0.3}/>
                              <stop offset="95%" stopColor="#4ecdc4" stopOpacity={0}/>
                            </linearGradient>
                          </defs>
                          <XAxis 
                            dataKey="name" 
                            axisLine={false}
                            tickLine={false}
                            tick={{ fill: '#6c6d7a', fontSize: 10 }}
                            interval={5}
                          />
                          <YAxis 
                            axisLine={false}
                            tickLine={false}
                            tick={{ fill: '#6c6d7a', fontSize: 11 }}
                          />
                          <Tooltip content={<CustomTooltip />} />
                          <Area
                            type="monotone"
                            dataKey="count"
                            stroke="#4ecdc4"
                            strokeWidth={2}
                            fillOpacity={1}
                            fill="url(#colorHourly)"
                          />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  </motion.div>
                </>
              )}

              {activeTab === 'stats' && (
                <>
                  {/* Magnitude Distribution */}
                  <motion.div 
                    className="chart-card"
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.4 }}
                  >
                    <div className="chart-header">
                      <span className="chart-title">🎯 Magnitude Distribution</span>
                    </div>
                    <div className="chart-container tall">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={magnitudeData} layout="vertical">
                          <XAxis type="number" hide />
                          <YAxis 
                            type="category" 
                            dataKey="name"
                            axisLine={false}
                            tickLine={false}
                            tick={{ fill: '#a8a9b4', fontSize: 11 }}
                            width={70}
                          />
                          <Tooltip content={<CustomTooltip />} />
                          <Bar dataKey="value" radius={[0, 6, 6, 0]}>
                            {magnitudeData.map((entry, index) => (
                              <Cell key={`cell-${index}`} fill={entry.color} />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </motion.div>

                  {/* Depth Distribution */}
                  <motion.div 
                    className="chart-card"
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.4, delay: 0.1 }}
                  >
                    <div className="chart-header">
                      <span className="chart-title">⬇️ Depth Distribution</span>
                    </div>
                    <div className="chart-container">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={depthData}
                            cx="50%"
                            cy="50%"
                            innerRadius={50}
                            outerRadius={80}
                            paddingAngle={3}
                            dataKey="value"
                          >
                            {depthData.map((entry, index) => (
                              <Cell key={`cell-${index}`} fill={entry.color} />
                            ))}
                          </Pie>
                          <Tooltip />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                    <div className="pie-legend">
                      {depthData.map((item, index) => (
                        <div key={index} className="pie-legend-item">
                          <span className="pie-dot" style={{ background: item.color }}></span>
                          <span>{item.name}</span>
                          <span className="pie-value">{item.value}</span>
                        </div>
                      ))}
                    </div>
                  </motion.div>

                  {/* Daily Trend */}
                  <motion.div 
                    className="chart-card"
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.4, delay: 0.2 }}
                  >
                    <div className="chart-header">
                      <span className="chart-title">📅 Daily Trend</span>
                    </div>
                    <div className="chart-container">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={chartData}>
                          <XAxis 
                            dataKey="name" 
                            axisLine={false}
                            tickLine={false}
                            tick={{ fill: '#6c6d7a', fontSize: 11 }}
                          />
                          <YAxis 
                            axisLine={false}
                            tickLine={false}
                            tick={{ fill: '#6c6d7a', fontSize: 11 }}
                          />
                          <Tooltip content={<CustomTooltip />} />
                          <Line
                            type="monotone"
                            dataKey="count"
                            stroke="#ff6b35"
                            strokeWidth={3}
                            dot={{ fill: '#ff6b35', strokeWidth: 2, r: 4 }}
                            activeDot={{ r: 6, fill: '#fff', stroke: '#ff6b35', strokeWidth: 2 }}
                          />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </motion.div>

                  {/* Advanced Stats */}
                  <motion.div 
                    className="advanced-stats"
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.4, delay: 0.3 }}
                  >
                    <h4>Advanced Metrics</h4>
                    <div className="advanced-stats-list">
                      <div className="advanced-stat">
                        <span>Deepest Event</span>
                        <span>{stats.deepest} km</span>
                      </div>
                      <div className="advanced-stat">
                        <span>Significant Events (M4.5+)</span>
                        <span>{stats.significant}</span>
                      </div>
                      <div className="advanced-stat">
                        <span>Event Rate</span>
                        <span>{stats.ratePerHour} per hour</span>
                      </div>
                      <div className="advanced-stat">
                        <span>Major Events (M6.0+)</span>
                        <span>{stats.strong + stats.major}</span>
                      </div>
                    </div>
                  </motion.div>
                </>
              )}

              {activeTab === 'list' && (
                <motion.div 
                  className="earthquake-list"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.4 }}
                >
                  <div className="list-header">
                    <span className="list-title">🌍 Recent Activity</span>
                    <span className="list-count">{filteredEarthquakes.length} events</span>
                  </div>
                  <div className="earthquake-items">
                    <AnimatePresence>
                      {filteredEarthquakes.slice(0, 50).map((eq, index) => {
                        const recent = isRecent(eq.properties.time);
                        return (
                          <motion.div
                            key={eq.id}
                            className={`earthquake-item ${recent ? 'recent' : ''}`}
                            initial={{ opacity: 0, x: -20 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ duration: 0.3, delay: index * 0.03 }}
                            onClick={() => setSelectedQuake(eq)}
                          >
                            {recent && <span className="recent-badge">NEW</span>}
                            <div className={`magnitude-badge ${getMagnitudeClass(eq.properties.mag)}`}>
                              {eq.properties.mag?.toFixed(1) || '?'}
                            </div>
                            <div className="earthquake-info">
                              <div className="earthquake-location">
                                {eq.properties.place || 'Unknown location'}
                              </div>
                              <div className="earthquake-meta">
                                <span className="earthquake-time">
                                  {formatDistanceToNow(new Date(eq.properties.time), { addSuffix: true })}
                                </span>
                                <span className="earthquake-depth">
                                  {eq.geometry.coordinates[2]?.toFixed(1)} km deep
                                </span>
                              </div>
                            </div>
                            {eq.properties.tsunami === 1 && (
                              <span className="tsunami-indicator" title="Tsunami warning">🌊</span>
                            )}
                          </motion.div>
                        );
                      })}
                    </AnimatePresence>
                  </div>
                </motion.div>
              )}

              {/* Largest Earthquake Highlight */}
              {stats.maxMagQuake && (
                <motion.div 
                  className="largest-quake"
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.4, delay: 0.4 }}
                >
                  <div className="largest-header">
                    <span>🏆 Largest Event</span>
                  </div>
                  <div className="largest-content">
                    <div 
                      className="largest-magnitude"
                      style={{ color: getMagnitudeColor(stats.maxMagQuake.properties.mag) }}
                    >
                      M{stats.maxMagQuake.properties.mag?.toFixed(1)}
                    </div>
                    <div className="largest-location">
                      {stats.maxMagQuake.properties.place}
                    </div>
                    <div className="largest-time">
                      {formatDistanceToNow(new Date(stats.maxMagQuake.properties.time), { addSuffix: true })}
                    </div>
                  </div>
                </motion.div>
              )}
            </>
          )}
        </aside>
      </main>

      {/* Footer */}
      <footer className="footer">
        <div className="footer-content">
          <span>Data source: USGS Earthquake Hazards Program</span>
          <span className="separator">•</span>
          <span>Updates every 2 minutes</span>
          <span className="separator">•</span>
          <span>🌋 SeismoScope v2.0</span>
          <span className="separator">•</span>
          <span>Built by <a href="#" className="author-link">Subha Gopalakrishnan</a></span>
        </div>
      </footer>
    </div>
  );
}

export default App;
