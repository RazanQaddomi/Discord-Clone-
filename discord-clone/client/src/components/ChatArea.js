import React, { useState, useEffect, useRef, useCallback } from 'react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';

const formatTime = (date) => {
  const d = new Date(date);
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
};

const formatDate = (date) => {
  const d = new Date(date);
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);

  if (d.toDateString() === today.toDateString()) return 'Today';
  if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return d.toLocaleDateString([], { month: 'long', day: 'numeric', year: 'numeric' });
};

const AVATAR_COLORS = ['#5865F2','#57F287','#FEE75C','#EB459E','#ED4245','#3BA55C','#FAA61A'];
const getAvatarColor = (username) => AVATAR_COLORS[username?.charCodeAt(0) % AVATAR_COLORS.length] || '#5865F2';

const Message = ({ msg, isOwn, onDelete, showHeader }) => {
  const [hovered, setHovered] = useState(false);

  return (
    <div
      className={`message ${isOwn ? 'own' : ''} ${!showHeader ? 'message-continuation' : ''}`}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {showHeader && (
        <div className="message-avatar" style={{ background: getAvatarColor(msg.author?.username) }}>
          {msg.author?.username?.[0]?.toUpperCase()}
        </div>
      )}
      {!showHeader && <div className="message-avatar-spacer" />}
      <div className="message-body">
        {showHeader && (
          <div className="message-header">
            <span className="message-author">{msg.author?.username}</span>
            <span className="message-time">{formatTime(msg.createdAt)}</span>
          </div>
        )}
        <div className="message-content">{msg.content}</div>
      </div>
      {hovered && isOwn && (
        <button className="delete-msg-btn" onClick={() => onDelete(msg._id)} title="Delete message">
          🗑
        </button>
      )}
    </div>
  );
};

const ChatArea = ({ channel, socket }) => {
  const { user } = useAuth();
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [typingUsers, setTypingUsers] = useState([]);
  const [usersMap, setUsersMap] = useState({});
  const messagesEndRef = useRef(null);
  const typingTimeoutRef = useRef(null);

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  // Load messages when channel changes
  useEffect(() => {
    if (!channel) return;
    setLoading(true);
    setMessages([]);
    axios.get(`/api/messages/${channel._id}`)
      .then(res => { setMessages(res.data); setTimeout(scrollToBottom, 100); })
      .catch(console.error)
      .finally(() => setLoading(false));

    if (socket) {
      socket.emit('channel:join', channel._id);
    }

    return () => {
      if (socket) socket.emit('channel:leave', channel._id);
    };
  }, [channel?._id]);

  // Socket events
  useEffect(() => {
    if (!socket) return;

    const handleNewMessage = (msg) => {
      if (msg.channel === channel?._id) {
        setMessages(prev => [...prev, msg]);
        setTimeout(scrollToBottom, 50);
      }
    };

    const handleDeleteMessage = (msgId) => {
      setMessages(prev => prev.filter(m => m._id !== msgId));
    };

    const handleTypingStart = ({ userId }) => {
      setUsersMap(prev => prev);
      setTypingUsers(prev => prev.includes(userId) ? prev : [...prev, userId]);
    };

    const handleTypingStop = ({ userId }) => {
      setTypingUsers(prev => prev.filter(id => id !== userId));
    };

    socket.on('message:new', handleNewMessage);
    socket.on('message:deleted', handleDeleteMessage);
    socket.on('typing:start', handleTypingStart);
    socket.on('typing:stop', handleTypingStop);

    return () => {
      socket.off('message:new', handleNewMessage);
      socket.off('message:deleted', handleDeleteMessage);
      socket.off('typing:start', handleTypingStart);
      socket.off('typing:stop', handleTypingStop);
    };
  }, [socket, channel?._id]);

  useEffect(() => { scrollToBottom(); }, [messages]);

  const handleSend = (e) => {
    e.preventDefault();
    if (!input.trim() || !socket || !channel) return;
    socket.emit('message:send', { content: input.trim(), channelId: channel._id });
    socket.emit('typing:stop', channel._id);
    setInput('');
  };

  const handleInput = (e) => {
    setInput(e.target.value);
    if (!socket || !channel) return;
    socket.emit('typing:start', channel._id);
    clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      socket.emit('typing:stop', channel._id);
    }, 2000);
  };

  const handleDelete = async (msgId) => {
    try { await axios.delete(`/api/messages/${msgId}`); }
    catch (err) { console.error(err); }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) handleSend(e);
  };

  // Group messages by date and consecutive author
  const groupedMessages = [];
  let lastDate = null;
  let lastAuthorId = null;
  let lastTime = null;

  messages.forEach((msg, i) => {
    const msgDate = formatDate(msg.createdAt);
    const showDateSep = msgDate !== lastDate;
    const timeDiff = lastTime ? (new Date(msg.createdAt) - new Date(lastTime)) / 1000 / 60 : 999;
    const showHeader = showDateSep || msg.author?._id !== lastAuthorId || timeDiff > 5;

    groupedMessages.push({ msg, showDateSep, showHeader, date: msgDate });
    lastDate = msgDate;
    lastAuthorId = msg.author?._id;
    lastTime = msg.createdAt;
  });

  if (!channel) {
    return (
      <div className="chat-empty">
        <div className="chat-empty-inner">
          <div className="chat-empty-icon">💬</div>
          <h2>Welcome to Discord Clone!</h2>
          <p>Select a channel from the sidebar to start chatting.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="chat-area">
      {/* Channel Header */}
      <div className="chat-header">
        <div className="chat-header-left">
          <span className="chat-hash">#</span>
          <span className="chat-channel-name">{channel.name}</span>
          {channel.description && (
            <>
              <div className="header-divider"></div>
              <span className="chat-channel-desc">{channel.description}</span>
            </>
          )}
        </div>
      </div>

      {/* Messages */}
      <div className="messages-container">
        {loading && (
          <div className="messages-loading">
            <div className="spinner"></div>
          </div>
        )}

        {!loading && messages.length === 0 && (
          <div className="channel-welcome">
            <div className="channel-welcome-icon">#</div>
            <h3>Welcome to #{channel.name}!</h3>
            <p>This is the beginning of the #{channel.name} channel.{channel.description && ` ${channel.description}`}</p>
          </div>
        )}

        {groupedMessages.map(({ msg, showDateSep, showHeader, date }) => (
          <React.Fragment key={msg._id}>
            {showDateSep && (
              <div className="date-separator">
                <span>{date}</span>
              </div>
            )}
            <Message
              msg={msg}
              isOwn={msg.author?._id === user?._id}
              onDelete={handleDelete}
              showHeader={showHeader}
            />
          </React.Fragment>
        ))}

        {typingUsers.length > 0 && (
          <div className="typing-indicator">
            <div className="typing-dots">
              <span></span><span></span><span></span>
            </div>
            <span>{typingUsers.length === 1 ? 'Someone is' : `${typingUsers.length} people are`} typing...</span>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="chat-input-area">
        <form onSubmit={handleSend} className="chat-input-form">
          <div className="chat-input-wrapper">
            <input
              type="text"
              value={input}
              onChange={handleInput}
              onKeyDown={handleKeyDown}
              placeholder={`Message #${channel.name}`}
              className="chat-input"
              maxLength={2000}
              autoFocus
            />
            <button type="submit" className="send-btn" disabled={!input.trim()}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z"/>
              </svg>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default ChatArea;
