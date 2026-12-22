let lastSpokenAt = 0;
let cachedVoices: SpeechSynthesisVoice[] = [];
let chimeCtx: AudioContext | null = null;

function refreshVoices(): SpeechSynthesisVoice[] {
  if (typeof window === 'undefined' || typeof window.speechSynthesis === 'undefined') {
    return [];
  }
  try {
    const v = window.speechSynthesis.getVoices();
    if (v && v.length > 0) {
      cachedVoices = v;
    }
  } catch {
    // ignore
  }
  return cachedVoices;
}

if (typeof window !== 'undefined' && typeof window.speechSynthesis !== 'undefined') {
  refreshVoices();
  try {
    window.speechSynthesis.addEventListener('voiceschanged', refreshVoices);
  } catch {
    window.speechSynthesis.onvoiceschanged = refreshVoices;
  }
}

export function getVoiceStatus(): { supported: boolean; hasPersianVoice: boolean; voiceCount: number } {
  if (typeof window === 'undefined' || typeof window.speechSynthesis === 'undefined') {
    return { supported: false, hasPersianVoice: false, voiceCount: 0 };
  }
  const voices = refreshVoices();
  let hasFa = false;
  for (let i = 0; i < voices.length; i++) {
    const lang = (voices[i].lang || '').toLowerCase();
    const name = (voices[i].name || '').toLowerCase();
    if (lang.indexOf('fa') === 0 || name.indexOf('persian') !== -1 || name.indexOf('farsi') !== -1) {
      hasFa = true;
      break;
    }
  }
  return { supported: true, hasPersianVoice: hasFa, voiceCount: voices.length };
}

/**
 * Plays a pleasant dual-tone cockpit alert chime using Web Audio API.
 * Always works as audible feedback even when Android head unit has no Persian TTS voice.
 */
export function playAlertChime(severity: 'info' | 'warn' | 'crit' = 'info'): boolean {
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return false;
    if (!chimeCtx) {
      chimeCtx = new AudioCtx();
    }
    if (chimeCtx.state === 'suspended') {
      chimeCtx.resume().catch(() => {});
    }
    const now = chimeCtx.currentTime;
    const freqs =
      severity === 'crit' ? [880, 660, 880] : severity === 'warn' ? [660, 520] : [523.25, 659.25];

    for (let i = 0; i < freqs.length; i++) {
      const osc = chimeCtx.createOscillator();
      const gain = chimeCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freqs[i], now + i * 0.14);
      gain.gain.setValueAtTime(0.001, now + i * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.16, now + i * 0.14 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.14 + 0.13);
      osc.connect(gain);
      gain.connect(chimeCtx.destination);
      osc.start(now + i * 0.14);
      osc.stop(now + i * 0.14 + 0.14);
    }
    return true;
  } catch {
    return false;
  }
}

export interface SpeakResult {
  spoke: boolean;
  chimePlayed: boolean;
  hasPersianVoice: boolean;
  reason: string;
}

export function speakPersian(
  text: string,
  options?: { force?: boolean; severity?: 'info' | 'warn' | 'crit'; withChime?: boolean }
): SpeakResult {
  const force = Boolean(options && options.force);
  const severity = (options && options.severity) || 'info';
  const withChime = options && typeof options.withChime === 'boolean' ? options.withChime : true;

  const now = Date.now();
  if (!force && now - lastSpokenAt < 5000) {
    return { spoke: false, chimePlayed: false, hasPersianVoice: getVoiceStatus().hasPersianVoice, reason: 'cooldown' };
  }
  lastSpokenAt = now;

  const chimePlayed = withChime ? playAlertChime(severity) : false;

  if (typeof window === 'undefined' || typeof window.speechSynthesis === 'undefined') {
    return {
      spoke: false,
      chimePlayed,
      hasPersianVoice: false,
      reason: 'مرورگر از گوینده صوتی (TTS) پشتیبانی نمی‌کند؛ صدای هشدار پخش شد.',
    };
  }

  const voices = refreshVoices();
  let chosen: SpeechSynthesisVoice | null = null;
  let hasFa = false;

  for (let i = 0; i < voices.length; i++) {
    const lang = (voices[i].lang || '').toLowerCase();
    const name = (voices[i].name || '').toLowerCase();
    if (lang.indexOf('fa') === 0 || name.indexOf('persian') !== -1 || name.indexOf('farsi') !== -1) {
      chosen = voices[i];
      hasFa = true;
      break;
    }
  }

  // Fallback voice if Persian voice isn't installed on the Android head unit
  if (!chosen && voices.length > 0) {
    for (let i = 0; i < voices.length; i++) {
      if ((voices[i].lang || '').toLowerCase().indexOf('ar') === 0) {
        chosen = voices[i];
        break;
      }
    }
    if (!chosen) {
      chosen = voices[0];
    }
  }

  try {
    window.speechSynthesis.cancel();
    // Small delay prevents Chromium/Android WebView from dropping the new utterance right after cancel()
    window.setTimeout(() => {
      try {
        const utter = new SpeechSynthesisUtterance(text);
        utter.lang = hasFa ? 'fa-IR' : chosen && chosen.lang ? chosen.lang : 'fa-IR';
        utter.rate = 0.96;
        utter.pitch = 1.0;
        utter.volume = 1.0;
        if (chosen) utter.voice = chosen;
        window.speechSynthesis.speak(utter);
      } catch {
        // ignore delayed errors
      }
    }, 80);

    return {
      spoke: true,
      chimePlayed,
      hasPersianVoice: hasFa,
      reason: hasFa
        ? 'در حال پخش پیام صوتی فارسی...'
        : 'صدای فارسی روی این دستگاه نصب نیست؛ صدای هشدار + گوینده پیش‌فرض پخش شد.',
    };
  } catch {
    return {
      spoke: false,
      chimePlayed,
      hasPersianVoice: hasFa,
      reason: 'خطا در اجرای گوینده؛ فقط صدای هشدار پخش شد.',
    };
  }
}

export function stopSpeaking() {
  if (typeof window !== 'undefined' && typeof window.speechSynthesis !== 'undefined') {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }
}
