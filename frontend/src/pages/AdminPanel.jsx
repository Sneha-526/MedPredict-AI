import { useState, useEffect } from 'react';
import api from '../utils/api';
import { useToast } from '../components/Toast';

export default function AdminPanel() {
  const [activeTab, setActiveTab] = useState('stats');
  const [stats, setStats] = useState(null);
  const [diseases, setDiseases] = useState([]);
  const [symptoms, setSymptoms] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showDiseaseModal, setShowDiseaseModal] = useState(false);
  const [showSymptomModal, setShowSymptomModal] = useState(false);
  const [formData, setFormData] = useState({});
  const toast = useToast();

  useEffect(() => {
    loadData();
  }, [activeTab]);

  const loadData = async () => {
    setLoading(true);
    try {
      if (activeTab === 'stats') {
        const data = await api.get('/admin/stats');
        setStats(data);
      } else if (activeTab === 'diseases') {
        const data = await api.get('/admin/diseases');
        setDiseases(data.diseases);
      } else if (activeTab === 'symptoms') {
        const data = await api.get('/admin/symptoms');
        setSymptoms(data.symptoms);
      } else if (activeTab === 'users') {
        const data = await api.get('/admin/users');
        setUsers(data.users);
      }
    } catch (err) {
      toast.error('Failed to load admin data');
    } finally {
      setLoading(false);
    }
  };

  const handleRetrain = async () => {
    setLoading(true);
    try {
      const result = await api.post('/admin/retrain');
      toast.success(`Model retrained successfully! Accuracy: ${(result.accuracy * 100).toFixed(1)}%`);
      if (activeTab === 'stats') {
         loadData();
      }
    } catch (err) {
      toast.error('Model retraining failed');
    } finally {
      setLoading(false);
    }
  };

  const handleUploadDataset = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.name.endsWith('.csv')) {
      toast.error('Please select a CSV file');
      return;
    }

    setLoading(true);
    try {
      const result = await api.uploadFile('/admin/dataset/upload', file);
      toast.success(result.message);
      if (activeTab === 'stats') {
         loadData();
      }
    } catch (err) {
      toast.error(err.message || 'Dataset upload failed');
    } finally {
      setLoading(false);
      // Reset input
      e.target.value = null;
    }
  };

  const handleCreateDisease = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const payload = {
        name: formData.name,
        description: formData.description,
        risk_level: formData.risk_level || 'medium',
        specialist: formData.specialist || 'General Physician',
        icon_emoji: formData.icon_emoji || '🏥',
        prevention_tips: formData.prevention_tips ? formData.prevention_tips.split(',').map(s => s.trim()) : []
      };
      await api.post('/admin/diseases', payload);
      toast.success('Disease added successfully');
      setShowDiseaseModal(false);
      setFormData({});
      loadData();
    } catch (err) {
      toast.error(err.message || 'Failed to add disease');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateSymptom = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const payload = {
        name: formData.name.toLowerCase().replace(/ /g, '_'),
        display_name: formData.name,
        body_part: formData.body_part || 'General',
        severity_weight: parseFloat(formData.severity_weight) || 1.0
      };
      await api.post('/admin/symptoms', payload);
      toast.success('Symptom added successfully');
      setShowSymptomModal(false);
      setFormData({});
      loadData();
    } catch (err) {
      toast.error(err.message || 'Failed to add symptom');
    } finally {
      setLoading(false);
    }
  };

  // Render content based on active tab
  const renderContent = () => {
    if (loading) {
       return <div className="loading-page"><div className="spinner"></div><p>Loading...</p></div>;
    }

    if (activeTab === 'stats' && stats) {
      return (
        <div className="animate-in">
          <div className="grid-4 mb-6">
            <div className="stat-card">
              <div className="stat-icon">👥</div>
              <div className="stat-value">{stats.total_users}</div>
              <div className="stat-label">Total Users</div>
            </div>
            <div className="stat-card">
              <div className="stat-icon">🔮</div>
              <div className="stat-value">{stats.total_predictions}</div>
              <div className="stat-label">Total Predictions</div>
            </div>
            <div className="stat-card">
              <div className="stat-icon">🧠</div>
              <div className="stat-value">v{stats.model_version.split('_')[0]}</div>
              <div className="stat-label">Model Version</div>
            </div>
            <div className="stat-card">
              <div className="stat-icon">🎯</div>
              <div className="stat-value">{(stats.model_accuracy * 100).toFixed(1)}%</div>
              <div className="stat-label">Model Accuracy</div>
            </div>
          </div>

          <div className="card mb-6">
            <div className="card-header">
              <h3 className="card-title">ML Model Management</h3>
            </div>
            <div className="grid-2">
              <div style={{ padding: '20px', border: '1px solid var(--border)', borderRadius: 'var(--radius-md)' }}>
                <h4 className="mb-2">Retrain Model</h4>
                <p className="text-secondary mb-4" style={{ fontSize: '0.9rem' }}>
                  Force retrain the Random Forest model on the current dataset. Useful if data was updated manually.
                </p>
                <button className="btn btn-primary" onClick={handleRetrain} disabled={loading}>
                  {loading ? 'Retraining...' : '⚡ Retrain Model'}
                </button>
              </div>
              <div style={{ padding: '20px', border: '1px solid var(--border)', borderRadius: 'var(--radius-md)' }}>
                <h4 className="mb-2">Upload New Dataset</h4>
                <p className="text-secondary mb-4" style={{ fontSize: '0.9rem' }}>
                  Upload a CSV file containing symptom-disease mappings to automatically retrain the model.
                </p>
                <label className="btn btn-secondary cursor-pointer">
                  <span>📁 Select CSV File</span>
                  <input type="file" accept=".csv" style={{ display: 'none' }} onChange={handleUploadDataset} />
                </label>
              </div>
            </div>
          </div>

          {stats.recent_predictions?.length > 0 && (
             <div className="card">
               <h3 className="card-title mb-4">Recent Platform Predictions</h3>
               <div className="table-container">
                 <table>
                   <thead>
                     <tr>
                       <th>User ID</th>
                       <th>Result</th>
                       <th>Severity</th>
                       <th>Confidence</th>
                       <th>Date</th>
                     </tr>
                   </thead>
                   <tbody>
                     {stats.recent_predictions.map(p => (
                       <tr key={p.id}>
                         <td style={{ fontSize: '0.8rem', fontFamily: 'monospace' }}>{p.id.substring(0, 8)}...</td>
                         <td>{p.top_diseases?.[0]?.disease || 'Unknown'}</td>
                         <td>
                            <span className={`badge badge-${p.severity === 'severe' ? 'danger' : p.severity === 'moderate' ? 'warning' : 'success'}`}>
                              {p.severity}
                            </span>
                         </td>
                         <td>{((p.top_diseases?.[0]?.confidence || 0) * 100).toFixed(1)}%</td>
                         <td>{new Date(p.created_at).toLocaleString()}</td>
                       </tr>
                     ))}
                   </tbody>
                 </table>
               </div>
             </div>
          )}
        </div>
      );
    }

    if (activeTab === 'diseases') {
      return (
        <div className="card animate-in">
          <div className="card-header">
             <h3 className="card-title">Diseases ({diseases.length})</h3>
             <button className="btn btn-primary btn-sm" onClick={() => { setFormData({}); setShowDiseaseModal(true); }}>+ Add Disease</button>
          </div>
          <div className="table-container">
            <table>
              <thead>
                <tr>
                  <th>Icon</th>
                  <th>Name</th>
                  <th>Specialist</th>
                  <th>Risk Level</th>
                </tr>
              </thead>
              <tbody>
                {diseases.map(d => (
                  <tr key={d.id}>
                    <td>{d.icon_emoji}</td>
                    <td style={{ fontWeight: 600 }}>{d.name}</td>
                    <td>{d.specialist}</td>
                    <td>
                      <span className={`badge badge-${d.risk_level === 'critical' || d.risk_level === 'high' ? 'danger' : d.risk_level === 'medium' ? 'warning' : 'success'}`}>
                         {d.risk_level}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      );
    }

    if (activeTab === 'symptoms') {
      return (
        <div className="card animate-in">
          <div className="card-header">
             <h3 className="card-title">Symptoms ({symptoms.length})</h3>
             <button className="btn btn-primary btn-sm" onClick={() => { setFormData({}); setShowSymptomModal(true); }}>+ Add Symptom</button>
          </div>
          <div className="table-container">
            <table>
              <thead>
                <tr>
                  <th>Display Name</th>
                  <th>System/Code Name</th>
                  <th>Body Part</th>
                  <th>Weight</th>
                </tr>
              </thead>
              <tbody>
                {symptoms.map(s => (
                  <tr key={s.id}>
                    <td style={{ fontWeight: 600 }}>{s.display_name}</td>
                    <td style={{ fontSize: '0.85rem', color: 'var(--text-tertiary)' }}>{s.name}</td>
                    <td><span className="badge badge-info">{s.body_part}</span></td>
                    <td>{s.severity_weight}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      );
    }
    
    if (activeTab === 'users') {
        return (
          <div className="card animate-in">
            <div className="card-header">
               <h3 className="card-title">Users ({users.length})</h3>
            </div>
            <div className="table-container">
              <table>
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Email</th>
                    <th>Role</th>
                    <th>Joined</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map(u => (
                    <tr key={u.id}>
                      <td style={{ fontWeight: 600 }}>{u.full_name || 'N/A'}</td>
                      <td>{u.email}</td>
                      <td>
                        <span className={`badge badge-${u.role === 'admin' ? 'primary' : 'secondary'}`}>
                           {u.role}
                        </span>
                      </td>
                      <td>{new Date(u.created_at).toLocaleDateString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        );
      }

    return null;
  };

  return (
    <div className="page container">
      <div className="page-header">
        <h1>⚙️ Admin Console</h1>
        <p>Manage ML models, datasets, and platform statistics.</p>
      </div>

      <div className="tabs">
        <button 
          className={`tab ${activeTab === 'stats' ? 'active' : ''}`}
          onClick={() => setActiveTab('stats')}
        >📊 Platform Stats & ML</button>
        <button 
          className={`tab ${activeTab === 'diseases' ? 'active' : ''}`}
          onClick={() => setActiveTab('diseases')}
        >⚕️ Diseases</button>
        <button 
          className={`tab ${activeTab === 'symptoms' ? 'active' : ''}`}
          onClick={() => setActiveTab('symptoms')}
        >🩺 Symptoms</button>
        <button 
          className={`tab ${activeTab === 'users' ? 'active' : ''}`}
          onClick={() => setActiveTab('users')}
        >👥 Users</button>
      </div>

      {renderContent()}

      {/* Disease Creation Modal */}
      {showDiseaseModal && (
        <div className="modal-overlay" onClick={() => setShowDiseaseModal(false)}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <h3 className="modal-title">Add New Disease</h3>
            <form onSubmit={handleCreateDisease}>
              <div className="form-group">
                <label className="form-label">Disease Name</label>
                <input required className="form-input" value={formData.name || ''} onChange={e => setFormData({...formData, name: e.target.value})} placeholder="e.g. Migraine" />
              </div>
              <div className="form-group">
                <label className="form-label">Description</label>
                <textarea className="form-input" value={formData.description || ''} onChange={e => setFormData({...formData, description: e.target.value})} placeholder="Short description..." />
              </div>
              <div className="grid-2">
                <div className="form-group">
                  <label className="form-label">Risk Level</label>
                  <select className="form-input" value={formData.risk_level || 'medium'} onChange={e => setFormData({...formData, risk_level: e.target.value})}>
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="critical">Critical</option>
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Specialist</label>
                  <input className="form-input" value={formData.specialist || ''} onChange={e => setFormData({...formData, specialist: e.target.value})} placeholder="e.g. Neurologist" />
                </div>
              </div>
              <div className="grid-2">
                <div className="form-group">
                  <label className="form-label">Prevention (comma-separated)</label>
                  <input className="form-input" value={formData.prevention_tips || ''} onChange={e => setFormData({...formData, prevention_tips: e.target.value})} placeholder="e.g. Drink water, Rest" />
                </div>
                <div className="form-group">
                  <label className="form-label">Emoji Icon</label>
                  <input className="form-input" value={formData.icon_emoji || ''} onChange={e => setFormData({...formData, icon_emoji: e.target.value})} placeholder="e.g. 🤕" />
                </div>
              </div>
              <div className="modal-actions">
                <button type="button" className="btn btn-secondary" onClick={() => setShowDiseaseModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={loading}>{loading ? 'Saving...' : 'Save Disease'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Symptom Creation Modal */}
      {showSymptomModal && (
        <div className="modal-overlay" onClick={() => setShowSymptomModal(false)}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <h3 className="modal-title">Add New Symptom</h3>
            <form onSubmit={handleCreateSymptom}>
              <div className="form-group">
                <label className="form-label">Symptom Name</label>
                <input required className="form-input" value={formData.name || ''} onChange={e => setFormData({...formData, name: e.target.value})} placeholder="e.g. Chest Pain" />
              </div>
              <div className="grid-2">
                <div className="form-group">
                  <label className="form-label">Body Part</label>
                  <select className="form-input" value={formData.body_part || 'General'} onChange={e => setFormData({...formData, body_part: e.target.value})}>
                    <option value="General">General</option>
                    <option value="Head">Head</option>
                    <option value="Chest">Chest</option>
                    <option value="Abdomen">Abdomen</option>
                    <option value="Limbs">Limbs</option>
                    <option value="Skin">Skin</option>
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Severity Weight</label>
                  <input type="number" step="0.1" className="form-input" value={formData.severity_weight || '1.0'} onChange={e => setFormData({...formData, severity_weight: e.target.value})} placeholder="e.g. 2.5" />
                </div>
              </div>
              <div className="modal-actions">
                <button type="button" className="btn btn-secondary" onClick={() => setShowSymptomModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={loading}>{loading ? 'Saving...' : 'Save Symptom'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
