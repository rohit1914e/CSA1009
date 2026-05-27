import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../utils/supabase';

export default function Login() {
  const { login } = useAuth();
  const [isLogin, setIsLogin] = useState(true);
  const [role, setRole] = useState('student');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      if (isLogin) {
        await login(email, password);
      } else {
        // Signup flow
        const { data, error: signUpError } = await supabase.auth.signUp({ 
          email, 
          password,
          options: {
            data: {
              name: email.split('@')[0],
              role: role
            }
          }
        });
        if (signUpError) throw signUpError;
        
        if (data.user) {
          await login(email, password); // auto login after signup
        }
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex items-center justify-center min-h-screen overflow-hidden text-on-surface">
      <div className="fixed inset-0 diffusion-glow pointer-events-none"></div>
      
      <main className="relative z-10 w-full max-w-[480px] p-6">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-xl bg-surface-container-highest mb-4 shadow-[0_0_30px_rgba(173,198,255,0.1)] border border-outline-variant/20">
            <span className="material-symbols-outlined text-primary text-3xl">school</span>
          </div>
          <h1 className="text-3xl font-black tracking-tighter text-primary uppercase">SSEGIT</h1>
          <p className="text-secondary text-sm tracking-widest uppercase font-medium mt-1">Academic Git Collaboration Platform</p>
        </div>

        <div className="glass-card border border-outline-variant/20 rounded-xl p-8 shadow-[0_40px_60px_-15px_rgba(0,0,0,0.5)]">
          <div className="flex p-1 bg-surface-container-lowest/50 rounded-lg mb-8 border border-outline-variant/10">
            <button 
              onClick={() => setIsLogin(true)}
              className={`flex-1 py-2 text-sm font-semibold rounded-md shadow-sm transition-colors ${isLogin ? 'bg-surface-container-highest text-primary' : 'text-outline hover:text-on-surface'}`}
            >
              Login
            </button>
            <button 
              onClick={() => setIsLogin(false)}
              className={`flex-1 py-2 text-sm font-semibold rounded-md shadow-sm transition-colors ${!isLogin ? 'bg-surface-container-highest text-primary' : 'text-outline hover:text-on-surface'}`}
            >
              Signup
            </button>
          </div>

          {!isLogin && (
            <div className="space-y-3 mb-8">
              <p className="text-xs font-bold uppercase tracking-widest text-outline-variant ml-1">Select Identity</p>
              <div className="grid grid-cols-2 gap-4">
                <div className="relative group cursor-pointer" onClick={() => setRole('student')}>
                  <div className={`flex flex-col items-center justify-center p-4 rounded-xl border border-outline-variant/20 bg-surface-container-lowest/30 transition-all hover:bg-surface-container-highest/50 ${role === 'student' ? 'border-primary bg-primary-container/10' : ''}`}>
                    <span className={`material-symbols-outlined mb-2 ${role === 'student' ? 'text-primary' : 'text-secondary'}`}>person</span>
                    <span className="text-sm font-semibold">Student</span>
                  </div>
                </div>
                <div className="relative group cursor-pointer" onClick={() => setRole('faculty')}>
                  <div className={`flex flex-col items-center justify-center p-4 rounded-xl border border-outline-variant/20 bg-surface-container-lowest/30 transition-all hover:bg-surface-container-highest/50 ${role === 'faculty' ? 'border-primary bg-primary-container/10' : ''}`}>
                    <span className={`material-symbols-outlined mb-2 ${role === 'faculty' ? 'text-primary' : 'text-secondary'}`}>history_edu</span>
                    <span className="text-sm font-semibold">Faculty</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          <form className="space-y-5" onSubmit={handleSubmit}>
            {error && (
              <div className="p-3 text-sm text-on-error-container bg-error-container border border-error/50 rounded-lg">
                {error}
              </div>
            )}
            
            <div className="space-y-1.5">
              <label className="text-xs font-bold uppercase tracking-widest text-outline-variant ml-1">Academic ID (Email)</label>
              <div className="relative">
                <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-outline text-lg">fingerprint</span>
                <input 
                  type="email" 
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full bg-surface-container-lowest/50 border border-outline-variant/20 rounded-lg py-3 pl-12 pr-4 text-on-surface placeholder:text-outline/50 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-all font-body" 
                  placeholder="e.g. student@university.edu" 
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold uppercase tracking-widest text-outline-variant ml-1">Terminal Key (Password)</label>
              <div className="relative">
                <span className="material-symbols-outlined absolute left-4 top-1/2 -translate-y-1/2 text-outline text-lg">lock</span>
                <input 
                  type="password" 
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full bg-surface-container-lowest/50 border border-outline-variant/20 rounded-lg py-3 pl-12 pr-4 text-on-surface placeholder:text-outline/50 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-all font-body" 
                  placeholder="••••••••" 
                />
              </div>
            </div>

            <button 
              disabled={loading}
              type="submit" 
              className="w-full py-4 bg-primary text-on-primary font-bold rounded-lg shadow-[0_0_20px_rgba(173,198,255,0.2)] hover:shadow-[0_0_30px_rgba(173,198,255,0.4)] hover:bg-primary-fixed-dim transition-all active:scale-[0.98] mt-4 flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <span>{loading ? 'Processing...' : (isLogin ? 'Initialize Access' : 'Create Identity')}</span>
              {!loading && <span className="material-symbols-outlined text-lg">arrow_forward</span>}
            </button>
          </form>
        </div>
      </main>

      <div className="fixed top-[-10%] left-[-10%] w-[40%] h-[40%] bg-primary/5 rounded-full blur-[120px] pointer-events-none"></div>
      <div className="fixed bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-primary-container/5 rounded-full blur-[120px] pointer-events-none"></div>
    </div>
  );
}
