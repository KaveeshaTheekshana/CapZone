import {
  auth,
  loginWithGoogle,
  getRedirectResult,
  onAuthStateChanged,
  signOut
} from "./firebase-config.js";

const apiUrl = async (path) => {
  if (window._capzoneApiProbePromise) { try { await window._capzoneApiProbePromise; } catch (_) {} }
  return `${window.API_BASE_URL || ''}${path}`;
};

function formatCompactNum(n) {
  const v = Number(n || 0);
  if (v >= 1000000) return (v / 1000000).toFixed(1) + 'M';
  if (v >= 1000) return (v / 1000).toFixed(1) + 'K';
  return String(v);
}

function escapeHtml(s) {
  return String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

window.switchLandingScreen = function (screen) {
  const home = document.getElementById('landingHomeView');
  const login = document.getElementById('landingLoginView');
  if (screen === 'login') {
    if (home) home.classList.add('hidden');
    if (login) login.classList.remove('hidden');
  } else {
    if (login) login.classList.add('hidden');
    if (home) home.classList.remove('hidden');
  }
  window.scrollTo({ top: 0, behavior: 'smooth' });
};

window.selectLandingDemoTab = function (tabKey) {
  document.querySelectorAll('.cz-demo-tab').forEach((btn) => {
    const active = btn.getAttribute('data-demo-tab') === tabKey;
    btn.className = active
      ? 'cz-demo-tab px-3.5 py-2 rounded-xl text-xs font-black bg-gradient-to-r from-sky-500 to-blue-600 text-white shadow-md cursor-pointer transition-all'
      : 'cz-demo-tab px-3.5 py-2 rounded-xl text-xs font-bold bg-white/5 hover:bg-white/10 text-sky-200 border border-white/10 cursor-pointer transition-all';
  });
  document.querySelectorAll('.cz-demo-panel').forEach((p) => {
    const show = p.getAttribute('data-demo-panel') === tabKey;
    p.classList.toggle('hidden', !show);
  });
};

window.toggleLandingFaq = function (idx) {
  document.querySelectorAll('[data-faq-body]').forEach((el) => {
    const isTarget = el.getAttribute('data-faq-body') === String(idx);
    const arrow = document.querySelector(`[data-faq-arrow="${el.getAttribute('data-faq-body')}"]`);
    if (isTarget) {
      const opening = el.classList.contains('hidden');
      el.classList.toggle('hidden', !opening);
      if (arrow) arrow.style.transform = opening ? 'rotate(180deg)' : 'rotate(0deg)';
    } else {
      el.classList.add('hidden');
      if (arrow) arrow.style.transform = 'rotate(0deg)';
    }
  });
};

window.getTimeOfDayPhase = function () {
  let pref = 'auto';
  try { pref = localStorage.getItem('capzone_theme_pref') || 'auto'; } catch (_) {}
  if (pref === 'sunny') pref = 'afternoon';
  if (pref === 'morning' || pref === 'afternoon' || pref === 'evening' || pref === 'night') return { phase: pref, pref };
  const d = new Date(), hr = d.getHours();
  if (hr >= 5 && hr < 12) return { phase: 'morning', pref: 'auto' };
  if (hr >= 12 && hr < 16) return { phase: 'afternoon', pref: 'auto' };
  if (hr >= 16 && hr < 18) return { phase: 'evening', pref: 'auto' };
  return { phase: 'night', pref: 'auto' };
};

window.applyWeatherSkyScene = function (phase) {
  const scenes = {
    morning: {
      stops: ['#3b6998', '#68b4db', '#cbe6f4', '#fef2d6'],
      halo: ['#fffbeb', '#fde68a', '0.85', '0.35'],
      orb: { cx: '635', cy: '142', r: '22', fill: '#fffdf2' },
      starsOpacity: '0.18',
      cloudsOpacity: '0.52',
      mtnBack: '#5a6e82',
      mtnLit: '#b6cadc',
      valley: '#2b3b4e',
      valleyFront: '#1a2736'
    },
    afternoon: {
      stops: ['#0d75d8', '#3fbcf3', '#a6e4fd', '#e6f8ff'],
      halo: ['#ffffff', '#fde047', '0.95', '0.45'],
      orb: { cx: '585', cy: '44', r: '25', fill: '#fffbeb' },
      starsOpacity: '0',
      cloudsOpacity: '0.72',
      mtnBack: '#7e6a54',
      mtnLit: '#d9ad73',
      valley: '#4a8526',
      valleyFront: '#386c1a'
    },
    evening: {
      stops: ['#4e72a4', '#d99e63', '#f4c57b', '#ffe6b3'],
      halo: ['#fff7ed', '#f59e0b', '0.92', '0.42'],
      orb: { cx: '568', cy: '132', r: '24', fill: '#fff3c4' },
      starsOpacity: '0.08',
      cloudsOpacity: '0.48',
      mtnBack: '#6d5736',
      mtnLit: '#d89b48',
      valley: '#4a3d18',
      valleyFront: '#2f250c'
    },
    night: {
      stops: ['#040b24', '#0b1c48', '#2a2248', '#7c3e45'],
      halo: ['#e0f2fe', '#38bdf8', '0.78', '0.25'],
      orb: { cx: '650', cy: '48', r: '18', fill: '#f8fafc' },
      starsOpacity: '0.92',
      cloudsOpacity: '0.18',
      mtnBack: '#17254a',
      mtnLit: '#36518b',
      valley: '#071433',
      valleyFront: '#040b1d'
    }
  };
  const sc = scenes[phase] || scenes.night;
  const setAttr = (id, k, v) => { const el = document.getElementById(id); if (el) el.setAttribute(k, v); };
  setAttr('wSkyStop1', 'stop-color', sc.stops[0]);
  setAttr('wSkyStop2', 'stop-color', sc.stops[1]);
  setAttr('wSkyStop3', 'stop-color', sc.stops[2]);
  setAttr('wSkyStop4', 'stop-color', sc.stops[3]);
  setAttr('wHaloStop1', 'stop-color', sc.halo[0]);
  setAttr('wHaloStop1', 'stop-opacity', sc.halo[2]);
  setAttr('wHaloStop2', 'stop-color', sc.halo[1]);
  setAttr('wHaloStop2', 'stop-opacity', sc.halo[3]);
  setAttr('wSunHalo', 'cx', sc.orb.cx);
  setAttr('wSunHalo', 'cy', sc.orb.cy);
  setAttr('wSunMoonOrb', 'cx', sc.orb.cx);
  setAttr('wSunMoonOrb', 'cy', sc.orb.cy);
  setAttr('wSunMoonOrb', 'r', sc.orb.r);
  setAttr('wSunMoonOrb', 'fill', sc.orb.fill);
  setAttr('wStarsGroup', 'opacity', sc.starsOpacity);
  setAttr('wCloudsGroup', 'opacity', sc.cloudsOpacity);
  setAttr('wMtnBack', 'fill', sc.mtnBack);
  setAttr('wMtnBackLit', 'fill', sc.mtnLit);
  setAttr('wMtnBackPeak2', 'fill', sc.mtnLit);
  setAttr('wValley', 'fill', sc.valley);
  setAttr('wValleyFront', 'fill', sc.valleyFront);
};

window.applyTimeOfDayTheme = function () {
  const { phase, pref } = window.getTimeOfDayPhase();
  document.documentElement.setAttribute('data-cz-daytime', phase);
  const mt = document.getElementById('metaThemeColor');
  const tcMap = { morning: '#3b6998', afternoon: '#0284c7', evening: '#d97706', night: '#040b24' };
  if (mt) mt.setAttribute('content', tcMap[phase] || '#040b24');

  window.applyWeatherSkyScene(phase);

  const nowStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const iconEl = document.getElementById('headerDayTimeIcon');
  const lblEl = document.getElementById('headerDayTimeLabel');
  const heroBadge = document.getElementById('homeDayTimeBadge');
  const headerBtn = document.getElementById('headerDayTimeBtn');

  const meta = {
    morning: { icon: '🌅', tag: 'Morning', greet: 'Morning · සුභ උදෑසනක්!', btnCls: 'bg-sky-50 hover:bg-sky-100 border-sky-200 text-sky-900' },
    afternoon: { icon: '☀️', tag: 'Afternoon', greet: 'Afternoon · සුභ දහවලක්!', btnCls: 'bg-yellow-50 hover:bg-yellow-100 border-amber-300 text-amber-900 shadow-xs' },
    evening: { icon: '🌇', tag: 'Evening', greet: 'Evening · සුභ සැන්දෑවක්!', btnCls: 'bg-amber-50 hover:bg-amber-100 border-amber-300 text-amber-900' },
    night: { icon: '🌙', tag: 'Night', greet: 'Night · සුභ රාත්‍රියක්!', btnCls: 'bg-slate-800/90 hover:bg-slate-700 border-sky-400/35 text-sky-100' }
  }[phase] || { icon: '☀️', tag: 'Day', greet: 'Ready to create', btnCls: 'bg-sky-50 border-sky-200 text-sky-900' };

  if (iconEl) iconEl.textContent = meta.icon;
  if (lblEl) lblEl.textContent = (pref === 'auto' ? 'Auto · ' : '') + meta.tag;
  if (headerBtn) headerBtn.className = `inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full border text-[11px] font-extrabold transition-colors cursor-pointer ${meta.btnCls}`;
  if (heroBadge) {
    const uName = (window.currentUserData && window.currentUserData.name) || localStorage.getItem('capzone_user_name') || 'Creator';
    heroBadge.innerHTML = `<span>${meta.icon}</span><span>${escapeHtml(nowStr)} · ${meta.greet} · <span id="dashWelcomeName">${escapeHtml(uName.split(' ')[0])}</span></span>`;
  }
};

window.cycleTimeTheme = function () {
  const order = ['auto', 'morning', 'afternoon', 'evening', 'night'];
  let cur = 'auto';
  try { cur = localStorage.getItem('capzone_theme_pref') || 'auto'; } catch (_) {}
  if (cur === 'sunny') cur = 'afternoon';
  const next = order[(order.indexOf(cur) + 1) % order.length];
  try { localStorage.setItem('capzone_theme_pref', next); } catch (_) {}
  window.applyTimeOfDayTheme();
};

try {
  window.applyTimeOfDayTheme();
  setInterval(window.applyTimeOfDayTheme, 60000);
} catch (_) {}

window.showLandingOrDashboard = function (isSignedIn) {
  const land = document.getElementById('landingAuthShell');
  const dash = document.getElementById('dashboardShell');
  if (isSignedIn) {
    document.documentElement.setAttribute('data-cz-auth', 'in');
    if (land) land.classList.add('hidden');
    if (dash) dash.classList.remove('hidden');
    document.body.classList.remove('bg-[#050d21]', 'text-white');
    document.body.classList.add('bg-[#f0f7ff]', 'text-slate-900');
  } else {
    document.documentElement.removeAttribute('data-cz-auth');
    if (dash) dash.classList.add('hidden');
    if (land) land.classList.remove('hidden');
    if (typeof window.switchLandingScreen === 'function') window.switchLandingScreen('home');
    document.body.classList.remove('bg-[#f0f7ff]', 'text-slate-900');
    document.body.classList.add('bg-[#050d21]', 'text-white');
  }
  window.applyTimeOfDayTheme();
};

// Ping live backend silently to light up landing status pill
(async function checkLandingStatus() {
  try {
    const fetchFn = window.originalFetch || window.fetch;
    const url = await apiUrl('/api/recent-tasks');
    const r = await fetchFn(url, { cache: 'no-store' });
    if (r && r.ok) {
      const el = document.getElementById('landingLiveStatusText');
      if (el) {
        el.textContent = 'All Systems Operational · CapZone Studio Online';
      }
    }
  } catch (_) {}
})();

window.updateUserProfileUI = function (data, jobsList, metaInfo) {
  if (!data || !data.email) return;
  window.currentUserData = data;
  const uName = data.name || data.email.split('@')[0] || 'Creator';
  const uEmail = String(data.email).toLowerCase().trim();
  const initial = uName.charAt(0).toUpperCase();

  try {
    localStorage.setItem('capzone_user_email', uEmail);
    localStorage.setItem('capzone_user_name', uName);
    localStorage.setItem('capzone_cached_user_' + uEmail, JSON.stringify(data));
  } catch (_) {}

  const setText = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
  setText('navProfileName', uName.split(' ')[0]);
  setText('dashWelcomeName', uName.split(' ')[0]);
  setText('profileName', uName);
  setText('profileEmail', uEmail);
  setText('profileInitial', initial);
  setText('navSrtCount', data.srt_count || 0);
  setText('profileSrtCount', data.srt_count || 0);
  setText('profileTranslateCount', data.translate_count || 0);

  // Avatar photo vs initial
  const navImg = document.getElementById('navAvatarImg');
  const navInit = document.getElementById('navAvatarInit');
  const profImg = document.getElementById('profilePhotoImg');
  const profInit = document.getElementById('profileInitial');
  if (data.photo_url) {
    if (navImg) { navImg.src = data.photo_url; navImg.classList.remove('hidden'); }
    if (navInit) navInit.classList.add('hidden');
    if (profImg) { profImg.src = data.photo_url; profImg.classList.remove('hidden'); }
    if (profInit) profInit.classList.add('hidden');
  } else {
    if (navImg) navImg.classList.add('hidden');
    if (navInit) { navInit.textContent = initial; navInit.classList.remove('hidden'); }
    if (profImg) profImg.classList.add('hidden');
    if (profInit) profInit.classList.remove('hidden');
  }

  // Live Gemini Web Key Verification & Honest Usage Display
  const hasKey = !!data.has_api_key;
  const keyValid = !!data.gemini_key_valid;
  const reqToday = Number(data.api_requests_today || 0);
  const reqTotal = Number(data.api_requests_total || 0);
  const toksToday = Number(data.tokens_used_today || 0);
  const geminiLive = (metaInfo && metaInfo.gemini_live) || window._lastGeminiLiveMeta || null;
  if (metaInfo && metaInfo.gemini_live) window._lastGeminiLiveMeta = metaInfo.gemini_live;
  const removedFromGoogle = !!(metaInfo && metaInfo.removed_from_google);

  setText('profileReqTotal', formatCompactNum(reqTotal));
  setText('profileTokensToday', formatCompactNum(toksToday));

  const freeBadge = document.getElementById('profileFreeRemaining');
  const reqLineEl = document.getElementById('profileReqToday');
  const pctPillEl = document.getElementById('profileQuotaPct');
  const modelsTextEl = document.getElementById('profileLiveModelsText');
  const tierValEl = document.getElementById('profileGoogleTierVal');
  const tokenValEl = document.getElementById('profileGoogleTokenVal');
  const quotaValEl = document.getElementById('profileGoogleQuotaVal');
  const barWrapEl = document.getElementById('profileQuotaBarWrap');
  const barEl = document.getElementById('profileQuotaBar');

  const rawTier = String((geminiLive && geminiLive.service_tier) || '').toLowerCase();
  const tierLabel = rawTier === 'standard' ? 'Standard (Paid Billing)' : (rawTier === 'free' ? 'Free Tier' : 'Verified Key');
  const inTok = Number((geminiLive && geminiLive.input_token_limit) || 0);
  const outTok = Number((geminiLive && geminiLive.output_token_limit) || 0);
  const tokenWindowStr = (inTok > 0 && outTok > 0) ? `${formatCompactNum(inTok)} In / ${formatCompactNum(outTok)} Out` : 'Checking...';
  const toggleQuotaBar = (show, pct, isWarn) => {
    if (barWrapEl) barWrapEl.classList.toggle('hidden', !show);
    if (barEl && show) {
      barEl.style.width = `${Math.max(4, Math.min(100, Number(pct || 0)))}%`;
      barEl.className = isWarn
        ? 'h-full rounded-full bg-gradient-to-r from-amber-500 to-red-500 transition-all duration-500'
        : 'h-full rounded-full bg-gradient-to-r from-blue-600 via-sky-500 to-cyan-400 transition-all duration-500';
    }
  };

  if (removedFromGoogle || (!hasKey && data.last_quota_status === 'removed_on_google')) {
    if (freeBadge) {
      freeBadge.className = 'px-3 py-1 rounded-full bg-red-100 text-red-800 border border-red-200 text-xs font-black';
      freeBadge.textContent = 'Removed on Google';
    }
    if (reqLineEl) reqLineEl.textContent = 'API Key Removed / Invalid on Google';
    if (pctPillEl) pctPillEl.textContent = 'Cleared';
    if (modelsTextEl) modelsTextEl.textContent = 'ඔබගේ Key එක Google වෙතින් ඉවත් කර ඇති බැවින් මෙතැනින්ද ඉවත් කෙරුණි. අලුත් Key එකක් Save කරන්න.';
    if (tierValEl) tierValEl.textContent = 'Not Linked';
    if (tokenValEl) tokenValEl.textContent = '—';
    if (quotaValEl) quotaValEl.textContent = 'Key Cleared';
    toggleQuotaBar(false, 0, false);
  } else if (!hasKey) {
    if (freeBadge) {
      freeBadge.className = 'px-3 py-1 rounded-full bg-amber-100 text-amber-800 border border-amber-200 text-xs font-black';
      freeBadge.textContent = 'Key Required';
    }
    if (reqLineEl) reqLineEl.textContent = 'No Gemini API Key Linked';
    if (pctPillEl) pctPillEl.textContent = 'Add Key';
    if (modelsTextEl) modelsTextEl.textContent = 'පහතින් ඔබේ Gemini API Key එක Save කළ පසු සජීවී Google Limit සහ Tier මෙතැනින් පෙන්වයි.';
    if (tierValEl) tierValEl.textContent = 'No API Key';
    if (tokenValEl) tokenValEl.textContent = '—';
    if (quotaValEl) quotaValEl.textContent = 'Waiting for Key';
    toggleQuotaBar(false, 0, false);
  } else if (geminiLive && geminiLive.rate_limited) {
    const qCeiling = geminiLive.quota_value ? `Limit: ${geminiLive.quota_value}` : 'Rate Limit (429)';
    const retryStr = geminiLive.retry_delay ? ` · Retry ${geminiLive.retry_delay}` : '';
    if (freeBadge) {
      freeBadge.className = 'px-3 py-1 rounded-full bg-amber-100 text-amber-800 border border-amber-200 text-xs font-black';
      freeBadge.textContent = rawTier ? `${tierLabel} · 429 Limit` : 'Gemini 429 Limit';
    }
    if (reqLineEl) reqLineEl.textContent = `Google API: ${qCeiling}${retryStr} · ${reqToday} Calls Today`;
    if (pctPillEl) pctPillEl.textContent = qCeiling;
    if (modelsTextEl) modelsTextEl.textContent = geminiLive.quota_metric
      ? `Google Quota Exceeded (${geminiLive.quota_metric}${geminiLive.quota_value ? `, max ${geminiLive.quota_value}` : ''})${retryStr}`
      : (geminiLive.error || 'Google Gemini quota/rate limit reached.');
    if (tierValEl) tierValEl.textContent = tierLabel;
    if (tokenValEl) tokenValEl.textContent = tokenWindowStr;
    if (quotaValEl) {
      quotaValEl.className = 'text-sm sm:text-base font-black text-amber-700 mt-0.5';
      quotaValEl.textContent = `429 Hit · ${qCeiling}${retryStr}`;
    }
    toggleQuotaBar(true, 100, true);
  } else if (geminiLive && geminiLive.verified_live) {
    const mCount = Number(geminiLive.gemini_models_count || geminiLive.models_count || 0);
    const totalModels = Number(geminiLive.models_count || mCount || 0);
    const modelDisp = geminiLive.target_model_display || geminiLive.target_model || 'Gemini 3 Flash Preview';
    if (freeBadge) {
      freeBadge.className = 'px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-black';
      freeBadge.textContent = `✓ ${tierLabel} · 200 OK`;
    }
    if (reqLineEl) reqLineEl.textContent = `Google Live Status: ${tierLabel} (Active 200 OK) · ${reqToday} Calls Today`;
    if (pctPillEl) pctPillEl.textContent = `${mCount || totalModels} Gemini Models`;
    if (modelsTextEl) modelsTextEl.textContent = `Active Model: ${modelDisp} · Window: ${tokenWindowStr} · ${totalModels} Models Available`;
    if (tierValEl) tierValEl.textContent = tierLabel;
    if (tokenValEl) tokenValEl.textContent = tokenWindowStr;
    if (quotaValEl) {
      quotaValEl.className = 'text-sm sm:text-base font-black text-emerald-700 mt-0.5';
      quotaValEl.textContent = `Active (200 OK) · ${reqToday} Calls Today`;
    }
    toggleQuotaBar(false, 0, false);
  } else if (keyValid) {
    if (freeBadge) {
      freeBadge.className = 'px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-black';
      freeBadge.textContent = '✓ Key Active';
    }
    if (reqLineEl) reqLineEl.textContent = `Gemini Key Linked · ${reqToday} Calls Today`;
    if (pctPillEl) pctPillEl.textContent = 'Ready';
    if (modelsTextEl) modelsTextEl.textContent = 'Click "Check Google Limit" to inspect live Tier, Token Limit & Quota status.';
    if (tierValEl) tierValEl.textContent = 'Key Active';
    if (tokenValEl) tokenValEl.textContent = tokenWindowStr;
    if (quotaValEl) {
      quotaValEl.className = 'text-sm sm:text-base font-black text-blue-700 mt-0.5';
      quotaValEl.textContent = `Ready · ${reqToday} Calls Today`;
    }
    toggleQuotaBar(false, 0, false);
  } else {
    if (freeBadge) {
      freeBadge.className = 'px-3 py-1 rounded-full bg-amber-100 text-amber-800 border border-amber-200 text-xs font-black';
      freeBadge.textContent = 'Verify Required';
    }
    if (reqLineEl) reqLineEl.textContent = 'API Key Needs Verification';
    if (pctPillEl) pctPillEl.textContent = 'Unverified';
    if (tierValEl) tierValEl.textContent = 'Unverified';
    if (tokenValEl) tokenValEl.textContent = '—';
    if (quotaValEl) quotaValEl.textContent = 'Pending Check';
    toggleQuotaBar(false, 0, false);
  }

  const maskedEl = document.getElementById('profileKeyMasked');
  const maskedVal = data.api_key_masked || '••••••••';
  if (maskedEl) {
    maskedEl.textContent = hasKey ? `Saved for ${uEmail}: ${maskedVal}` : `No Gemini API key saved yet for ${uEmail}`;
  }

  const savedBox = document.getElementById('profileSavedKeyBox');
  const savedEmailEl = document.getElementById('profileSavedAccountEmail');
  const savedValEl = document.getElementById('profileSavedKeyValue');
  if (savedEmailEl) savedEmailEl.textContent = uEmail;
  if (savedValEl) savedValEl.textContent = maskedVal;
  if (savedBox) savedBox.classList.toggle('hidden', !(hasKey && keyValid));

  const apiInp = document.getElementById('profileApiKeyInput');
  if (apiInp) {
    apiInp.placeholder = hasKey
      ? `Saved: ${maskedVal} (Paste a new key only to replace)`
      : 'Paste your Gemini API Key (e.g. AQ... or AIza...)';
  }

  const homeKeyPill = document.getElementById('homeSavedKeyPill');
  if (homeKeyPill) {
    if (hasKey && keyValid) {
      homeKeyPill.className = 'inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-400/20 border border-emerald-300/40 text-emerald-100 text-[11px] font-bold cursor-pointer';
      homeKeyPill.textContent = `✓ ${uEmail} · Key Active (${maskedVal})`;
    } else {
      homeKeyPill.className = 'inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400/20 border border-amber-300/40 text-amber-100 text-[11px] font-bold cursor-pointer';
      homeKeyPill.textContent = `⚠ ${uEmail} · Add Gemini Key`;
    }
  }

  const capKeyStatus = document.getElementById('captionsKeyStatusText');
  if (capKeyStatus) {
    if (hasKey && keyValid) {
      capKeyStatus.className = 'px-3 py-1 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200 cursor-pointer';
      capKeyStatus.textContent = `✓ Key Active (${maskedVal})`;
    } else {
      capKeyStatus.className = 'px-3 py-1 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800 border border-amber-200 cursor-pointer';
      capKeyStatus.textContent = '⚠ API Key Add කරන්න';
    }
  }

  const keyBanner = document.getElementById('homeApiKeyBanner');
  if (keyBanner) {
    keyBanner.classList.toggle('hidden', hasKey && keyValid);
  }

  const navDot = document.getElementById('navKeyStatusDot');
  const keyBadge = document.getElementById('profileKeyBadge');
  const quotaBadge = document.getElementById('profileQuotaStatusBadge');
  const statusStr = String(data.last_quota_status || 'ready');

  if (hasKey && keyValid) {
    if (navDot) navDot.className = 'w-2 h-2 rounded-full bg-emerald-400 shrink-0';
    if (keyBadge) {
      keyBadge.className = 'px-3 py-1 rounded-full text-[11px] font-extrabold bg-emerald-100 text-emerald-800 border border-emerald-200';
      keyBadge.textContent = 'Live Verified';
    }
  } else {
    if (navDot) navDot.className = 'w-2 h-2 rounded-full bg-amber-400 animate-pulse shrink-0';
    if (keyBadge) {
      keyBadge.className = 'px-3 py-1 rounded-full text-[11px] font-extrabold bg-amber-100 text-amber-800 border border-amber-200';
      keyBadge.textContent = (removedFromGoogle || statusStr === 'removed_on_google') ? 'Removed on Google' : 'Key Required';
    }
  }

  if (quotaBadge) {
    if (statusStr === 'rate_limited' || (geminiLive && geminiLive.rate_limited)) {
      quotaBadge.className = 'px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200';
      quotaBadge.textContent = 'Speed Limit (429)';
    } else if (removedFromGoogle || statusStr === 'removed_on_google' || statusStr === 'invalid_key') {
      quotaBadge.className = 'px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-red-100 text-red-700 border border-red-200';
      quotaBadge.textContent = 'Removed / Invalid Key';
    } else if (!hasKey) {
      quotaBadge.className = 'px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-200';
      quotaBadge.textContent = 'Waiting for API Key';
    } else if (geminiLive && geminiLive.verified_live) {
      quotaBadge.className = 'px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200';
      const qTier = String(geminiLive.service_tier || '').toLowerCase() === 'standard' ? 'Standard Tier' : (String(geminiLive.service_tier || '').toLowerCase() === 'free' ? 'Free Tier' : 'Google Live');
      quotaBadge.textContent = `${qTier} · 200 OK`;
    } else {
      quotaBadge.className = 'px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-700 border border-blue-200';
      quotaBadge.textContent = 'Key Active';
    }
  }

  window.applyTimeOfDayTheme();
};

window.fetchUserProfile = async function (email, forceProbe = false) {
  const uEmail = (email || window.currentUserEmail || localStorage.getItem('capzone_user_email') || '').toLowerCase().trim();
  if (!uEmail || !uEmail.includes('@') || uEmail === 'creator@capzone.top') return null;
  if (window._activeProfilePromise && !forceProbe) return window._activeProfilePromise;
  window._isFetchingProfile = true;
  window._activeProfilePromise = (async () => {
    try {
      const fetchFn = window.originalFetch || window.fetch;
      const forceParam = forceProbe ? '&force=1' : '';
      const url = await apiUrl(`/php-api/profile?email=${encodeURIComponent(uEmail)}&live_probe=1${forceParam}&_t=${Date.now()}`);
      const res = await fetchFn(url, { cache: 'no-store' });
      if (res && res.ok) {
        const json = await res.json();
        if (json && json.user) {
          window.updateUserProfileUI(json.user, json.jobs || [], {
            gemini_live: json.gemini_live || null,
            removed_from_google: !!json.removed_from_google,
            google_revoked_reason: json.google_revoked_reason || ''
          });
          if (json.removed_from_google && typeof window.showPopup === 'function') {
            window.showPopup('ඔබගේ Gemini API Key එක Google AI Studio වෙතින් ඉවත් කර ඇති බැවින් මෙතැනින්ද ස්වයංක්‍රීයව ඉවත් කරන ලදී.', 'Key Removed from Google', 'warning');
          }
          return json.user;
        }
      }
    } catch (err) {
      console.warn('[Profile Sync]', err && err.message);
    } finally {
      window._isFetchingProfile = false;
      window._activeProfilePromise = null;
    }
    return window.currentUserData || null;
  })();
  return window._activeProfilePromise;
};

async function syncGoogleUserToCloud(email, name, photoUrl) {
  const fetchFn = window.originalFetch || window.fetch;
  const url = await apiUrl('/php-api/auth-google');
  const res = await fetchFn(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: String(email).toLowerCase().trim(),
      name: name || '',
      photoUrl: photoUrl || '',
      provider: 'google'
    })
  });
  const data = await res.json();
  if (!res.ok || !data.success) {
    throw new Error((data && data.error) || 'Failed to sync Gmail account with server.');
  }
  return data.user;
}

