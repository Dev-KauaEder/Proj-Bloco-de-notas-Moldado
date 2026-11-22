import { useCallback, useEffect, useRef } from 'react';
import './SplashScreen.css';

export default function SplashScreen({ loading, exiting, onIntroComplete, onExitComplete }) {
  const introReported = useRef(false);

  const completeIntro = useCallback(() => {
    if (introReported.current) return;
    introReported.current = true;
    onIntroComplete();
  }, [onIntroComplete]);

  useEffect(() => {
    const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const completeForReducedMotion = () => {
      if (motionPreference.matches) completeIntro();
    };

    completeForReducedMotion();
    motionPreference.addEventListener('change', completeForReducedMotion);
    return () => motionPreference.removeEventListener('change', completeForReducedMotion);
  }, [completeIntro]);

  useEffect(() => {
    if (!exiting) return undefined;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      onExitComplete();
      return undefined;
    }

    const fallback = window.setTimeout(onExitComplete, 350);
    return () => window.clearTimeout(fallback);
  }, [exiting, onExitComplete]);

  return (
    <div
      className={`splash-screen${exiting ? ' is-exiting' : ''}`}
      role="status"
      aria-live="polite"
      aria-busy={loading}
      aria-label="Inicializando Meu Espaço Pessoal"
      aria-hidden={exiting}
      onTransitionEnd={event => {
        if (event.target === event.currentTarget && event.propertyName === 'opacity') {
          onExitComplete();
        }
      }}
    >
      <div className="splash-content">
        <div className="splash-art" aria-hidden="true">
          <svg
            className="splash-illustration"
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 640 480"
            focusable="false"
          >
            <ellipse cx="312" cy="414" rx="240" ry="26" fill="#8197B0" opacity=".28" />
            <g id="card-back" className="splash-card-back">
              <rect x="94" y="185" width="294" height="200" rx="22" fill="#8197B0" stroke="#2C3E55" strokeWidth="5" />
            </g>
            <g id="card-middle" className="splash-card-middle">
              <rect x="81" y="166" width="294" height="200" rx="22" fill="#E67755" stroke="#2C3E55" strokeWidth="5" />
            </g>
            <g id="notebook" className="splash-notebook">
              <rect x="68" y="147" width="294" height="200" rx="22" fill="#E4EDF7" stroke="#2C3E55" strokeWidth="5" />
              <path d="M215 148V347" fill="none" stroke="#2C3E55" strokeWidth="5" />
              <g fill="none" stroke="#8197B0" strokeWidth="6" strokeLinecap="round">
                <path d="M100 194H188 M100 225H188 M100 256H168 M240 194H328 M240 225H328 M240 256H308" />
              </g>
              <path d="M302 147V207L321 193L340 207V147Z" fill="#E67755" />
            </g>
            <g id="pencil" className="splash-pencil">
              <g stroke="#2C3E55" strokeWidth="5" strokeLinejoin="round">
                <path d="M80 95L226 34L241 60L95 122L56 122Z" fill="#E67755" />
                <path d="M56 122L80 95L95 122Z" fill="#E4EDF7" />
                <path d="M56 122L65 111L70 122Z" fill="#2C3E55" />
              </g>
            </g>
            <g id="calendar" className="splash-calendar">
              <rect x="416" y="79" width="150" height="156" rx="20" fill="#E4EDF7" stroke="#2C3E55" strokeWidth="5" />
              <path d="M416 119V99Q416 79 436 79H546Q566 79 566 99V119Z" fill="#E67755" />
              <g stroke="#2C3E55" strokeWidth="7" strokeLinecap="round">
                <path d="M448 63V97 M536 63V97" />
              </g>
              <g fill="#8197B0">
                <rect x="438" y="140" width="22" height="20" rx="5" />
                <rect x="475" y="140" width="22" height="20" rx="5" />
                <rect x="512" y="140" width="22" height="20" rx="5" />
                <rect x="438" y="177" width="22" height="20" rx="5" />
                <rect x="512" y="177" width="22" height="20" rx="5" />
              </g>
              <rect x="475" y="177" width="22" height="20" rx="5" fill="#E67755" />
            </g>
            <g id="coffee" className="splash-coffee">
              <ellipse cx="495" cy="391" rx="83" ry="16" fill="#8197B0" opacity=".42" />
              <path d="M535 304C599 283 599 371 535 359" fill="none" stroke="#2C3E55" strokeWidth="8" />
              <rect x="437" y="303" width="102" height="89" rx="21" fill="#E67755" stroke="#2C3E55" strokeWidth="5" />
              <ellipse cx="488" cy="307" rx="46" ry="14" fill="#795D4E" stroke="#2C3E55" strokeWidth="4" />
            </g>
            <g id="steam" className="splash-steam" fill="none" stroke="#8197B0" strokeWidth="6" strokeLinecap="round">
              <path d="M463 287Q446 265 463 244Q477 227 464 213" />
              <path d="M506 284Q490 263 507 244Q520 226 507 211" />
            </g>
          </svg>
        </div>

        <div className="splash-copy">
          <h1 className="splash-title">Meu Espaço Pessoal</h1>
          <p
            className="splash-subtitle"
            onAnimationEnd={event => {
              if (event.target === event.currentTarget) completeIntro();
            }}
          >
            Diário, notas e planos em um só lugar.
          </p>
        </div>

        {loading && (
          <div className="splash-progress" role="progressbar" aria-label="Verificando sua sessão">
            <span />
          </div>
        )}
      </div>
    </div>
  );
}
