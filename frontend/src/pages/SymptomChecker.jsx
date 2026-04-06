import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../utils/api';
import { useToast } from '../components/Toast';

const BODY_PART_EMOJIS = {
  head: '🧠', face: '😐', throat: '🗣️', chest: '🫁', abdomen: '🤢',
  skin: '🩹', limbs: '🦴', hands_feet: '🖐️', urinary: '💧',
  general: '🌡️', reproductive: '🩺', other: '📋',
};

const BODY_PART_LABELS = {
  head: 'Head & Brain', face: 'Face & Eyes', throat: 'Throat & Nose',
  chest: 'Chest & Lungs', abdomen: 'Abdomen & Digestive', skin: 'Skin',
  limbs: 'Limbs & Joints', hands_feet: 'Hands & Feet', urinary: 'Urinary',
  general: 'General / Whole Body', reproductive: 'Reproductive', other: 'Other',
};

export default function SymptomChecker() {
  const [step, setStep] = useState(1); // 1=body part, 2=symptoms, 3=details, 4=analyzing
  const [symptoms, setSymptoms] = useState({});
  const [selectedPart, setSelectedPart] = useState(null);
  const [selectedSymptoms, setSelectedSymptoms] = useState([]);
  const [severity, setSeverity] = useState('moderate');
  const [duration, setDuration] = useState(1);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [predicting, setPredicting] = useState(false);
  const toast = useToast();
  const navigate = useNavigate();

  useEffect(() => {
    loadSymptoms();
  }, []);

  const loadSymptoms = async () => {
    try {
      const data = await api.get('/predict/symptoms');
      setSymptoms(data.symptoms || {});
    } catch (err) {
      toast.error('Failed to load symptoms');
    } finally {
      setLoading(false);
    }
  };

  const toggleSymptom = (symptomName) => {
    setSelectedSymptoms(prev =>
      prev.includes(symptomName)
        ? prev.filter(s => s !== symptomName)
        : [...prev, symptomName]
    );
  };

  const handlePredict = async () => {
    if (selectedSymptoms.length < 1) {
      toast.error('Please select at least 1 symptom');
      return;
    }
    setPredicting(true);
    setStep(4);
    try {
      const result = await api.post('/predict/', {
        symptoms: selectedSymptoms,
        severity,
        duration_days: duration,
      });
      // Navigate to results
      navigate(`/results/${result.prediction_id}`, { state: { result } });
    } catch (err) {
      toast.error(err.message || 'Prediction failed');
      setStep(3);
    } finally {
      setPredicting(false);
    }
  };

  const filteredSymptoms = selectedPart && symptoms[selectedPart]
    ? symptoms[selectedPart].filter(s =>
        s.display_name.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : [];

  // All symptoms across all parts for search
  const allSymptoms = searchQuery.length >= 2
    ? Object.values(symptoms).flat().filter(s =>
        s.display_name.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : [];

  if (loading) {
    return <div className="loading-page"><div className="spinner"></div><p>Loading symptoms...</p></div>;
  }

  return (
    <div className="page container">
      <div className="page-header">
        <h1>🔍 Symptom Checker</h1>
        <p>Select your symptoms for AI-powered disease prediction</p>
      </div>

      {/* Progress bar */}
      <div className="progress-bar">
        {[1, 2, 3].map(s => (
          <div key={s} className={`progress-step ${step >= s ? 'active' : ''} ${step === s ? 'current' : ''}`}>
            <div className="progress-dot">{s}</div>
            <span>{s === 1 ? 'Body Region' : s === 2 ? 'Symptoms' : 'Details'}</span>
          </div>
        ))}
        <div className="progress-line">
          <div className="progress-fill" style={{ width: `${((step - 1) / 2) * 100}%` }}></div>
        </div>
      </div>

      {/* Selected symptoms summary */}
      {selectedSymptoms.length > 0 && step < 4 && (
        <div className="selected-summary">
          <h4>Selected Symptoms ({selectedSymptoms.length})</h4>
          <div className="selected-chips">
            {selectedSymptoms.map(s => (
              <span key={s} className="symptom-chip selected" onClick={() => toggleSymptom(s)}>
                {s.replace(/_/g, ' ')}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Step 1: Body Part Selection */}
      {step === 1 && (
        <div className="animate-in">
          <h2 className="step-title">Where are you experiencing symptoms?</h2>
          <p className="step-desc">Select a body region, or search across all symptoms</p>

          <div className="search-box">
            <input
              type="text"
              className="form-input"
              placeholder="🔍 Search symptoms directly..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          {searchQuery.length >= 2 ? (
            <div className="symptom-search-results">
              {allSymptoms.length === 0 ? (
                <p className="no-results">No symptoms found for "{searchQuery}"</p>
              ) : (
                <div className="symptom-list">
                  {allSymptoms.map(s => (
                    <span
                      key={s.name}
                      className={`symptom-chip ${selectedSymptoms.includes(s.name) ? 'selected' : ''}`}
                      onClick={() => toggleSymptom(s.name)}
                    >
                      {s.display_name}
                    </span>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="body-map-grid">
              {Object.keys(symptoms).map(part => (
                <div
                  key={part}
                  className={`body-part-card ${selectedPart === part ? 'active' : ''}`}
                  onClick={() => { setSelectedPart(part); setStep(2); setSearchQuery(''); }}
                >
                  <div className="body-part-emoji">{BODY_PART_EMOJIS[part] || '🏥'}</div>
                  <div className="body-part-name">{BODY_PART_LABELS[part] || part}</div>
                  <div className="body-part-count">{symptoms[part]?.length || 0} symptoms</div>
                </div>
              ))}
            </div>
          )}

          {selectedSymptoms.length > 0 && (
            <div className="step-actions">
              <button className="btn btn-primary btn-lg" onClick={() => setStep(3)}>
                Continue with {selectedSymptoms.length} symptom{selectedSymptoms.length > 1 ? 's' : ''} →
              </button>
            </div>
          )}
        </div>
      )}

      {/* Step 2: Symptom Selection for chosen body part */}
      {step === 2 && (
        <div className="animate-in">
          <button className="btn btn-ghost btn-sm" onClick={() => { setStep(1); setSelectedPart(null); }}>
            ← Back to body regions
          </button>
          <h2 className="step-title">
            {BODY_PART_EMOJIS[selectedPart]} {BODY_PART_LABELS[selectedPart]} Symptoms
          </h2>

          <div className="search-box">
            <input
              type="text"
              className="form-input"
              placeholder="Filter symptoms..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <div className="symptom-list">
            {filteredSymptoms.map(s => (
              <span
                key={s.name}
                className={`symptom-chip ${selectedSymptoms.includes(s.name) ? 'selected' : ''}`}
                onClick={() => toggleSymptom(s.name)}
              >
                {s.display_name}
              </span>
            ))}
          </div>

          <div className="step-actions">
            <button className="btn btn-secondary" onClick={() => { setStep(1); setSelectedPart(null); }}>
              ← Choose more regions
            </button>
            {selectedSymptoms.length > 0 && (
              <button className="btn btn-primary" onClick={() => setStep(3)}>
                Continue →
              </button>
            )}
          </div>
        </div>
      )}

      {/* Step 3: Severity & Duration */}
      {step === 3 && (
        <div className="animate-in">
          <button className="btn btn-ghost btn-sm" onClick={() => setStep(1)}>← Back</button>
          <h2 className="step-title">Additional Details</h2>
          <p className="step-desc">Help us improve prediction accuracy</p>

          <div className="details-grid">
            <div className="card">
              <h3 style={{ marginBottom: 16 }}>Severity Level</h3>
              <div className="severity-options">
                {['mild', 'moderate', 'severe'].map(s => (
                  <label key={s} className={`severity-option ${severity === s ? 'active' : ''}`}>
                    <input
                      type="radio"
                      name="severity"
                      value={s}
                      checked={severity === s}
                      onChange={() => setSeverity(s)}
                    />
                    <span className="severity-emoji">
                      {s === 'mild' ? '😐' : s === 'moderate' ? '😟' : '😰'}
                    </span>
                    <span className="severity-label">{s.charAt(0).toUpperCase() + s.slice(1)}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="card">
              <h3 style={{ marginBottom: 16 }}>Duration</h3>
              <label className="form-label">How many days have you had these symptoms?</label>
              <input
                type="range"
                min="1"
                max="30"
                value={duration}
                onChange={(e) => setDuration(parseInt(e.target.value))}
                className="duration-slider"
              />
              <div className="duration-value">
                {duration} day{duration > 1 ? 's' : ''}
              </div>
            </div>
          </div>

          <div className="step-actions">
            <button className="btn btn-primary btn-lg" onClick={handlePredict} disabled={predicting}>
              🧠 Analyze Symptoms
            </button>
          </div>
        </div>
      )}

      {/* Step 4: Analyzing animation */}
      {step === 4 && (
        <div className="analyzing animate-in">
          <div className="analyzing-animation">
            <div className="pulse-ring"></div>
            <div className="analyzing-icon">🧬</div>
          </div>
          <h2>Analyzing Your Symptoms...</h2>
          <p>Our AI model is processing {selectedSymptoms.length} symptoms</p>
        </div>
      )}

      <style>{`
        .progress-bar { display: flex; align-items: center; justify-content: center; gap: 40px; margin-bottom: 40px; position: relative; padding: 0 40px; }
        .progress-step { display: flex; flex-direction: column; align-items: center; gap: 8px; z-index: 1; }
        .progress-dot { width: 36px; height: 36px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 0.85rem; font-weight: 700; background: var(--bg-tertiary); color: var(--text-tertiary); border: 2px solid var(--border); transition: var(--transition); }
        .progress-step.active .progress-dot { background: var(--primary); color: white; border-color: var(--primary); }
        .progress-step.current .progress-dot { box-shadow: 0 0 0 4px var(--primary-glow); }
        .progress-step span { font-size: 0.8rem; font-weight: 600; color: var(--text-tertiary); }
        .progress-step.active span { color: var(--primary); }
        .progress-line { position: absolute; top: 18px; left: 80px; right: 80px; height: 3px; background: var(--border); z-index: 0; }
        .progress-fill { height: 100%; background: var(--primary); transition: width 0.5s ease; border-radius: 2px; }

        .step-title { font-size: 1.4rem; font-weight: 700; margin: 16px 0 8px; }
        .step-desc { color: var(--text-secondary); margin-bottom: 24px; }
        .step-actions { display: flex; gap: 12px; justify-content: center; margin-top: 32px; flex-wrap: wrap; }

        .search-box { margin-bottom: 24px; }
        .symptom-list { display: flex; flex-wrap: wrap; gap: 10px; }
        .symptom-search-results { margin-top: 16px; }
        .no-results { color: var(--text-tertiary); text-align: center; padding: 40px; }

        .selected-summary { background: var(--bg-secondary); border: 1px solid var(--border); border-radius: var(--radius-lg); padding: 16px 20px; margin-bottom: 24px; }
        .selected-summary h4 { font-size: 0.85rem; color: var(--text-secondary); margin-bottom: 10px; text-transform: uppercase; letter-spacing: 0.5px; }
        .selected-chips { display: flex; flex-wrap: wrap; gap: 8px; }

        .details-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 24px; }

        .severity-options { display: flex; gap: 12px; }
        .severity-option { display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 16px 20px; border: 2px solid var(--border); border-radius: var(--radius-md); cursor: pointer; transition: var(--transition); flex: 1; text-align: center; }
        .severity-option:hover { border-color: var(--primary); }
        .severity-option.active { border-color: var(--primary); background: rgba(99,102,241,0.06); }
        .severity-option input { display: none; }
        .severity-emoji { font-size: 2rem; }
        .severity-label { font-size: 0.85rem; font-weight: 600; }

        .duration-slider { width: 100%; margin: 16px 0 8px; accent-color: var(--primary); }
        .duration-value { text-align: center; font-size: 1.3rem; font-weight: 700; color: var(--primary); }

        .analyzing { display: flex; flex-direction: column; align-items: center; justify-content: center; min-height: 40vh; text-align: center; }
        .analyzing h2 { font-size: 1.4rem; margin-top: 32px; }
        .analyzing p { color: var(--text-secondary); margin-top: 8px; }
        .analyzing-animation { position: relative; width: 120px; height: 120px; display: flex; align-items: center; justify-content: center; }
        .analyzing-icon { font-size: 3.5rem; animation: float 2s ease-in-out infinite; z-index: 1; }
        .pulse-ring { position: absolute; width: 120px; height: 120px; border: 3px solid var(--primary); border-radius: 50%; animation: pulse-ring 1.5s ease-out infinite; }
        @keyframes pulse-ring { 0% { transform: scale(0.8); opacity: 1; } 100% { transform: scale(1.6); opacity: 0; } }

        @media (max-width: 768px) {
          .details-grid { grid-template-columns: 1fr; }
          .severity-options { flex-direction: column; }
          .progress-bar { gap: 20px; }
        }
      `}</style>
    </div>
  );
}
