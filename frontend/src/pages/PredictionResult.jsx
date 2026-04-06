import { useLocation, useNavigate, Link } from 'react-router-dom';
import { useState } from 'react';
import api from '../utils/api';
import { useToast } from '../components/Toast';

export default function PredictionResult() {
  const location = useLocation();
  const navigate = useNavigate();
  const toast = useToast();
  const result = location.state?.result;
  const [feedbackGiven, setFeedbackGiven] = useState(false);

  if (!result) {
    return (
      <div className="page container empty-state">
        <div className="empty-icon">⚠️</div>
        <h3>No Prediction Data</h3>
        <p>Please complete the symptom checker first to see results.</p>
        <button className="btn btn-primary mt-4" onClick={() => navigate('/predict')}>
          Go to Symptom Checker
        </button>
      </div>
    );
  }

  const { top_diseases, recommendations, confidence, prediction_id } = result;
  const topDisease = top_diseases[0];

  const handleFeedback = async (rating) => {
    try {
      await api.post(`/predict/history/${prediction_id}/feedback`, { rating });
      toast.success('Thank you for your feedback!');
      setFeedbackGiven(true);
    } catch (err) {
      toast.error('Failed to submit feedback');
    }
  };

  return (
    <div className="page container">
      <div className="page-header text-center">
        <h1>Analysis Complete</h1>
        <p>Here are the AI predictions based on your symptoms</p>
      </div>

      <div className="grid-2">
        {/* Left Column: Top Match */}
        <div>
          <h2 className="mb-4">Primary Match</h2>
          <div className="disease-result rank-1">
            <div className="disease-header">
              <span className="disease-emoji">{topDisease.icon_emoji}</span>
              <div>
                <div className="disease-name">{topDisease.disease}</div>
                <div className="text-secondary" style={{ fontSize: '0.85rem' }}>
                  {(topDisease.confidence * 100).toFixed(1)}% Match Confidence
                </div>
              </div>
            </div>
            
            <div className="confidence-bar mb-4">
              <div 
                className={`confidence-bar-fill ${topDisease.confidence > 0.6 ? 'high' : topDisease.confidence > 0.3 ? 'medium' : 'low'}`} 
                style={{ width: `${Math.min(100, Math.max(0, topDisease.confidence * 100))}%` }}
              ></div>
            </div>

            <p className="disease-desc">{topDisease.description}</p>
            
            <div className="disease-meta">
              <span className={`badge badge-${topDisease.risk_level === 'critical' || topDisease.risk_level === 'high' ? 'danger' : topDisease.risk_level === 'medium' ? 'warning' : 'success'}`}>
                {topDisease.risk_level.toUpperCase()} RISK
              </span>
              <span className="badge badge-info">👨‍⚕️ {topDisease.specialist}</span>
            </div>

            <div className="mt-4 pt-4 border-t" style={{ borderColor: 'var(--border)' }}>
              <h4 className="mb-2" style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>Prevention Tips</h4>
              <ul style={{ paddingLeft: '20px', fontSize: '0.9rem', color: 'var(--text-primary)' }}>
                {topDisease.prevention_tips?.map((tip, i) => (
                  <li key={i} className="mb-1">{tip}</li>
                ))}
              </ul>
            </div>
          </div>

          <div className="mt-6 flex gap-4">
            <Link to="/doctors" className="btn btn-primary flex-1">
              Find Nearby {topDisease.specialist}
            </Link>
          </div>
        </div>

        {/* Right Column: Other matches & recommendations */}
        <div>
          <div className="card mb-6">
            <h3 className="card-title mb-4">📋 Recommendations</h3>
            <ul className="space-y-3" style={{ paddingLeft: 0, listStyle: 'none' }}>
              {recommendations.map((rec, i) => (
                <li key={i} style={{ display: 'flex', gap: '10px', fontSize: '0.95rem' }}>
                  <span style={{ color: 'var(--primary)' }}>•</span>
                  <span>{rec}</span>
                </li>
              ))}
            </ul>
          </div>

          <h3 className="mb-4">Other Possibilities</h3>
          <div className="space-y-4 d-flex" style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
            {top_diseases.slice(1).map((d, index) => (
              <div key={index} className="disease-result" style={{ padding: '16px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <span style={{ fontSize: '1.5rem' }}>{d.icon_emoji}</span>
                    <div>
                      <div style={{ fontWeight: 600 }}>{d.disease}</div>
                      <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                        👨‍⚕️ {d.specialist}
                      </div>
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontWeight: 700, color: 'var(--primary)' }}>
                      {(d.confidence * 100).toFixed(1)}%
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {!feedbackGiven && (
            <div className="card mt-6 text-center">
              <h4 className="mb-2">Was this prediction helpful?</h4>
              <p className="text-secondary mb-4" style={{ fontSize: '0.85rem' }}>Help us improve our AI model.</p>
              <div style={{ display: 'flex', justifyContent: 'center', gap: '8px' }}>
                {[1, 2, 3, 4, 5].map(star => (
                  <button 
                    key={star} 
                    className="btn btn-ghost btn-icon" 
                    onClick={() => handleFeedback(star)}
                    style={{ fontSize: '1.5rem' }}
                  >
                    ⭐
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
