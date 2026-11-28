/**
 * Zero-dependency Supabase Cloud Sync & Community Gallery Client:
 * - Authenticates via Supabase GoTrue (/auth/v1/) using publishable key + JWT session.
 * - Syncs 3 user tank slots (user_tanks) across Laptop & Mobile.
 * - Publishes, browses, likes, and loads community tanks (public_gallery) + ?tank=<id> links.
 */
(function (Aqua) {
  'use strict';

  const SUPABASE_URL = 'https://zapivisnseugayvxzrfg.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_XLxp8l2E4oOOak5TpZxZpQ_luvwHuXd';
  const SESSION_KEY = 'aquaProV2_cloud_session';

  let session = null;
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (raw) session = JSON.parse(raw);
  } catch {
    session = null;
  }

  function saveSession(next) {
    session = next || null;
    try {
      if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session));
      else localStorage.removeItem(SESSION_KEY);
    } catch {}
  }

  function getUser() {
    return session && session.user ? session.user : null;
  }

  function baseHeaders(withAuth = false, extra = {}) {
    const h = {
      apikey: SUPABASE_KEY,
      'Content-Type': 'application/json',
      ...extra
    };
    if (withAuth && session && session.access_token) {
      h.Authorization = `Bearer ${session.access_token}`;
    }
    return h;
  }

  async function refreshSessionIfNeeded() {
    if (!session || !session.refresh_token) return false;
    try {
      const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=refresh_token`, {
        method: 'POST',
        headers: baseHeaders(false),
        body: JSON.stringify({ refresh_token: session.refresh_token })
      });
      if (!res.ok) {
        saveSession(null);
        return false;
      }
      const data = await res.json();
      if (data && data.access_token) {
        saveSession(data);
        return true;
      }
    } catch {}
    return false;
  }

  async function apiRequest(path, options = {}, allowRefresh = true) {
    const useAuth = !!options.auth;
    const headers = baseHeaders(useAuth, options.headers || {});
    const res = await fetch(`${SUPABASE_URL}${path}`, {
      method: options.method || 'GET',
      headers,
      body: options.body ? JSON.stringify(options.body) : undefined
    });

    if (res.status === 401 && useAuth && allowRefresh && await refreshSessionIfNeeded()) {
      return apiRequest(path, options, false);
    }

    const text = await res.text();
    let json = null;
    try { json = text ? JSON.parse(text) : null; } catch { json = null; }

    if (!res.ok) {
      const msg = (json && (json.error_description || json.msg || json.message || json.hint)) || `HTTP ${res.status}`;
      const err = new Error(msg);
      err.status = res.status;
      err.details = json;
      throw err;
    }
    return json;
  }

  async function signUp(email, password) {
    const redirectTo = `${window.location.origin}${window.location.pathname}`;
    const data = await apiRequest(`/auth/v1/signup?redirect_to=${encodeURIComponent(redirectTo)}`, {
      method: 'POST',
      body: { email: email.trim(), password }
    }, false);
    if (data && data.access_token) {
      saveSession(data);
      return { needsConfirm: false, user: data.user };
    }
    return { needsConfirm: true, user: data?.user || null };
  }

  async function consumeAuthRedirectFromHash() {
    const hash = window.location.hash || '';
    if (!hash.includes('access_token=')) return false;
    try {
      const params = new URLSearchParams(hash.slice(1));
      const accessToken = params.get('access_token');
      const refreshToken = params.get('refresh_token');
      if (!accessToken) return false;

      const user = await apiRequest('/auth/v1/user', {
        headers: { Authorization: `Bearer ${accessToken}` }
      }, false);
      if (user && user.id) {
        saveSession({ access_token: accessToken, refresh_token: refreshToken || '', user });
        history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
        Aqua.Utils.showToast(`Xác nhận email & đăng nhập Cloud thành công (${user.email})!`);
        return true;
      }
    } catch {}
    return false;
  }

  async function signIn(email, password) {
    const data = await apiRequest('/auth/v1/token?grant_type=password', {
      method: 'POST',
      body: { email: email.trim(), password }
    }, false);
    if (!data || !data.access_token) {
      throw new Error('Đăng nhập không thành công.');
    }
    saveSession(data);
    return data.user;
  }

  function signOut() {
    saveSession(null);
  }

  async function fetchMyTanks() {
    if (!getUser()) return [];
    return await apiRequest('/rest/v1/user_tanks?select=id,slot,title,updated_at&order=slot.asc', { auth: true });
  }

  async function saveTankToCloud(slot = Aqua.State.sim.currentSaveSlot || 1, title = '') {
    const user = getUser();
    if (!user) throw new Error('Vui lòng đăng nhập trước.');
    const payload = Aqua.LifeCycle.buildSavePayload();
    const cleanTitle = (title || '').trim() || `Hồ #${slot} (Ngày ${Aqua.State.sim.day})`;

    const rows = await apiRequest('/rest/v1/user_tanks?on_conflict=user_id,slot', {
      method: 'POST',
      auth: true,
      headers: { Prefer: 'resolution=merge-duplicates,return=representation' },
      body: {
        user_id: user.id,
        slot: Number(slot),
        title: cleanTitle,
        payload,
        updated_at: new Date().toISOString()
      }
    });
    return rows && rows[0];
  }

  async function loadTankFromCloud(slot = 1) {
    const user = getUser();
    if (!user) throw new Error('Vui lòng đăng nhập trước.');
    const rows = await apiRequest(
      `/rest/v1/user_tanks?user_id=eq.${encodeURIComponent(user.id)}&slot=eq.${Number(slot)}&select=payload,title,updated_at&limit=1`,
      { auth: true }
    );
    if (!rows || !rows.length || !rows[0].payload) {
      throw new Error(`Chưa có dữ liệu Hồ #${slot} trên Cloud.`);
    }
    Aqua.LifeCycle.setSaveSlot(Number(slot));
    Aqua.LifeCycle.applyLoadedPayload(rows[0].payload, `Cloud (${rows[0].title})`);
    Aqua.LifeCycle.save(true);
    return rows[0];
  }

  async function deleteCloudTank(slot) {
    const user = getUser();
    if (!user) throw new Error('Vui lòng đăng nhập trước.');
    await apiRequest(`/rest/v1/user_tanks?user_id=eq.${encodeURIComponent(user.id)}&slot=eq.${Number(slot)}`, {
      method: 'DELETE',
      auth: true
    });
  }

  async function fetchGallery() {
    return await apiRequest(
      '/rest/v1/public_gallery?select=id,user_id,author_name,title,preset,eco_score,fish_count,likes,created_at&order=likes.desc,created_at.desc&limit=24',
      { auth: !!getUser() }
    );
  }

  async function publishToGallery(title, authorName) {
    const user = getUser();
    if (!user) throw new Error('Đăng nhập để đăng bể lên Cộng đồng.');
    const { sim, runtime } = Aqua.State;
    const payload = Aqua.LifeCycle.buildSavePayload();
    const ecoScore = Aqua.PanelUI ? Aqua.PanelUI.computeEcoScoreAndAlerts() : 95;
    const fishCount = runtime.fishes.filter((f) => !f.dead).length;
    const fallbackAuthor = (user.email || 'Aquascaper').split('@')[0];

    const rows = await apiRequest('/rest/v1/public_gallery', {
      method: 'POST',
      auth: true,
      headers: { Prefer: 'return=representation' },
      body: {
        user_id: user.id,
        author_name: (authorName || '').trim() || fallbackAuthor,
        title: (title || '').trim() || `Bể ${sim.setup.preset || 'Thủy sinh'}`,
        preset: sim.setup.preset || 'natural',
        eco_score: Math.round(ecoScore),
        fish_count: fishCount,
        payload
      }
    });
    return rows && rows[0];
  }

  async function loadFromGallery(id) {
    const rows = await apiRequest(
      `/rest/v1/public_gallery?id=eq.${encodeURIComponent(id)}&select=id,title,author_name,payload&limit=1`,
      { auth: !!getUser() }
    );
    if (!rows || !rows.length || !rows[0].payload) {
      throw new Error('Không tìm thấy bể cộng đồng này.');
    }
    Aqua.LifeCycle.applyLoadedPayload(rows[0].payload, `"${rows[0].title}" (${rows[0].author_name})`);
    return rows[0];
  }

  async function likeGalleryItem(id) {
    return await apiRequest('/rest/v1/rpc/increment_gallery_like', {
      method: 'POST',
      auth: !!getUser(),
      body: { row_id: id }
    });
  }

  async function deleteGalleryItem(id) {
    const user = getUser();
    if (!user) throw new Error('Vui lòng đăng nhập.');
    await apiRequest(`/rest/v1/public_gallery?id=eq.${encodeURIComponent(id)}&user_id=eq.${encodeURIComponent(user.id)}`, {
      method: 'DELETE',
      auth: true
    });
  }

  async function loadSharedFromUrlIfAny() {
    try {
      const params = new URLSearchParams(window.location.search);
      const tankId = params.get('tank');
      if (!tankId) return false;
      await loadFromGallery(tankId);
      return true;
    } catch (e) {
      Aqua.Utils.showToast(`Không tải được bể chia sẻ: ${e.message}`);
      return false;
    }
  }

  Aqua.Cloud = {
    getUser,
    signUp,
    signIn,
    signOut,
    consumeAuthRedirectFromHash,
    fetchMyTanks,
    saveTankToCloud,
    loadTankFromCloud,
    deleteCloudTank,
    fetchGallery,
    publishToGallery,
    loadFromGallery,
    likeGalleryItem,
    deleteGalleryItem,
    loadSharedFromUrlIfAny
  };
})(window.Aqua = window.Aqua || {});
