import React, { useState } from 'react';

export default function InviteManager({ inviteCode, isLeader }) {
  const [copied, setCopied] = useState(false);
  
  const inviteUrl = `${window.location.origin}/join-team/${inviteCode}`;

  const handleCopy = () => {
    navigator.clipboard.writeText(inviteUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="glass-card p-6 rounded-xl border border-outline-variant/20 mb-6">
      <h3 className="text-xl font-bold text-on-surface mb-4">Team Invite Link</h3>
      <p className="text-sm text-outline-variant mb-4">Share this link with other students so they can automatically join your team.</p>
      
      <div className="flex items-center gap-2">
        <input 
          type="text" 
          readOnly 
          value={inviteUrl} 
          className="flex-1 bg-surface-container border border-outline-variant/20 rounded-lg px-4 py-2 text-sm text-outline-variant font-mono outline-none"
        />
        <button 
          onClick={handleCopy}
          className="flex items-center gap-2 py-2 px-4 bg-primary text-on-primary rounded-lg hover:bg-primary-fixed-dim transition-colors font-bold text-sm"
        >
          <span className="material-symbols-outlined text-[18px]">
            {copied ? 'check' : 'content_copy'}
          </span>
          {copied ? 'Copied!' : 'Copy Link'}
        </button>
      </div>
      
      {isLeader && (
        <div className="mt-4 text-xs text-outline-variant flex items-center gap-2">
          <span className="material-symbols-outlined text-[14px]">info</span>
          If your team is full, the invite link will automatically be rejected.
        </div>
      )}
    </div>
  );
}
