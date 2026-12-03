import { useEffect } from 'react';

const linkClass =
  'text-lw-accent decoration-lw-accent/30 hover:decoration-lw-accent underline transition-colors';

interface LastfmNoticeModalProps {
  open: boolean;
  onClose: () => void;
}

export default function LastfmNoticeModal({ open, onClose }: LastfmNoticeModalProps) {
  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="lastfm-notice-title"
        className="border-lw-border bg-lw-bg relative mx-4 max-h-[85vh] w-full max-w-xl overflow-y-auto rounded-2xl border p-6 text-left shadow-2xl sm:p-8"
      >
        <button
          type="button"
          onClick={onClose}
          className="text-lw-muted hover:bg-lw-accent/10 hover:text-lw-text absolute top-3 right-3 rounded-lg p-1.5 transition-colors"
          aria-label="Close"
        >
          <svg
            className="h-5 w-5"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>

        <h2
          id="lastfm-notice-title"
          className="text-lw-text mb-4 pr-8 text-xl font-bold sm:text-2xl"
        >
          Last.fm is blocking LastWave (and other apps)
        </h2>

        <p className="text-lw-muted mb-4 text-sm leading-relaxed sm:text-base">
          Last.fm{' '}
          <a
            href="https://support.last.fm/t/api-keys-will-require-pro-from-1st-december/121030"
            className={linkClass}
            target="_blank"
            rel="noopener noreferrer"
          >
            disabled 3rd party apps
          </a>{' '}
          on Dec 1st - this means LastWave no longer works properly unless I start paying last.fm
          $50 a year...
        </p>

        <p className="text-lw-muted mb-4 text-sm leading-relaxed sm:text-base">
          I think apps like LastWave provide a lot of value for last.fm so I wish they&rsquo;d
          reconsider. I think there is a middle ground between unfettered access which hammers the
          last.fm servers from scrapers and blocking every app who doesn&rsquo;t pony up.
        </p>

        <p className="text-lw-muted mb-4 text-sm leading-relaxed sm:text-base">
          In the meantime, LastWave still works with{' '}
          <a
            href="https://listenbrainz.org"
            className={linkClass}
            target="_blank"
            rel="noopener noreferrer"
          >
            ListenBrainz
          </a>
          , it&rsquo;s an Open Source product built by a non-profit and is unlikely to introduce
          these kind of regulations. You can{' '}
          <a
            href="https://listenbrainz.org/settings/import/"
            className={linkClass}
            target="_blank"
            rel="noopener noreferrer"
          >
            transfer your listening from last.fm and/or Spotify
          </a>{' '}
          quickly and easily. If you run into issues give me a shout.
        </p>

        <p className="text-lw-muted mb-6 text-sm leading-relaxed sm:text-base">
          If you have thoughts please reach out at{' '}
          <a href="mailto:niko@savas.ca" className={linkClass}>
            niko@savas.ca
          </a>{' '}
          I&rsquo;d love to hear from you, or leave a post on the{' '}
          <a
            href="https://support.last.fm/t/api-keys-will-require-pro-from-1st-december/121030"
            className={linkClass}
            target="_blank"
            rel="noopener noreferrer"
          >
            last.fm forums
          </a>
          /
          <a
            href="https://www.reddit.com/r/lastfm/"
            className={linkClass}
            target="_blank"
            rel="noopener noreferrer"
          >
            reddit
          </a>{' '}
          to let the last.fm team know how you feel.
        </p>

        <div className="flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="bg-lw-accent text-lw-bg rounded-lg px-5 py-2 text-sm font-semibold shadow-sm transition-opacity hover:opacity-90"
          >
            OK
          </button>
        </div>
      </div>
    </div>
  );
}
