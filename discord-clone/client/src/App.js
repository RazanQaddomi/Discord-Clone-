import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import { io } from 'socket.io-client';
import { useAuth } from './context/AuthContext';
import AuthPage from './pages/AuthPage';
import Sidebar from './components/Sidebar';
import ChatArea from './components/ChatArea';

const MainApp = () => {
  const { user, token } = useAuth();
  const [channels, setChannels] = useState([]);
  const [users, setUsers] = useState([]);
  const [activeChannel, setActiveChannel] = useState(null);
  const socketRef = useRef(null);
  const [socketReady, setSocketReady] = useState(false);

  // Setup socket
  useEffect(() => {
    if (!token) return;
    const socket = io('http://localhost:5000', {
      auth: { token },
      transports: ['websocket', 'polling']
    });
    socketRef.current = socket;

    socket.on('connect', () => setSocketReady(true));
    socket.on('disconnect', () => setSocketReady(false));

    socket.on('channel:new', (ch) => {
      setChannels(prev => [...prev, ch]);
    });
    socket.on('channel:deleted', (id) => {
      setChannels(prev => prev.filter(c => c._id !== id));
      setActiveChannel(prev => prev?._id === id ? null : prev);
    });
    socket.on('user:status', ({ userId, status }) => {
      setUsers(prev => prev.map(u => u._id === userId ? { ...u, status } : u));
    });

    return () => { socket.disconnect(); socketRef.current = null; setSocketReady(false); };
  }, [token]);

  // Load channels and users
  useEffect(() => {
    if (!token) return;
    axios.get('/api/channels').then(res => {
      setChannels(res.data);
      if (res.data.length > 0) setActiveChannel(res.data[0]);
    });
    axios.get('/api/users').then(res => setUsers(res.data));
  }, [token]);

  const handleChannelSelect = (channel) => {
    setActiveChannel(channel);
  };

  const handleCreateChannel = async (data) => {
    try {
      await axios.post('/api/channels', data);
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to create channel');
    }
  };

  const handleDeleteChannel = async (id) => {
    if (!window.confirm('Delete this channel and all its messages?')) return;
    try {
      await axios.delete(`/api/channels/${id}`);
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to delete channel');
    }
  };

  return (
    <div className="app">
      <Sidebar
        channels={channels}
        users={users}
        activeChannel={activeChannel}
        onChannelSelect={handleChannelSelect}
        onCreateChannel={handleCreateChannel}
        onDeleteChannel={handleDeleteChannel}
      />
      <ChatArea
        channel={activeChannel}
        socket={socketReady ? socketRef.current : null}
      />
    </div>
  );
};

const App = () => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="app-loading">
        <div className="spinner"></div>
        <p>Loading...</p>
      </div>
    );
  }

  return user ? <MainApp /> : <AuthPage />;
};

export default App;
