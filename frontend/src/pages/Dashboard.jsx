import { useState, useEffect } from 'react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar, Cell } from 'recharts';
import api from '../utils/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/Toast';

const COLORS = ['#6366f1', '#06b6d4', '#10b981', '#f59e0b', '#ef4444'];

export default function Dashboard() {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const toast = useToast();

  useEffect(() => {
    loadStats();
  }, []);

  const loadStats = async () => {
    try {
      const data = await api.get('/predict/stats');
      setStats(data);
    } catch (err) {
      toast.error('Failed to load dashboard stats');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return <div className="loading-page"><div className="spinner"></div><p>Loading your dashboard...</p></div>;
  }

  // Format data for charts
  const diseaseData = Object.entries(stats.disease_distribution)
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 5); // Top 5

  const trendData = Object.entries(stats.monthly_trend)
    .map(([date, count]) => ({ date, count }))
    .sort((a, b) => a.date.localeCompare(b.date));

  return (
    <div className="page container">
      <div className="page-header">
        <h1>Welcome, {user.full_name || 'User'} 👋</h1>
        <p>Here is an overview of your health prediction history.</p>
      </div>

      <div className="grid-3 mb-6" style={{ marginBottom: "24px" }}>
        <div className="stat-card">
          <div className="stat-icon">🔍</div>
          <div className="stat-value">{stats.total_predictions}</div>
          <div className="stat-label">Total Predictions</div>
        </div>
        <div className="stat-card">
          <div className="stat-icon">⚠️</div>
          <div className="stat-value">{stats.severity_distribution.severe || 0}</div>
          <div className="stat-label">Severe Cases Flagged</div>
        </div>
        <div className="stat-card">
          <div className="stat-icon">🩺</div>
          <div className="stat-value">{diseaseData.length > 0 ? diseaseData[0].name : '-'}</div>
          <div className="stat-label">Most Common Prediction</div>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <h3 className="card-title">Prediction Activity Trend</h3>
          <div style={{ height: '300px', width: '100%' }}>
            {trendData.length > 0 ? (
               <ResponsiveContainer width="100%" height="100%">
                 <AreaChart data={trendData} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                   <defs>
                     <linearGradient id="colorCount" x1="0" y1="0" x2="0" y2="1">
                       <stop offset="5%" stopColor="var(--primary)" stopOpacity={0.8}/>
                       <stop offset="95%" stopColor="var(--primary)" stopOpacity={0}/>
                     </linearGradient>
                   </defs>
                   <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                   <XAxis dataKey="date" stroke="var(--text-tertiary)" />
                   <YAxis stroke="var(--text-tertiary)" allowDecimals={false} />
                   <Tooltip 
                     contentStyle={{ backgroundColor: 'var(--bg-secondary)', border: '1px solid var(--border)', borderRadius: '8px' }}
                     itemStyle={{ color: 'var(--text-primary)' }}
                   />
                   <Area type="monotone" dataKey="count" stroke="var(--primary)" fillOpacity={1} fill="url(#colorCount)" />
                 </AreaChart>
               </ResponsiveContainer>
            ) : (
               <div className="empty-state" style={{ height: '100%', padding: 0 }}>
                 <p>Not enough data for chart.</p>
               </div>
            )}
          </div>
        </div>

        <div className="card">
          <h3 className="card-title">Top Predicted Conditions</h3>
          <div style={{ height: '300px', width: '100%' }}>
            {diseaseData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={diseaseData} layout="vertical" margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" horizontal={false} />
                  <XAxis type="number" stroke="var(--text-tertiary)" allowDecimals={false} />
                  <YAxis dataKey="name" type="category" width={100} stroke="var(--text-tertiary)" tick={{ fontSize: 12 }} />
                  <Tooltip 
                     contentStyle={{ backgroundColor: 'var(--bg-secondary)', border: '1px solid var(--border)', borderRadius: '8px' }}
                  />
                  <Bar dataKey="value" radius={[0, 4, 4, 0]}>
                    {diseaseData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="empty-state" style={{ height: '100%', padding: 0 }}>
                <p>Not enough data for chart.</p>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="card mt-6" style={{ marginTop: "24px" }}>
        <h3 className="card-title">Recent Predictions</h3>
        {stats.recent_predictions && stats.recent_predictions.length > 0 ? (
          <div className="table-container mt-4" style={{ marginTop: "16px" }}>
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Top Prediction</th>
                  <th>Severity</th>
                  <th>Confidence</th>
                </tr>
              </thead>
              <tbody>
                {stats.recent_predictions.map((p, i) => (
                  <tr key={i}>
                    <td>{new Date(p.created_at).toLocaleDateString()}</td>
                    <td>
                      <div style={{ fontWeight: 500 }}>
                        {p.top_diseases?.[0]?.disease || 'Unknown'}
                      </div>
                      <div style={{ fontSize: '0.8rem', color: 'var(--text-tertiary)' }}>
                        {p.input_symptoms?.length || 0} symptoms
                      </div>
                    </td>
                    <td>
                      <span className={`badge badge-${p.severity === 'severe' ? 'danger' : p.severity === 'moderate' ? 'warning' : 'success'}`}>
                        {p.severity}
                      </span>
                    </td>
                    <td>{((p.top_diseases?.[0]?.confidence || 0) * 100).toFixed(1)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-secondary mt-4">You haven't made any predictions yet.</p>
        )}
      </div>
    </div>
  );
}
