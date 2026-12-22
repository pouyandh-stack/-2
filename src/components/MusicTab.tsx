import React from 'react';
import {
  FolderOpen,
  FolderSearch,
  Music,
  Pause,
  Play,
  RefreshCw,
  Repeat,
  Shuffle,
  SkipBack,
  SkipForward,
  Trash2,
  Volume2,
} from 'lucide-react';
import { supportsDirectoryPicker } from '../services/musicLibrary';
import { TrackItem } from '../types';

interface MusicTabProps {
  tracks: TrackItem[];
  currentIndex: number;
  isPlaying: boolean;
  progressSec: number;
  durationSec: number;
  volume: number;
  shuffle: boolean;
  repeatMode: 'all' | 'one';
  audioLevels: number[];
  hasSavedFolder: boolean;
  isScanningFolder: boolean;
  onTogglePlay: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSelectTrack: (idx: number) => void;
  onRemoveTrack: (idx: number) => void;
  onClearLocalTracks: () => void;
  onSeek: (sec: number) => void;
  onVolumeChange: (vol: number) => void;
  onToggleShuffle: () => void;
  onToggleRepeat: () => void;
  onAddFiles: (files: FileList | File[]) => void;
  onScanFolder: () => void;
  onRescanFolder: () => void;
}

function formatTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return (m < 10 ? '0' : '') + m + ':' + (rem < 10 ? '0' : '') + rem;
}