window.handleGoogleLoginClick = async function () {
  const btn = document.getElementById('googleSignInBtn');
  const errBox = document.getElementById('landingLoginError');
  if (errBox) { errBox.classList.add('hidden'); errBox.textContent = ''; }
  if (btn) {
    btn.disabled = true;
    btn.dataset.orig = btn.innerHTML;
    btn.innerHTML = `<span class="inline-block w-4 h-4 border-2 border-blue-600 border-t-transparent rounded-full animate-spin"></span> <span>Google සමඟ සම්බන්ධ වෙමින්...</span>`;
  }
  try {
    const cred = await loginWithGoogle();
    if (cred && cred.user && cred.user.email) {
      const gUser = cred.user;
      window.currentUserEmail = gUser.email.toLowerCase().trim();
      const dbUser = await syncGoogleUserToCloud(gUser.email, gUser.displayName, gUser.photoURL);
      window.updateUserProfileUI(dbUser);
      window.showLandingOrDashboard(true);
      window.fetchUserProfile(gUser.email);
      if (typeof window.loadAndRenderProjects === 'function') window.loadAndRenderProjects(true);
    }
  } catch (err) {
    const msg = (err && err.code === 'auth/popup-closed-by-user')
      ? 'Sign-in අවලංගු කරන ලදී. නැවත Continue with Google ඔබන්න.'
      : ((err && err.message) || 'Google login failed.');
    if (errBox) { errBox.textContent = msg; errBox.classList.remove('hidden'); }
  } finally {
    if (btn) {
      btn.disabled = false;
      if (btn.dataset.orig) btn.innerHTML = btn.dataset.orig;
    }
  }
};

