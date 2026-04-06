import { useState, useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import api from '../utils/api';
import { useToast } from '../components/Toast';

// Fix Leaflet's default icon path issues in React
import icon from 'leaflet/dist/images/marker-icon.png';
import iconShadow from 'leaflet/dist/images/marker-shadow.png';

let DefaultIcon = L.icon({
    iconUrl: icon,
    shadowUrl: iconShadow,
    iconAnchor: [12, 41]
});
L.Marker.prototype.options.icon = DefaultIcon;

// Component to dynamically update map center
function MapUpdater({ center }) {
  const map = useMap();
  useEffect(() => {
    map.setView(center, map.getZoom());
  }, [center, map]);
  return null;
}

export default function DoctorFinder() {
  const [facilities, setFacilities] = useState([]);
  const [loading, setLoading] = useState(false);
  const [location, setLocation] = useState({ lat: 28.6139, lng: 77.2090 }); // Default: New Delhi
  const [radius, setRadius] = useState(5000);
  const [located, setLocated] = useState(false);
  const toast = useToast();

  useEffect(() => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const newLoc = { lat: position.coords.latitude, lng: position.coords.longitude };
          setLocation(newLoc);
          setLocated(true);
          fetchFacilities(newLoc.lat, newLoc.lng, radius);
        },
        (error) => {
          toast.info("Location access denied or unavailable. Please search manually.");
          fetchFacilities(location.lat, location.lng, radius); // Fetch for default location
        }
      );
    } else {
      fetchFacilities(location.lat, location.lng, radius);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchFacilities = async (lat, lng, rad) => {
    setLoading(true);
    try {
      const data = await api.get(`/doctors/nearby?lat=${lat}&lng=${lng}&radius=${rad}`);
      if (data.error) {
        throw new Error(data.error);
      }
      setFacilities(data.facilities || []);
      if (data.facilities.length === 0) {
        toast.info("No facilities found in this area. Try increasing radius.");
      }
    } catch (err) {
      toast.error(err.message || 'Failed to fetch nearby facilities');
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = () => {
    fetchFacilities(location.lat, location.lng, radius);
  };

  const handleLocationClick = () => {
    if (navigator.geolocation) {
      setLoading(true);
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const newLoc = { lat: position.coords.latitude, lng: position.coords.longitude };
          setLocation(newLoc);
          setLocated(true);
          fetchFacilities(newLoc.lat, newLoc.lng, radius);
        },
        (error) => {
          setLoading(false);
          toast.error("Could not get your location.");
        }
      );
    }
  };

  return (
    <div className="page container" style={{ display: 'flex', flexDirection: 'column', height: 'calc(100vh - 72px)' }}>
      <div className="page-header" style={{ marginBottom: '20px' }}>
        <h1>🏥 Find Healthcare Facilities</h1>
        <p>Locate hospitals, clinics, and doctors near you.</p>
      </div>

      <div className="card mb-4" style={{ marginBottom: '20px', padding: '16px' }}>
        <div style={{ display: 'flex', gap: '16px', alignItems: 'center', flexWrap: 'wrap' }}>
          <div style={{ flex: 1, minWidth: '200px' }}>
            <label className="form-label" style={{ marginBottom: '4px' }}>Latitude</label>
            <input 
              type="number" 
              className="form-input" 
              value={location.lat} 
              onChange={e => setLocation({...location, lat: parseFloat(e.target.value)})}
            />
          </div>
          <div style={{ flex: 1, minWidth: '200px' }}>
            <label className="form-label" style={{ marginBottom: '4px' }}>Longitude</label>
            <input 
              type="number" 
              className="form-input" 
              value={location.lng} 
              onChange={e => setLocation({...location, lng: parseFloat(e.target.value)})}
            />
          </div>
          <div style={{ flex: 1, minWidth: '200px' }}>
            <label className="form-label" style={{ marginBottom: '4px' }}>Radius (meters)</label>
            <select 
              className="form-input" 
              value={radius} 
              onChange={e => setRadius(parseInt(e.target.value))}
            >
              <option value={2000}>2 km</option>
              <option value={5000}>5 km</option>
              <option value={10000}>10 km</option>
              <option value={20000}>20 km</option>
            </select>
          </div>
          <div style={{ display: 'flex', gap: '8px', alignItems: 'flex-end', height: '100%', marginTop: 'auto' }}>
             <button className="btn btn-secondary" onClick={handleLocationClick} title="Use my location">
               📍 
             </button>
             <button className="btn btn-primary" onClick={handleSearch} disabled={loading}>
                {loading ? 'Searching...' : '🔍 Search'}
             </button>
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', gap: '20px', flex: 1, minHeight: '400px' }}>
        {/* Map Container */}
        <div style={{ flex: 2, borderRadius: 'var(--radius-lg)', overflow: 'hidden', border: '1px solid var(--border)', minHeight: '400px' }}>
          <MapContainer center={[location.lat, location.lng]} zoom={13} style={{ height: '100%', width: '100%' }}>
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            <MapUpdater center={[location.lat, location.lng]} />
            
            {located && (
              <Marker position={[location.lat, location.lng]}>
                <Popup><b>You are here</b></Popup>
              </Marker>
            )}

            {facilities.map(facility => (
              <Marker key={facility.id} position={[facility.lat, facility.lng]}>
                <Popup>
                  <div style={{ padding: '4px' }}>
                    <h3 style={{ margin: '0 0 4px', fontSize: '1rem', color: 'var(--primary)' }}>{facility.name}</h3>
                    <p style={{ margin: '0 0 8px', fontSize: '0.85rem', textTransform: 'capitalize' }}>
                      <span className="badge badge-info">{facility.type}</span>
                    </p>
                    {facility.address && <p style={{ margin: '4px 0', fontSize: '0.85rem' }}>📍 {facility.address}</p>}
                    {facility.phone && <p style={{ margin: '4px 0', fontSize: '0.85rem' }}>📞 {facility.phone}</p>}
                    {facility.website && <p style={{ margin: '4px 0', fontSize: '0.85rem' }}>🌐 <a href={facility.website} target="_blank" rel="noreferrer">Website</a></p>}
                  </div>
                </Popup>
              </Marker>
            ))}
          </MapContainer>
        </div>

        {/* Results Sidebar */}
        <div className="card" style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column' }}>
          <h3 style={{ marginBottom: '16px' }}>Results ({facilities.length})</h3>
          
          {loading ? (
             <div className="empty-state" style={{ padding: '20px' }}>
                <div className="spinner mb-4"></div>
                <p>Finding facilities via OpenStreetMap...</p>
             </div>
          ) : facilities.length > 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {facilities.map(facility => (
                <div key={facility.id} style={{ padding: '12px', border: '1px solid var(--border)', borderRadius: 'var(--radius-md)', background: 'var(--bg-tertiary)' }}>
                  <h4 style={{ margin: '0 0 4px', color: 'var(--primary)' }}>{facility.name}</h4>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                     <span style={{ textTransform: 'capitalize', fontWeight: 'bold' }}>{facility.type}</span>
                     {facility.address && <div style={{ marginTop: '4px' }}>{facility.address}</div>}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="empty-state" style={{ padding: '20px' }}>
              <p>No facilities found nearby.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
