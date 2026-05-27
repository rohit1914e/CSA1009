import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import Login from './pages/Login';
import StudentDashboard from './pages/StudentDashboard';
import FacultyDashboard from './pages/FacultyDashboard';
import ProjectPage from './pages/ProjectPage';
import SubmissionsPage from './pages/SubmissionsPage';
import TeamWorkspace from './pages/TeamWorkspace';
import JoinTeam from './pages/JoinTeam';
import Navbar from './components/common/Navbar';

// Protected Route Component
const ProtectedRoute = ({ children, allowedRole }) => {
  const { user, role, loading } = useAuth();
  
  if (loading) return <div className="flex h-screen items-center justify-center">Loading auth context...</div>;
  
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  
  if (allowedRole && role !== allowedRole) {
    // If the user has no valid role or the wrong role, redirect them safely.
    // Default fallback to student dashboard, but prevent self-redirect blank screens!
    const targetPath = role === 'faculty' ? '/faculty-dashboard' : '/student-dashboard';
    
    // Check if we are already on the target path to avoid silent <Navigate> null-render bug
    if (window.location.pathname === targetPath) {
      return <div className="p-10 text-error">Error: Account missing role metadata. Please recreate your account.</div>;
    }
    
    return <Navigate to={targetPath} replace />;
  }
  
  return children;
};

function App() {
  const { user, role } = useAuth();

  return (
    <>
      <Navbar />
      <Routes>
        <Route 
          path="/login" 
          element={user ? <Navigate to={role === 'faculty' ? '/faculty-dashboard' : '/student-dashboard'} /> : <Login />} 
        />
        <Route 
          path="/student-dashboard" 
          element={<ProtectedRoute allowedRole="student"><StudentDashboard /></ProtectedRoute>} 
        />
        <Route 
          path="/faculty-dashboard" 
          element={<ProtectedRoute allowedRole="faculty"><FacultyDashboard /></ProtectedRoute>} 
        />
        <Route 
          path="/courses/:courseId/projects" 
          element={<ProtectedRoute><ProjectPage /></ProtectedRoute>} 
        />
        <Route 
          path="/projects/:projectId/submissions" 
          element={<ProtectedRoute allowedRole="faculty"><SubmissionsPage /></ProtectedRoute>} 
        />
        <Route 
          path="/projects/:projectId/teams/:teamId" 
          element={<ProtectedRoute allowedRole="student"><TeamWorkspace /></ProtectedRoute>} 
        />
        <Route 
          path="/join-team/:inviteCode" 
          element={<ProtectedRoute allowedRole="student"><JoinTeam /></ProtectedRoute>} 
        />
        <Route 
          path="/courses/:courseId/teams/:teamId" 
          element={<ProtectedRoute allowedRole="student"><TeamWorkspace /></ProtectedRoute>} 
        />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </>
  );
}

export default App;