window.saveUserGeminiKey = async function (e) {
  if (e) e.preventDefault();
  const input = document.getElementById('profileApiKeyInput');
  const btn = document.getElementById('profileSaveKeyBtn');
  const email = (window.currentUserEmail || localStorage.getItem('capzone_user_email') || '').toLowerCase().trim();
  const rawKey = (input ? input.value : '').trim();
  if (!email) {
    if (typeof window.showPopup === 'function') window.showPopup('පළමුව Google හරහා පිවිසෙන්න.', 'Login Required', 'warning');
    return;
  }
  if (!rawKey) {
    if (typeof window.showPopup === 'function') window.showPopup('කරුණාකර ඔබගේ Gemini API Key එක ඇතුළත් කරන්න.', 'API Key Required', 'warning');
    return;
  }
  if (btn) { btn.disabled = true; btn.textContent = 'Verifying...'; }
  try {
    const fetchFn = window.originalFetch || window.fetch;
    const url = await apiUrl('/php-api/save-api-key');
    const res = await fetchFn(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, api_key: rawKey })
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error((data && data.error) || 'API key verification failed');
    }
    if (input) input.value = '';
    if (data.user) {
      window.updateUserProfileUI(data.user, null, { gemini_live: data.gemini_live || null });
    }
    window.fetchUserProfile(email);
    if (typeof window.showPopup === 'function') {
      window.showPopup(`${email} ගිණුමට Gemini API Key එක තහවුරු කර සුරැකුණා!`, 'API Key Active', 'success');
    }
  } catch (err) {
    if (typeof window.showPopup === 'function') {
      window.showPopup(err.message || 'Key verification failed', 'Invalid API Key', 'error');
    }
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = 'Verify & Save Key'; }
  }
};

