/**
 * Cloud Account Sync & Community Aquascape Gallery Modal.
 */
(function (Aqua) {
  'use strict';

  let activeTab = 'cloud';
  let myTanks = [];
  let galleryList = [];
  let statusMsg = '';
  let statusKind = 'info';
  let loading = false;

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function formatTime(iso) {
    if (!iso) return '';
    try {
      const d = new Date(iso);
      return `${d.toLocaleDateString('vi-VN')} ${d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}`;
    } catch {
      return '';
    }
  }

  function setStatus(msg, kind = 'info') {
    statusMsg = msg || '';
    statusKind = kind;
  }

  async function refreshData() {
    loading = true;
    render();
    try {
      const user = Aqua.Cloud.getUser();
      if (user) {
        myTanks = await Aqua.Cloud.fetchMyTanks();
      } else {
        myTanks = [];
      }
      galleryList = await Aqua.Cloud.fetchGallery();
      if (statusKind === 'error' && statusMsg.includes('permission denied')) setStatus('', 'info');
    } catch (e) {
      setStatus(`Lỗi kết nối Cloud: ${e.message}`, 'error');
    } finally {
      loading = false;
      render();
    }
  }

  function render() {
    const modal = document.getElementById('cloud-modal');
    if (!modal || modal.classList.contains('is-hidden')) return;

    const user = Aqua.Cloud.getUser();
    const curSlot = Aqua.State.sim.currentSaveSlot || 1;
    const presetLabels = {
      natural: 'Tự nhiên',
      iwagumi: 'Iwagumi',
      reef: 'San hô',
      amazon: 'Rừng lũa',
      ruins: 'Thành cổ',
      custom: 'Tùy chỉnh'
    };

    const statusBanner = statusMsg
      ? `<div class="p-2.5 rounded-lg text-xs border ${
          statusKind === 'error'
            ? 'status-danger'
            : statusKind === 'good'
              ? 'status-good'
              : 'bg-sky-500/10 border-sky-400/30 text-sky-200'
        }">${escapeHtml(statusMsg)}</div>`
      : '';

    const authSection = user
      ? `
        <div class="surface-card p-3 flex flex-wrap items-center justify-between gap-2">
          <div class="min-w-0">
            <div class="text-xs font-bold text-emerald-300">Đang đăng nhập Cloud</div>
            <div class="text-xs text-slate-200 truncate">${escapeHtml(user.email)}</div>
          </div>
          <div class="flex items-center gap-2">
            <button id="cloud-refresh-btn" type="button" class="btn btn--secondary btn--sm">Làm mới</button>
            <button id="cloud-logout-btn" type="button" class="btn btn--danger btn--sm">Đăng xuất</button>
          </div>
        </div>
      `
      : `
        <div class="surface-card p-3 space-y-2.5">
          <div class="text-xs font-bold text-sky-300">Đăng nhập / Tạo tài khoản đồng bộ nhiều máy</div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <input id="cloud-email" type="email" autocomplete="email" placeholder="Email của bạn..." class="select-field h-9 text-xs">
            <input id="cloud-pass" type="password" autocomplete="current-password" placeholder="Mật khẩu (≥ 6 ký tự)..." class="select-field h-9 text-xs">
          </div>
          <div class="flex flex-wrap gap-2">
            <button id="cloud-login-btn" type="button" class="btn btn--primary btn--sm flex-1">Đăng nhập</button>
            <button id="cloud-signup-btn" type="button" class="btn btn--secondary btn--sm flex-1">Đăng ký mới</button>
          </div>
          <p class="text-[11px] text-slate-400">Đăng nhập cùng 1 email trên Laptop &amp; Điện thoại để đồng bộ 3 slot bể cá.</p>
        </div>
      `;

    const slotsHtml = user
      ? `
        <div class="space-y-2">
          <div class="flex items-center justify-between">
            <span class="text-xs font-bold uppercase tracking-wider text-sky-300">3 Slot Đám mây của bạn</span>
            <input id="cloud-slot-title" type="text" maxlength="40" placeholder="Tên bể khi lưu (tùy chọn)" class="select-field h-7 text-xs w-44">
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
            ${[1, 2, 3].map((slot) => {
              const row = myTanks.find((r) => Number(r.slot) === slot);
              return `
                <div class="surface-card p-2.5 flex flex-col justify-between gap-2 ${curSlot === slot ? 'border-sky-400/50' : ''}">
                  <div>
                    <div class="flex items-center justify-between">
                      <span class="text-xs font-bold text-slate-100">Hồ #${slot}</span>
                      <span class="badge-tag ${row ? 'status-good' : 'bg-white/5 border-white/10 text-slate-400'}">${row ? 'Đã lưu' : 'Trống'}</span>
                    </div>
                    <div class="text-[11px] text-slate-300 truncate mt-1">${row ? escapeHtml(row.title) : 'Chưa đồng bộ lên Cloud'}</div>
                    <div class="text-[10px] text-slate-500 mt-0.5">${row ? formatTime(row.updated_at) : ''}</div>
                  </div>
                  <div class="grid grid-cols-2 gap-1.5">
                    <button type="button" data-cloud-save="${slot}" class="btn btn--primary btn--sm">Lưu lên</button>
                    <button type="button" data-cloud-load="${slot}" class="btn btn--secondary btn--sm" ${row ? '' : 'disabled'}>Tải về</button>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      `
      : '';

    const publishForm = user
      ? `
        <div class="surface-card p-3 space-y-2">
          <div class="text-xs font-bold text-amber-300">Đăng bể hiện tại lên Kho Cộng đồng</div>
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input id="gallery-pub-title" type="text" maxlength="45" placeholder="Tên tác phẩm (vd: Rừng đá Iwagumi)..." class="select-field h-8 text-xs sm:col-span-2">
            <input id="gallery-pub-author" type="text" maxlength="24" placeholder="Tên tác giả..." class="select-field h-8 text-xs">
          </div>
          <button id="gallery-pub-btn" type="button" class="btn btn--primary btn--sm w-full">Đăng bể hiện tại lên Cộng đồng</button>
        </div>
      `
      : `<div class="surface-card p-2.5 text-xs text-slate-300">Bạn có thể xem và tải bất kỳ bể nào bên dưới, hoặc chuyển sang tab <strong>Cloud cá nhân</strong> để đăng nhập và chia sẻ bể của mình.</div>`;

    const galleryCards = galleryList.length
      ? `
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          ${galleryList.map((item) => {
            const isMine = user && item.user_id === user.id;
            return `
              <div class="surface-card p-3 flex flex-col justify-between gap-2">
                <div>
                  <div class="flex items-start justify-between gap-2">
                    <div class="min-w-0">
                      <div class="text-xs font-bold text-slate-100 truncate">${escapeHtml(item.title)}</div>
                      <div class="text-[11px] text-slate-400 truncate">bởi ${escapeHtml(item.author_name)} • ${presetLabels[item.preset] || item.preset}</div>
                    </div>
                    <span class="badge-tag status-good shrink-0 t-num">${item.eco_score || 95}/100</span>
                  </div>
                  <div class="flex items-center gap-3 text-[11px] text-slate-400 mt-1.5 t-num">
                    <span class="inline-flex items-center gap-1"><svg class="ui-icon-sm text-sky-300" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M6.5 12c.94-3.46 4.94-6 8.5-6 3.56 0 6.06 2.54 7 6-.94 3.47-3.44 6-7 6s-7.56-2.53-8.5-6Z"/><path d="M7 10.67C7 8 5.58 5.97 2.73 5.5c-1 1.5-1 5 .23 6.5-1.24 1.5-1.24 5-.23 6.5C5.58 18.03 7 16 7 13.33"/></svg>${item.fish_count || 0} cá</span>
                    <span class="inline-flex items-center gap-1"><svg class="ui-icon-sm text-rose-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg>${item.likes || 0} thích</span>
                    <span>${formatTime(item.created_at)}</span>
                  </div>
                </div>
                <div class="flex flex-wrap gap-1.5 pt-1">
                  <button type="button" data-gal-load="${item.id}" class="btn btn--primary btn--sm flex-1">Tải bể này</button>
                  <button type="button" data-gal-like="${item.id}" class="btn btn--secondary btn--sm"><svg class="ui-icon-sm text-rose-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg>${item.likes || 0}</button>
                  <button type="button" data-gal-link="${item.id}" class="btn btn--secondary btn--sm" title="Sao chép link chia sẻ">Link</button>
                  ${isMine ? `<button type="button" data-gal-del="${item.id}" class="btn btn--danger btn--sm" title="Xóa bài đăng">✕</button>` : ''}
                </div>
              </div>
            `;
          }).join('')}
        </div>
      `
      : `<div class="text-xs text-slate-400 py-4 text-center">${loading ? 'Đang tải kho bể cộng đồng...' : 'Chưa có bể cộng đồng nào. Hãy là người đầu tiên đăng bể!'}</div>`;

    modal.innerHTML = `
      <div class="shop-dialog surface-panel">
        <div class="shop-header">
          <div>
            <h2 id="cloud-modal-title" class="text-base font-bold text-slate-100">Cloud Sync &amp; Kho Bể Cộng đồng</h2>
            <p class="text-xs text-slate-400 mt-0.5">Đồng bộ đa thiết bị qua Supabase PostgreSQL &amp; chia sẻ bố cục 3D.</p>
          </div>
          <button id="cloud-close-btn" type="button" class="btn btn--secondary btn--sm" aria-label="Đóng Cloud">✕ Đóng</button>
        </div>

        <div class="px-4 pt-3 flex gap-2 border-b border-white/10 pb-2.5 shrink-0">
          <button type="button" data-cloud-tab="cloud" class="btn btn--sm ${activeTab === 'cloud' ? 'btn--primary' : 'btn--secondary'}">
            <svg class="ui-icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"/></svg>
            <span>Cloud cá nhân</span>
          </button>
          <button type="button" data-cloud-tab="gallery" class="btn btn--sm ${activeTab === 'gallery' ? 'btn--primary' : 'btn--secondary'}">
            <svg class="ui-icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10Z"/></svg>
            <span>Kho Cộng đồng (${galleryList.length})</span>
          </button>
        </div>

        <div class="shop-body custom-scroll">
          ${statusBanner}
          ${activeTab === 'cloud' ? `${authSection}${slotsHtml}` : `${publishForm}${galleryCards}`}
        </div>
      </div>
    `;
  }

  function open(tab = 'cloud') {
    activeTab = tab;
    setStatus('', 'info');
    const modal = document.getElementById('cloud-modal');
    if (!modal) return;
    modal.classList.remove('is-hidden');
    render();
    refreshData();
  }

  function close() {
    document.getElementById('cloud-modal')?.classList.add('is-hidden');
  }

  function isOpen() {
    const modal = document.getElementById('cloud-modal');
    return !!modal && !modal.classList.contains('is-hidden');
  }

  function bindEvents() {
    const modal = document.getElementById('cloud-modal');
    if (!modal) return;

    modal.addEventListener('click', async (e) => {
      if (e.target === modal) { close(); return; }
      const btn = e.target.closest('button');
      if (!btn) return;

      if (btn.id === 'cloud-close-btn') { close(); return; }
      if (btn.id === 'cloud-refresh-btn') { refreshData(); return; }
      if (btn.dataset.cloudTab) {
        activeTab = btn.dataset.cloudTab;
        render();
        return;
      }

      if (btn.id === 'cloud-login-btn' || btn.id === 'cloud-signup-btn') {
        const email = document.getElementById('cloud-email')?.value || '';
        const pass = document.getElementById('cloud-pass')?.value || '';
        if (!email.includes('@') || pass.length < 6) {
          setStatus('Nhập email hợp lệ và mật khẩu tối thiểu 6 ký tự.', 'error');
          render();
          return;
        }
        try {
          setStatus('Đang xử lý...', 'info');
          render();
          if (btn.id === 'cloud-login-btn') {
            await Aqua.Cloud.signIn(email, pass);
            setStatus('Đăng nhập Cloud thành công!', 'good');
          } else {
            const res = await Aqua.Cloud.signUp(email, pass);
            setStatus(
              res.needsConfirm
                ? 'Đã gửi email xác nhận! Hãy bấm link trong hộp thư rồi quay lại đăng nhập.'
                : 'Đăng ký & đăng nhập Cloud thành công!',
              'good'
            );
          }
          await refreshData();
        } catch (err) {
          setStatus(err.message, 'error');
          render();
        }
        return;
      }

      if (btn.id === 'cloud-logout-btn') {
        Aqua.Cloud.signOut();
        myTanks = [];
        setStatus('Đã đăng xuất tài khoản Cloud.', 'info');
        render();
        return;
      }

      if (btn.dataset.cloudSave) {
        const slot = Number(btn.dataset.cloudSave);
        const title = document.getElementById('cloud-slot-title')?.value || '';
        try {
          setStatus(`Đang lưu Hồ #${slot} lên Cloud...`, 'info');
          render();
          await Aqua.Cloud.saveTankToCloud(slot, title);
          setStatus(`Đã đồng bộ Hồ #${slot} lên Cloud!`, 'good');
          Aqua.Utils.showToast(`Đã lưu Hồ #${slot} lên Cloud!`);
          await refreshData();
        } catch (err) {
          setStatus(err.message, 'error');
          render();
        }
        return;
      }

      if (btn.dataset.cloudLoad) {
        const slot = Number(btn.dataset.cloudLoad);
        try {
          setStatus(`Đang tải Hồ #${slot} từ Cloud...`, 'info');
          render();
          await Aqua.Cloud.loadTankFromCloud(slot);
          setStatus(`Đã tải Hồ #${slot} từ Cloud về máy!`, 'good');
          render();
        } catch (err) {
          setStatus(err.message, 'error');
          render();
        }
        return;
      }

      if (btn.id === 'gallery-pub-btn') {
        const title = document.getElementById('gallery-pub-title')?.value || '';
        const author = document.getElementById('gallery-pub-author')?.value || '';
        try {
          setStatus('Đang đăng bể lên Cộng đồng...', 'info');
          render();
          await Aqua.Cloud.publishToGallery(title, author);
          setStatus('Đã đăng bể lên Kho Cộng đồng!', 'good');
          Aqua.Utils.showToast('Đã chia sẻ bể lên Cộng đồng!');
          await refreshData();
        } catch (err) {
          setStatus(err.message, 'error');
          render();
        }
        return;
      }

      if (btn.dataset.galLoad) {
        try {
          await Aqua.Cloud.loadFromGallery(btn.dataset.galLoad);
          close();
        } catch (err) {
          setStatus(err.message, 'error');
          render();
        }
        return;
      }

      if (btn.dataset.galLike) {
        try {
          const newLikes = await Aqua.Cloud.likeGalleryItem(btn.dataset.galLike);
          const item = galleryList.find((g) => g.id === btn.dataset.galLike);
          if (item) item.likes = newLikes;
          render();
        } catch (err) {
          setStatus(err.message, 'error');
          render();
        }
        return;
      }

      if (btn.dataset.galLink) {
        const shareUrl = `${location.origin}${location.pathname}?tank=${encodeURIComponent(btn.dataset.galLink)}`;
        try {
          await navigator.clipboard.writeText(shareUrl);
          Aqua.Utils.showToast('Đã sao chép link chia sẻ bể 3D!');
        } catch {
          setStatus(`Link chia sẻ: ${shareUrl}`, 'info');
          render();
        }
        return;
      }

      if (btn.dataset.galDel) {
        try {
          await Aqua.Cloud.deleteGalleryItem(btn.dataset.galDel);
          setStatus('Đã xóa bể khỏi Kho Cộng đồng.', 'info');
          await refreshData();
        } catch (err) {
          setStatus(err.message, 'error');
          render();
        }
      }
    });
  }

  Aqua.CloudModal = { open, close, isOpen, bindEvents, render };
})(window.Aqua = window.Aqua || {});
