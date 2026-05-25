import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';

const ICONS = {
  'TEXT CHANNELS': '💬',
  'GAMING': '🎮',
  'MUSIC': '🎵',
};

const StatusDot = ({ status }) => (
  <span className={`status-dot status-${status}`}></span>
);

const Sidebar = ({ channels, users, activeChannel, onChannelSelect, onCreateChannel, onDeleteChannel }) => {
  const { user, logout } = useAuth();
  const [showModal, setShowModal] = useState(false);
  const [newChannel, setNewChannel] = useState({ name: '', description: '', category: 'TEXT CHANNELS' });
  const [showUsers, setShowUsers] = useState(true);

  const grouped = channels.reduce((acc, ch) => {
    const cat = ch.category || 'TEXT CHANNELS';
    if (!acc[cat]) acc[cat] = [];
    acc[cat].push(ch);
    return acc;
  }, {});

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!newChannel.name.trim()) return;
    await onCreateChannel(newChannel);
    setNewChannel({ name: '', description: '', category: 'TEXT CHANNELS' });
    setShowModal(false);
  };

  const avatarLetter = user?.username?.[0]?.toUpperCase() || '?';
  const avatarColor = ['#5865F2','#57F287','#FEE75C','#EB459E','#ED4245'][
    user?.username?.charCodeAt(0) % 5 || 0
  ];

  const onlineUsers = users.filter(u => u.status === 'online');
  const offlineUsers = users.filter(u => u.status !== 'online');

  return (
    <div className="sidebar">
      {/* Server Header */}
      <div className="server-header">
        <div className="server-icon">
          <svg width="20" height="20" viewBox="0 0 40 40" fill="none">
            <path d="M28.5 12.5C26.8 11.7 25 11.1 23.1 10.8c-.2.4-.5.9-.7 1.3-2-.3-4-.3-6 0-.2-.4-.5-.9-.7-1.3-1.9.3-3.7.9-5.4 1.7C7.5 18.2 6.6 23.7 7 29.1c2 1.5 4 2.4 5.9 3-.4-.6-.8-1.2-1.1-1.8.6-.2 1.2-.5 1.7-.8.1.1.3.2.4.3.1.1.2.1.2.1.1 0 .1-.1.1-.1 0-.1 0-.1-.1-.2-.5-.3-1-.7-1.5-1.1 1.3-1 2.4-2.2 3.3-3.6.9-1.4 1.5-2.9 1.8-4.5.3-1.6.3-3.2 0-4.8-.3-1.6-.9-3-1.8-4.4h5c-.9 1.4-1.5 2.8-1.8 4.4-.3 1.6-.3 3.2 0 4.8.3 1.6.9 3.1 1.8 4.5.9 1.4 2 2.6 3.3 3.6-.5.4-1 .8-1.5 1.1 0 .1-.1.1-.1.2 0 0 0 .1.1.1.1 0 .1 0 .2-.1.1-.1.3-.2.4-.3.5.3 1.1.6 1.7.8-.3.6-.7 1.2-1.1 1.8 1.9-.6 3.9-1.5 5.9-3 .5-6.1-.8-11.5-3.3-16.1z" fill="white"/>
          </svg>
        </div>
        <span className="server-name">My Server</span>
        <button className="add-channel-btn" onClick={() => setShowModal(true)} title="Create Channel">+</button>
      </div>

      {/* Channels */}
      <div className="channels-list">
        {Object.entries(grouped).map(([category, chs]) => (
          <div key={category} className="channel-group">
            <div className="channel-category">
              <span>{ICONS[category] || '📁'} {category}</span>
            </div>
            {chs.map(ch => (
              <div
                key={ch._id}
                className={`channel-item ${activeChannel?._id === ch._id ? 'active' : ''}`}
                onClick={() => onChannelSelect(ch)}
              >
                <span className="channel-hash">#</span>
                <span className="channel-name">{ch.name}</span>
                <button
                  className="delete-ch-btn"
                  onClick={(e) => { e.stopPropagation(); onDeleteChannel(ch._id); }}
                  title="Delete channel"
                >×</button>
              </div>
            ))}
          </div>
        ))}
      </div>

      {/* Users Panel */}
      <div className="users-panel">
        <div className="users-panel-header" onClick={() => setShowUsers(!showUsers)}>
          <span>MEMBERS — {users.length}</span>
          <span>{showUsers ? '▾' : '▸'}</span>
        </div>
        {showUsers && (
          <div className="users-list">
            {onlineUsers.length > 0 && (
              <>
                <div className="user-section-label">ONLINE — {onlineUsers.length}</div>
                {onlineUsers.map(u => (
                  <div key={u._id} className="user-item">
                    <div className="user-avatar-sm" style={{ background: ['#5865F2','#57F287','#FEE75C','#EB459E','#ED4245'][u.username.charCodeAt(0) % 5] }}>
                      {u.username[0].toUpperCase()}
                      <StatusDot status={u.status} />
                    </div>
                    <span className="user-name-sm">{u.username}</span>
                    {u._id === user?._id && <span className="you-badge">you</span>}
                  </div>
                ))}
              </>
            )}
            {offlineUsers.length > 0 && (
              <>
                <div className="user-section-label">OFFLINE — {offlineUsers.length}</div>
                {offlineUsers.map(u => (
                  <div key={u._id} className="user-item offline">
                    <div className="user-avatar-sm" style={{ background: '#4f545c' }}>
                      {u.username[0].toUpperCase()}
                      <StatusDot status="offline" />
                    </div>
                    <span className="user-name-sm">{u.username}</span>
                  </div>
                ))}
              </>
            )}
          </div>
        )}
      </div>

      {/* User Footer */}
      <div className="user-footer">
        <div className="user-footer-avatar" style={{ background: avatarColor }}>
          {avatarLetter}
          <StatusDot status="online" />
        </div>
        <div className="user-footer-info">
          <div className="user-footer-name">{user?.username}</div>
          <div className="user-footer-status">Online</div>
        </div>
        <button className="logout-btn" onClick={logout} title="Log Out">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>
            <polyline points="16 17 21 12 16 7"/>
            <line x1="21" y1="12" x2="9" y2="12"/>
          </svg>
        </button>
      </div>

      {/* Create Channel Modal */}
      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <h3>Create a Channel</h3>
            <form onSubmit={handleCreate}>
              <div className="form-group">
                <label>CHANNEL NAME</label>
                <input
                  type="text"
                  value={newChannel.name}
                  onChange={e => setNewChannel({ ...newChannel, name: e.target.value })}
                  placeholder="new-channel"
                  required
                  autoFocus
                />
              </div>
              <div className="form-group">
                <label>DESCRIPTION (optional)</label>
                <input
                  type="text"
                  value={newChannel.description}
                  onChange={e => setNewChannel({ ...newChannel, description: e.target.value })}
                  placeholder="What's this channel about?"
                />
              </div>
              <div className="form-group">
                <label>CATEGORY</label>
                <select value={newChannel.category} onChange={e => setNewChannel({ ...newChannel, category: e.target.value })}>
                  <option>TEXT CHANNELS</option>
                  <option>GAMING</option>
                  <option>MUSIC</option>
                </select>
              </div>
              <div className="modal-actions">
                <button type="button" onClick={() => setShowModal(false)} className="btn-secondary">Cancel</button>
                <button type="submit" className="btn-primary">Create Channel</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Sidebar;