window.clearUserGeminiKey = async function () {
  const email = (window.currentUserEmail || localStorage.getItem('capzone_user_email') || '').toLowerCase().trim();
  if (!email) return;
  try {
    const fetchFn = window.originalFetch || window.fetch;
    const url = await apiUrl('/php-api/save-api-key');
    const res = await fetchFn(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, api_key: '' })
    });
    const data = await res.json();
    if (data && data.user) {
      window._lastGeminiLiveMeta = null;
      window.updateUserProfileUI(data.user, null, { gemini_live: null });
    }
    if (typeof window.showPopup === 'function') window.showPopup('API Key එක ඉවත් කරන ලදී.', 'Key Removed', 'info');
  } catch (_) {}
};

window.handleLogout = async function () {
  const cur = (window.currentUserEmail || localStorage.getItem('capzone_user_email') || '').toLowerCase().trim();
  try {
    localStorage.removeItem('capzone_user_email');
    localStorage.removeItem('capzone_user_name');
    if (cur) localStorage.removeItem('capzone_cached_user_' + cur);
  } catch (_) {}
  window.currentUserEmail = '';
  window.currentUserData = null;
  try { await signOut(auth); } catch (_) {}
  window.showLandingOrDashboard(false);
};

// Handle Firebase redirect flows cleanly on mobile browsers
getRedirectResult(auth).catch(() => {});

