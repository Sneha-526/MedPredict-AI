import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';

export default function Navbar() {
  const { user, logout, isAdmin } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();

  const isActive = (path) => location.pathname === path ? 'active' : '';

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <nav className="navbar">
      <div className="navbar-inner">
        <Link to="/" className="navbar-brand">
          🧬 <span>MedPredict AI</span>
        </Link>

        <div className="navbar-links">
          {user ? (
            <>
              <Link to="/predict" className={isActive('/predict')}>
                🔍 <span>Check Symptoms</span>
              </Link>
              <Link to="/dashboard" className={isActive('/dashboard')}>
                📊 <span>Dashboard</span>
              </Link>
              <Link to="/doctors" className={isActive('/doctors')}>
                🏥 <span>Find Doctors</span>
              </Link>
              {isAdmin && (
                <Link to="/admin" className={isActive('/admin')}>
                  ⚙️ <span>Admin</span>
                </Link>
              )}
              <button onClick={handleLogout}>
                🚪 <span>Logout</span>
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className={isActive('/login')}>
                Login
              </Link>
              <Link to="/register" className={`btn btn-primary btn-sm`}>
                Get Started
              </Link>
            </>
          )}
          <button className="theme-toggle" onClick={toggleTheme} title="Toggle theme">
            {theme === 'light' ? '🌙' : '☀️'}
          </button>
        </div>
      </div>
    </nav>
  );
}
