import {
  apiGetVapidPublicKey,
  apiSendTestPush,
  apiSubscribePush,
  apiUnsubscribePush,
} from '@/features/api/client';

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

function arrayBufferToBase64Url(buffer: ArrayBuffer | null): string {
  if (!buffer) return '';
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return window.btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function isIosDevice(): boolean {
  return /iPad|iPhone|iPod/.test(navigator.userAgent);
}

export function isStandalonePwa(): boolean {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

export function isWebPushSupported(): boolean {
  return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
}

export async function getExistingPushSubscription(): Promise<PushSubscription | null> {
  if (!isWebPushSupported()) return null;
  try {
    const reg = await navigator.serviceWorker.register('/sw.js');
    return await reg.pushManager.getSubscription();
  } catch {
    return null;
  }
}

export async function subscribeWebPush(): Promise<{ ok: boolean; reason?: string }> {
  if (isIosDevice() && !isStandalonePwa()) {
    return {
      ok: false,
      reason: "아이폰은 Safari 하단 공유 버튼 → '홈 화면에 추가' 후 추가된 앱에서 푸시를 켜주세요!",
    };
  }
  if (!isWebPushSupported()) {
    return { ok: false, reason: '이 브라우저는 웹 푸시 알림을 지원하지 않습니다.' };
  }

  const perm = await Notification.requestPermission();
  if (perm !== 'granted') {
    return { ok: false, reason: '브라우저 알림 권한이 거부되어 있습니다. 설정에서 허용해 주세요.' };
  }

  const { enabled, publicKey } = await apiGetVapidPublicKey();
  if (!enabled || !publicKey) {
    return { ok: false, reason: '서버에 푸시 키(VAPID)가 아직 설정되지 않았습니다.' };
  }

  const reg = await navigator.serviceWorker.register('/sw.js');
  await navigator.serviceWorker.ready;

  let sub = await reg.pushManager.getSubscription();
  if (!sub) {
    sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(publicKey),
    });
  }

  const p256dh = arrayBufferToBase64Url(sub.getKey('p256dh'));
  const auth = arrayBufferToBase64Url(sub.getKey('auth'));

  await apiSubscribePush({
    endpoint: sub.endpoint,
    p256dh,
    auth,
  });
  return { ok: true };
}

export async function unsubscribeWebPush(): Promise<void> {
  const sub = await getExistingPushSubscription();
  if (sub) {
    try {
      await apiUnsubscribePush(sub.endpoint);
    } catch {
      // ignore
    }
    await sub.unsubscribe();
  }
}

export async function sendTestWebPush(): Promise<void> {
  await apiSendTestPush();
}