onAuthStateChanged(auth, async (user) => {
  if (user && user.email) {
    const normEmail = user.email.toLowerCase().trim();
    window.currentUserEmail = normEmail;
    try {
      const cached = localStorage.getItem('capzone_cached_user_' + normEmail);
      if (cached) window.updateUserProfileUI(JSON.parse(cached));
    } catch (_) {}
    window.showLandingOrDashboard(true);
    try {
      const dbUser = await syncGoogleUserToCloud(normEmail, user.displayName, user.photoURL);
      window.updateUserProfileUI(dbUser);
      window.fetchUserProfile(normEmail);
      if (typeof window.loadAndRenderProjects === 'function') window.loadAndRenderProjects(true);
    } catch (e) {
      console.warn('[Auth Sync]', e && e.message);
    }
  } else {
    const saved = (localStorage.getItem('capzone_user_email') || '').toLowerCase().trim();
    if (saved && saved.includes('@') && saved !== 'creator@capzone.top') {
      window.currentUserEmail = saved;
      try {
        const cached = localStorage.getItem('capzone_cached_user_' + saved);
        if (cached) window.updateUserProfileUI(JSON.parse(cached));
      } catch (_) {}
      window.showLandingOrDashboard(true);
      window.fetchUserProfile(saved);
      if (typeof window.loadAndRenderProjects === 'function') window.loadAndRenderProjects(true);
    } else {
      window.currentUserEmail = '';
      window.showLandingOrDashboard(false);
    }
  }
});

