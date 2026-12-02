import { useEffect, useRef, useState } from 'react';

type TurnstileApi = {
  render: (container: HTMLElement, options: {
    sitekey: string;
    callback: (token: string) => void;
    'expired-callback': () => void;
    'error-callback': () => void;
  }) => string;
  remove: (widgetId: string) => void;
};

declare global {
  interface Window { turnstile?: TurnstileApi }
}

let scriptPromise: Promise<void> | undefined;

function loadTurnstile() {
  if (window.turnstile) return Promise.resolve();
  if (!scriptPromise) {
    scriptPromise = new Promise<void>((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      script.async = true;
      script.defer = true;
      script.onload = () => window.turnstile ? resolve() : reject(new Error('Turnstile did not initialize.'));
      script.onerror = () => reject(new Error('Turnstile could not load.'));
      document.head.appendChild(script);
    }).catch(error => {
      scriptPromise = undefined;
      throw error;
    });
  }
  return scriptPromise;
}

export default function Turnstile({ siteKey, resetKey, onToken }: { siteKey: string; resetKey: number; onToken: (token: string) => void }) {
  const container = useRef<HTMLDivElement>(null), tokenCallback = useRef(onToken);
  const [loadError, setLoadError] = useState(false), [retry, setRetry] = useState(0);
  tokenCallback.current = onToken;

  useEffect(() => {
    let active = true, widgetId: string | undefined;
    setLoadError(false);
    tokenCallback.current('');
    void loadTurnstile().then(() => {
      const turnstile = window.turnstile;
      if (!active || !container.current || !turnstile) return;
      widgetId = turnstile.render(container.current, {
        sitekey: siteKey,
        callback: token => tokenCallback.current(token),
        'expired-callback': () => tokenCallback.current(''),
        'error-callback': () => { tokenCallback.current(''); setLoadError(true); }
      });
    }).catch(() => {
      if (active) setLoadError(true);
    });
    return () => {
      active = false;
      tokenCallback.current('');
      const turnstile = window.turnstile;
      if (widgetId && turnstile) turnstile.remove(widgetId);
    };
  }, [siteKey, resetKey, retry]);

  return <div className="sanco-turnstile" aria-label="Xác minh CAPTCHA" style={{ display: 'grid', justifyItems: 'center', margin: '12px 0' }}>
    <div ref={container}/>
    {loadError && <div role="alert" style={{ color: '#ffbaaa', fontSize: '.8rem', textAlign: 'center' }}>
      <p>Không tải hoặc xác minh được CAPTCHA. Vui lòng thử lại.</p>
      <button type="button" onClick={() => setRetry(value => value + 1)}>Tải lại CAPTCHA</button>
    </div>}
  </div>;
}
