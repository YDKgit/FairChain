import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { get, onServerEvent, post } from './api.js';

const AuthContext = createContext(null);

const defaultConfig = {
  queueEnabled: true,
  fairChainUrl: '',
  reallocation: { offerTime: '20:00', releaseTime: '09:00', offerTtlMinutes: 10, finalWindowHours: 24 },
};

/** 로그인한 회원 · 서버 설정 · 토스트를 화면 전체에서 쓴다 */
export function AuthProvider({ children }) {
  const [me, setMe] = useState(null);
  const [ready, setReady] = useState(false);
  const [config, setConfig] = useState(defaultConfig);
  const [toastMsg, setToastMsg] = useState(null);
  const [offline, setOffline] = useState(false);
  const meRef = useRef(null);
  meRef.current = me;

  const refresh = useCallback(async () => {
    try { setMe(await get('/api/members/me')); } catch { setMe(null); }
  }, []);

  useEffect(() => {
    (async () => {
      try { setConfig({ ...defaultConfig, ...(await get('/api/config')) }); } catch { /* 기본값 */ }
      await refresh();
      setReady(true);
    })();
  }, [refresh]);

  const login = useCallback(async (loginId, password) => {
    const member = await post('/api/members/login', { loginId, password });
    setMe(member);
    return member;
  }, []);

  const logout = useCallback(async () => {
    try { await post('/api/members/logout'); }
    finally { meRef.current = null; setMe(null); }      // 서버가 꺼져 있어도 화면은 로그아웃된다
  }, []);

  const toast = useCallback((message, kind = 'info') => {
    setToastMsg({ message, kind, id: Date.now() });
  }, []);

  // 로그인한 줄 알았는데 서버가 401을 주면(세션 만료 · 서버 재시작) 바로 로그아웃 상태로 바꾼다.
  // 운영자 · 게이트 스태프는 로그인이 따로라 각 화면(Admin · Gate)이 직접 처리한다
  useEffect(() => onServerEvent('unauthorized', (path) => {
    if (path.startsWith('/api/operator/') || path.startsWith('/api/staff/')) return;
    if (!meRef.current) return;
    meRef.current = null;
    setMe(null);
    setToastMsg({ message: '로그인이 만료되었습니다. 다시 로그인해 주세요', kind: 'error', id: Date.now() });
  }), []);

  // 서버에 다시 닿으면 세션이 살아 있는지 바로 확인한다 (서버가 다시 켜졌으면 세션이 없다)
  useEffect(() => onServerEvent('offline', (down) => {
    setOffline(down);
    if (!down && meRef.current) get('/api/members/me').catch(() => {});
  }), []);
  useEffect(() => {
    if (!offline) return undefined;
    const t = setInterval(() => { get('/api/config').catch(() => {}); }, 3000);
    return () => clearInterval(t);
  }, [offline]);

  useEffect(() => {
    if (!toastMsg) return undefined;
    const t = setTimeout(() => setToastMsg(null), 3200);
    return () => clearTimeout(t);
  }, [toastMsg]);

  const value = useMemo(() => ({ me, ready, config, offline, refresh, login, logout, toast, toastMsg }),
    [me, ready, config, offline, refresh, login, logout, toast, toastMsg]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