// =========================================================================
// REAL 3D WEATHER SKY BANNER SWITCHER (HOME + PROFILE)
// =========================================================================
(function initWeatherSkyPhotography() {
  const SKY_CONFIG = {
    morning: {
      src: 'assets/sky_morning.webp',
      scrim: 'linear-gradient(95deg, rgba(7,32,74,0.62) 0%, rgba(7,32,74,0.34) 55%, rgba(7,32,74,0.08) 100%)'
    },
    afternoon: {
      src: 'assets/sky_afternoon.webp',
      scrim: 'linear-gradient(95deg, rgba(6,38,82,0.60) 0%, rgba(6,38,82,0.32) 55%, rgba(6,38,82,0.06) 100%)'
    },
    evening: {
      src: 'assets/sky_evening.webp',
      scrim: 'linear-gradient(95deg, rgba(28,14,48,0.68) 0%, rgba(28,14,48,0.38) 55%, rgba(28,14,48,0.10) 100%)'
    },
    night: {
      src: 'assets/sky_night.webp',
      scrim: 'linear-gradient(95deg, rgba(4,12,34,0.78) 0%, rgba(4,12,34,0.46) 55%, rgba(4,12,34,0.14) 100%)'
    }
  };

  function applyPhotoSky(phase) {
    const safePhase = SKY_CONFIG[phase] ? phase : 'night';
    const cfg = SKY_CONFIG[safePhase];
    ['homeSkyImg', 'profileSkyImg'].forEach((id) => {
      const img = document.getElementById(id);
      if (img && img.getAttribute('src') !== cfg.src) {
        img.setAttribute('src', cfg.src);
      }
    });
    ['homeHeroScrim', 'profileHeroScrim'].forEach((id) => {
      const scrim = document.getElementById(id);
      if (scrim) scrim.style.background = cfg.scrim;
    });
  }

  const origApplyWeatherSkyScene = window.applyWeatherSkyScene;
  window.applyWeatherSkyScene = function (phase) {
    if (typeof origApplyWeatherSkyScene === 'function') {
      try { origApplyWeatherSkyScene.call(this, phase); } catch (_) {}
    }
    applyPhotoSky(phase);
  };

  applyPhotoSky(document.documentElement.getAttribute('data-cz-daytime') || 'night');

  setTimeout(() => {
    Object.values(SKY_CONFIG).forEach((cfg) => {
      const pre = new Image();
      pre.src = cfg.src;
    });
  }, 1500);
})();