export const MusicTab: React.FC<MusicTabProps> = ({
  tracks,
  currentIndex,
  isPlaying,
  progressSec,
  durationSec,
  volume,
  shuffle,
  repeatMode,
  audioLevels,
  hasSavedFolder,
  isScanningFolder,
  onTogglePlay,
  onPrev,
  onNext,
  onSelectTrack,
  onRemoveTrack,
  onClearLocalTracks,
  onSeek,
  onVolumeChange,
  onToggleShuffle,
  onToggleRepeat,
  onAddFiles,
  onScanFolder,
  onRescanFolder,
}) => {
  const current = tracks[currentIndex] || tracks[0];
  const localCount = tracks.filter((t) => t.source === 'local').length;
  const canPickDir = supportsDirectoryPicker();

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      onAddFiles(e.target.files);
      e.target.value = '';
    }
  };

  return (
    <div className="split-row">
      <div className="split-col-6">
        <div className="panel">
          <div className="panel-header">
            <div>
              <h2 className="panel-title">پخش موسیقی خودرو</h2>
              <p className="panel-sub">شناسایی مستقیم فایل‌های صوتی و ذخیره دائمی لیست پخش در برنامه</p>
            </div>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', margin: '0 -4px 10px -4px' }}>
            {/* Pure accept="audio/*" opens Android's direct Music/Audio category picker */}
            <input
              id="cardiag-audio-direct"
              type="file"
              className="sr-file-input"
              accept="audio/*"
              multiple
              onChange={handleFileChange}
            />
            <label
              htmlFor="cardiag-audio-direct"
              className="ctrl-btn primary"
              style={{ flex: 1, minWidth: '175px' }}
            >
              <span className="btn-icon"><Music size={16} /></span>
              <span>شناسایی مستقیم آهنگ‌ها</span>
            </label>

            {/* Folder scan via File System Access API when supported, otherwise webkitdirectory */}
            {canPickDir ? (
              <button
                type="button"
                className="ctrl-btn"
                style={{ flex: 1, minWidth: '165px', borderColor: '#38bdf8', color: '#e0f2fe' }}
                disabled={isScanningFolder}
                onClick={onScanFolder}
              >
                <span className="btn-icon"><FolderSearch size={16} /></span>
                <span>{isScanningFolder ? 'در حال اسکن پوشه...' : 'اسکن پوشه موسیقی'}</span>
              </button>
            ) : (
              <>
                <input
                  id="cardiag-audio-folder"
                  type="file"
                  className="sr-file-input"
                  accept="audio/*"
                  multiple
                  onChange={handleFileChange}
                  {...({ webkitdirectory: '', directory: '' } as any)}
                />
                <label
                  htmlFor="cardiag-audio-folder"
                  className="ctrl-btn"
                  style={{ flex: 1, minWidth: '165px', borderColor: '#38bdf8', color: '#e0f2fe' }}
                >
                  <span className="btn-icon"><FolderSearch size={16} /></span>
                  <span>اسکن پوشه موسیقی</span>
                </label>
              </>
            )}
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', margin: '0 -4px 12px -4px' }}>
            {canPickDir && hasSavedFolder && (
              <button
                type="button"
                className="ctrl-btn"
                style={{ fontSize: '12px', minHeight: '34px' }}
                disabled={isScanningFolder}
                onClick={onRescanFolder}
              >
                <span className="btn-icon"><RefreshCw size={14} /></span>
                <span>بازاسکن خودکار پوشه</span>
              </button>
            )}

            <input
              id="cardiag-audio-files-ext"
              type="file"
              className="sr-file-input"
              accept=".mp3,.wav,.ogg,.m4a,.aac,.flac,.wma,.opus,.3gp,audio/*"
              multiple
              onChange={handleFileChange}
            />
            <label
              htmlFor="cardiag-audio-files-ext"
              className="ctrl-btn"
              style={{ fontSize: '12px', minHeight: '34px' }}
            >
              <span className="btn-icon"><FolderOpen size={14} /></span>
              <span>انتخاب از فایل‌منیجر / USB</span>
            </label>
          </div>

          <div
            style={{
              backgroundColor: '#09111b',
              border: '1px solid #1e293b',
              borderRadius: '10px',
              padding: '8px 12px',
              fontSize: '12px',
              color: '#94a3b8',
              lineHeight: 1.65,
              marginBottom: '14px',
            }}
          >
            به دلیل محدودیت امنیتی مرورگر اندروید، وب‌اپ اجازه ندارد بدون اجازه شما حافظه را خودکار بگردد؛ اما <strong>فقط یک بار</strong> آهنگ‌ها یا پوشه Music را انتخاب کنید تا همگی <strong>در حافظه داخلی برنامه ذخیره شوند</strong> و از دفعه بعد بدون انتخاب دوباره به‌صورت خودکار در لیست ظاهر شوند.
          </div>

          <div className="player-hero">
            <div className="player-art" style={{ width: '164px', height: '118px' }}>
              <Music size={26} color="#f97316" />
              <div className="eq-letters-btn" style={{ marginTop: '4px', cursor: 'default' }} aria-hidden="true">
                {[
                  { char: 'ع', color: '#ff6a00' },
                  { char: 'ل', color: '#f59e0b' },
                  { char: 'ی', color: '#facc15', gap: true },
                  { char: 'ع', color: '#10b981' },
                  { char: 'ق', color: '#22d3ee' },
                  { char: 'ی', color: '#38bdf8' },
                  { char: 'ل', color: '#a855f7' },
                  { char: 'ی', color: '#ec4899' },
                ].map((item, idx) => {
                  const lv = audioLevels[idx] || 0.35;
                  const h = isPlaying ? Math.max(4, Math.round(lv * 25)) : 4;
                  return (
                    <span
                      key={idx}
                      className={'eq-letter-col' + (item.gap ? ' word-gap' : '')}
                    >
                      <span
                        className={'eq-letter-char' + (isPlaying ? ' glow' : '')}
                        style={{ textShadow: isPlaying ? '0 0 8px ' + item.color : 'none' }}
                      >
                        {item.char}
                      </span>
                      <span
                        className="eq-letter-bar"
                        style={{
                          height: h + 'px',
                          backgroundColor: item.color,
                          boxShadow: isPlaying ? '0 0 7px ' + item.color : 'none',
                        }}
                      />
                    </span>
                  );
                })}
              </div>
            </div>

            <div className="player-meta">
              <h3 className="player-title">{current ? current.title : 'بدون آهنگ'}</h3>
              <p className="player-artist">{current ? current.artist : ''}</p>
              <span className={current && current.source === 'local' ? 'status-label status-ok' : 'status-label status-muted'}>
                {current && current.source === 'local' ? 'ذخیره‌شده در لیست برنامه' : 'دموی صوتی داخلی'}
              </span>
            </div>
          </div>

          {/* Seek Bar */}
          <div>
            <input
              type="range"
              className="range-input"
              min={0}
              max={Math.max(1, Math.floor(durationSec))}
              step={1}
              value={Math.min(Math.floor(progressSec), Math.floor(durationSec))}
              onChange={(e) => onSeek(Number(e.target.value))}
              aria-label="زمان پخش"
            />
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: '#94a3b8' }}>
              <span className="tabular">{formatTime(progressSec)}</span>
              <span className="tabular">{formatTime(durationSec)}</span>
            </div>
          </div>

          {/* Big Car-Friendly Transport Controls */}
          <div className="transport-row">
            <button
              type="button"
              className={'floating-ctl' + (shuffle ? ' active' : '')}
              onClick={onToggleShuffle}
              aria-label="پخش تصادفی"
              title="پخش تصادفی"
              style={{ width: '38px', height: '38px', margin: '0 6px' }}
            >
              <Shuffle size={16} />
            </button>

            <button
              type="button"
              className="transport-btn"
              onClick={onNext}
              aria-label="آهنگ بعدی"
            >
              <SkipForward size={20} />
            </button>
            <button
              type="button"
              className="transport-btn play-main"
              onClick={onTogglePlay}
              aria-label={isPlaying ? 'توقف' : 'پخش'}
            >
              {isPlaying ? <Pause size={26} /> : <Play size={26} />}
            </button>
            <button
              type="button"
              className="transport-btn"
              onClick={onPrev}
              aria-label="آهنگ قبلی"
            >
              <SkipBack size={20} />
            </button>

            <button
              type="button"
              className={'floating-ctl' + (repeatMode === 'one' ? ' active' : '')}
              onClick={onToggleRepeat}
              aria-label={repeatMode === 'one' ? 'تکرار یک آهنگ' : 'تکرار لیست'}
              title={repeatMode === 'one' ? 'تکرار یک آهنگ' : 'تکرار لیست'}
              style={{ width: '38px', height: '38px', margin: '0 6px' }}
            >
              <Repeat size={16} />
            </button>
          </div>

          {/* Volume Slider */}
          <div style={{ display: 'flex', alignItems: 'center', marginTop: '12px' }}>
            <Volume2 size={18} color="#94a3b8" style={{ marginLeft: '10px', flexShrink: 0 }} />
            <input
              type="range"
              className="range-input"
              min={0}
              max={1}
              step={0.05}
              value={volume}
              onChange={(e) => onVolumeChange(Number(e.target.value))}
              aria-label="میزان صدا"
            />
            <span className="tabular" style={{ width: '44px', textAlign: 'left', fontSize: '12px', color: '#cbd5e1', marginRight: '8px' }}>
              {Math.round(volume * 100)}%
            </span>
          </div>
        </div>
      </div>

      <div className="split-col-6">
        <div className="panel">
          <div className="panel-header">
            <div>
              <h3 className="panel-title">لیست پخش ({tracks.length} قطعه)</h3>
              <p className="panel-sub">
                {localCount > 0 ? localCount + ' آهنگ در حافظه برنامه ذخیره شده است' : 'هنوز آهنگی از حافظه اضافه نشده است'}
              </p>
            </div>
            {localCount > 0 && (
              <button type="button" className="ctrl-btn" onClick={onClearLocalTracks} style={{ margin: 0, fontSize: '12px' }}>
                پاک کردن آهنگ‌های اضافه‌شده
              </button>
            )}
          </div>
          <div style={{ maxHeight: '420px', overflowY: 'auto' }}>
            {tracks.map((tr, idx) => {
              const active = idx === currentIndex;
              return (
                <div
                  key={tr.id}
                  className={'track-row' + (active ? ' active' : '')}
                  style={{ display: 'flex', alignItems: 'center', padding: '6px 8px' }}
                >
                  <button
                    type="button"
                    onClick={() => onSelectTrack(idx)}
                    style={{
                      flex: 1,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      textAlign: 'right',
                      padding: '4px',
                    }}
                  >
                    <div style={{ minWidth: 0, paddingLeft: '8px' }}>
                      <div
                        style={{
                          fontWeight: active ? 700 : 600,
                          color: active ? '#f97316' : '#f1f5f9',
                          fontSize: '14px',
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {tr.title}
                      </div>
                      <div style={{ fontSize: '12px', color: '#94a3b8' }}>
                        {tr.artist}
                      </div>
                    </div>
                    <div className="tabular" style={{ fontSize: '12px', color: active ? '#fbbf24' : '#64748b', flexShrink: 0 }}>
                      {active && isPlaying ? 'در حال پخش' : formatTime(tr.durationSec)}
                    </div>
                  </button>

                  {tr.source === 'local' && (
                    <button
                      type="button"
                      className="track-delete-btn"
                      onClick={() => onRemoveTrack(idx)}
                      aria-label="حذف آهنگ"
                      title="حذف از لیست"
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
