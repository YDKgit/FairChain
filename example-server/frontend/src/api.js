// 예제서버 API 호출 — 모든 오류는 {message} 형태라 그대로 보여 준다
import { enrich } from './catalog.js';

export class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

/**
 * 서버 상태를 화면에 알리는 통로.
 *  - 'unauthorized' (path): 로그인이 필요한 요청이 401로 거절됨 — 세션이 만료됐거나 서버가 다시 켜져 세션이 사라졌다
 *  - 'offline' (true/false): 서버에 닿지 않음 / 다시 닿음
 * 화면은 로그인 상태를 기억만 하고 있으므로, 이 신호를 받아야 "로그인된 것처럼 보이는데 실제로는 아닌" 상태를 벗어난다.
 */
const listeners = { unauthorized: new Set(), offline: new Set() };
let offline = false;

export function onServerEvent(kind, fn) {
  listeners[kind].add(fn);
  return () => listeners[kind].delete(fn);
}

function setOffline(next) {
  if (offline === next) return;
  offline = next;
  listeners.offline.forEach((fn) => fn(next));
}

/** 로그인 시도 자체가 거절된 401(비밀번호 틀림)은 세션 만료가 아니다 */
const isLoginPath = (path) => /\/(login|logout)$/.test(path.split('?')[0]);

export async function api(method, path, body, timeoutMs) {
  // timeoutMs가 있으면 그 안에 답이 없을 때 요청을 끊는다 (대기열 상태 확인 — 서버가 바쁠 때 요청이 쌓이지 않게)
  const controller = timeoutMs ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
  let res;
  try {
    res = await fetch(path, {
      method,
      headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
      credentials: 'same-origin',
      signal: controller?.signal,
    });
  } catch (e) {
    if (controller?.signal.aborted) throw new ApiError('서버 응답이 늦습니다', 0);
    setOffline(true);                       // 연결 자체가 안 됨 — 서버가 꺼졌거나 네트워크가 끊겼다
    throw new ApiError('서버에 연결할 수 없습니다', 0);
  } finally {
    if (timer) clearTimeout(timer);
  }
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = null; }
  // 예제서버의 오류는 항상 {message}를 담는다. 그게 없는 5xx는 앞단(프록시)이 "뒤의 서버가 꺼졌다"고 답한 것이다
  const serverGone = res.status >= 500 && !(data && data.message);
  setOffline(serverGone);
  if (serverGone) throw new ApiError('서버에 연결할 수 없습니다', 0);
  if (!res.ok) {
    if (res.status === 401 && !isLoginPath(path)) listeners.unauthorized.forEach((fn) => fn(path));
    throw new ApiError((data && data.message) || `요청 실패 (HTTP ${res.status})`, res.status);
  }
  return data;
}

export const get = (path) => api('GET', path);
/** timeoutMs 안에 답이 없으면 실패로 끝나는 GET */
export const getWithin = (path, timeoutMs) => api('GET', path, undefined, timeoutMs);
export const post = (path, body) => api('POST', path, body ?? {});
export const put = (path, body) => api('PUT', path, body ?? {});
export const del = (path) => api('DELETE', path);

/**
 * 공연 목록 + 상세(좌석 수 · 등급) + 화면용 정보(장르 · 아티스트 · 포스터 색).
 * 목록 API는 좌석 현황을 주지 않아 상세를 함께 가져온다. 상세를 못 가져온 공연은 목록 항목 그대로 둔다.
 */
export async function fetchConcerts(keyword = '') {
  const list = await get(`/api/concerts?keyword=${encodeURIComponent(keyword)}`);
  const details = await Promise.all(list.map((c) => get(`/api/concerts/${c.id}`).catch(() => c)));
  return details.map(enrich);
}

/** 공연 한 건 + 화면용 정보 */
export async function fetchConcert(id) {
  return enrich(await get(`/api/concerts/${id}`));
}
