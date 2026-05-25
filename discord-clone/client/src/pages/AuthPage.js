import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';

const AuthPage = () => {
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ username: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login, register } = useAuth();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (mode === 'login') {
        await login(form.email, form.password);
      } else {
        if (!form.username.trim()) { setError('Username is required'); setLoading(false); return; }
        await register(form.username, form.email, form.password);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Something went wrong');
    }
    setLoading(false);
  };

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-logo">
          <svg width="40" height="40" viewBox="0 0 40 40" fill="none">
            <circle cx="20" cy="20" r="20" fill="#5865F2"/>
            <path d="M28.5 12.5C26.8 11.7 25 11.1 23.1 10.8c-.2.4-.5.9-.7 1.3-2-.3-4-.3-6 0-.2-.4-.5-.9-.7-1.3-1.9.3-3.7.9-5.4 1.7C7.5 18.2 6.6 23.7 7 29.1c2 1.5 4 2.4 5.9 3-.4-.6-.8-1.2-1.1-1.8.6-.2 1.2-.5 1.7-.8.1.1.3.2.4.3.1.1.2.1.2.1.1 0 .1-.1.1-.1 0-.1 0-.1-.1-.2-.5-.3-1-.7-1.5-1.1 1.3-1 2.4-2.2 3.3-3.6.9-1.4 1.5-2.9 1.8-4.5.3-1.6.3-3.2 0-4.8-.3-1.6-.9-3-1.8-4.4h5c-.9 1.4-1.5 2.8-1.8 4.4-.3 1.6-.3 3.2 0 4.8.3 1.6.9 3.1 1.8 4.5.9 1.4 2 2.6 3.3 3.6-.5.4-1 .8-1.5 1.1 0 .1-.1.1-.1.2 0 0 0 .1.1.1.1 0 .1 0 .2-.1.1-.1.3-.2.4-.3.5.3 1.1.6 1.7.8-.3.6-.7 1.2-1.1 1.8 1.9-.6 3.9-1.5 5.9-3 .5-6.1-.8-11.5-3.3-16.1z" fill="white"/>
          </svg>
          <h1>Discord Clone</h1>
        </div>

        <h2>{mode === 'login' ? 'Welcome back!' : 'Create an account'}</h2>
        <p className="auth-subtitle">
          {mode === 'login' ? "We're so excited to see you again!" : 'Join the community today'}
        </p>

        {error && <div className="auth-error">{error}</div>}

        <form onSubmit={handleSubmit} className="auth-form">
          {mode === 'register' && (
            <div className="form-group">
              <label>USERNAME</label>
              <input
                type="text"
                name="username"
                value={form.username}
                onChange={handleChange}
                placeholder="cool_username"
                required
              />
            </div>
          )}
          <div className="form-group">
            <label>EMAIL</label>
            <input
              type="email"
              name="email"
              value={form.email}
              onChange={handleChange}
              placeholder="you@example.com"
              required
            />
          </div>
          <div className="form-group">
            <label>PASSWORD</label>
            <input
              type="password"
              name="password"
              value={form.password}
              onChange={handleChange}
              placeholder="••••••••"
              required
              minLength={6}
            />
          </div>
          <button type="submit" className="auth-btn" disabled={loading}>
            {loading ? 'Loading...' : mode === 'login' ? 'Log In' : 'Register'}
          </button>
        </form>

        <p className="auth-switch">
          {mode === 'login' ? (
            <>Need an account? <span onClick={() => { setMode('register'); setError(''); }}>Register</span></>
          ) : (
            <>Already have an account? <span onClick={() => { setMode('login'); setError(''); }}>Log In</span></>
          )}
        </p>
      </div>
    </div>
  );
};

export default AuthPage;
