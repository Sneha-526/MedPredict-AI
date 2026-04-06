import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import './Landing.css';

export default function Landing() {
  const { user } = useAuth();

  return (
    <div className="landing">
      {/* Hero Section */}
      <section className="hero">
        <div className="hero-bg">
          <div className="hero-orb hero-orb-1"></div>
          <div className="hero-orb hero-orb-2"></div>
          <div className="hero-orb hero-orb-3"></div>
        </div>
        <div className="container hero-content">
          <div className="hero-badge">🧬 AI-Powered Health Analysis</div>
          <h1 className="hero-title">
            Predict Diseases<br />
            <span className="gradient-text">Before They Strike</span>
          </h1>
          <p className="hero-desc">
            Advanced machine learning analyzes your symptoms in seconds to predict potential
            health conditions with high accuracy. Get instant recommendations and find nearby specialists.
          </p>
          <div className="hero-actions">
            {user ? (
              <Link to="/predict" className="btn btn-primary btn-lg">
                🔍 Start Symptom Check
              </Link>
            ) : (
              <>
                <Link to="/register" className="btn btn-primary btn-lg">
                  Get Started Free →
                </Link>
                <Link to="/login" className="btn btn-secondary btn-lg">
                  Sign In
                </Link>
              </>
            )}
          </div>
          <div className="hero-stats">
            <div className="hero-stat">
              <div className="hero-stat-value">41+</div>
              <div className="hero-stat-label">Diseases Detected</div>
            </div>
            <div className="hero-stat">
              <div className="hero-stat-value">120+</div>
              <div className="hero-stat-label">Symptoms Analyzed</div>
            </div>
            <div className="hero-stat">
              <div className="hero-stat-value">95%</div>
              <div className="hero-stat-label">Accuracy Rate</div>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="features container">
        <h2 className="section-title">How It Works</h2>
        <p className="section-desc">Three simple steps to understand your health better</p>
        <div className="features-grid">
          <div className="feature-card animate-in">
            <div className="feature-icon">🎯</div>
            <h3>Select Symptoms</h3>
            <p>Choose from our interactive body map or search through 120+ medical symptoms organized by body region.</p>
          </div>
          <div className="feature-card animate-in">
            <div className="feature-icon">🧠</div>
            <h3>AI Analysis</h3>
            <p>Our Random Forest ML model processes your symptoms against a trained medical dataset for accurate predictions.</p>
          </div>
          <div className="feature-card animate-in">
            <div className="feature-icon">📋</div>
            <h3>Get Results</h3>
            <p>Receive top disease predictions with confidence scores, risk levels, specialist recommendations, and prevention tips.</p>
          </div>
        </div>
      </section>

      {/* Feature Highlights */}
      <section className="highlights container">
        <div className="highlight-grid">
          <div className="highlight-card">
            <span className="highlight-emoji">📊</span>
            <h3>Health Dashboard</h3>
            <p>Track your prediction history with beautiful charts and analytics over time.</p>
          </div>
          <div className="highlight-card">
            <span className="highlight-emoji">🗺️</span>
            <h3>Find Doctors</h3>
            <p>Locate nearby hospitals and clinics on an interactive map based on your location.</p>
          </div>
          <div className="highlight-card">
            <span className="highlight-emoji">🔒</span>
            <h3>Private & Secure</h3>
            <p>Your health data is encrypted and private. Only you can see your predictions.</p>
          </div>
          <div className="highlight-card">
            <span className="highlight-emoji">🌙</span>
            <h3>Dark Mode</h3>
            <p>Easy on the eyes with full dark mode support for comfortable viewing.</p>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="cta">
        <div className="container">
          <h2>Ready to Take Control of Your Health?</h2>
          <p>Join thousands of users who trust MedPredict AI for early health insights.</p>
          <Link to={user ? "/predict" : "/register"} className="btn btn-primary btn-lg">
            {user ? "🔍 Check Symptoms Now" : "Create Free Account →"}
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="footer">
        <div className="container">
          <p>⚕️ <strong>Disclaimer:</strong> MedPredict AI is for informational purposes only. Always consult a qualified healthcare professional for medical advice.</p>
          <p className="footer-brand">© 2026 MedPredict AI — Built with ❤️ and Machine Learning</p>
        </div>
      </footer>
    </div>
  );
}
