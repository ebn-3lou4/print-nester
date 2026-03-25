import * as React from "react"

const ToastContext = React.createContext<{
  toast: (msg: string) => void;
}>({ toast: () => {} });

export function Toaster() {
  const [messages, setMessages] = React.useState<{ id: number; msg: string }[]>([]);

  React.useEffect(() => {
    // expose globally
    (window as any).__toast = (msg: string) => {
      const id = Date.now();
      setMessages(prev => [...prev, { id, msg }]);
      setTimeout(() => setMessages(prev => prev.filter(m => m.id !== id)), 3000);
    };
  }, []);

  return (
    <div className="fixed bottom-4 left-4 z-50 flex flex-col gap-2">
      {messages.map(m => (
        <div key={m.id} className="bg-card border border-border rounded-lg px-4 py-2 text-sm text-foreground shadow-lg animate-fade-in">
          {m.msg}
        </div>
      ))}
    </div>
  );
}
