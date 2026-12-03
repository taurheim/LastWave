import { useState, useEffect, useRef } from 'react';
import {
  useLastWaveStore,
  type ColorScheme,
  type DataSourceOptions,
  type RendererOptions,
  type ServiceType,
} from '@/store/appStore';
import SpotifyModal from './SpotifyModal';
import LastfmNoticeModal from './LastfmNoticeModal';
import ServiceWheel from './ServiceWheel';
import { trackEvent } from '@/core/analytics/posthog';
import schemes from '@/core/config/schemes.json';
import easyDates from '@/core/config/easyDates.json';

interface WaveOptionsProps {
  onSubmit: (opts: {
    dataSourceOptions: DataSourceOptions;
    rendererOptions: RendererOptions;
  }) => void;
}

const schemeNames = Object.keys(schemes);

const easyDateEntries = Object.entries(easyDates) as unknown as [
  string,
  { offsets: [number, number]; otherOptions: Record<string, string> },
][];

const ALL_SEGMENTS = ['day', 'week', 'month', 'year'] as const;
const SEGMENT_DURATIONS_MS: Record<string, number> = {
  day: 86_400_000,
  week: 604_800_000,
  month: 2_628_000_000,
  year: 31_536_000_000,
};

/** Return segment lengths that produce at least 2 segments for a given range duration. */
function getAllowedSegments(rangeDurationMs: number | null): string[] {
  if (rangeDurationMs === null) return [...ALL_SEGMENTS];
  return ALL_SEGMENTS.filter((s) => rangeDurationMs / SEGMENT_DURATIONS_MS[s] >= 2);
}

