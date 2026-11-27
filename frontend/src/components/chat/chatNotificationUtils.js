const PREF_KEY = 'saf-chat-notif-pref';
const CHANGE_EVENT = 'saf-chat-notif-pref-changed';

export function getChatNotifPref() {
  try {
    return window.localStorage.getItem(PREF_KEY);
  } catch {
    return null;
  }
}

export function setChatNotifPref(value) {
  try {
    if (value == null) window.localStorage.removeItem(PREF_KEY);
    else window.localStorage.setItem(PREF_KEY, value);
  } catch {
    // Ignore storage quota or privacy-mode errors.
  }
  window.dispatchEvent(new CustomEvent(CHANGE_EVENT, { detail: value }));
}

export function isChatNotifEnabled() {
  return getChatNotifPref() === 'enabled';
}

export function onChatNotifPrefChange(listener) {
  const handler = (event) => listener(event.detail ?? getChatNotifPref());
  window.addEventListener(CHANGE_EVENT, handler);
  return () => window.removeEventListener(CHANGE_EVENT, handler);
}

export async function requestChatNotificationPermission() {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    setChatNotifPref('enabled');
    return { enabled: true, browserPermission: 'unsupported' };
  }
  let permission = window.Notification.permission;
  if (permission === 'default') {
    try {
      permission = await window.Notification.requestPermission();
    } catch {
      permission = window.Notification.permission;
    }
  }
  setChatNotifPref('enabled');
  return { enabled: true, browserPermission: permission };
}

export function playMessageChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const notes = [880, 1174.66];
    notes.forEach((freq, index) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + index * 0.09);
      gain.gain.setValueAtTime(0.0001, now + index * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.07, now + index * 0.09 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + index * 0.09 + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + index * 0.09);
      osc.stop(now + index * 0.09 + 0.24);
    });
    window.setTimeout(() => {
      ctx.close().catch(() => {});
    }, 600);
  } catch {
    // Ignore autoplay restriction before user interaction.
  }
}

export function showBrowserNotification({ title, body, tag, onClick }) {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (window.Notification.permission !== 'granted') return;
  try {
    const notification = new window.Notification(title, {
      body,
      icon: '/dtu-forum-logo.png',
      tag,
    });
    notification.onclick = () => {
      window.focus();
      notification.close();
      onClick?.();
    };
  } catch {
    // Ignore environments where Notification constructor is restricted.
  }
}