// =========================================================================
// RE-ANIMATING LANDING STATS BAR COUNTERS ON EVERY SCROLL (#secStatus)
// =========================================================================
(function initSecStatusCounters() {
  const sec = document.getElementById('secStatus');
  if (!sec) return;
  const counters = Array.from(sec.querySelectorAll('.cz-stat-counter[data-cz-stat]'));
  if (!counters.length) return;

  let animRafId = null;
  let isCurrentlyVisible = false;

  function formatStatValue(kind, easeProgress) {
    if (kind === 'hours') {
      if (easeProgress <= 0) return 'Up to 0h';
      if (easeProgress >= 1) return 'Up to 2h';
      return 'Up to ' + (2 * easeProgress).toFixed(1) + 'h';
    }
    if (kind === 'calls') {
      if (easeProgress <= 0) return '0%';
      if (easeProgress >= 1) return '99%';
      return Math.round(99 * easeProgress) + '%';
    }
    if (kind === 'quota') {
      if (easeProgress <= 0) return '0 Tools';
      if (easeProgress >= 1) return '7+ Tools';
      return Math.round(7 * easeProgress) + '+ Tools';
    }
    if (kind === 'formats') {
      if (easeProgress <= 0) return '0 Formats';
      if (easeProgress >= 1) return '3 Formats';
      return Math.round(3 * easeProgress) + ' Formats';
    }
    return '';
  }

  function resetToZero() {
    if (animRafId) {
      cancelAnimationFrame(animRafId);
      animRafId = null;
    }
    counters.forEach((el) => {
      el.textContent = formatStatValue(el.getAttribute('data-cz-stat'), 0);
    });
  }

  function playCountUp() {
    if (animRafId) cancelAnimationFrame(animRafId);
    const startTs = performance.now();
    const durationMs = 1050;

    function tick(now) {
      const linear = Math.min(1, Math.max(0, (now - startTs) / durationMs));
      const ease = 1 - Math.pow(1 - linear, 3);
      counters.forEach((el) => {
        el.textContent = formatStatValue(el.getAttribute('data-cz-stat'), ease);
      });
      if (linear < 1) {
        animRafId = requestAnimationFrame(tick);
      } else {
        animRafId = null;
      }
    }
    animRafId = requestAnimationFrame(tick);
  }

  resetToZero();

  if (typeof IntersectionObserver !== 'undefined') {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting && entry.intersectionRatio >= 0.12) {
          if (!isCurrentlyVisible) {
            isCurrentlyVisible = true;
            resetToZero();
            playCountUp();
          }
        } else if (!entry.isIntersecting || entry.intersectionRatio <= 0.02) {
          if (isCurrentlyVisible) {
            isCurrentlyVisible = false;
            resetToZero();
          }
        }
      });
    }, { threshold: [0, 0.12, 0.25] });
    observer.observe(sec);
  } else {
    playCountUp();
  }
})();
