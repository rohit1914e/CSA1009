import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { notificationService } from '../../services/notificationService';
import { Avatar } from './UI';
import { formatDistanceToNow } from 'date-fns';

export default function Navbar() {
  const { user, role, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [notifications, setNotifications] = useState([]);
  const [showDropdown, setShowDropdown] = useState(false);
  const dropdownRef = useRef(null);

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setShowDropdown(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    if (user) {
      fetchNotifications();
      // Polling for realism, every 30s
      const interval = setInterval(fetchNotifications, 30000);
      return () => clearInterval(interval);
    }
  }, [user]);

  const fetchNotifications = async () => {
    const data = await notificationService.getNotifications(user.id);
    setNotifications(data);
  };

  const handleMarkAsRead = async (id, link) => {
    // Optimistic UI
    setNotifications(prev => prev.map(n => n.id === id ? { ...n, is_read: true } : n));
    await notificationService.markAsRead(id);
    if (link) {
      setShowDropdown(false);
      navigate(link);
    }
  };

  const handleMarkAll = async () => {
    setNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
    await notificationService.markAllAsRead(user.id);
  };

  const unreadCount = notifications.filter(n => !n.is_read).length;

  if (!user || location.pathname === '/login' || location.pathname === '/signup') return null;

  return (
    <nav className="sticky top-0 z-50 w-full bg-background/80 backdrop-blur-md border-b border-outline-variant/20 px-6 py-3 flex items-center justify-between">
      <div className="flex items-center gap-6">
        <Link to={role === 'faculty' ? '/faculty-dashboard' : '/student-dashboard'} className="flex items-center gap-2 group">
          <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center transform group-hover:scale-105 transition-transform shadow-sm">
            <span className="material-symbols-outlined text-on-primary text-sm font-black">hub</span>
          </div>
          <span className="font-black text-xl tracking-tight text-on-surface">SSEGIT</span>
        </Link>
        <div className="hidden md:flex gap-4">
          <Link to={role === 'faculty' ? '/faculty-dashboard' : '/student-dashboard'} className={`text-sm font-semibold transition-colors ${location.pathname.includes('dashboard') ? 'text-primary' : 'text-secondary hover:text-primary'}`}>
            Dashboard
          </Link>
        </div>
      </div>

      <div className="flex items-center gap-4">
        {/* Notification Bell */}
        <div className="relative" ref={dropdownRef}>
          <button 
            onClick={() => setShowDropdown(!showDropdown)}
            className="relative p-2 rounded-full hover:bg-surface-container transition-colors text-secondary hover:text-primary"
          >
            <span className="material-symbols-outlined text-[22px]">notifications</span>
            {unreadCount > 0 && (
              <span className="absolute top-1 right-1 w-2.5 h-2.5 bg-error rounded-full border-2 border-background animate-pulse"></span>
            )}
          </button>

          {/* Dropdown */}
          {showDropdown && (
            <div className="absolute right-0 mt-2 w-80 max-h-[80vh] overflow-y-auto bg-surface-container-lowest border border-outline-variant/20 rounded-xl shadow-xl z-50 animate-slide-up flex flex-col">
              <div className="p-4 border-b border-outline-variant/10 flex justify-between items-center sticky top-0 bg-surface-container-lowest/90 backdrop-blur-sm z-10">
                <h3 className="font-bold text-on-surface">Notifications</h3>
                {unreadCount > 0 && (
                  <button onClick={handleMarkAll} className="text-xs text-primary font-semibold hover:underline">
                    Mark all read
                  </button>
                )}
              </div>
              <div className="flex-1 overflow-y-auto">
                {notifications.length === 0 ? (
                  <div className="p-8 text-center text-outline-variant text-sm">
                    No notifications yet.
                  </div>
                ) : (
                  notifications.map(n => (
                    <div 
                      key={n.id} 
                      onClick={() => handleMarkAsRead(n.id, n.link)}
                      className={`p-4 border-b border-outline-variant/5 hover:bg-surface-container transition-colors cursor-pointer flex gap-3 ${!n.is_read ? 'bg-primary/5' : ''}`}
                    >
                      <div className={`mt-0.5 shrink-0 w-8 h-8 rounded-full flex items-center justify-center ${n.type === 'SUCCESS' ? 'bg-success/20 text-success' : n.type === 'WARNING' ? 'bg-error-container text-error' : 'bg-primary/20 text-primary'}`}>
                        <span className="material-symbols-outlined text-[16px]">
                          {n.type === 'SUCCESS' ? 'check_circle' : n.type === 'WARNING' ? 'warning' : 'info'}
                        </span>
                      </div>
                      <div>
                        <p className={`text-sm ${!n.is_read ? 'font-bold text-on-surface' : 'text-secondary'}`}>
                          {n.message}
                        </p>
                        <p className="text-[10px] text-outline-variant mt-1">
                          {formatDistanceToNow(new Date(n.created_at), { addSuffix: true })}
                        </p>
                      </div>
                      {!n.is_read && <div className="w-2 h-2 bg-primary rounded-full mt-2 ml-auto shrink-0"></div>}
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* User Menu */}
        <div className="flex items-center gap-3 pl-4 border-l border-outline-variant/20">
          <div className="hidden md:block text-right">
            <p className="text-sm font-bold text-on-surface leading-tight truncate max-w-[150px]">{user.email}</p>
            <p className="text-[10px] uppercase tracking-widest text-outline-variant font-semibold">{role}</p>
          </div>
          <button onClick={logout} title="Sign Out" className="hover:opacity-80 transition-opacity">
            <Avatar name={user.email} size="md" />
          </button>
        </div>
      </div>
    </nav>
  );
}
