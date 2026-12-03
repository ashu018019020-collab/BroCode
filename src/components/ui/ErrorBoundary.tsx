/**
 * Top-level error boundary.
 *
 * Guarantees the app can never show a white screen: any render error inside a
 * route is caught here, reported honestly, and the learner is offered a safe
 * way out (retry the route, or reset the corrupted view state).
 *
 * The screen it renders is the product's RECOVERY MODE surface — the BroCode
 * badge, a plain-language title, a promise that progress is safe and three
 * labelled exits. The exception is deliberately NOT kept in state and NOT
 * rendered: raw messages and component stacks expose implementation details to
 * every learner. `componentDidCatch` sends both to the console for production
 * diagnosis instead. It is bilingual like every other surface — the boundary
 * sits inside `I18nProvider`, so it reads the same packs as the rest of the app.
 */
import { Component, type ErrorInfo, type ReactNode } from 'react';
import { CheckCircle2, Home, RefreshCw, RotateCcw } from 'lucide-react';
import { useI18n } from '../../app/i18n';
import { BrandMark } from '../shared/BrandMark';

interface Props { children: ReactNode }

/**
 * Only two booleans survive a crash. Keeping the `Error` object in state made it
 * too easy for a later edit to print `error.message` or `error.stack`; a retry
 * flag is all the UI actually needs, and the full error goes to the console.
 */
interface State {
  failed: boolean;
  reloadOnRetry: boolean;
}

/**
 * A lazy route chunk can fail to download after a deployment (the old hashed
 * filename is gone). Clearing the boundary would retry the same rejected import,
 * so that one failure reloads the document instead.
 */
const LAZY_IMPORT_FAILURE =
  /failed to fetch dynamically imported module|importing a module script failed|loading (?:css )?chunk .+ failed/i;

/**
 * The three exits, as one component so the class boundary can render them
 * with hooks (a class cannot call `useI18n` itself). It receives no error data:
 * the recovery surface is intentionally unable to print technical details.
 */
function RecoveryScreen({ onRetry }: { onRetry: () => void }) {
  const { t } = useI18n();
  return (
    <div className="recovery" role="alert">
      <div className="recovery-card fadeup">
        <span className="recovery-badge">
          <BrandMark size={20} alt="" />
          {t('error.badge')}
        </span>
        <h1 className="recovery-title">
          {t('error.title')} <em>{t('error.titleAccent')}</em>
        </h1>
        <p className="recovery-sub">{t('error.sub')}</p>

        <div className="recovery-safe" role="status">
          <CheckCircle2 size={22} aria-hidden="true" />
          <span>
            <b>{t('error.safe')}</b>
            <small>{t('error.safeSub')}</small>
          </span>
        </div>

        <div className="recovery-actions">
          <button className="recovery-exit primary" onClick={onRetry} type="button">
            <span className="row" style={{ gap: 7, alignItems: 'center' }}>
              <RotateCcw size={16} aria-hidden="true" /> <b>{t('error.retry')}</b>
            </span>
            <small>{t('error.retrySub')}</small>
          </button>
          <button
            className="recovery-exit"
            onClick={() => { window.location.hash = '#/'; onRetry(); }}
            type="button"
          >
            <span className="row" style={{ gap: 7, alignItems: 'center' }}>
              <Home size={16} aria-hidden="true" /> <b>{t('error.home')}</b>
            </span>
            <small>{t('error.homeSub')}</small>
          </button>
          <button className="recovery-exit danger" onClick={() => window.location.reload()} type="button">
            <span className="row" style={{ gap: 7, alignItems: 'center' }}>
              <RefreshCw size={16} aria-hidden="true" /> <b>{t('error.reload')}</b>
            </span>
            <small>{t('error.reloadSub')}</small>
          </button>
        </div>
      </div>
    </div>
  );
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { failed: false, reloadOnRetry: false };

  static getDerivedStateFromError(error: Error): State {
    return {
      failed: true,
      reloadOnRetry: LAZY_IMPORT_FAILURE.test(error?.message ?? ''),
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    // Console-only: the complete exception and component stack are for the
    // operator, never for the DOM.
    console.error('[BroCode] A route crashed and recovery mode was shown.', error);
    if (info.componentStack) console.error('[BroCode] Component stack:', info.componentStack);
  }

  private retry = () => {
    if (this.state.reloadOnRetry) {
      window.location.reload();
      return;
    }
    this.setState({ failed: false, reloadOnRetry: false });
  };

  render() {
    if (!this.state.failed) return this.props.children;
    return <RecoveryScreen onRetry={this.retry} />;
  }
}
