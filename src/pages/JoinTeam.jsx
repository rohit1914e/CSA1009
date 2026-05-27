import React, { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { teamService } from '../services/teamService';

export default function JoinTeam() {
  const { inviteCode } = useParams();
  const { user, role, loading: authLoading } = useAuth();
  const navigate = useNavigate();

  const [status, setStatus] = useState('Verifying invite link...');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      // Must be logged in
      navigate('/login', { replace: true });
      return;
    }
    if (role !== 'student') {
      setError('Only students can join teams.');
      return;
    }

    processInvite();
  }, [inviteCode, user, authLoading]);

  const processInvite = async () => {
    try {
      // 1. Fetch team by invite code
      setStatus('Finding team...');
      const team = await teamService.getTeamByInviteCode(inviteCode);
      if (!team) {
        throw new Error('Invalid or expired invite link.');
      }

      if (team.projects?.status === 'CLOSED') {
        throw new Error('Project is closed. Cannot join team.');
      }

      setStatus(`Joining ${team.name}...`);
      
      // 2. Attempt to join
      await teamService.joinTeam(team.id, user.id);
      
      // 3. Success! Redirect
      setSuccess(true);
      setStatus('Successfully joined! Redirecting to workspace...');
      setTimeout(() => {
        navigate(`/projects/${team.project_id}/teams/${team.id}`, { replace: true });
      }, 1500);

    } catch (err) {
      console.error(err);
      setError(err.message);
      setStatus('');
    }
  };

  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center p-8 text-on-surface">
      <div className="glass-card p-8 rounded-xl border border-outline-variant/20 max-w-md w-full text-center">
        <h1 className="text-2xl font-black text-primary uppercase mb-6">Team Invitation</h1>
        
        {status && !error && (
          <div className="text-secondary animate-pulse">
            <span className="material-symbols-outlined align-middle mr-2">sync</span>
            {status}
          </div>
        )}

        {success && (
          <div className="text-primary mt-4">
            <span className="material-symbols-outlined text-4xl mb-2">check_circle</span>
            <p>Welcome to the team!</p>
          </div>
        )}

        {error && (
          <div className="bg-error-container/20 border border-error/20 p-4 rounded-lg text-error">
            <span className="material-symbols-outlined text-3xl mb-2 block">error</span>
            <p className="font-semibold mb-4">{error}</p>
            <Link 
              to="/student-dashboard"
              className="inline-block py-2 px-6 bg-surface-container-highest text-on-surface rounded hover:bg-surface-bright font-bold transition-colors"
            >
              Return to Dashboard
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
