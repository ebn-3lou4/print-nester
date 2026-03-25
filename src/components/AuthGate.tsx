import React, { useEffect, useState, useCallback } from 'react';

const PASSWORD = '01069136259/285'; // quick local gate (replace with secure backend for real security)
const TIMEOUT_MS = 40 * 1000; // 40 seconds inactivity

const AuthGate: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [unlocked, setUnlocked] = useState<boolean>(() => {
    return localStorage.getItem('appUnlocked') === 'true';
  });
  const [input, setInput] = useState('');
  const [lastActivity, setLastActivity] = useState<number>(Date.now());

  useEffect(() => {
    if (unlocked) localStorage.setItem('appUnlocked', 'true'); else localStorage.removeItem('appUnlocked');
  }, [unlocked]);

  const resetTimer = useCallback(() => {
    setLastActivity(Date.now());
  }, []);

  useEffect(() => {
    const onActivity = () => resetTimer();
    window.addEventListener('mousemove', onActivity);
    window.addEventListener('keydown', onActivity);
    window.addEventListener('touchstart', onActivity);
    return () => {
      window.removeEventListener('mousemove', onActivity);
      window.removeEventListener('keydown', onActivity);
      window.removeEventListener('touchstart', onActivity);
    };
  }, [resetTimer]);

  useEffect(() => {
    if (!unlocked) return;
    const id = setInterval(() => {
      if (Date.now() - lastActivity > TIMEOUT_MS) {
        setUnlocked(false);
      }
    }, 1000);
    return () => clearInterval(id);
  }, [unlocked, lastActivity]);

  const submit = () => {
    if (input === PASSWORD) {
      setUnlocked(true);
      setInput('');
      setLastActivity(Date.now());
    } else {
      alert(' ارجع لعمك نور يالااااااا\n\nمتلعبش من وراه يا 🦏');
    }
  };

  if (unlocked) return <>{children}</>;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
      <div className="bg-card border border-border rounded-lg p-6 w-full max-w-md">
        <h3 className="text-lg font-bold mb-3"> قفل الويب</h3>
        <p className="text-sm text-muted-foreground mb-4">اهلا يا معلم 🫡</p>
        <input
          type="password"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && submit()}
          placeholder="متلعبش من وراه يا 🦏"
          className="w-full px-3 py-2 rounded border border-border bg-input text-foreground mb-3"
        />
        <div className="flex gap-2">
          <button onClick={submit} className="px-4 py-2 bg-primary text-primary-foreground rounded">🔓 فتح</button>
        </div>
      </div>
    </div>
  );
};

export default AuthGate;