export default function WaveOptions({ onSubmit }: WaveOptionsProps) {
  const dataSourceOptions = useLastWaveStore((s) => s.dataSourceOptions);
  const rendererOptions = useLastWaveStore((s) => s.rendererOptions);
  const setDataSourceOption = useLastWaveStore((s) => s.setDataSourceOption);
  const setRendererOption = useLastWaveStore((s) => s.setRendererOption);

  const [spotifyModalOpen, setSpotifyModalOpen] = useState(false);
  const [lastfmNoticeOpen, setLastfmNoticeOpen] = useState(false);
  const [serviceDropdownOpen, setServiceDropdownOpen] = useState(false);
  const serviceDropdownRef = useRef<HTMLDivElement>(null);

  const service: ServiceType = dataSourceOptions.service ?? 'lastfm';

  useEffect(() => {
    const saved = localStorage.getItem('lastwave:service') as ServiceType | null;
    if (saved === 'lastfm' || saved === 'listenbrainz') {
      setDataSourceOption('service', saved);
    }
  }, []);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (serviceDropdownRef.current && !serviceDropdownRef.current.contains(e.target as Node)) {
        setServiceDropdownOpen(false);
      }
    }
    if (serviceDropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [serviceDropdownOpen]);

  function handleServiceChange(s: ServiceType) {
    setDataSourceOption('service', s);
    localStorage.setItem('lastwave:service', s);
    setServiceDropdownOpen(false);
    trackEvent('service_selected', { service: s });
  }

  // Auto-detect slow devices and disable animations; set default color scheme
  useEffect(() => {
    if (rendererOptions.loading_animation !== undefined) return;
    const cores = navigator.hardwareConcurrency ?? 4;
    const memoryGB = (navigator as unknown as { deviceMemory?: number }).deviceMemory ?? 4; // Chrome/Edge only, defaults to 4
    setRendererOption('loading_animation', !(cores <= 2 || memoryGB <= 2));
  }, []);
  useEffect(() => {
    if (!rendererOptions.color_scheme) {
      setRendererOption('color_scheme', 'mosaic');
    }
  }, []);

  // Initialize defaults on first render if empty
  const username = dataSourceOptions.username ?? '';
  const datePreset = dataSourceOptions._datePreset ?? 'Last 3 months';
  const colorScheme = rendererOptions.color_scheme ?? 'mosaic';

  // Apply theme background color and decorative wave colors
  useEffect(() => {
    const schemeName = colorScheme as keyof typeof schemes;
    const scheme = (schemes as Record<string, ColorScheme>)[schemeName];
    if (!scheme) return;

    const bgColor = scheme.backgroundColorLight ?? scheme.backgroundColor;
    document.documentElement.style.setProperty('--lw-body-bg', bgColor);

    const waveSvg = document.getElementById('decorative-bg-waves');
    if (waveSvg && scheme.bgWaveColors) {
      const paths = waveSvg.querySelectorAll('path');
      scheme.bgWaveColors.forEach((color, i) => {
        if (paths[i]) paths[i].setAttribute('fill', color);
      });
    }
  }, [colorScheme]);

  // Data source advanced defaults
  const timeStart =
    dataSourceOptions.time_start instanceof Date && !isNaN(dataSourceOptions.time_start.getTime())
      ? dataSourceOptions.time_start.toISOString().slice(0, 10)
      : '';
  const timeEnd =
    dataSourceOptions.time_end instanceof Date && !isNaN(dataSourceOptions.time_end.getTime())
      ? dataSourceOptions.time_end.toISOString().slice(0, 10)
      : '';
  const groupBy = dataSourceOptions.group_by ?? 'week';
  const method = dataSourceOptions.method ?? 'artist';
  const isCustomDate = datePreset === 'Custom';

  // Compute allowed segment lengths based on date preset
  const rangeDurationMs = isCustomDate
    ? null // custom ranges allow all segments
    : (easyDateEntries.find(([name]) => name === datePreset)?.[1].offsets[0] ?? null);
  const allowedSegments = getAllowedSegments(rangeDurationMs);

  // Auto-correct group_by if the current value is no longer allowed
  useEffect(() => {
    if (!isCustomDate && allowedSegments.length > 0 && !allowedSegments.includes(groupBy)) {
      const preset = easyDateEntries.find(([name]) => name === datePreset)?.[1];
      const fallback = preset?.otherOptions.group_by ?? allowedSegments[allowedSegments.length - 1];
      setDataSourceOption('group_by', fallback);
    }
  }, [datePreset]);

  function handleDatePresetChange(presetName: string) {
    setDataSourceOption('_datePreset', presetName);
    if (presetName === 'Custom') return;

    const entry = easyDateEntries.find(([name]) => name === presetName);
    if (!entry) return;
    const [, preset] = entry;
    const now = Date.now();
    const startDate = new Date(now - preset.offsets[0]);
    const endDate = new Date(now - preset.offsets[1]);

    setDataSourceOption('time_start', startDate);
    setDataSourceOption('time_end', endDate);

    Object.entries(preset.otherOptions).forEach(([key, value]) => {
      setDataSourceOption(key, value);
    });
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    // last.fm API change broke last.fm fetching — block and inform the user
    if ((useLastWaveStore.getState().dataSourceOptions.service ?? 'lastfm') === 'lastfm') {
      setLastfmNoticeOpen(true);
      trackEvent('lastfm_notice_shown');
      return;
    }

    // Read latest state from the store to avoid stale-closure issues
    // (e.g. when a date preset was just selected but React hasn't re-rendered yet)
    const currentOpts = useLastWaveStore.getState().dataSourceOptions;

    // If dates haven't been set yet, apply the current preset
    if (!currentOpts.time_start || !currentOpts.time_end) {
      const currentPreset = currentOpts._datePreset ?? 'Last 3 months';
      handleDatePresetChange(currentPreset);
    }

    // Re-read state after potential preset change
    const latestState = useLastWaveStore.getState();
    const { time_start, time_end } = latestState.dataSourceOptions;
    const startValid = time_start instanceof Date && !isNaN(time_start.getTime());
    const endValid = time_end instanceof Date && !isNaN(time_end.getTime());
    if (!startValid || !endValid) {
      latestState.addToast('Please set both a start and end date.', 'warning');
      return;
    }

    onSubmit({
      dataSourceOptions: latestState.dataSourceOptions,
      rendererOptions: latestState.rendererOptions,
    });
  }

  return (
    <form onSubmit={handleSubmit} className="mx-auto max-w-2xl px-3 py-3 sm:px-6 lg:py-6">
      {/* Main Options */}
      <div className="mb-6 space-y-5 lg:space-y-5">
        {/* Username */}
        <div className="overflow-x-clip pt-4 pb-2">
          <div
            className="relative transition-all duration-300"
            style={{ marginRight: serviceDropdownOpen ? 145 : 0 }}
            ref={serviceDropdownRef}
          >
            <input
              type="search"
              value={username}
              onChange={(e) => setDataSourceOption('username', e.target.value)}
              autoComplete="off"
              data-1p-ignore
              data-lpignore="true"
              data-bwignore
              className="border-lw-border bg-lw-surface text-lw-text placeholder-lw-muted/50 focus:border-lw-accent focus:ring-lw-accent/30 w-full rounded-lg border py-3 pl-4 text-center text-lg transition-all focus:ring-1 focus:outline-none [&::-webkit-search-cancel-button]:hidden"
              style={{ paddingRight: serviceDropdownOpen ? 16 : 56 }}
              placeholder={
                service === 'listenbrainz' ? 'listenbrainz username' : 'last.fm username'
              }
            />
            <div
              className="absolute top-1/2 transition-all duration-300"
              style={{
                right: serviceDropdownOpen ? -8 : 8,
                transform: `translateY(-50%)${serviceDropdownOpen ? ' translateX(100%)' : ''}`,
              }}
            >
              <ServiceWheel
                service={service}
                dropdownOpen={serviceDropdownOpen}
                onToggleDropdown={() => setServiceDropdownOpen(!serviceDropdownOpen)}
                onServiceChange={handleServiceChange}
                onSpotifyClick={() => {
                  setSpotifyModalOpen(true);
                  setServiceDropdownOpen(false);
                }}
              />
            </div>
          </div>
        </div>

        {/* Date Range + Data Set — sentence style */}
        <div>
          <div className="flex flex-col items-center gap-y-0.5 sm:flex-row sm:flex-wrap sm:justify-center sm:gap-x-1.5 sm:gap-y-0 lg:gap-x-2">
            {/* Line 1: Graph my <date preset> */}
            <div className="flex items-baseline justify-center gap-x-1.5 sm:gap-x-1.5 lg:gap-x-2">
              <span className="text-lw-muted text-[1.4rem] whitespace-nowrap sm:text-lg lg:text-xl">
                Graph my
              </span>
              <span className="relative inline-block">
                <select
                  value={datePreset}
                  onChange={(e) => handleDatePresetChange(e.target.value)}
                  className="border-lw-accent/40 text-lw-accent hover:border-lw-accent focus:border-lw-accent cursor-pointer appearance-none border-b-2 bg-transparent py-0.5 pr-5 pl-0.5 text-[1.4rem] font-medium transition-colors focus:outline-none sm:pr-6 sm:text-lg lg:text-xl"
                >
                  {easyDateEntries.map(([name]) => (
                    <option key={name} value={name} className="bg-lw-bg text-lw-text">
                      {name}
                    </option>
                  ))}
                  <option value="Custom" className="bg-lw-bg text-lw-text">
                    Custom range
                  </option>
                </select>
                <svg
                  className="text-lw-accent/60 pointer-events-none absolute top-1/2 right-0 h-4 w-4 -translate-y-1/2"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2.5}
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                </svg>
              </span>
            </div>
            {/* Line 2: of <Artists> by <Week> — slightly smaller on mobile */}
            <div className="flex items-baseline justify-center gap-x-1.5 sm:gap-x-1.5 lg:gap-x-2">
              <span className="text-lw-muted text-[1rem] sm:text-lg lg:text-xl">of</span>
              <span className="relative inline-block">
                <select
                  value={method}
                  onChange={(e) => setDataSourceOption('method', e.target.value)}
                  className="border-lw-accent/40 text-lw-accent hover:border-lw-accent focus:border-lw-accent cursor-pointer appearance-none border-b-2 bg-transparent py-0.5 pr-5 pl-0.5 text-[1rem] font-medium transition-colors focus:outline-none sm:pr-6 sm:text-lg lg:text-xl"
                >
                  <option value="artist" className="bg-lw-bg text-lw-text">
                    Artists
                  </option>
                  <option value="album" className="bg-lw-bg text-lw-text">
                    Albums
                  </option>
                  <option value="tag" className="bg-lw-bg text-lw-text">
                    Genres
                  </option>
                </select>
                <svg
                  className="text-lw-accent/60 pointer-events-none absolute top-1/2 right-0 h-4 w-4 -translate-y-1/2"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2.5}
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                </svg>
              </span>
              <span className="text-lw-muted text-[1rem] sm:text-lg lg:text-xl">by</span>
              <span className="relative inline-block">
                <select
                  value={groupBy}
                  onChange={(e) => setDataSourceOption('group_by', e.target.value)}
                  className="border-lw-accent/40 text-lw-accent hover:border-lw-accent focus:border-lw-accent cursor-pointer appearance-none border-b-2 bg-transparent py-0.5 pr-5 pl-0.5 text-[1rem] font-medium transition-colors focus:outline-none sm:pr-6 sm:text-lg lg:text-xl"
                >
                  {allowedSegments.map((v) => (
                    <option key={v} value={v} className="bg-lw-bg text-lw-text">
                      {v.charAt(0).toUpperCase() + v.slice(1)}
                    </option>
                  ))}
                </select>
                <svg
                  className="text-lw-accent/60 pointer-events-none absolute top-1/2 right-0 h-4 w-4 -translate-y-1/2"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2.5}
                >
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                </svg>
              </span>
            </div>
          </div>
          {method === 'tag' && (
            <p className="mt-2 text-center text-sm text-amber-800 dark:text-amber-300">
              ⚠️ Fetching genres is currently very slow due to rate limits. Be prepared to wait a
              few minutes!
            </p>
          )}
          {isCustomDate && (
            <div className="mx-auto mt-4 grid max-w-xs grid-cols-2 gap-3">
              <div>
                <label className="text-lw-muted mb-1 block text-xs">Start</label>
                <input
                  type="date"
                  value={timeStart}
                  onChange={(e) => {
                    const d = new Date(e.target.value);
                    setDataSourceOption('time_start', isNaN(d.getTime()) ? undefined : d);
                  }}
                  className="border-lw-border bg-lw-surface text-lw-text focus:border-lw-accent focus:ring-lw-accent/30 w-full rounded-lg border px-3 py-2 text-sm transition-all focus:ring-1 focus:outline-none"
                />
              </div>
              <div>
                <label className="text-lw-muted mb-1 block text-xs">End</label>
                <input
                  type="date"
                  value={timeEnd}
                  onChange={(e) => {
                    const d = new Date(e.target.value);
                    setDataSourceOption('time_end', isNaN(d.getTime()) ? undefined : d);
                  }}
                  className="border-lw-border bg-lw-surface text-lw-text focus:border-lw-accent focus:ring-lw-accent/30 w-full rounded-lg border px-3 py-2 text-sm transition-all focus:ring-1 focus:outline-none"
                />
              </div>
            </div>
          )}
        </div>

        {/* Color Scheme */}
        <div>
          <label className="text-lw-muted mb-3 block text-xs tracking-widest uppercase">
            Theme
          </label>
          <div className="flex flex-wrap justify-center gap-3">
            {schemeNames.map((name) => {
              const isSelected = colorScheme === name;
              return (
                <button
                  key={name}
                  type="button"
                  onClick={() => {
                    setRendererOption('color_scheme', name);
                    trackEvent('theme_selected', { theme: name });
                  }}
                  className={`group flex flex-col items-center rounded-lg border-2 p-2.5 shadow-md transition-all duration-200 ${
                    isSelected
                      ? 'border-lw-accent bg-lw-accent/15 ring-lw-accent/30 shadow-lg ring-1'
                      : 'border-lw-border bg-lw-surface hover:border-lw-muted/50'
                  }`}
                >
                  <div className="mb-1.5 overflow-hidden rounded">
                    <img
                      src={`${import.meta.env.BASE_URL}scheme-previews/${name}.png`}
                      alt={`${name} theme preview`}
                      width={140}
                      height={60}
                      className="block"
                    />
                  </div>
                  <span
                    className={`text-xs ${isSelected ? 'text-lw-accent' : 'text-lw-muted group-hover:text-lw-text'}`}
                  >
                    {name === 'lastwave'
                      ? 'LastWave'
                      : name.charAt(0).toUpperCase() + name.slice(1)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Submit */}
      <div className="text-center">
        <button
          type="submit"
          className="bg-lw-accent text-lw-bg hover:bg-lw-accent-dim relative rounded-lg px-12 py-3 text-sm font-semibold tracking-wider uppercase transition-all hover:scale-[1.02] active:scale-[0.98]"
        >
          Generate
        </button>
      </div>
      <SpotifyModal open={spotifyModalOpen} onClose={() => setSpotifyModalOpen(false)} />
      <LastfmNoticeModal open={lastfmNoticeOpen} onClose={() => setLastfmNoticeOpen(false)} />
    </form>
  );
}
