
window.showMissingApiKeyModal = function(customMsg) {
  const modal = document.getElementById('missingApiKeyModal');
  const desc = document.getElementById('missingApiKeyDesc');
  if (desc && customMsg) desc.textContent = customMsg;
  if (modal) {
    modal.classList.remove('hidden');
    modal.classList.add('flex');
    return true;
  }
  if (typeof window.showCustomDialog === 'function') {
    window.showCustomDialog({
      title: 'Gemini API Key Required',
      message: customMsg || 'API Key එකක් නොමැතිව Subtitle හදන්න බැහැ — කරුණාකර Profile හි Gemini API Key එක Add කරන්න.',
      type: 'confirm',
      confirmText: 'API Key Add කරන්න',
      onConfirm: () => {
        window.switchView('view-profile');
        setTimeout(() => { document.getElementById('profileApiKeyInput')?.focus(); }, 250);
      }
    });
    return true;
  }
  return false;
};

window.closeMissingApiKeyModal = function() {
  const modal = document.getElementById('missingApiKeyModal');
  if (modal) {
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  }
};

window.goAddApiKeyFromModal = function() {
  window.closeMissingApiKeyModal();
  if (typeof window.switchView === 'function') window.switchView('view-profile');
  setTimeout(() => {
    const inp = document.getElementById('profileApiKeyInput');
    if (inp) {
      try { inp.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch(_) {}
      inp.focus();
    }
  }, 260);
};

window.handleGeminiErrorCode = function(errData) {
  if (!errData) return false;
  if (errData.user && typeof window.updateUserProfileUI === 'function') {
    window.updateUserProfileUI(errData.user, null, {
      removed_from_google: errData.user.last_quota_status === 'removed_on_google'
    });
  }
  const code = String(errData.code || '');
  const msg = String(errData.error || '');
  if (code === 'GEMINI_KEY_REQUIRED' || code === 'GEMINI_INVALID_KEY') {
    if (!window.showMissingApiKeyModal(msg || 'API Key එකක් නොමැතිව Subtitle හදන්න බැහැ — කරුණාකර Profile වෙත ගොස් ඔබගේ Gemini API Key එක Save කරන්න.')) {
      if (typeof showPopup === 'function') showPopup(msg || 'Add Gemini API Key in Profile first.', 'API Key Required', 'warning');
      window.switchView('view-profile');
    }
    return true;
  }
  if (code === 'GEMINI_RATE_LIMIT') {
    if (typeof showPopup === 'function') showPopup(msg, 'Quota Speed Limit', 'warning');
    return true;
  }
  return false;
};

// CapZone Studio Core Engine (Modular, Clean, 2GB-RAM Smooth)

    // ==========================================
    // 🔀 SPA Fullscreen Page Switcher
    // ==========================================
    window.switchView = function(viewId) {
      document.querySelectorAll('.capzone-view').forEach(v => {
        v.classList.add('hidden');
        v.style.display = 'none';
      });

      const target = document.getElementById(viewId);
      if (target) {
        target.classList.remove('hidden');
        target.style.display = 'block';
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }

      // Reset video players on view switch
      if (viewId === 'view-home') {
        if (typeof window.resetSrtVideoPlayer === 'function') {
          window.resetSrtVideoPlayer();
        }
      }

      const backBtn = document.getElementById('navBackHomeBtn');
      if (backBtn) {
        if (viewId === 'view-home') {
          backBtn.classList.add('hidden');
        } else {
          backBtn.classList.remove('hidden');
        }
      }

      if (viewId === 'view-profile' && typeof window.fetchUserProfile === 'function') {
        window.fetchUserProfile();
      }

      const dockMap = {
        'view-home': 'home',
        'view-captions': 'captions',
        'view-translate': 'translate',
        'view-profile': 'profile',
        'view-youtube': 'social',
        'view-facebook': 'social',
        'view-tiktok': 'social'
      };
      const dockKey = dockMap[viewId];
      if (dockKey) {
        document.querySelectorAll('.cz-mobile-tab').forEach(btn => {
          const isTarget = btn.getAttribute('data-mobile-tab') === dockKey;
          btn.className = isTarget
            ? 'cz-mobile-tab flex flex-col items-center justify-center gap-0.5 py-1.5 px-1 rounded-xl bg-blue-600 text-white font-black shadow-md shadow-blue-600/30 transition-all active:scale-95 relative cursor-pointer'
            : 'cz-mobile-tab flex flex-col items-center justify-center gap-0.5 py-1.5 px-1 rounded-xl text-slate-500 hover:text-blue-700 font-bold transition-all active:scale-95 relative cursor-pointer';
        });
      }
    };

    // Replace modal opening with full screen view switching
    window.openModal = function(id, e) {
      if (e && e.preventDefault) e.preventDefault();
      if (id === 'srtModal') { window.switchView('view-captions'); return; }
      if (id === 'youtubeModal') { window.switchView('view-youtube'); return; }
      if (id === 'fbModal') { window.switchView('view-facebook'); return; }
      if (id === 'tiktokModal') { window.switchView('view-tiktok'); return; }
      if (id === 'srtTranslateModal') { window.switchView('view-translate'); return; }
      if (id === 'converterModal') { window.switchView('view-converter-studio'); return; }
      
      const modal = document.getElementById(id);
      if (modal) modal.style.display = 'flex';
    };

    // ==========================================
    // ⌨️ Singlish Phonetic Real-Time Typing Engine
    // ==========================================
    const SINGLISH_COMMON_MAP = {
      'amma': 'අම්මා', 'thaththa': 'තාත්තා', 'thaththaa': 'තාත්තා',
      'oya': 'ඔයා', 'oyaa': 'ඔයා', 'mama': 'මම', 'api': 'අපි',
      'gedara': 'ගෙදර', 'lanka': 'ලංකා', 'sri': 'ශ්‍රී', 'lankaa': 'ලංකා',
      'suba': 'සුබ', 'subha': 'සුභ', 'subapathum': 'සුබපැතුම්', 'pathum': 'පැතුම්',
      'sindu': 'සින්දු', 'sinduwak': 'සින්දුවක්', 'video': 'වීඩියෝ',
      'audio': 'ඕඩියෝ', 'sub': 'සබ්', 'subtitle': 'උපසිරැසි', 'subtitles': 'උපසිරැසි',
      'kohomada': 'කොහොමද', 'monawada': 'මොනවද', 'ai': 'ඇයි', 'mokada': 'මොකද',
      'karanna': 'කරන්න', 'karamu': 'කරමු', 'balanna': 'බලන්න', 'ganna': 'ගන්න', 'danna': 'දන්න',
      'inna': 'ඉන්න', 'onna': 'ඔන්න', 'hari': 'හරි', 'hondai': 'හොඳයි', 'hodai': 'හොඳයි',
      'lassana': 'ලස්සන', 'lassanai': 'ලස්සනයි', 'site': 'සයිට්', 'web': 'වෙබ්',
      'link': 'ලින්ක්', 'eka': 'එක', 'eke': 'එකේ', 'ekak': 'එකක්', 'neda': 'නේද',
      'katha': 'කතා', 'kathaa': 'කතා', 'ape': 'අපේ', 'oba': 'ඔබ',
      'oyaata': 'ඔයාට', 'mata': 'මට'
    };

    // ========================================================
    // ⌨️ Helakuru-Faithful Singlish & Bandi Akuru Engine
    // Standard Reference: https://www.helakuru.lk/keyboard
    // ========================================================
    const HELAKURU_DICT = {
      'amma': 'අම්මා', 'thaththa': 'තාත්තා', 'thatha': 'තාත්තා', 'aiyya': 'අයියා', 'aiya': 'අයියා',
      'akka': 'අක්කා', 'nangi': 'නංගි', 'malli': 'මල්ලි', 'gedara': 'ගෙදර', 'mama': 'මම',
      'api': 'අපි', 'oya': 'ඔයා', 'oyaa': 'ඔයා', 'oyaata': 'ඔයාට', 'oyata': 'ඔයාට', 'mata': 'මට',
      'lanka': 'ලංකා', 'lankaa': 'ලංකා', 'shri': 'ශ්‍රී', 'sri': 'ශ්‍රී', 'suba': 'සුබ',
      'subha': 'සුභ', 'sindu': 'සින්දු', 'sinduwak': 'සින්දුවක්', 'video': 'වීඩියෝ',
      'audio': 'ඕඩියෝ', 'film': 'ෆිල්ම්', 'films': 'ෆිල්ම්ස්', 'movie': 'මූවී', 'movies': 'මූවීස්',
      'sub': 'සබ්', 'subs': 'සබ්ස්', 'subtitle': 'උපසිරැසි', 'subtitles': 'උපසිරැසි',
      'dan': 'දැන්', 'den': 'දැන්', 'karanna': 'කරන්න', 'karamu': 'කරමු', 'balanna': 'බලන්න', 'ganna': 'ගන්න',
      'danna': 'දන්න', 'inna': 'ඉන්න', 'enna': 'එන්න', 'yanne': 'යන්නේ', 'yanawa': 'යනවා', 'weda': 'වැඩ', 'wedak': 'වැඩක්',
      'lassana': 'ලස්සන', 'lassanai': 'ලස්සනයි', 'hondai': 'හොඳයි', 'hodai': 'හොඳයි',
      'hari': 'හරි', 'kohomada': 'කොහොමද', 'monawada': 'මොනවද', 'mokada': 'මොකද',
      'site': 'සයිට්', 'web': 'වෙබ්', 'link': 'ලින්ක්', 'eka': 'එක', 'eke': 'එකේ',
      'ekak': 'එකක්', 'awurudda': 'අවුරුද්ද', 'awuruddak': 'අවුරුද්දක්', 'sinhala': 'සිංහල',
      'helakuru': 'හෙළකුරු', 'godak': 'ගොඩක්', 'podda': 'පොඩ්ඩ', 'mekata': 'මේකට',
      'neda': 'නේද', 'katha': 'කතා', 'ape': 'අපේ', 'oba': 'ඔබ', 'dharmaya': 'ධර්මය',
      'pili': 'පිලි', 'ispili': 'ඉස්පිලි', 'papili': 'පාපිලි', 'aelapili': 'ඇලපිලි', 'aelapilla': 'ඇලපිල්ල',
      'ispilla': 'ඉස්පිල්ල', 'papilla': 'පාපිල්ල', 'kombuwa': 'කොම්බුව', 'kombu': 'කොම්බු',
      'bandi': 'බැඳි', 'akuru': 'අකුරු', 'kruthya': 'කෘත්‍ය', 'kruthiya': 'කෘත්‍ය',
      'kruthima': 'කෘතිම', 'vruththiya': 'වෘත්තීය', 'vruthiya': 'වෘත්තීය', 'krushi': 'කෘෂි'
    };

    // Bandi Akuru (බැඳි අකුරු) and Complex Clusters
    const BANDI_CONS = [
      ['ksh', 'ක්ෂ'],
      ['dhdh', 'ද්ධ'], ['ddh', 'ද්ධ'],
      ['ndh', 'න්ධ'], ['nth', 'න්ත'],
      ['thv', 'ත්ව'], ['thw', 'ත්ව'], ['tv', 'ත්ව'], ['tw', 'ත්ව'],
      ['n.d', 'ණ්ඩ'], ['Nd', 'ණ්ඩ'],
      ['thth', 'ත්ත'], ['tt', 'ත්ත'], ['chch', 'ච්ච'], ['shsh', 'ශ්ශ'],
      ['kk', 'ක්ක'], ['gg', 'ග්ග'], ['jj', 'ජ්ජ'], ['TT', 'ට්ට'], ['DD', 'ඩ්ඩ'],
      ['dd', 'ද්ද'], ['nn', 'න්න'], ['NN', 'ණ්ණ'], ['pp', 'ප්ප'],
      ['bb', 'බ්බ'], ['mm', 'ම්ම'], ['yy', 'ය්ය'], ['ll', 'ල්ල'], ['LL', 'ළ්ළ'],
      ['vv', 'ව්ව'], ['ww', 'ව්ව'], ['ss', 'ස්ස']
    ];

    const RAKARANSAYA = [
      ['kr', 'ක්‍ර'], ['gr', 'ග්‍ර'], ['tr', 'ත්‍ර'], ['dr', 'ද්‍ර'], ['pr', 'ප්‍ර'],
      ['br', 'බ්‍ර'], ['sr', 'ශ්‍ර'], ['shr', 'ශ්‍ර'], ['mr', 'ම්‍ර'], ['vr', 'ව්‍ර'], ['wr', 'ව්‍ර']
    ];

    const YANSAYA = [
      ['ky', 'ක්‍ය'], ['gy', 'ග්‍ය'], ['ty', 'ත්‍ය'], ['dy', 'ද්‍ය'], ['py', 'ප්‍ය'],
      ['by', 'බ්‍ය'], ['my', 'ම්‍ය'], ['vy', 'ව්‍ය'], ['wy', 'ව්‍ය'], ['sy', 'ශ්‍ය'], ['shy', 'ශ්‍ය']
    ];

    const SINGLE_CONS = [
      ['nndh', 'ඳ'], ['nnd', 'ඬ'], ['nng', 'ඟ'], ['mmb', 'ඹ'],
      ['nd', 'ඳ'], ['ng', 'ඟ'], ['mb', 'ඹ'],
      ['ch', 'ච'], ['Ch', 'ඡ'], ['sh', 'ශ'], ['Sh', 'ෂ'],
      ['th', 'ත'], ['Th', 'ථ'], ['dh', 'ධ'], ['Dh', 'ධ'],
      ['kh', 'ඛ'], ['gh', 'ඝ'], ['jh', 'ඣ'], ['ph', 'ඵ'], ['bh', 'භ'],
      ['ny', 'ඤ'], ['gn', 'ඥ'], ['kn', 'ඥ'],
      ['k', 'ක'], ['g', 'ග'], ['j', 'ජ'], ['t', 'ට'], ['T', 'ට'],
      ['d', 'ද'], ['D', 'ඩ'], ['n', 'න'], ['N', 'ණ'],
      ['p', 'ප'], ['P', 'ඵ'], ['b', 'බ'], ['B', 'භ'], ['m', 'ම'],
      ['y', 'ය'], ['r', 'ර'], ['l', 'ල'], ['L', 'ළ'],
      ['v', 'ව'], ['w', 'ව'], ['s', 'ස'], ['h', 'හ'], ['f', 'ෆ']
    ];

    // Sinhala Pili (Vowel Signs) - 'au' produces ෞ (\u0DDE)
    const VOWEL_SIGNS = [
      ['aae', 'ෑ'], ['a\\', 'ැ'], ['Aa', 'ෑ'], ['Ae', 'ෑ'], ['ae', 'ැ'],
      ['aa', 'ා'], ['A', 'ා'],
      ['ii', 'ී'], ['i', 'ි'],
      ['uu', 'ූ'], ['u', 'ු'],
      ['RR', 'ෲ'], ['R', 'ෘ'], ['ruu', 'ෲ'], ['ru', 'ෘ'],
      ['ee', 'ේ'], ['e', 'ෙ'], ['ea', 'ේ'], ['E', 'ේ'],
      ['oo', 'ෝ'], ['o', 'ො'], ['O', 'ෝ'],
      ['ai', 'ෛ'], ['au', 'ෞ'],
      ['a', '']
    ];

    const INDEP_VOWELS = [
      ['aae', 'ඈ'], ['a\\', 'ඇ'], ['Aa', 'ඈ'], ['Ae', 'ඈ'], ['ae', 'ඇ'],
      ['aa', 'ආ'], ['A', 'ආ'],
      ['ii', 'ඊ'], ['i', 'ඉ'],
      ['uu', 'ඌ'], ['u', 'උ'],
      ['RR', 'ඎ'], ['R', 'ඍ'], ['ruu', 'ඎ'], ['ru', 'ඍ'],
      ['ee', 'ඒ'], ['e', 'එ'], ['ea', 'ඒ'], ['E', 'ඒ'],
      ['oo', 'ඕ'], ['o', 'ඔ'], ['O', 'ඕ'],
      ['ai', 'ඓ'], ['au', 'ඖ'],
      ['a', 'අ']
    ];

    function transliterateSinglishWord(orig) {
      const lower = orig.toLowerCase();
      if (HELAKURU_DICT[lower]) return HELAKURU_DICT[lower];

      let w = orig.replace(/n([kghs])/gi, 'ං$1');
      let res = '';
      let i = 0;
      const len = w.length;

      while (i < len) {
        if (w[i] === 'ං') {
          res += 'ං';
          i++;
          continue;
        }
        if (!/[a-zA-Z]/i.test(w[i])) {
          res += w[i++];
          continue;
        }

        // 1. Bandi Akuru
        let matchedC = null;
        let consLen = 0;
        for (const [bc, sc] of BANDI_CONS) {
          if (w.startsWith(bc, i)) {
            matchedC = sc;
            consLen = bc.length;
            break;
          }
        }

        // 2. Rakaransaya
        if (!matchedC) {
          for (const [rc, sc] of RAKARANSAYA) {
            if (w.startsWith(rc, i)) {
              matchedC = sc;
              consLen = rc.length;
              break;
            }
          }
        }

        // 3. Yansaya
        if (!matchedC) {
          for (const [yc, sc] of YANSAYA) {
            if (w.startsWith(yc, i)) {
              matchedC = sc;
              consLen = yc.length;
              break;
            }
          }
        }

        // 4. Single Consonant
        if (!matchedC) {
          for (const [c, sc] of SINGLE_CONS) {
            if (w.startsWith(c, i)) {
              matchedC = sc;
              consLen = c.length;
              break;
            }
          }
        }

        if (matchedC) {
          i += consLen;
          let matchedV = null;
          let vowLen = 0;
          for (const [v, sign] of VOWEL_SIGNS) {
            if (w.startsWith(v, i)) {
              matchedV = sign;
              vowLen = v.length;
              break;
            }
          }

          if (matchedV !== null) {
            if (matchedC.endsWith('්') && matchedV !== '') {
              res += matchedC.slice(0, -1) + matchedV;
            } else {
              res += matchedC + matchedV;
            }
            i += vowLen;
          } else {
            res += matchedC.endsWith('්') ? matchedC : (matchedC + '්');
          }
        } else {
          let matchedIV = null;
          let vowLen = 0;
          for (const [v, iv] of INDEP_VOWELS) {
            if (w.startsWith(v, i)) {
              matchedIV = iv;
              vowLen = v.length;
              break;
            }
          }

          if (matchedIV) {
            res += matchedIV;
            i += vowLen;
          } else {
            res += w[i++];
          }
        }
      }
      return res;
    }

    function transliterateSinglishText(text) {
      if (!text) return '';
      return text.replace(/[a-zA-Z]+/g, transliterateSinglishWord);
    }
    window.transliterateSinglishText = transliterateSinglishText;

    // 🎯 Instant Pili & Bandi Akuru Insertion Tool
    window.insertPiliAtCursor = function(pili) {
      const input = document.getElementById('converterInputText');
      if (!input) return;
      const start = input.selectionStart || 0;
      const end = input.selectionEnd || 0;
      const val = input.value;
      input.value = val.substring(0, start) + pili + val.substring(end);
      const newPos = start + pili.length;
      input.focus();
      try { input.setSelectionRange(newPos, newPos); } catch(e){}
    };


    // ==========================================
    // 🏷️ CapZone Universal Media Renaming Engine
    // ==========================================
    function sanitizeMediaName(name) {
      if (!name || typeof name !== 'string') return 'media';
      let base = name.split('/').pop().split('\\').pop();
      // Strip domain markers BEFORE stripping extension so ".top" is never mistaken for the extension
      base = base.replace(/(?:[_\s.-]*(?:https?:\/\/)?(?:www[._-]+)?capzone(?:[._-]*top)?)+(?=$|\.[a-z0-9]{1,5}$)/gi, '');
      base = base.replace(/\.(mp4|mp3|m4a|webm|mov|wav|ogg|srt|vtt|txt|png|jpg|jpeg|webp|gif|svg|pdf|docx|xlsx|pptx)$/i, '');
      base = base
        .replace(/(?:[_\s.-]*(?:https?:\/\/)?(?:www[._-]+)?capzone(?:[._-]*top)?)+$/gi, '')
        .replace(/capzone/gi, '')
        .replace(/(?:[_\s.-]*www)+$/gi, '')
        .replace(/[_\s.-]+$/g, '');
      // Preserve Unicode Sinhala characters (\u0D80-\u0DFF), English letters, numbers, and dashes
      base = base.replace(/[^\w\s\u0D80-\u0DFF-]/g, '').trim().replace(/\s+/g, '_').replace(/_+/g, '_');
      base = base.replace(/(?:[_\s.-]*www)+$/gi, '').replace(/^_+|_+$/g, '');
      return base || 'media';
    }

    function buildCapZoneFileName({ originalName, type, lang, ext }) {
      const base = sanitizeMediaName(originalName || 'media');
      let cleanExt = String(ext || '').replace(/^\./, '').toLowerCase();
      if (cleanExt === 'top') cleanExt = '';

      // 1. SRT Subtitle Files (Sinhala or English + www.capzone.top)
      if (type === 'srt' || cleanExt === 'srt') {
        const cleanBase = base.replace(/(?:_(?:Sinhala|English|Unicode|FM_Abhaya))+$/gi, '') || base;
        const rawLang = (lang || '').toLowerCase();
        const langLabel = (rawLang.includes('english') || rawLang === 'en') ? 'English' : 'Sinhala';
        return `${cleanBase}_${langLabel}_www.capzone.top.srt`;
      }

      // 2. Background Remover Media
      if (type === 'nobg' || type === 'background') {
        const cleanBase = base.replace(/(?:_NoBg)+$/gi, '') || base;
        const targetExt = (cleanExt && cleanExt !== 'mp4') ? cleanExt : 'png';
        return `${cleanBase}_NoBg_www.capzone.top.${targetExt}`;
      }

      // 3. Audio / MP3 Files
      if (type === 'audio' || cleanExt === 'mp3') {
        return `${base}_www.capzone.top.mp3`;
      }

      // 4. Scripts / Text
      if (type === 'script' || cleanExt === 'txt') {
        const cleanBase = base.replace(/(?:_Script)+$/gi, '') || base;
        return `${cleanBase}_Script_www.capzone.top.txt`;
      }

      // 5. Default Media (Videos, etc.)
      return `${base}_www.capzone.top.${cleanExt || 'mp4'}`;
    }

    // ==========================================
    // 📥 Universal Dual Subtitle Downloader (FM-Abhaya & Unicode)
    // ==========================================
    
    // Subtitle Format & Language Selector (Legacy / Normal / English)
    
    // 📥 Download Active/Selected SRT Format (FM-Abhaya / Unicode / English)
    window.downloadSelectedSrtFormat = function() {
      const currentLang = window.currentPreviewFont || document.getElementById('srtLanguage')?.value || 'si-unicode';
      let srtContent = '';
      let langLabel = 'Sinhala';

      if (currentLang === 'legacy' || currentLang === 'si-legacy') {
        srtContent = window.lastGeneratedSrtLegacy || '';
        if (!srtContent && window.lastGeneratedSrtUnicode && typeof window.convertUnicodeToLegacy === 'function') {
          srtContent = window.convertUnicodeToLegacy(window.lastGeneratedSrtUnicode);
        }
        if (!srtContent) srtContent = window.lastGeneratedSrtContent || '';
        langLabel = 'Legacy_FM_Abhaya';
      } else if (currentLang === 'english' || currentLang === 'en') {
        srtContent = window.lastGeneratedSrtEnglish || window.lastGeneratedSrtUnicode || window.lastGeneratedSrtContent || '';
        langLabel = 'English';
      } else {
        srtContent = window.lastGeneratedSrtUnicode || window.lastGeneratedSrtContent || '';
        langLabel = 'Normal_Unicode';
      }

      if (!srtContent || !srtContent.trim()) {
        if (window._activeSrtDownload && window._activeSrtDownload.blobUrl) {
          const aFallback = document.createElement('a');
          aFallback.href = window._activeSrtDownload.blobUrl;
          aFallback.download = window._activeSrtDownload.downloadFileName || 'Subtitles_www.capzone.top.srt';
          document.body.appendChild(aFallback);
          aFallback.click();
          setTimeout(() => { aFallback.remove(); }, 2000);
          return;
        }
        if (typeof showPopup === 'function') {
          showPopup('බාගත කිරීමට උපසිරැසි නොමැත. කරුණාකර පළමුව වීඩියෝවක් සකසන්න.', 'Warning', 'warning');
        } else {
          alert('බාගත කිරීමට උපසිරැසි නොමැත. කරුණාකර පළමුව වීඩියෝවක් සකසන්න.');
        }
        return;
      }

      const baseFileName = (window.currentSrtFile ? window.currentSrtFile.name : 'subtitles').replace(/\.[^/.]+$/, "");
      const downloadFileName = buildCapZoneFileName({
        originalName: `${baseFileName}_${langLabel}`,
        type: 'srt',
        lang: langLabel
      });

      const blob = new Blob([srtContent], { type: 'text/plain;charset=utf-8' });
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.style.display = 'none';
      a.href = blobUrl;
      a.download = downloadFileName;
      a.rel = 'noopener';
      document.body.appendChild(a);
      a.click();
      setTimeout(() => { a.remove(); try { URL.revokeObjectURL(blobUrl); } catch (_) {} }, 30000);
      if (typeof showPopup === 'function') {
        showPopup(`බාගත කිරීම ආරම්භ විය: ${downloadFileName}`, 'බාගත කිරීම සාර්ථකයි', 'success');
      }
    };

    window.selectSubtitleFormat = function(format) {
      const hiddenInput = document.getElementById('srtLanguage');
      if (hiddenInput) hiddenInput.value = format;

      const btnLegacy = document.getElementById('btnFormatLegacy');
      const btnUnicode = document.getElementById('btnFormatUnicode');
      const btnEnglish = document.getElementById('btnFormatEnglish');
      const hintText = document.getElementById('srtLangHintText');
      const badge = document.getElementById('srtLangBadge');

      const activeClasses = 'sub-format-btn py-3 px-2 rounded-2xl text-xs font-black border-2 transition-all text-center flex flex-col items-center justify-center gap-1 bg-gradient-to-br from-blue-600 to-cyan-500 border-blue-600 text-white shadow-md ring-2 ring-blue-500/30 cursor-pointer';
      const inactiveClasses = 'sub-format-btn py-3 px-2 rounded-2xl text-xs font-black border-2 border-slate-200 bg-white text-slate-800 hover:border-blue-400 hover:bg-blue-50/50 transition-all text-center flex flex-col items-center justify-center gap-1 shadow-xs cursor-pointer';

      if (btnLegacy) {
        btnLegacy.className = (format === 'si-legacy') ? activeClasses : inactiveClasses;
        const sub = btnLegacy.querySelector('span:last-child');
        if (sub) sub.className = (format === 'si-legacy') ? 'text-[10px] uppercase tracking-wider font-black text-blue-100' : 'text-[10px] uppercase tracking-wider font-extrabold text-slate-500';
      }
      if (btnUnicode) {
        btnUnicode.className = (format === 'si-unicode') ? activeClasses : inactiveClasses;
        const sub = btnUnicode.querySelector('span:last-child');
        if (sub) sub.className = (format === 'si-unicode') ? 'text-[10px] uppercase tracking-wider font-black text-blue-100' : 'text-[10px] uppercase tracking-wider font-extrabold text-slate-500';
      }
      if (btnEnglish) {
        btnEnglish.className = (format === 'en') ? activeClasses : inactiveClasses;
        const sub = btnEnglish.querySelector('span:last-child');
        if (sub) sub.className = (format === 'en') ? 'text-[10px] uppercase tracking-wider font-black text-blue-100' : 'text-[10px] uppercase tracking-wider font-extrabold text-slate-500';
      }

      if (format === 'si-legacy') {
        if (hintText) hintText.textContent = 'CapCut, Premiere Pro & After Effects (Legacy FM-Abhaya font) සඳහා සැකසේ.';
        if (badge) { badge.textContent = 'FM-Abhaya'; badge.className = 'text-[10px] text-amber-900 font-black bg-amber-100 px-2 py-0.5 rounded-full border border-amber-300'; }
        if (typeof window.setPlayerFont === 'function') window.setPlayerFont('legacy');
      } else if (format === 'si-unicode') {
        if (hintText) hintText.textContent = 'MX Player, VLC, Smart TVs & Movies සඳහා සාමාන්‍ය සිංහල (Unicode) උපසිරැසි සැකසේ.';
        if (badge) { badge.textContent = 'Normal Unicode'; badge.className = 'text-[10px] text-blue-900 font-black bg-blue-100 px-2 py-0.5 rounded-full border border-blue-300'; }
        if (typeof window.setPlayerFont === 'function') window.setPlayerFont('unicode');
      } else if (format === 'en') {
        if (hintText) hintText.textContent = 'ඕනෑම භාෂාවක වීඩියෝවක් English උපසිරැසි වලට ස්වයංක්‍රීයව පරිවර්තනය වේ.';
        if (badge) { badge.textContent = 'English Sub'; badge.className = 'text-[10px] text-indigo-900 font-black bg-indigo-100 px-2 py-0.5 rounded-full border border-indigo-300'; }
        if (typeof window.setPlayerFont === 'function') window.setPlayerFont('english');
      }
    };

    
    // ==========================================
    // 🎬 LIVE VIDEO & SUBTITLE OVERLAY PREVIEW ENGINE
    // ==========================================
    window.parsedSubtitles = [];
    window.currentPreviewFont = 'unicode';

    // When a video is selected, load it immediately into the Live Canvas player
    window.updateSrtFileInfoWithPreview = function(input) {
      if (typeof updateSrtFileInfo === 'function') {
        updateSrtFileInfo(input);
      }
      if (input.files && input.files[0]) {
        const file = input.files[0];
        const videoEl = document.getElementById('srtLivePreviewVideo');
        const placeholder = document.getElementById('srtVideoPlaceholder');
        const overlay = document.getElementById('liveSubtitleOverlay');

        if (videoEl && file.type.startsWith('video')) {
          const videoUrl = URL.createObjectURL(file);
          videoEl.src = videoUrl;
          videoEl.style.display = 'block';
          if (placeholder) placeholder.style.display = 'none';
          
          if (overlay) overlay.style.display = 'block';
          const prevContainer = document.getElementById('srtLivePreviewContainer');
          if (prevContainer) prevContainer.style.display = 'block';

        }
      }
    };

    // 🔤 Interactive Player Font Switcher (FM-Abhaya / Unicode / English)
    window.setPlayerFont = function(fontType) {
      window.currentPreviewFont = fontType;
      const bLegacy = document.getElementById('btnPlayerFontLegacy');
      const bUnicode = document.getElementById('btnPlayerFontUnicode');
      const bEnglish = document.getElementById('btnPlayerFontEnglish');
      const textEl = document.getElementById('liveSubtitleText');

      if (bLegacy && bUnicode && bEnglish) {
        bLegacy.className = (fontType === 'legacy') ? 'px-2.5 py-1 rounded-lg text-[11px] font-black bg-blue-600 text-white transition-all cursor-pointer' : 'px-2.5 py-1 rounded-lg text-[11px] font-bold bg-slate-800 text-slate-300 hover:text-white transition-all cursor-pointer';
        bUnicode.className = (fontType === 'unicode') ? 'px-2.5 py-1 rounded-lg text-[11px] font-black bg-blue-600 text-white transition-all cursor-pointer' : 'px-2.5 py-1 rounded-lg text-[11px] font-bold bg-slate-800 text-slate-300 hover:text-white transition-all cursor-pointer';
        bEnglish.className = (fontType === 'english') ? 'px-2.5 py-1 rounded-lg text-[11px] font-black bg-blue-600 text-white transition-all cursor-pointer' : 'px-2.5 py-1 rounded-lg text-[11px] font-bold bg-slate-800 text-slate-300 hover:text-white transition-all cursor-pointer';
      }

      let contentToParse = '';
      if (fontType === 'legacy') {
        contentToParse = window.lastGeneratedSrtLegacy || '';
        if (!contentToParse && window.lastGeneratedSrtUnicode && typeof window.convertUnicodeToLegacy === 'function') {
          contentToParse = window.convertUnicodeToLegacy(window.lastGeneratedSrtUnicode);
        }
        if (!contentToParse) contentToParse = window.lastGeneratedSrtContent || '';
        if (textEl) { textEl.classList.remove('unicode-font'); textEl.classList.add('legacy-font'); }
      } else if (fontType === 'english') {
        contentToParse = window.lastGeneratedSrtEnglish || '';
        if (!contentToParse && (window.lastGeneratedSrtUnicode || window.lastGeneratedSrtContent) && !window._fetchingEnPreview) {
          window._fetchingEnPreview = true;
          const srcBase = window.lastGeneratedSrtUnicode || window.lastGeneratedSrtContent;
          fetch(`${window.API_BASE_URL || ''}/api/translate-srt`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ srt: srcBase, targetLanguage: 'English' })
          }).then(r => r.json()).then(d => {
            window._fetchingEnPreview = false;
            if (d && d.srt) {
              window.lastGeneratedSrtEnglish = d.srt;
              if (window.currentPreviewFont === 'english') window.setPlayerFont('english');
            }
          }).catch(() => { window._fetchingEnPreview = false; });
        }
        if (!contentToParse) contentToParse = window.lastGeneratedSrtUnicode || window.lastGeneratedSrtContent || '';
        if (textEl) { textEl.classList.remove('legacy-font'); textEl.classList.add('unicode-font'); }
      } else {
        contentToParse = window.lastGeneratedSrtUnicode || window.lastGeneratedSrtContent || '';
        if (textEl) { textEl.classList.remove('legacy-font'); textEl.classList.add('unicode-font'); }
      }

      if (contentToParse) {
        window.parsedSubtitles = window.parseSrtToBlocks(contentToParse);
        if (typeof window.populateInteractiveSubtitleList === 'function') {
          window.populateInteractiveSubtitleList(window.parsedSubtitles);
        }
      }

      // Sync the single download button text and badge to the selected font
      const singleBtnText = document.getElementById('srtSingleDownloadBtnText');
      const readyLangBadge = document.getElementById('srtReadyLangBadge');
      if (fontType === 'legacy') {
        if (singleBtnText) singleBtnText.innerHTML = '📥 Download Legacy (FM-Abhaya) Subtitles (.SRT)';
        if (readyLangBadge) readyLangBadge.textContent = 'Legacy FM-Abhaya';
      } else if (fontType === 'english') {
        if (singleBtnText) singleBtnText.innerHTML = '📥 Download English Subtitles (.SRT)';
        if (readyLangBadge) readyLangBadge.textContent = 'English Subtitles';
      } else {
        if (singleBtnText) singleBtnText.innerHTML = '📥 Download Normal (Unicode) Subtitles (.SRT)';
        if (readyLangBadge) readyLangBadge.textContent = 'Normal Unicode';
      }

      // Re-trigger overlay update for current time
      const videoEl = document.getElementById('srtLivePreviewVideo');
      if (videoEl && typeof window.updateLiveSubtitleOverlay === 'function') {
        window.updateLiveSubtitleOverlay(videoEl.currentTime);
      }
    };
    window.toggleLivePreviewFont = window.setPlayerFont;

    // Parse an SRT text string into structured subtitle blocks
    window.parseSrtToBlocks = function(srtContent) {
      if (!srtContent) return [];
      const blocks = [];
      const rawBlocks = String(srtContent).replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim().split(/\n\s*\n+/);

      for (const block of rawBlocks) {
        const lines = block.trim().split(/\n/);
        if (lines.length >= 2) {
          let timeLine = '';
          let textLines = [];

          for (const l of lines) {
            if (l.includes('-->')) {
              timeLine = l.trim();
            } else if (timeLine && l.trim()) {
              textLines.push(l.trim());
            }
          }

          if (timeLine && textLines.length > 0) {
            const timeMatch = timeLine.match(/(\d{1,2}:\d{2}:\d{2}[,\.]\d{1,3})\s*-->\s*(\d{1,2}:\d{2}:\d{2}[,\.]\d{1,3})/);
            if (timeMatch) {
              const startSec = window.timeStringToSeconds(timeMatch[1]);
              const endSec = window.timeStringToSeconds(timeMatch[2]);
              blocks.push({
                start: startSec,
                end: Math.max(startSec + 0.12, endSec),
                text: textLines.join(' ')
              });
            }
          }
        }
      }
      return blocks;
    };

    window.timeStringToSeconds = function(timeStr) {
      if (!timeStr) return 0;
      const clean = timeStr.replace('.', ',');
      const parts = clean.split(':');
      if (parts.length < 3) return 0;
      const hrs = parseInt(parts[0], 10) || 0;
      const mins = parseInt(parts[1], 10) || 0;
      const secParts = parts[2].split(',');
      const secs = parseInt(secParts[0], 10) || 0;
      const millis = parseInt(secParts[1] || '0', 10) || 0;
      return hrs * 3600 + mins * 60 + secs + millis / 1000;
    };

    // 📥 Import existing SRT into Live Video Player
    window.handleImportSrtFile = function(input) {
      if (!input || !input.files || !input.files[0]) return;
      const file = input.files[0];
      const reader = new FileReader();
      reader.onload = function(e) {
        const text = e.target.result;
        if (!text || !text.includes('-->')) {
          if (typeof showPopup === 'function') showPopup('වලංගු Subtitle (.SRT) ගොනුවක් නොවේ.', 'Invalid File', 'warning');
          return;
        }
        const hasSinhalaUnicode = /[\u0D80-\u0DFF]/.test(text);
        if (hasSinhalaUnicode) {
          window.lastGeneratedSrtUnicode = text;
          window.lastGeneratedSrtLegacy = (typeof window.convertUnicodeToLegacy === 'function') ? window.convertUnicodeToLegacy(text) : text;
          window.lastGeneratedSrtContent = text;
          window.currentPreviewFont = 'unicode';
        } else {
          const looksLegacyFm = /[a-zA-Z]*[fkhdls]/.test(text) && !/[aeiou]{3}/i.test(text);
          window.lastGeneratedSrtContent = text;
          window.lastGeneratedSrtUnicode = (looksLegacyFm && typeof window.convertLegacyToUnicode === 'function') ? window.convertLegacyToUnicode(text) : text;
          window.lastGeneratedSrtLegacy = text;
          window.currentPreviewFont = 'unicode';
        }
        if (typeof window.setPlayerFont === 'function') {
          window.setPlayerFont(hasSinhalaUnicode ? 'unicode' : 'english');
        } else {
          window.parsedSubtitles = window.parseSrtToBlocks(text);
          if (typeof window.populateInteractiveSubtitleList === 'function') {
            window.populateInteractiveSubtitleList(window.parsedSubtitles);
          }
        }
        const overlay = document.getElementById('liveSubtitleOverlay');
        if (overlay) overlay.style.display = 'block';
        const prevContainer = document.getElementById('srtLivePreviewContainer');
        if (prevContainer) prevContainer.style.display = 'block';
        const singleDlBox = document.getElementById('srtSingleDownloadContainer');
        if (singleDlBox) {
          singleDlBox.style.display = 'block';
          try { singleDlBox.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (e) {}
        }
        const srtBtnDone = document.getElementById('srtSubmitBtn');
        if (srtBtnDone) srtBtnDone.disabled = false;
        const videoEl = document.getElementById('srtLivePreviewVideo');
        if (videoEl && videoEl.src) {
          videoEl.play().catch(()=>{});
        }
        if (typeof showPopup === 'function') showPopup('උපසිරැසි ගොනුව සාර්ථකව Video Player එකට Load විය!', 'Captions Loaded', 'success');
      };
      reader.readAsText(file);
    };

    // Real-time timeupdate + 60fps rAF listener: Overlays subtitle synchronously onto video
    window._lastLiveBlockIdx = -2;
    window._liveSubRafId = null;
    window.startLiveSubtitleTicker = function() {
      if (window._liveSubRafId) return;
      function tick() {
        const v = document.getElementById('srtLivePreviewVideo');
        if (!v || v.paused || v.ended) {
          window._liveSubRafId = null;
          return;
        }
        window.updateLiveSubtitleOverlay(v.currentTime);
        window._liveSubRafId = requestAnimationFrame(tick);
      }
      window._liveSubRafId = requestAnimationFrame(tick);
    };
    window.updateLiveSubtitleOverlay = function(currentTime) {
      const textEl = document.getElementById('liveSubtitleText');
      const timerEl = document.getElementById('liveSubtitleTimer');
      const overlay = document.getElementById('liveSubtitleOverlay');
      const videoEl = document.getElementById('srtLivePreviewVideo');

      const ct = Number(currentTime) || 0;
      if (timerEl) {
        const m = Math.floor(ct / 60);
        const s = Math.floor(ct % 60);
        timerEl.textContent = (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
      }

      if (!window.parsedSubtitles || window.parsedSubtitles.length === 0) {
        if (textEl) { textEl.textContent = ''; textEl.style.opacity = '0'; }
        return;
      }

      let activeIdx = window.parsedSubtitles.findIndex(b => ct >= (b.start - 0.03) && ct <= (b.end + 0.04));
      // If paused at very beginning before first speech starts, keep block 0 visible on preview frame
      if (activeIdx === -1 && videoEl && videoEl.paused && ct < 0.15 && window.parsedSubtitles[0].start < 4.5) {
        activeIdx = 0;
      }
      const active = activeIdx !== -1 ? window.parsedSubtitles[activeIdx] : null;

      if (active) {
        if (overlay) overlay.style.display = 'block';
        if (textEl) {
          textEl.textContent = active.text;
          textEl.style.opacity = '1';
        }
      } else if (textEl) {
        textEl.style.opacity = '0';
      }

      if (window._lastLiveBlockIdx !== activeIdx) {
        window._lastLiveBlockIdx = activeIdx;
        const rows = document.querySelectorAll('#interactiveSubtitleList [data-sub-idx]');
        rows.forEach(r => {
          const idx = parseInt(r.getAttribute('data-sub-idx'), 10);
          if (idx === activeIdx) {
            r.classList.add('bg-blue-500/25', 'border-blue-400/60');
            r.classList.remove('bg-white/5', 'border-white/5');
          } else {
            r.classList.remove('bg-blue-500/25', 'border-blue-400/60');
            r.classList.add('bg-white/5', 'border-white/5');
          }
        });
      }
    };

    // Populate Interactive Subtitle List (uses textContent so FM-Abhaya < > & glyphs never break!)
    window.populateInteractiveSubtitleList = function(blocks) {
      const listContainer = document.getElementById('interactiveSubtitleList');
      const blocksPanel = document.getElementById('srtBlocksPanel');
      const blockCountEl = document.getElementById('liveSubtitleBlockCount');
      if (blockCountEl) blockCountEl.textContent = ((blocks && blocks.length) || 0) + ' Blocks';
      if (!listContainer) return;

      listContainer.innerHTML = '';
      if (!blocks || blocks.length === 0) {
        if (blocksPanel) blocksPanel.style.display = 'none';
        listContainer.innerHTML = '<p class="text-slate-500 text-center py-2">No subtitles loaded yet.</p>';
        return;
      }

      if (blocksPanel) blocksPanel.style.display = 'block';
      const activeFont = window.currentPreviewFont || 'legacy';
      const fontCls = activeFont === 'legacy'
        ? 'legacy-font text-[15px] text-amber-200 tracking-wide'
        : (activeFont === 'english' ? 'text-slate-100 font-semibold' : 'unicode-font text-slate-100 font-bold');

      const frag = document.createDocumentFragment();
      blocks.forEach((b, idx) => {
        const row = document.createElement('div');
        row.setAttribute('data-sub-idx', String(idx));
        row.className = 'flex items-center justify-between gap-2 p-2 rounded-xl bg-white/5 hover:bg-blue-600/20 border border-white/5 cursor-pointer transition-colors';

        const timeSpan = document.createElement('span');
        timeSpan.className = 'font-mono text-sky-400 font-bold text-[10px] shrink-0';
        timeSpan.textContent = '[' + window.formatTimeSec(b.start) + ' - ' + window.formatTimeSec(b.end) + ']';

        const txtSpan = document.createElement('span');
        txtSpan.className = 'truncate flex-1 ' + fontCls;
        txtSpan.textContent = b.text;

        row.appendChild(timeSpan);
        row.appendChild(txtSpan);
        row.onclick = function() {
          const videoEl = document.getElementById('srtLivePreviewVideo');
          if (videoEl) {
            videoEl.currentTime = b.start;
            videoEl.play().catch(()=>{});
          }
        };
        frag.appendChild(row);
      });
      listContainer.appendChild(frag);
    };

    // Hook into Subtitle Generation Completion to activate Live Canvas
    window.onSubtitlesGeneratedSuccess = function(data) {
      if (!data) return;
      const srtText = data.srt || window.lastGeneratedSrtContent || '';
      const legacyText = data.srtLegacy || window.lastGeneratedSrtLegacy || '';
      const unicodeText = data.srtUnicode || window.lastGeneratedSrtUnicode || '';

      const contentToParse = (window.currentPreviewFont === 'legacy' && legacyText) ? legacyText : (unicodeText || srtText);
      window.parsedSubtitles = window.parseSrtToBlocks(contentToParse);
      window._lastLiveBlockIdx = -2;
      window.populateInteractiveSubtitleList(window.parsedSubtitles);

      // Show video player container & subtitle overlay cleanly
      const prevContainer = document.getElementById('srtLivePreviewContainer');
      if (prevContainer) prevContainer.style.display = 'block';
      const overlay = document.getElementById('liveSubtitleOverlay');
      if (overlay) overlay.style.display = 'block';

      const videoEl = document.getElementById('srtLivePreviewVideo');
      if (videoEl) {
        if (!videoEl.dataset.czTickerBound) {
          videoEl.dataset.czTickerBound = '1';
          videoEl.addEventListener('play', () => window.startLiveSubtitleTicker());
        }
        window.updateLiveSubtitleOverlay(videoEl.currentTime || 0);
        if (videoEl.src) {
          videoEl.play().then(() => window.startLiveSubtitleTicker()).catch(() => {
            window.updateLiveSubtitleOverlay(videoEl.currentTime || 0);
          });
        }
      }
    };

    window.downloadSrtFormat = async function (format) {
      try {
        let content = '';
        let extSuffix = '';

        if (format === 'legacy') {
          content = window.lastGeneratedSrtLegacy || '';
          if (!content && window.lastGeneratedSrtUnicode && typeof window.convertUnicodeToLegacy === 'function') {
            content = window.convertUnicodeToLegacy(window.lastGeneratedSrtUnicode);
          }
          if (!content) content = window.lastGeneratedSrtContent || '';
          extSuffix = '_FM_Abhaya_www.capzone.top';
        } else if (format === 'english') {
          content = window.lastGeneratedSrtEnglish || '';
          if (!content && (window.lastGeneratedSrtUnicode || window.lastGeneratedSrtContent)) {
            // Translate to English on demand via /api/translate-srt
            const baseSrt = window.lastGeneratedSrtUnicode || window.lastGeneratedSrtContent;
            if (typeof showPopup === 'function') showPopup('English Subtitles පරිවර්තනය වෙමින් පවතී...', 'Please Wait', 'info');
            try {
              const res = await fetch((window.API_BASE_URL || '') + '/api/translate-srt', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'x-user-email': (window.currentUserEmail || localStorage.getItem('capzone_user_email') || '') },
                body: JSON.stringify({ srt: baseSrt, targetLanguage: 'English' })
              });
              const transData = await res.json();
              if (transData && transData.success && transData.srt) {
                content = transData.srt;
                window.lastGeneratedSrtEnglish = content;
              }
            } catch (err) {
              console.warn('English translation error:', err);
            }
          }
          if (!content) content = window.lastGeneratedSrtContent || '';
          extSuffix = '_English_www.capzone.top';
        } else {
          content = window.lastGeneratedSrtUnicode || window.lastGeneratedSrtContent || '';
          extSuffix = '_Unicode_www.capzone.top';
        }

        if (!content || !content.trim()) {
          if (window._activeSrtDownload && window._activeSrtDownload.blobUrl) {
            const dlAnchor = document.createElement('a');
            dlAnchor.style.display = 'none';
            dlAnchor.href = window._activeSrtDownload.blobUrl;
            dlAnchor.download = window._activeSrtDownload.downloadFileName || `Subtitles${extSuffix}.srt`;
            document.body.appendChild(dlAnchor);
            dlAnchor.click();
            setTimeout(() => { dlAnchor.remove(); }, 500);
            return;
          }
          if (typeof showPopup === 'function') {
            showPopup('උපසිරැසි දත්ත හමු නොවීය. කරුණාකර නැවත උත්සාහ කරන්න.', 'Notice', 'warning');
          } else {
            alert('No subtitle content available to download.');
          }
          return;
        }

        // Determine safe filename ending with www.capzone.top
        let baseName = 'Subtitles';
        if (window.currentSrtFile && window.currentSrtFile.name) {
          baseName = window.currentSrtFile.name.replace(/\.[^/.]+$/, '');
        } else if (window._activeSrtDownload && window._activeSrtDownload.downloadFileName) {
          baseName = window._activeSrtDownload.downloadFileName.replace(/\.[^/.]+$/, '').replace(/(?:_(?:FM_Abhaya|Unicode_CapCut|CapZone|www\.capzone\.top|capzone\.top|Sinhala|English|www))+$/gi, '');
        }
        baseName = baseName.replace(/[^a-zA-Z0-9_\u0D80-\u0DFF-]/g, '_').replace(/_+$/, '') || 'Subtitles';
        const filename = `${baseName}${extSuffix}.srt`;

        // Direct Browser Blob Download Trigger
        const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
        const blobUrl = URL.createObjectURL(blob);
        const downloadAnchor = document.createElement('a');
        if (downloadAnchor) downloadAnchor.style.display = 'none';
        downloadAnchor.href = blobUrl;
        downloadAnchor.download = filename;
        document.body.appendChild(downloadAnchor);
        downloadAnchor.click();

        setTimeout(() => {
          downloadAnchor.remove();
          try { URL.revokeObjectURL(blobUrl); } catch (e) {}
        }, 1500);

        if (typeof showPopup === 'function') {
          showPopup(`බාගත කිරීම ආරම්භ විය: ${filename}`, 'බාගත කිරීම සාර්ථකයි', 'success');
        }
      } catch (err) {
        console.error('Download error:', err);
        if (typeof showPopup === 'function') {
          showPopup('බාගත කිරීමේදී දෝෂයක් ඇති විය: ' + err.message, 'Error', 'error');
        }
      }
    };

    // ==========================================
    // 🎙️ SRT Sinhala Audio Advisory Modal Controller
    // ==========================================
    function showSrtAudioNotice() {
      const modal = document.getElementById('srtAudioNoticeModal');
      const backdrop = document.getElementById('srtAudioNoticeBackdrop');
      const content = document.getElementById('srtAudioNoticeContent');
      if (!modal || !backdrop || !content) return;

      modal.classList.remove('hidden');
      modal.classList.add('flex');
      if (window.lucide) window.lucide.createIcons();

      requestAnimationFrame(() => {
        backdrop.classList.remove('opacity-0');
        backdrop.classList.add('opacity-100');
        content.classList.remove('scale-95', 'opacity-0');
        content.classList.add('scale-100', 'opacity-100');
      });
    }

    function dismissSrtAudioNotice() {
      const modal = document.getElementById('srtAudioNoticeModal');
      const backdrop = document.getElementById('srtAudioNoticeBackdrop');
      const content = document.getElementById('srtAudioNoticeContent');
      if (!modal || !backdrop || !content) return;

      backdrop.classList.remove('opacity-100');
      backdrop.classList.add('opacity-0');
      content.classList.remove('scale-100', 'opacity-100');
      content.classList.add('scale-95', 'opacity-0');

      setTimeout(() => {
        modal.classList.remove('flex');
        modal.classList.add('hidden');
      }, 250);
    }

    document.addEventListener("DOMContentLoaded", () => {
      try { if (typeof lucide !== 'undefined') lucide.createIcons(); } catch (e) { }

      // Prevent accidental browser navigation when dropping files anywhere on the page
      ['dragover', 'drop'].forEach(evtName => {
        window.addEventListener(evtName, (e) => {
          if (e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files')) {
            e.preventDefault();
          }
        }, false);
      });

      // Unified Drag & Drop helper for Caption, Translate, and BG Remover dropzones
      function bindDropzone(dropzoneId, inputId, getHandler, highlightClasses) {
        const dz = document.getElementById(dropzoneId);
        if (!dz) return;
        ['dragenter', 'dragover'].forEach(evtName => {
          dz.addEventListener(evtName, (e) => {
            e.preventDefault();
            e.stopPropagation();
            dz.classList.add(...highlightClasses);
          }, false);
        });
        ['dragleave', 'drop'].forEach(evtName => {
          dz.addEventListener(evtName, (e) => {
            e.preventDefault();
            e.stopPropagation();
            dz.classList.remove(...highlightClasses);
          }, false);
        });
        dz.addEventListener('drop', (e) => {
          const droppedFiles = e.dataTransfer && e.dataTransfer.files;
          if (!droppedFiles || !droppedFiles[0]) return;
          const input = document.getElementById(inputId);
          if (input) {
            try { input.files = droppedFiles; } catch (assignErr) {}
          }
          const fn = getHandler();
          if (typeof fn === 'function') {
            fn({ files: droppedFiles });
          }
        }, false);
      }

      bindDropzone('srtDropzone', 'srtFileInput', () => window.updateSrtFileInfo || updateSrtFileInfo, ['border-purple-500', 'bg-purple-100/70']);
      bindDropzone('srtTranslateDropzone', 'srtTranslateFileInput', () => window.updateSrtTranslateFileInfo, ['border-indigo-500', 'bg-indigo-100/70']);
      bindDropzone('bgDropzone', 'bgFileInput', () => window.handleBgFileSelect, ['border-emerald-500', 'bg-emerald-100/70']);
    });

    window.pendingToolModal = null;

    function openModal(modalId, event) {
      if (event) {
        if (event.preventDefault) event.preventDefault();
        if (event.stopPropagation) event.stopPropagation();
      }
      if (typeof window.openModal === 'function') {
        window.openModal(modalId, event);
      } else {
        const modal = document.getElementById(modalId);
        if (modal) {
          modal.style.display = 'flex';
          modal.classList.remove('hidden');
          document.body.classList.add('overflow-hidden');
        }
      }
    }

    function closeModal(modalId, event) {
      if (event) {
        if (event.preventDefault) event.preventDefault();
        if (event.stopPropagation) event.stopPropagation();
      }
      if (typeof window.closeModal === 'function') {
        window.closeModal(modalId, event);
      } else {
        const modal = document.getElementById(modalId);
        if (modal) {
          modal.style.display = 'none';
          modal.classList.add('hidden');
          document.body.classList.remove('overflow-hidden');
        }
      }
    }

    window.openToolWithIntercept = function (modalId, event) {
      if (event) {
        if (event.preventDefault) event.preventDefault();
        if (event.stopPropagation) event.stopPropagation();
      }
      openModal(modalId, event);
    };

    function checkApiConfiguration() {}
    function showApiModal() {}
    function selectApiOption() {}
    function backToOptions() {}
    function cancelApiModal() {}
    function saveApiKey() {}
    function closeApiModal() {}

    window.openModal = function (modalId, event) {
      if (event) {
        if (event.preventDefault) event.preventDefault();
        if (event.stopPropagation) event.stopPropagation();
      }
      const viewMap = {
        srtModal: 'view-captions',
        youtubeModal: 'view-youtube',
        fbModal: 'view-facebook',
        tiktokModal: 'view-tiktok',
        srtTranslateModal: 'view-translate',
        converterModal: 'view-converter-studio',
        bgRemoverModal: 'view-bg-remover',
        profileModal: 'view-profile'
      };
      if (viewMap[modalId] && typeof window.switchView === 'function') {
        window.switchView(viewMap[modalId]);
        if (modalId === 'profileModal' && typeof window.fetchUserProfile === 'function') {
          window.fetchUserProfile();
        }
        return;
      }
      const modal = document.getElementById(modalId);
      if (modal) {
        modal.style.display = 'flex';
        modal.classList.remove('hidden');
        document.body.classList.add('overflow-hidden');
        if (modalId === 'profileModal' || modalId === 'subscriptionModal' || modalId === 'srtModal') {
          if (typeof window.fetchUserProfile === 'function') window.fetchUserProfile();
        }
        if (typeof updateSrtLangInfo === 'function' && modalId === 'srtModal') updateSrtLangInfo();
        if (window.lucide) lucide.createIcons();
      }
    };

    window.closeModal = function (modalId, event) {
      if (event) {
        event.preventDefault();
        if (event.stopPropagation) event.stopPropagation();
      }
      const modal = document.getElementById(modalId);
      if (modal) {
        modal.style.display = 'none';
        modal.classList.add('hidden');
        document.body.classList.remove('overflow-hidden');
        // Auto-reset forms and specific UI states on close
        const forms = modal.querySelectorAll('form');
        forms.forEach(f => {
          f.reset();
          f.style.display = 'block';
        });
        const fileLabels = modal.querySelectorAll('p[id$="FileName"]');
        fileLabels.forEach(l => {
          if (l.id === 'srtFileName') l.textContent = 'Click to Browse Media';
          if (l.id === 'enhanceFileName') l.textContent = 'Click to Upload Image';
          if (l.id === 'dubFileName') l.textContent = 'Click to Browse Video';
        });
        const progressCards = modal.querySelectorAll('[id$="ProgressCard"]');
        progressCards.forEach(c => c.style.display = 'none');
        const cancelBtn = modal.querySelector('#srtCancelBtn');
        if (cancelBtn) cancelBtn.style.display = 'inline-block';
        const cardDlBtn = modal.querySelector('#srtDirectDownloadCardBtn');
        if (cardDlBtn) cardDlBtn.style.display = 'none';
        const resultAreas = modal.querySelectorAll('[id$="ResultArea"]');
        resultAreas.forEach(c => c.style.display = 'none');
        // Re-enable submit buttons just in case
        const buttons = modal.querySelectorAll('button[type="submit"], #srtSubmitBtn');
        buttons.forEach(b => b.disabled = false);
      }
    };
    window.showDeveloperWarning = function (msg) {
      // Do not display raw technical errors to the user; provide clean message and direct WhatsApp support
      const displayMessage = 'උපසිරැසි ජනනය කිරීමේදී දෝෂයක් ඇති විය. කරුණාකර සහය සඳහා පහත WhatsApp බොත්තම ඔබා Admin සම්බන්ධ කරගන්න.';
      showPopup(displayMessage, 'දැනුම්දීමයි / Notice', 'warning');
      const modal = document.getElementById('developerWarningModal');
      const textEl = document.getElementById('developerWarningMessage');
      const waBtn = document.getElementById('developerWarningWhatsappBtn');
      if (modal) {
        if (textEl) textEl.innerText = displayMessage;
        if (waBtn) {
          const userEmail = window.currentUserEmail || localStorage.getItem('capzone_user_email') || 'Creator';
          const waText = encodeURIComponent(`Hello Admin, මට CapZone එකේ උපසිරැසි ජනනය කිරීමේදී ගැටලුවක් ඇති විය.\n\n👤 User: ${userEmail}\nකරුණාකර සහය වන්න.`);
          waBtn.href = `https://wa.me/94722926276?text=${waText}`;
        }
        modal.style.display = 'flex';
        try { if (typeof lucide !== 'undefined') lucide.createIcons(); } catch (e) { }
      }
    };

    function showPopup(message, title = 'Notice', type = 'success') {
      const toast = document.getElementById('toastNotification');
      const msg = document.getElementById('toastMessage');
      const iconContainer = document.getElementById('toastIconContainer');
      if (!toast || !msg) return;

      let displayMsg = message || 'Notice';
      const lower = String(displayMsg).toLowerCase();

      // Normalize errors without exposing raw code stacktraces or numbers
      if (type === 'error' || lower.includes('error') || lower.includes('fail') || lower.includes('exception') || lower.includes('weda na')) {
        type = 'warning';
        // Only sanitize if it is a raw programmer error or stack trace
        if (lower.includes('referenceerror') || lower.includes('typeerror') || lower.includes('syntaxerror') || lower.includes('yt-dlp command') || lower.includes('empty stdout') || lower.includes('internal server error')) {
          displayMsg = 'තාක්ෂණික ගැටලුවක් ඇති විය. කරුණාකර නැවත උත්සාහ කරන්න.';
        }
      }

      if (type === 'error') {
        msg.innerHTML = `<span class="text-red-400 text-xs font-semibold">${displayMsg}</span>`;
        if (iconContainer) iconContainer.innerHTML = '<i data-lucide="alert-triangle" class="w-5 h-5 text-red-500"></i>';
      } else if (type === 'warning') {
        msg.innerHTML = `<span class="text-amber-300 text-xs font-semibold">${displayMsg}</span>`;
        if (iconContainer) iconContainer.innerHTML = '<i data-lucide="alert-circle" class="w-5 h-5 text-amber-400"></i>';
      } else if (type === 'info') {
        msg.innerHTML = `<span class="text-cyan-300 text-xs font-semibold">${displayMsg}</span>`;
        if (iconContainer) iconContainer.innerHTML = '<i data-lucide="info" class="w-5 h-5 text-cyan-400"></i>';
      } else {
        msg.innerHTML = `<span class="text-emerald-300 text-xs font-semibold">${displayMsg}</span>`;
        if (iconContainer) iconContainer.innerHTML = '<i data-lucide="check-circle-2" class="w-5 h-5 text-emerald-400"></i>';
      }

      try { if (typeof lucide !== 'undefined') lucide.createIcons(); } catch (e) { }

      toast.classList.remove('opacity-0', 'pointer-events-none', '-translate-y-10', 'sm:translate-y-10', 'scale-95');
      toast.classList.add('opacity-100', 'translate-y-0', 'scale-100');
      if (window._popupTimeout) clearTimeout(window._popupTimeout);
      window._popupTimeout = setTimeout(() => {
        toast.classList.remove('opacity-100', 'translate-y-0', 'scale-100');
        toast.classList.add('opacity-0', 'pointer-events-none', '-translate-y-10', 'sm:translate-y-10', 'scale-95');
      }, 5000);
    }
    window.showPopup = showPopup;

    // --- Handlers & Progress Tracker ---
    window.getApiBaseUrl = function () { return window.API_BASE_URL || ''; };

    function updateSrtStepUI(activeStep, options = {}) {
      const pct = options.percent !== undefined ? Math.min(100, Math.max(0, options.percent)) : (activeStep === 1 ? 0 : activeStep === 2 ? 35 : activeStep === 3 ? 65 : activeStep === 4 ? 90 : 100);

      const bar = document.getElementById('srtProgressBar');
      if (bar) bar.style.width = pct + '%';

      const pctEl = document.getElementById('srtProgressPct');
      if (pctEl) {
        pctEl.innerText = activeStep >= 5 ? '100% Completed' : (pct + '%');
      }

      // Sync In-Player Video Scanner
      const scPct = document.getElementById('srtScannerPct');
      if (scPct) scPct.innerText = `${pct}%`;
      const scTitle = document.getElementById('srtScannerTitle');
      if (scTitle) scTitle.innerText = activeStep >= 5 ? 'Subtitles Ready! 🎉' : 'Subtitles හදන ගමන් ඉන්නේ... ⚡';
      const scSub = document.getElementById('srtScannerSubtitle');
      if (scSub && options.statusMsg) {
        scSub.innerText = options.statusMsg;
        window._lastSrtSseMsgAt = Date.now();
      }

      const titleEl = document.getElementById('srtProgressTitle');
      const subtitleEl = document.getElementById('srtProgressSubtitle');
      if (activeStep >= 5) {
        if (titleEl) titleEl.innerHTML = 'හරි! ඔක්කොම ලස්සනට ready! 🎉';
        if (subtitleEl) subtitleEl.innerText = 'Subtitles සාර්ථකව සකසා අවසන්! දැන් Preview බලලා Download කරන්න.';
      } else {
        if (titleEl && (titleEl.innerHTML.includes('All done') || titleEl.innerHTML.includes('ready'))) titleEl.innerHTML = 'ඔයාගේ Subtitles හදන ගමන් ඉන්නේ... ⚡';
        if (options.statusMsg) {
          if (subtitleEl) subtitleEl.innerText = options.statusMsg;
        } else if (subtitleEl && subtitleEl.innerText.includes('සාර්ථකව')) {
          subtitleEl.innerText = 'Freeze වෙලා නෑ හොඳේ! මම Audio එක අහලා හදන ගමන් ඉන්නේ...';
        }
      }

      const checkIcon = `<span class="step-icon flex items-center justify-center w-5 h-5 shrink-0"><svg class="w-4 h-4 text-emerald-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg></span>`;
      const spinIcon = `<span class="step-icon flex items-center justify-center w-5 h-5 shrink-0"><svg class="w-4 h-4 text-purple-400 animate-spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83"/></svg></span>`;
      const pendingIcon = `<span class="step-icon flex items-center justify-center w-5 h-5 shrink-0"><div class="w-4 h-4 rounded-full border border-zinc-600"></div></span>`;

      // Step 1: Separating audio
      const s1 = document.getElementById('stepSeparatingAudio');
      if (s1) {
        if (activeStep > 1) {
          s1.className = 'flex items-center gap-3 text-xs sm:text-sm text-emerald-400 font-medium transition-all';
          s1.innerHTML = `${checkIcon}<span class="step-label">Separating audio</span>`;
        } else if (activeStep === 1) {
          s1.className = 'flex items-center gap-3 text-xs sm:text-sm font-semibold text-white transition-all';
          s1.innerHTML = `${spinIcon}<span class="step-label">Separating audio</span>`;
        } else {
          s1.className = 'flex items-center gap-3 text-xs sm:text-sm text-zinc-500 font-normal transition-all';
          s1.innerHTML = `${pendingIcon}<span class="step-label">Separating audio</span>`;
        }
      }

      // Step 2: Audio scan
      const s2 = document.getElementById('stepUploadingAudio');
      if (s2) {
        if (activeStep > 2) {
          s2.className = 'flex items-center gap-3 text-xs sm:text-sm text-emerald-400 font-medium transition-all';
          s2.innerHTML = `${checkIcon}<span class="step-label">හඬ පරීක්ෂාව (Audio Scan)</span>`;
        } else if (activeStep === 2) {
          s2.className = 'flex items-center gap-3 text-xs sm:text-sm font-semibold text-white transition-all';
          s2.innerHTML = `${spinIcon}<span class="step-label">හඬ පරීක්ෂාව (Audio Scan)</span>`;
        } else {
          s2.className = 'flex items-center gap-3 text-xs sm:text-sm text-zinc-500 font-normal transition-all';
          s2.innerHTML = `${pendingIcon}<span class="step-label">හඬ පරීක්ෂාව (Audio Scan)</span>`;
        }
      }

      // Step 3: Speech Recognition & Sinhala Correction
      const s3 = document.getElementById('stepGeneratingCaptions');
      const partText = options.partsText || (options.part !== undefined ? `${options.part} of ${options.totalParts || 4} parts done` : (activeStep >= 4 ? '4 of 4 parts done' : '0 of 4 parts done'));
      if (s3) {
        if (activeStep > 3) {
          s3.innerHTML = `
            <div class="flex items-center gap-3 text-xs sm:text-sm text-emerald-400 font-medium">
              ${checkIcon}<span class="step-label">දෙබස් හඳුනාගැනීම &amp; සැකසීම</span>
            </div>
            <div id="srtPartsCount" class="text-xs text-purple-300/70 ml-8 mt-1 font-normal">${partText}</div>
          `;
        } else if (activeStep === 3) {
          s3.innerHTML = `
            <div class="flex items-center gap-3 text-xs sm:text-sm font-semibold text-white">
              ${spinIcon}<span class="step-label">දෙබස් හඳුනාගැනීම &amp; සැකසීම</span>
            </div>
            <div id="srtPartsCount" class="text-xs text-purple-300/70 ml-8 mt-1 font-normal">${partText}</div>
          `;
        } else {
          s3.innerHTML = `
            <div class="flex items-center gap-3 text-xs sm:text-sm text-zinc-500 font-normal">
              ${pendingIcon}<span class="step-label">දෙබස් හඳුනාගැනීම &amp; සැකසීම</span>
            </div>
            <div id="srtPartsCount" class="text-xs text-zinc-400 ml-8 mt-1 font-normal">${partText}</div>
          `;
        }
      }

      // Step 4: Smart Time Sync
      const s4 = document.getElementById('stepAligningTiming');
      if (s4) {
        if (activeStep > 4) {
          s4.className = 'flex items-center gap-3 text-xs sm:text-sm text-emerald-400 font-medium transition-all';
          s4.innerHTML = `${checkIcon}<span class="step-label">Smart Time Sync</span>`;
        } else if (activeStep === 4) {
          s4.className = 'flex items-center gap-3 text-xs sm:text-sm font-semibold text-white transition-all';
          s4.innerHTML = `${spinIcon}<span class="step-label">Smart Time Sync</span>`;
        } else {
          s4.className = 'flex items-center gap-3 text-xs sm:text-sm text-zinc-500 font-normal transition-all';
          s4.innerHTML = `${pendingIcon}<span class="step-label">Smart Time Sync</span>`;
        }
      }

      // Step 5: Subtitles Ready
      const s5 = document.getElementById('stepAllDone');
      if (s5) {
        if (activeStep >= 5) {
          s5.className = 'flex items-center gap-3 text-xs sm:text-sm text-emerald-300 font-bold transition-all';
          s5.innerHTML = `${checkIcon}<span class="step-label text-white">Subtitles Ready</span>`;
        } else {
          s5.className = 'flex items-center gap-3 text-xs sm:text-sm text-zinc-500 font-normal transition-all';
          s5.innerHTML = `${pendingIcon}<span class="step-label">Subtitles Ready</span>`;
        }
      }

      // Buttons toggle on completion
      const cancelBtn = document.getElementById('srtCancelBtn');
      const cardDlBtn = document.getElementById('srtDirectDownloadCardBtn');
      if (activeStep >= 5) {
        if (cancelBtn) cancelBtn.style.display = 'none';
        if (cardDlBtn) if (cardDlBtn) cardDlBtn.style.display = 'inline-flex';
      }
    }
    window.updateSrtStepUI = updateSrtStepUI;

    window.currentSrtAbortController = null;
    window.currentSrtEventSource = null;
    window.currentSrtXhr = null;
    window.currentSrtPollInterval = null;
    window.currentSrtSmoothTimer = null;
    window._isSrtCancelled = false;
    window._currentSrtPercent = 0;

    window.stopSrtFunTicker = function () {
      if (window._srtFunTimer) { clearInterval(window._srtFunTimer); window._srtFunTimer = null; }
    };
    window.startSrtFunTicker = function () {
      window.stopSrtFunTicker();
      const startTs = Date.now();
      window._lastSrtSseMsgAt = 0;
      const funMsgs = [
        'Freeze වෙලා නෑ හොඳේ! මම Audio එක හොඳට අහලා වචන ගලපන ගමන් ඉන්නේ... 🎧',
        'හදන ගමන් ඉන්නේ, තත්පර කිහිපයකින් ලස්සනට ready වෙයි! Chill එකේ ඉන්න 😎',
        'Smart Studio එකෙන් Music අයින් කරලා දෙබස් විතරක් පැහැදිලිව ගන්න ගමන්... ⚡',
        'වැරදි සිංහල අකුරු, පිල්ලම් හරියටම හදලා සකසන ගමන් ඉන්නේ... ✍️',
        'Freeze වෙලා නෑ! හිතලා වචන දාන්නේ නැතුව audio එකටම ගැළපෙන්න හදනවා... 🎬',
        'Time ටික millisecond එකටම sync කරන ගමන් ඉන්නේ... ⏱️'
      ];
      let fIdx = 0;
      window._srtFunTimer = setInterval(() => {
        if (window._isSrtCancelled) { window.stopSrtFunTicker(); return; }
        if (Date.now() - (window._lastSrtSseMsgAt || 0) < 3800) return;
        const sec = Math.floor((Date.now() - startTs) / 1000);
        const mm = Math.floor(sec / 60), ss = sec % 60;
        const tTag = (mm > 0 ? `${mm}m ` : '') + `${ss}s`;
        const msg = `${funMsgs[fIdx % funMsgs.length]} (${tTag})`;
        fIdx++;
        const subEl = document.getElementById('srtProgressSubtitle');
        const scSubEl = document.getElementById('srtScannerSubtitle');
        if (subEl) subEl.innerText = msg;
        if (scSubEl) scSubEl.innerText = msg;
      }, 4200);
    };

    function cancelSrtGeneration() {
      window._isSrtCancelled = true;
      window.stopSrtFunTicker();

      if (window.currentSrtChunkXhrs && Array.isArray(window.currentSrtChunkXhrs)) {
        window.currentSrtChunkXhrs.forEach(cx => { try { cx.abort(); } catch (e) {} });
        window.currentSrtChunkXhrs = [];
      }
      if (window.currentSrtXhr) {
        try { window.currentSrtXhr.abort(); } catch (e) { }
        window.currentSrtXhr = null;
      }
      if (window.currentSrtAbortController) {
        try { window.currentSrtAbortController.abort(); } catch (e) { }
        window.currentSrtAbortController = null;
      }
      if (window.currentSrtEventSource) {
        try { window.currentSrtEventSource.close(); } catch (e) { }
        window.currentSrtEventSource = null;
      }
      if (window.currentSrtPollInterval) {
        clearInterval(window.currentSrtPollInterval);
        window.currentSrtPollInterval = null;
      }
      if (window.currentSrtSmoothTimer) {
        clearInterval(window.currentSrtSmoothTimer);
        window.currentSrtSmoothTimer = null;
      }

      const progressCard = document.getElementById('srtProgressCard');
      if (progressCard) progressCard.style.display = 'none';
      const cancelBtn = document.getElementById('srtCancelBtn');
      if (cancelBtn) cancelBtn.style.display = 'inline-block';
      const cardDlBtn = document.getElementById('srtDirectDownloadCardBtn');
      if (cardDlBtn) cardDlBtn.style.display = 'none';
      const srtForm = document.getElementById('srtForm');
      if (srtForm) srtForm.style.display = 'block';
      const submitBtn = document.getElementById('srtSubmitBtn');
      if (submitBtn) submitBtn.disabled = false;
      const modalBox = document.getElementById('srtForm')?.closest('.glass-card');
      if (modalBox) modalBox.classList.remove('kaveez-glowing-aura');

      const bar = document.getElementById('srtProgressBar');
      if (bar) bar.style.width = '0%';
      const pctEl = document.getElementById('srtProgressPct');
      if (pctEl) pctEl.innerText = '0%';

      if (typeof showPopup === 'function') {
        showPopup('උපසිරැසි සැකසීම සාර්ථකව අවලංගු කරන ලදී (Generation cancelled).', 'Cancelled', 'info');
      }
    }
    window.cancelSrtGeneration = cancelSrtGeneration;

    function getFriendlyMediaError(type, rawError = '') {
      const lower = String(rawError || '').toLowerCase();
      const platformName = (type === 'fb' || type === 'facebook') ? 'Facebook' : 'TikTok';
      if (!rawError || lower.includes('no url') || lower.includes('empty')) {
        return `කරුණාකර වලංගු ${platformName} Link එකක් ඇතුළත් කරන්න.`;
      }
      if (lower.includes('private') || lower.includes('invalid url') || lower.includes('restricted') || lower.includes('unavailable') || lower.includes('not access') || lower.includes('could not access')) {
        return `මෙම ${platformName} වීඩියෝව Private හෝ ලබාගත නොහැක. කරුණාකර Public Link එකක් උත්සාහ කරන්න.`;
      }
      if (lower.includes('slideshow') || lower.includes('photo')) {
        return `මෙය Photo Slideshow එකකි. කරුණාකර 'Get MP3' බොත්තම ඔබා Audio ලබාගන්න.`;
      }
      if (lower.includes('timeout') || lower.includes('network') || lower.includes('failed to fetch')) {
        return `සම්බන්ධතාවයේ ගැටලුවක් ඇති විය. කරුණාකර නැවත උත්සාහ කරන්න.`;
      }
      return `${platformName} වීඩියෝව බාගත කිරීමේදී ගැටලුවක් ඇති විය. කරුණාකර Link එක පරීක්ෂා කර නැවත උත්සාහ කරන්න.`;
    }
    window.getFriendlyMediaError = getFriendlyMediaError;

    function setupProgressTracker(clientId, stepsPrefix, barId) {
      const eventSource = new EventSource(`${window.API_BASE_URL || ''}/api/progress?clientId=${clientId}`);
      if (stepsPrefix === 'srt') {
        window.currentSrtEventSource = eventSource;
      }
      let originalMsg = 'Processing';
      let dots = 0;
      const animInterval = setInterval(() => {
        const statusEl = document.getElementById(stepsPrefix + 'StatusText');
        if (statusEl) {
          let suffix = '';
          for (let i = 0; i < dots; i++) suffix += '.';
          statusEl.innerText = originalMsg + suffix;
          dots = (dots + 1) % 4;
        }
      }, 500);

      eventSource.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);

          if (data.status === 'interactive_question') {
            document.getElementById(stepsPrefix + 'ProgressCard').style.display = 'none';
            document.getElementById(stepsPrefix + 'InteractiveArea').style.display = 'block';
            document.getElementById(stepsPrefix + 'QuestionText').innerText = data.data.question;
          } else if (data.status === 'completed' && data.data) {
            document.getElementById(barId).style.width = '100%';

            // For Images & Background Remover
            if ((data.data.url || data.data.previewUrl) && (stepsPrefix === 'img' || stepsPrefix === 'bg')) {
              let previewUrl = data.data.previewUrl || data.data.url;
              let downloadUrl = data.data.downloadUrl || data.data.url;
              const baseOrigin = window.API_BASE_URL || '';
              if (!previewUrl.startsWith('http')) previewUrl = `${baseOrigin}${previewUrl}`;
              if (!downloadUrl.startsWith('http')) downloadUrl = `${baseOrigin}${downloadUrl}`;
              if (typeof window.applyBgCutoutResult === 'function' && stepsPrefix === 'bg') {
                window.applyBgCutoutResult(data.data);
              } else {
                const bgResArea = document.getElementById('bgResultArea');
                const bgProgCard = document.getElementById('bgProgressCard');
                const bgSubmitBtn = document.getElementById('bgSubmitBtn');
                const bgResImg = document.getElementById('bgResultImg');
                const bgDlBtn = document.getElementById('bgDownloadBtn');
                const bgDlSub = document.getElementById('bgDlBtnSub');
                if (bgResArea) {
                  if (bgProgCard) bgProgCard.style.display = 'none';
                  if (bgSubmitBtn) bgSubmitBtn.disabled = false;
                  bgResArea.style.display = 'block';
                  const bUrl = previewUrl.includes('?') ? (previewUrl + '&t=' + Date.now()) : (previewUrl + '?t=' + Date.now());
                  if (bgResImg) bgResImg.src = bUrl;
                  if (bgDlBtn) {
                    bgDlBtn.href = downloadUrl;
                    bgDlBtn.setAttribute('download', data.data.fileName || data.data.filename || 'cutout_www.capzone.top.png');
                  }
                  if (bgDlSub) bgDlSub.textContent = data.data.fileName || data.data.filename || 'cutout_www.capzone.top.png';
                }
              }

              const fileInput = document.getElementById('enhanceImageInput');
              const origFile = (fileInput && fileInput.files && fileInput.files[0]) ? fileInput.files[0].name : '';
              const downloadFileName = buildCapZoneFileName({
                originalName: origFile || 'Image',
                type: 'nobg',
                ext: 'png'
              });

              const imgPreviewEl = document.getElementById('imgResultPreview');
              if (imgPreviewEl) {
                // Cache-busting query to guarantee preview always loads freshly
                const bustUrl = previewUrl.includes('?') ? `${previewUrl}&t=${Date.now()}` : `${previewUrl}?t=${Date.now()}`;
                imgPreviewEl.src = bustUrl;
                imgPreviewEl.alt = 'Background Removed';
              }

              const downloadLinkEl = document.getElementById('imgDownloadLink');
              if (downloadLinkEl) {
                downloadLinkEl.href = downloadUrl;
                downloadLinkEl.setAttribute('download', downloadFileName);

                // Direct download trigger with blob fallback ensuring real PNG download (SINGLE DOWNLOAD ONLY)
                downloadLinkEl.onclick = async function (e) {
                  e.preventDefault();
                  e.stopPropagation();
                  if (downloadLinkEl._isDownloading) return false;
                  downloadLinkEl._isDownloading = true;

                  try {
                    const fetchRes = await fetch(previewUrl);
                    if (fetchRes.ok) {
                      const blob = await fetchRes.blob();
                      const pngBlob = new Blob([blob], { type: 'image/png' });
                      const blobUrl = window.URL.createObjectURL(pngBlob);
                      const a = document.createElement('a');
                      a.style.display = 'none';
                      a.href = blobUrl;
                      a.download = downloadFileName;
                      document.body.appendChild(a);
                      a.click();
                      setTimeout(() => {
                        window.URL.revokeObjectURL(blobUrl);
                        a.remove();
                        downloadLinkEl._isDownloading = false;
                      }, 400);
                      return false;
                    } else {
                      window.location.href = downloadUrl;
                      downloadLinkEl._isDownloading = false;
                    }
                  } catch (err) {
                    console.log('[Download Fallback]:', err);
                    window.location.href = downloadUrl;
                    downloadLinkEl._isDownloading = false;
                  }
                  return false;
                };
              }

              const resArea = document.getElementById('imgResultArea');
              if (resArea) resArea.style.display = 'flex';
              const progCard = document.getElementById('imgProgressCard');
              if (progCard) progCard.style.display = 'none';

              const metaEl = document.getElementById('imgResultMeta');
              if (metaEl) metaEl.innerText = 'Ready to download';

              if (window.lucide) window.lucide.createIcons();

              if (!window._imgLogged) {
                let isBgRemover = !!document.getElementById('enhanceImageInput')?.files?.length && !document.getElementById('imagePromptInput')?.value;
                let title = isBgRemover ? (document.getElementById('enhanceImageInput').files[0].name || 'Removed Background') : (document.getElementById('imagePromptInput')?.value || 'Generated Image');
                let type = isBgRemover ? 'Background' : 'Image';
                window.saveToRecentProjects({
                  type: type,
                  title: title,
                  metadata: 'Background Removed',
                  media_url: window.formatMediaUrl(previewUrl),
                  payload: {
                    prompt: document.getElementById('imagePromptInput')?.value || '',
                    isBgRemover: isBgRemover,
                    url: window.formatMediaUrl(previewUrl),
                    downloadUrl: downloadUrl
                  }
                });
                window._imgLogged = true;
                setTimeout(() => window._imgLogged = false, 1000);
              }
            }
            // For Script Writer
            if (data.data.scriptText && stepsPrefix === 'scraperSrt') {
              const topic = document.getElementById('scriptTopic') ? document.getElementById('scriptTopic').value : 'Script';
              if (!window._scriptLogged) {
                window.saveToRecentProjects({
                  type: 'Script',
                  title: topic,
                  metadata: `Length: ${data.data.scriptText.length} chars`,
                  payload: {
                    topic: topic,
                    scriptText: data.data.scriptText
                  }
                });
                window._scriptLogged = true;
                setTimeout(() => window._scriptLogged = false, 1000);
              }
              document.getElementById('scriptOutputPreview').value = data.data.scriptText;
              const blob = new Blob([data.data.scriptText], { type: 'text/plain' });
              document.getElementById('scraperSrtDownloadLink').href = URL.createObjectURL(blob);
              document.getElementById('scraperSrtDownloadLink').download = buildCapZoneFileName({ originalName: `AI_Script_${Date.now()}`, type: 'script', ext: 'txt' });
            }
            // For Subtitles (SRT)
            if (stepsPrefix === 'srt') {
              updateSrtStepUI(5, { percent: 100, partsText: '4 of 4 parts done' });
              if (data.data && data.data.srt && data.data.srt.trim()) {
                if (typeof window.renderSrtResult === 'function') {
                  window.renderSrtResult(data.data);
                }
              } else {
                // If data was not embedded, try polling immediately
                if (typeof window.renderSrtResult === 'function' && window._lastPollResult) {
                  window.renderSrtResult(window._lastPollResult);
                }
              }
              clearInterval(animInterval);
              try { eventSource.close(); } catch (e) { }
              return;
            }

            if (stepsPrefix !== 'fb' && stepsPrefix !== 'tiktok' && stepsPrefix !== 'youtube' && stepsPrefix !== 'bg') {
              window.safeSetDisplay(stepsPrefix + 'ResultArea', 'flex');
            }
            window.safeSetDisplay(stepsPrefix + 'ProgressCard', 'none');

            const submitBtn = document.getElementById(stepsPrefix === 'img' ? 'imageGenerateBtn' : stepsPrefix + 'SubmitBtn');
            if (submitBtn) submitBtn.disabled = false;

            if (stepsPrefix === 'img') {
              document.getElementById('imageEnhanceBtn').disabled = false;
              window.isImageTaskRunning = false;
            }
            clearInterval(animInterval);
            eventSource.close();
          } else if (data.status === 'error') {
            if (stepsPrefix === 'srt' && typeof window.stopSrtFunTicker === 'function') window.stopSrtFunTicker();
            document.getElementById(stepsPrefix + 'ProgressCard').style.display = 'none';
            const submitBtn = document.getElementById(stepsPrefix === 'img' ? 'imageGenerateBtn' : stepsPrefix + 'SubmitBtn');
            if (submitBtn) submitBtn.disabled = false;
            if (stepsPrefix === 'srt') {
              window.safeSetDisplay('srtForm', 'block');
              const scEl = document.getElementById('srtProcessingScanner');
              if (scEl) scEl.style.display = 'none';
              document.getElementById(stepsPrefix + 'ResultArea').style.display = 'none';
              const modalBox = document.getElementById('srtForm')?.closest('.glass-card');
              if (modalBox) modalBox.classList.remove('kaveez-glowing-aura');
              if (!window.handleGeminiErrorCode({ code: data.data && data.data.code, error: data.message })) {
                showPopup(data.message || 'උපසිරැසි ජනනය කිරීමේදී දෝෂයක් ඇති විය.', 'Notice', 'warning');
              }
            } else if (stepsPrefix === 'fb' || stepsPrefix === 'tiktok') {
              const friendlyMsg = getFriendlyMediaError(stepsPrefix, data.message);
              showPopup(friendlyMsg, (stepsPrefix === 'fb' ? 'Facebook' : 'TikTok') + ' Notice', 'warning');
            } else if (stepsPrefix === 'img') {
              showPopup('පසුබිම ඉවත් කිරීමේදී දෝෂයක් ඇති විය. කරුණාකර වෙනත් ඡායාරූපයක් උත්සාහ කරන්න.', 'Notice', 'warning');
            } else if (stepsPrefix === 'bg') {
              if (typeof window._bgStopPoll === 'function') window._bgStopPoll();
              const bgScan = document.getElementById('bgLiveScanOverlay');
              if (bgScan) bgScan.style.display = 'none';
              if (!window._bgErrShownFor || window._bgErrShownFor !== clientId) {
                window._bgErrShownFor = clientId;
                showPopup(data.message || 'Background removal failed. Please try again with a clear image.', 'Background Remover', 'error');
              }
            } else {
              showPopup(data.message || 'දෝෂයක් ඇති විය', 'Notice', 'warning');
            }
            if (stepsPrefix === 'img') {
              document.getElementById('imageEnhanceBtn').disabled = false;
              window.isImageTaskRunning = false;
            }
            clearInterval(animInterval);
            eventSource.close();
          } else if (data.message || data.status === 'processing') {
            const bar = document.getElementById(barId);
            if (bar && stepsPrefix !== 'srt') bar.style.width = '80%';

            if (stepsPrefix === 'srt') {
              if (window._isSrtCancelled) return;
              let stepNum = 3;
              let partNum = data.extraData?.part !== undefined ? data.extraData.part : (data.part);
              let totalPartsNum = data.extraData?.totalParts || data.totalParts || 4;
              let pctNum = data.extraData?.percent || data.percent;

              if (data.extraData?.step) {
                stepNum = data.extraData.step;
              } else if (data.message && data.message.includes('Aligning')) {
                stepNum = 4;
              } else if (data.message && data.message.includes('Uploading')) {
                stepNum = 2;
              } else if (data.message && data.message.includes('Separating')) {
                stepNum = 1;
              }

              if (pctNum) {
                window._currentSrtPercent = Math.max(window._currentSrtPercent || 0, pctNum);
              } else {
                let fallback = (stepNum === 1 ? 15 : stepNum === 2 ? 35 : stepNum === 3 ? (partNum ? Math.min(85, 45 + (partNum * 10)) : 65) : 92);
                window._currentSrtPercent = Math.max(window._currentSrtPercent || 0, fallback);
              }

              updateSrtStepUI(stepNum, {
                percent: window._currentSrtPercent,
                part: partNum,
                totalParts: totalPartsNum,
                statusMsg: data.message || ''
              });
            }

            originalMsg = data.message || 'Processing';
          }
        } catch (e) { }
      };
      eventSource.onerror = () => {
        clearInterval(animInterval);
      };
      return eventSource;
    }

    async function sendImageReply() {
      const reply = document.getElementById('imgReplyInput').value;
      if (!reply || !window.currentImageClientId) return;

      document.getElementById('imgInteractiveArea').style.display = 'none';
      document.getElementById('imgProgressCard').style.display = 'block';
      document.getElementById('imgReplyInput').value = '';

      try {
        await fetch(`${window.API_BASE_URL || ''}/api/reply-image`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ clientId: window.currentImageClientId, reply })
        });
      } catch (err) {
        showPopup(err.message, 'Error', 'error');
      }
    }

    window.syncApiKeys = function () {};
    window.clearUserApiKey = function () {};
    function saveApiKeys() {}

    let currentSrtFile = null;
    window.currentSrtFile = null;

    function updateSrtFileInfo(input) {
      if (!input.files || !input.files[0]) return;
      currentSrtFile = input.files[0];
      window.currentSrtFile = currentSrtFile;
      const fileNameEl = document.getElementById('srtFileName');
      if (fileNameEl) fileNameEl.textContent = currentSrtFile.name;

      // Immediately Mount Video into Modern Preview Player
      const playerContainer = document.getElementById('srtLivePreviewContainer');
      const videoEl = document.getElementById('srtLivePreviewVideo');
      const playerTitle = document.getElementById('srtLivePlayerTitle');
      if (playerTitle) playerTitle.textContent = currentSrtFile.name;

      if (videoEl && ((currentSrtFile.type && (currentSrtFile.type.startsWith('video') || currentSrtFile.type.startsWith('audio'))) || /\.(mp4|mov|avi|mkv|webm|mp3|wav|m4a|ogg|aac)$/i.test(currentSrtFile.name || ''))) {
        if (window._currentVideoBlobUrl) {
          try { URL.revokeObjectURL(window._currentVideoBlobUrl); } catch(e){}
        }
        window._currentVideoBlobUrl = URL.createObjectURL(currentSrtFile);
        videoEl.preload = 'metadata';
        videoEl.src = window._currentVideoBlobUrl;
        videoEl.style.display = 'block';
        videoEl.load();
        const phEl = document.getElementById('srtVideoPlaceholder');
        if (phEl) phEl.style.display = 'none';
        if (playerContainer) {
          playerContainer.style.display = 'block';
          playerContainer.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
      }

      const validationCard = document.getElementById('srtValidationCard');
      const submitBtn = document.getElementById('srtSubmitBtn');
      const alertEl = document.getElementById('srtValidationAlert');
      const durationEl = document.getElementById('srtDetectedDuration');
      const tierEl = document.getElementById('srtMatchedTier');
      const statusEl = document.getElementById('srtAccountStatus');

      if (validationCard) validationCard.style.display = 'block';

      // 1. File size check (1024MB / 1GB max upload limit for 2-hour movies)
      if (currentSrtFile.size > 2048 * 1024 * 1024) {
        if (durationEl) durationEl.innerText = '-';
        if (tierEl) tierEl.innerText = 'Exceeds 2GB Limit';
        if (statusEl) statusEl.innerText = 'Rejected';
        if (alertEl) {
          alertEl.className = 'p-3 rounded-xl text-xs bg-red-500/15 border border-red-500/30 text-red-300 flex items-start gap-2.5';
          alertEl.innerHTML = `<i data-lucide="alert-triangle" class="w-4 h-4 text-red-400 shrink-0 mt-0.5"></i> <div><strong>File Too Large:</strong> File size (${(currentSrtFile.size / (1024 * 1024)).toFixed(1)} MB) exceeds 2048 MB upload limit. Video rejected.</div>`;
        }
        if (submitBtn) submitBtn.disabled = true;
        if (window.lucide) window.lucide.createIcons();
        return;
      }

      // 2. Pre-extract duration using HTML5 media element
      if (durationEl) durationEl.innerText = 'Calculating duration...';
      if (tierEl) tierEl.innerText = 'Analyzing...';
      if (statusEl) statusEl.innerText = 'Checking...';
      if (alertEl) {
        alertEl.className = 'p-3 rounded-xl text-xs bg-slate-800 border border-slate-700 text-slate-300 flex items-center gap-2';
        alertEl.innerHTML = `<i data-lucide="loader-2" class="w-4 h-4 animate-spin text-purple-400 shrink-0"></i> <span>Reading video metadata before processing...</span>`;
      }
      if (window.lucide) window.lucide.createIcons();

      const tempMedia = document.createElement((currentSrtFile.type && currentSrtFile.type.startsWith('audio')) ? 'audio' : 'video');
      tempMedia.preload = 'metadata';
      const objUrl = URL.createObjectURL(currentSrtFile);
      tempMedia.src = objUrl;

      tempMedia.onloadedmetadata = () => {
        URL.revokeObjectURL(objUrl);
        const durationSecs = tempMedia.duration;
        window.currentMediaDuration = durationSecs;
        validateAndDisplayVideoDetails(durationSecs, currentSrtFile.size);
      };

      tempMedia.onerror = () => {
        URL.revokeObjectURL(objUrl);
        window.currentMediaDuration = null;
        if (durationEl) durationEl.innerText = 'Checking duration...';
        if (tierEl) tierEl.innerText = 'Calculated on upload';
        if (alertEl) {
          alertEl.className = 'p-3 rounded-xl text-xs bg-amber-500/15 border border-amber-500/30 text-amber-300 flex items-start gap-2';
          alertEl.innerHTML = `<i data-lucide="info" class="w-4 h-4 text-amber-400 shrink-0 mt-0.5"></i> <div>Duration &amp; audio parameters will be verified automatically on upload.</div>`;
        }
        if (submitBtn) submitBtn.disabled = false;
        if (window.lucide) window.lucide.createIcons();
      };
    }
    window.updateSrtFileInfo = updateSrtFileInfo;

    function formatTimeSec(seconds) {
      if (isNaN(seconds) || seconds === null || seconds === undefined || seconds < 0) return '0s';
      const totalSecs = Math.floor(seconds);
      const hrs = Math.floor(totalSecs / 3600);
      const mins = Math.floor((totalSecs % 3600) / 60);
      const secs = totalSecs % 60;
      if (hrs > 0) return `${hrs}h ${mins}m ${secs}s`;
      if (mins > 0) return `${mins}m ${secs}s`;
      return `${secs}s`;
    }
    window.formatTimeSec = formatTimeSec;

    function validateAndDisplayVideoDetails(durationSecs, fileSize) {
      const validationCard = document.getElementById('srtValidationCard');
      const submitBtn = document.getElementById('srtSubmitBtn');
      const alertEl = document.getElementById('srtValidationAlert');
      const durationEl = document.getElementById('srtDetectedDuration');
      const tierEl = document.getElementById('srtMatchedTier');
      const statusEl = document.getElementById('srtAccountStatus');

      if (!validationCard) return;
      validationCard.style.display = 'block';

      const durationFormatted = formatTimeSec(durationSecs);
      if (durationEl) durationEl.innerText = `${durationFormatted} (${(fileSize / (1024 * 1024)).toFixed(1)} MB)`;

      // A. Duration Check: Max 3 Hours (10800 seconds / 180 minutes)
      if (durationSecs > 10800) {
        if (tierEl) tierEl.innerHTML = `<span class="text-red-400 font-bold">Exceeds 3-Hour Limit</span>`;
        if (statusEl) statusEl.innerHTML = `<span class="text-red-400 font-bold">Rejected</span>`;
        if (alertEl) {
          alertEl.className = 'p-3 rounded-xl text-xs bg-red-500/20 border border-red-500/40 text-red-300 flex items-start gap-2.5';
          alertEl.innerHTML = `<i data-lucide="x-circle" class="w-4 h-4 text-red-400 shrink-0 mt-0.5"></i> <div><strong>System Limit Exceeded:</strong> Video is ${durationFormatted}! Maximum allowed duration is 3 hours (180 minutes). Please trim your video.</div>`;
        }
        if (submitBtn) submitBtn.disabled = true;
        if (window.lucide) window.lucide.createIcons();
        return;
      }

      // Check Account Active Status
      const u = window.currentUserData || { active: true };
      if (u.active === false) {
        if (tierEl) tierEl.innerHTML = `<span class="text-red-400 font-bold">Account Deactivated</span>`;
        if (statusEl) statusEl.innerHTML = `<span class="text-red-400 font-bold">● Deactivated</span>`;
        if (alertEl) {
          alertEl.className = 'p-3 rounded-xl text-xs bg-red-500/20 border border-red-500/40 text-red-300 flex items-start gap-2.5';
          alertEl.innerHTML = `<i data-lucide="x-circle" class="w-4 h-4 text-red-400 shrink-0 mt-0.5"></i> <div><strong>Account Deactivated:</strong> Your account is currently deactivated by administrator. Subtitle generation is disabled.</div>`;
        }
        if (submitBtn) submitBtn.disabled = true;
        if (window.lucide) window.lucide.createIcons();
        return;
      }

      // 100% Ready generation powered by CapZone Studio
      if (tierEl) tierEl.innerHTML = `<span class="text-emerald-400 font-bold">CapZone Studio</span> <span class="text-emerald-300 text-xs font-semibold">(Up to 3 Hours)</span>`;
      if (statusEl) statusEl.innerHTML = `<span class="text-emerald-400 font-bold">● Free &amp; Unlimited</span>`;
      if (alertEl) {
        alertEl.className = 'p-3 rounded-xl text-xs bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 flex items-start gap-2.5';
        alertEl.innerHTML = `<i data-lucide="check-circle-2" class="w-4 h-4 text-emerald-400 shrink-0 mt-0.5"></i> <div><strong>Ready to Generate:</strong> Spoken dialogue will be detected from your audio and refined cleanly into Unicode, FM-Abhaya &amp; English subtitles. Free up to 3 hours!</div>`;
      }
      if (submitBtn) submitBtn.disabled = false;
      if (window.lucide) window.lucide.createIcons();
    }

    async function handleScraperSrtSubmit(e) {
      e.preventDefault();
      const topic = document.getElementById('scriptTopic').value;
      if (!topic) { showPopup('Please enter a video topic!', 'Error', 'error'); return; }

      const submitBtn = document.getElementById('scraperSrtSubmitBtn');
      const progressCard = document.getElementById('scraperSrtProgressCard');
      const resultArea = document.getElementById('scraperSrtResultArea');
      const modalBox = document.querySelector('#scraperSrtModal .glass-card');

      submitBtn.disabled = true;
      progressCard.style.display = 'block';
      resultArea.style.display = 'none';
      if (modalBox) modalBox.classList.add('kaveez-glowing-aura');

      const format = document.getElementById('scriptFormat').value;

      try {
        let scriptText = '';
        try {
          document.getElementById('scraperSrtProgressBar').style.width = '50%';
          const clientId = 'scraper_' + Date.now();
          const res = await fetch(`${window.API_BASE_URL || ''}/api/generate-script`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ topic, format, clientId })
          });
          if (res.ok) {
            const resData = await res.json();
            if (resData.script && !resData.script.includes('[SYSTEM DOWN]')) {
              scriptText = resData.script;
            }
          }
        } catch (eServer) {
          console.warn('Server script call notice:', eServer);
        }

        if (!scriptText) {
          showPopup('System Error, please contact developer', 'System Error', 'error');
          submitBtn.disabled = false;
          progressCard.style.display = 'none';
          if (modalBox) modalBox.classList.remove('kaveez-glowing-aura');
          return;
        }

        // Finalize
        document.getElementById('scraperSrtProgressBar').style.width = '100%';

        if (!window._scriptLogged && typeof window.saveToRecentProjects === 'function') {
          window._scriptLogged = true;
          setTimeout(() => window._scriptLogged = false, 1500);
          window.saveToRecentProjects({
            type: 'Script',
            title: topic,
            metadata: `Length: ${scriptText.length} chars`,
            payload: {
              topic: topic,
              scriptText: scriptText,
              format: format
            }
          });
        }

        setTimeout(() => {
          progressCard.style.display = 'none';
          resultArea.style.display = 'block';
          document.getElementById('scriptOutputPreview').value = scriptText;
          submitBtn.disabled = false;
          if (modalBox) modalBox.classList.remove('kaveez-glowing-aura');
          showPopup('Script generated successfully with CapZone Studio!', 'Success', 'success');
        }, 400);

      } catch (err) {
        showPopup('System Error, please contact developer', 'System Error', 'error');
        submitBtn.disabled = false;
        progressCard.style.display = 'none';
        if (modalBox) modalBox.classList.remove('kaveez-glowing-aura');
      }
    }

    // Convert AudioBuffer to 16kHz mono WAV Blob
    function audioBufferToWavBlob(buffer, targetSampleRate = 16000) {
      const channelData = buffer.getChannelData(0);
      const numSamples = channelData.length;
      const bitDepth = 16;
      const bytesPerSample = bitDepth / 8;
      const blockAlign = 1 * bytesPerSample;
      const byteRate = targetSampleRate * blockAlign;
      const dataSize = numSamples * bytesPerSample;
      const totalSize = 44 + dataSize;
      const arrayBuffer = new ArrayBuffer(totalSize);
      const view = new DataView(arrayBuffer);

      function writeStr(offset, str) {
        for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
      }

      writeStr(0, 'RIFF');
      view.setUint32(4, totalSize - 8, true);
      writeStr(8, 'WAVE');
      writeStr(12, 'fmt ');
      view.setUint32(16, 16, true);
      view.setUint16(20, 1, true); // PCM
      view.setUint16(22, 1, true); // Mono
      view.setUint32(24, targetSampleRate, true);
      view.setUint32(28, byteRate, true);
      view.setUint16(32, blockAlign, true);
      view.setUint16(34, bitDepth, true);
      writeStr(36, 'data');
      view.setUint32(40, dataSize, true);

      let offset = 44;
      for (let i = 0; i < numSamples; i++) {
        let sample = Math.max(-1, Math.min(1, channelData[i]));
        view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7FFF, true);
        offset += 2;
      }
      return new Blob([view], { type: 'audio/wav' });
    }

    // High-Speed Client-Side Audio Extraction (Extracts 16kHz Mono WAV to reduce 60MB video to ~4MB for instant Cloudflare-safe upload)
    async function extractOptimizedAudio(file) {
      if (!file) return file;
      if (file.type && file.type.startsWith('audio/')) return file;
      if (file.name && file.name.match(/\.(mp3|wav|m4a|ogg|aac|flac)$/i)) return file;

      try {
        const arrayBuffer = await file.arrayBuffer();
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        if (!AudioContextClass) return file;
        const audioCtx = new AudioContextClass();
        const decodedBuffer = await audioCtx.decodeAudioData(arrayBuffer);

        // Resample & Downmix to 16kHz Mono
        const targetRate = 16000;
        const offlineCtx = new (window.OfflineAudioContext || window.webkitOfflineAudioContext)(1, Math.ceil(decodedBuffer.duration * targetRate), targetRate);
        const source = offlineCtx.createBufferSource();
        source.buffer = decodedBuffer;
        source.connect(offlineCtx.destination);
        source.start(0);
        const resampledBuffer = await offlineCtx.startRendering();

        const wavBlob = audioBufferToWavBlob(resampledBuffer, 16000);
        try { if (audioCtx.close) audioCtx.close(); } catch(e){}

        const baseName = (file.name || 'audio').replace(/\.[^/.]+$/, '');
        return new File([wavBlob], `${baseName}.wav`, { type: 'audio/wav' });
      } catch (e) {
        console.warn('In-browser audio extraction notice, uploading original media:', e);
        return file;
      }
    }

    // Subtitle Word Limit Selector & Language Info Handlers
    function selectWordsLimit(count) {
      const input = document.getElementById('srtWordsLimit');
      if (input) input.value = String(count);

      const descriptions = {
        1: { badge: '1 Word / Viral Reels', hint: '1 Word: එක් වචනයක් බැගින් (TikTok / Reels Viral Karaoke style).' },
        2: { badge: '2 Words / Fast Paced', hint: '2 Words: වචන 1-2 බැගින් වේගවත් dynamic වීඩියෝ සඳහා.' },
        3: { badge: '3 Words / Balanced', hint: '3 Words: වචන 2-3 බැගින් පහසුවෙන් කියවිය හැකි rhythm එකක් සඳහා.' },
        4: { badge: '4 Words / Flow', hint: '4 Words: වචන 3-4 බැගින් සම්පූර්ණ වාක්‍ය ඛණ්ඩ සඳහා.' }
      };

      const desc = descriptions[count] || descriptions[1];
      const badge = document.getElementById('selectedWordsBadge');
      if (badge) badge.textContent = desc.badge;
      const hintText = document.getElementById('wordsLimitHintText');
      if (hintText) hintText.textContent = desc.hint;

      [1, 2, 3, 4].forEach(n => {
        const btn = document.getElementById(`btnWords${n}`);
        if (!btn) return;
        if (n === count) {
          btn.className = 'words-limit-btn py-2.5 px-1.5 rounded-xl text-xs font-bold border transition-all text-center flex flex-col items-center justify-center gap-1 bg-gradient-to-r from-blue-600 to-cyan-500 border-blue-400 text-white shadow-[0_0_15px_rgba(37,99,235,0.35)] ring-2 ring-blue-500/30';
          const subSpan = btn.querySelector('span:last-child');
          if (subSpan) subSpan.className = 'text-[9px] uppercase tracking-wider text-blue-100';
        } else {
          btn.className = 'words-limit-btn py-2.5 px-1.5 rounded-xl text-xs font-bold border transition-all text-center flex flex-col items-center justify-center gap-1 bg-slate-800 border-slate-700 text-slate-300 hover:border-blue-400 hover:text-white';
          const subSpan = btn.querySelector('span:last-child');
          if (subSpan) subSpan.className = 'text-[9px] uppercase tracking-wider text-slate-400';
        }
      });
      if (window.lucide) lucide.createIcons();
    }
    window.selectWordsLimit = selectWordsLimit;

    function updateSrtLangInfo() {
      const lang = document.getElementById('srtLanguage')?.value;
      const hint = document.getElementById('srtLangHint');
      if (hint) {
        if (lang === 'en') {
          hint.innerHTML = '<i data-lucide="sparkles" class="w-3.5 h-3.5 text-blue-400 shrink-0"></i><span>Standard English UTF-8 Subtitles</span>';
        } else if (lang === 'si-unicode') {
          hint.innerHTML = '<i data-lucide="sparkles" class="w-3.5 h-3.5 text-emerald-400 shrink-0"></i><span>Sinhala Unicode &rarr; Recommended for CapCut, Premiere, Web & Social Media</span>';
        } else {
          hint.innerHTML = '<i data-lucide="sparkles" class="w-3.5 h-3.5 text-purple-400 shrink-0"></i><span>Sinhala Legacy &rarr; Formatted for classic FM-Abhaya Font</span>';
        }
        if (window.lucide) lucide.createIcons();
      }
    }
    window.updateSrtLangInfo = updateSrtLangInfo;

    async function handleSrtSubmit(e) {
      e.preventDefault();
      if (window.currentUserData && window.currentUserData.active === false) {
        showPopup('Your account is deactivated by administrator. Subtitle generation is disabled. Please contact admin.', 'Account Deactivated', 'error');
        return;
      }
      if (!currentSrtFile) { showPopup('Please upload a file!', 'Error', 'error'); return; }
      if (typeof window.fetchUserProfile === 'function') {
        try { await window.fetchUserProfile(); } catch (_) {}
      }
      if (!window.currentUserData || !window.currentUserData.has_api_key || !window.currentUserData.gemini_key_valid) {
        window.showMissingApiKeyModal('API Key එකක් නොමැතිව Subtitle හදන්න බැහැ — කරුණාකර ඔබගේ Google Gemini API Key එක Profile එකට Add කරන්න.');
        return;
      }
      if (currentSrtFile.size > 2048 * 1024 * 1024) {
        showPopup('කරුණාකර 2GB (2048MB) ට වඩා කුඩා වීඩියෝවක් ලබා දෙන්න. (Max 2GB upload limit)', 'File Too Large', 'error');
        return;
      }
      if (window.currentMediaDuration && window.currentMediaDuration > 10800) {
        showPopup('Video exceeds maximum 3-hour system limit (180 minutes).', 'Limit Exceeded', 'error');
        return;
      }

      const submitBtnEl = document.getElementById('srtSubmitBtn');
      if (submitBtnEl) submitBtnEl.disabled = true;
      const srtFormEl = document.getElementById('srtForm');
      if (srtFormEl) {
        srtFormEl.classList.add('opacity-40', 'pointer-events-none');
      }
      const progressCard = document.getElementById('srtProgressCard');
      if (progressCard) progressCard.style.display = 'block';

      // Keep Live Video Player permanently visible with in-player scanning radar
      const playerContainer = document.getElementById('srtLivePreviewContainer');
      if (playerContainer) {
        if (playerContainer) playerContainer.style.display = 'block';
        try { playerContainer.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (errScroll) {}
      }
      const scanner = document.getElementById('srtProcessingScanner');
      if (scanner) scanner.style.display = 'flex';
      const singleDl = document.getElementById('srtSingleDownloadContainer');
      if (singleDl) singleDl.style.display = 'none';
      const blocksPanelInit = document.getElementById('srtBlocksPanel');
      if (blocksPanelInit) blocksPanelInit.style.display = 'none';

      // Reset card elements for fresh generation
      const cancelBtnInit = document.getElementById('srtCancelBtn');
      if (cancelBtnInit) cancelBtnInit.style.display = 'inline-block';
      const cardDlBtnInit = document.getElementById('srtDirectDownloadCardBtn');
      if (cardDlBtnInit) cardDlBtnInit.style.display = 'none';
      const progressTitleInit = document.getElementById('srtProgressTitle');
      if (progressTitleInit) progressTitleInit.innerText = 'ඔයාගේ Subtitles හදන ගමන් ඉන්නේ... ⚡';
      const progressSubtitleInit = document.getElementById('srtProgressSubtitle');
      if (progressSubtitleInit) progressSubtitleInit.innerText = 'Freeze වෙලා නෑ හොඳේ! මම Audio එක අහලා ලස්සනට ගලපන ගමන්... 🎧';

      const badge = document.getElementById('apiStatusBadge');
      if (badge) {
        badge.classList.remove('hidden', 'bg-purple-500/20', 'text-purple-300', 'border-purple-500/30');
        badge.textContent = 'CapZone';
        badge.classList.add('bg-indigo-500/20', 'text-indigo-300', 'border-indigo-500/30');
      }

      const resultAreaEl = document.getElementById('srtResultArea');
      if (resultAreaEl) resultAreaEl.style.display = 'none';
      const modalBox = e.target.closest('.glass-card');
      if (modalBox) {
        modalBox.classList.add('kaveez-glowing-aura');
        modalBox.scrollTo({ top: 0, behavior: 'smooth' });
      }
      if (window._capzoneApiProbePromise) {
        try { await window._capzoneApiProbePromise; } catch (probeErr) {}
      }
      const clientId = 'srt_' + Date.now();
      window.currentSrtAbortController = new AbortController();
      window._isSrtCancelled = false;
      window._currentSrtPercent = 0;
      updateSrtStepUI(1, { percent: 0, statusMsg: 'ගොනුව ලැහැස්ති කරමින්... Freeze වෙලා නෑ හොඳේ! (0%)' });
      if (typeof window.startSrtFunTicker === 'function') window.startSrtFunTicker();
      const es = setupProgressTracker(clientId, 'srt', 'srtProgressBar');

      // Ultra-Fast Streaming Audio Extraction (Handles ANY video up to 2GB / 3 hours in seconds -> tiny ~2-22MB audio!)
      let fileToUpload = currentSrtFile;
      const isVideoUpload = currentSrtFile && ((currentSrtFile.type && currentSrtFile.type.startsWith('video/')) || /\.(mp4|mov|m4v|3gp|avi|mkv|webm|flv)$/i.test(currentSrtFile.name || ''));
      const isOversizedAudio = currentSrtFile && !isVideoUpload && currentSrtFile.size > 22 * 1024 * 1024;
      if ((isVideoUpload && currentSrtFile.size > 4 * 1024 * 1024) || isOversizedAudio) {
        updateSrtStepUI(1, { percent: 4, statusMsg: 'වීඩියෝවෙන් Audio කොටස වෙන් කර වේගවත් Upload එකට සකසමින්... ⚡' });
        try {
          if (typeof window.extractFastUploadAudio === 'function') {
            const fastAudio = await Promise.race([
              window.extractFastUploadAudio(currentSrtFile, (pct, msg) => {
                if (window._isSrtCancelled) return;
                window._currentSrtPercent = Math.max(window._currentSrtPercent || 0, Math.min(18, pct || 5));
                updateSrtStepUI(1, { percent: window._currentSrtPercent, statusMsg: msg || 'Audio සකසමින්... ⚡' });
              }),
              new Promise((_, reject) => setTimeout(() => reject(new Error('Streaming audio extraction timeout')), 28000))
            ]);
            if (fastAudio && fastAudio.size > 100 && fastAudio.size < currentSrtFile.size * 0.85) {
              fileToUpload = fastAudio;
            }
          }
          // Fallback for small non-MP4/non-MKV videos (e.g., AVI/FLV <= 60MB) via Web Audio API
          if (fileToUpload === currentSrtFile && isVideoUpload && currentSrtFile.size <= 60 * 1024 * 1024 && (!window.currentMediaDuration || window.currentMediaDuration <= 900)) {
            const optFile = await Promise.race([
              extractOptimizedAudio(currentSrtFile),
              new Promise((_, reject) => setTimeout(() => reject(new Error('Audio extraction timeout')), 8000))
            ]);
            if (optFile && optFile.size > 100 && optFile.size < currentSrtFile.size * 0.78) {
              fileToUpload = optFile;
            }
          }
        } catch (audioErr) {
          console.warn('Fast audio extraction fallback to parallel chunked upload:', audioErr && audioErr.message);
          fileToUpload = currentSrtFile;
        }
      }
      if (window._isSrtCancelled) return;

      const maxAllowedBytes = 2048 * 1024 * 1024; // 2 GB supported everywhere via chunked upload!

      if (fileToUpload.size > maxAllowedBytes) {
        if (es) { try { es.close(); } catch (e) { } }
        document.getElementById('srtSubmitBtn').disabled = false;
        window.safeSetDisplay('srtForm', 'block');
        window.safeSetDisplay('srtProgressCard', 'none');
        window.safeSetDisplay('srtResultArea', 'none');
        if (modalBox) modalBox.classList.remove('kaveez-glowing-aura');
        showPopup(`ගොනුවේ ප්‍රමාණය විශාල වැඩිය (උපරිම 2048MB). කරුණාකර කුඩා වීඩියෝවක් ලබා දෙන්න.`, 'Limit Exceeded', 'warning');
        return;
      }

      const srtOriginalName = currentSrtFile ? currentSrtFile.name : 'subtitles.mp4';
      const uploadMediaName = (fileToUpload && fileToUpload.name) ? fileToUpload.name : srtOriginalName;
      const currentUserEmail = window.currentUserEmail || localStorage.getItem('capzone_user_email') || 'creator@capzone.top';

      const formData = new FormData();
      formData.append('video', fileToUpload, uploadMediaName);
      formData.append('fileName', srtOriginalName);
      formData.append('title', srtOriginalName);
      formData.append('email', currentUserEmail);
      const selLangVal = document.getElementById('srtLanguage')?.value || 'si-legacy';
      let targetLang = 'Sinhala';
      let fontFmt = 'legacy';
      if (selLangVal === 'en') {
        targetLang = 'English';
        fontFmt = 'unicode';
      } else if (selLangVal === 'si-unicode') {
        targetLang = 'Sinhala';
        fontFmt = 'unicode';
      } else {
        targetLang = 'Sinhala';
        fontFmt = 'legacy';
      }
      formData.append('language', targetLang);
      formData.append('fontFormat', fontFmt);
      formData.append('wordsLimit', document.getElementById('srtWordsLimit')?.value || '1');

      

      function renderSrtResult(data) {
        if (window._isSrtCancelled) return;
        if (window._isSrtRenderedNow) return;
        window._isSrtRenderedNow = true;
        setTimeout(() => { window._isSrtRenderedNow = false; }, 4000);
        if (typeof window.stopSrtFunTicker === 'function') window.stopSrtFunTicker();

        if (window.currentSrtSmoothTimer) {
          clearInterval(window.currentSrtSmoothTimer);
          window.currentSrtSmoothTimer = null;
        }
        if (window.currentSrtPollInterval) {
          clearInterval(window.currentSrtPollInterval);
          window.currentSrtPollInterval = null;
        }

        if (!data || !data.srt || !data.srt.trim()) {
          if (es) { try { es.close(); } catch (e) { } }
          document.getElementById('srtSubmitBtn').disabled = false;
          window.safeSetDisplay('srtForm', 'block');
          window.safeSetDisplay('srtProgressCard', 'none');
          window.safeSetDisplay('srtResultArea', 'none');
          const modalBox = document.getElementById('srtForm')?.closest('.glass-card');
          if (modalBox) modalBox.classList.remove('kaveez-glowing-aura');
          showDeveloperWarning();
          return;
        }

        const srtName = currentSrtFile ? currentSrtFile.name : (data.title || 'Video Subtitles');
        const rawLang = (data.language || (document.getElementById('srtLanguage')?.value === 'en' ? 'English' : 'Sinhala'));
        const isEnglish = (rawLang.toLowerCase().includes('english') || rawLang === 'en');
        const lang = isEnglish ? 'English' : 'Sinhala';
        window.lastGeneratedSrtContent = data.srt;
        window.lastGeneratedSrtUnicode = data.srtUnicode || data.srt;
        window.lastGeneratedSrtLegacy = data.srtLegacy || data.srt;
        window.lastGeneratedSrtEnglish = data.srtEnglish || (isEnglish ? data.srt : '');
        const downloadFileName = buildCapZoneFileName({
          originalName: srtName,
          type: 'srt',
          lang: lang
        });
        const blob = new Blob([data.srt], { type: 'text/plain;charset=utf-8' });
        const blobUrl = URL.createObjectURL(blob);

        // 1. Activate Step 5: "All done" on the purple card
        updateSrtStepUI(5, { percent: 100, partsText: '4 of 4 parts done' });

        // Immediately parse and link subtitle blocks to Live Video Player
        const activeSelectedLang = document.getElementById('srtLanguage')?.value || 'si-unicode';
        const initialSrtToLoad = (activeSelectedLang === 'si-legacy') ? (data.srtLegacy || data.srt) : (data.srtUnicode || data.srt);
        try {
          window.parsedSubtitles = window.parseSrtToBlocks(initialSrtToLoad);
          if (typeof window.setPlayerFont === 'function') {
            window.setPlayerFont(activeSelectedLang === 'si-legacy' ? 'legacy' : (activeSelectedLang === 'en' ? 'english' : 'unicode'));
          } else if (typeof window.populateInteractiveSubtitleList === 'function') {
            window.populateInteractiveSubtitleList(window.parsedSubtitles);
          }
        } catch (subRenderErr) {
          console.warn('[Subtitle Render Warning]:', subRenderErr);
        }
        const overlayEl = document.getElementById('liveSubtitleOverlay');
        if (overlayEl) overlayEl.style.display = 'block';

        try {
          const liveVideoEl = document.getElementById('srtLivePreviewVideo');
          if (liveVideoEl) {
            if (window.CapZonePlayer && typeof window.CapZonePlayer.mountShell === 'function') {
              const shell = document.getElementById('srtPlayerShell');
              if (shell) window.CapZonePlayer.mountShell(shell);
            }
            if (window.CapZonePlayer && typeof window.CapZonePlayer.syncSource === 'function') {
              window.CapZonePlayer.syncSource(liveVideoEl);
            }
            try { liveVideoEl.play().catch(() => {}); } catch(e){}
          }
        } catch (playerSyncErr) {
          console.warn('[Player Sync Warning]:', playerSyncErr);
        }

        // Save / refresh Cloud & Telegram Project History
        try {
          window.saveToRecentProjects({
            id: data.projectId || undefined,
            type: 'Subtitle',
            title: downloadFileName || srtName,
            metadata: `${lang} Subtitles (${data.blocks || (window.parsedSubtitles ? window.parsedSubtitles.length : 0)} Blocks)`,
            media_url: data.downloadUrl ? `${window.API_BASE_URL || ''}${data.downloadUrl}` : '',
            payload: {
              srt: data.srt,
              language: lang,
              filename: downloadFileName,
              blocks: data.blocks
            }
          });
        } catch (projErr) {}

        // Set download link on result area as backup
        const srtDlLink = document.getElementById('srtDownloadLink');
        if (srtDlLink) {
          srtDlLink.href = blobUrl;
          srtDlLink.download = downloadFileName;
        }

        // Close EventSource
        if (es) { try { es.close(); } catch (e) { } }

        // Update user balance / profile safely
        try {
          if (data.user) {
            window.currentUserData = data.user;
            window.updateUserProfileUI(data.user);
          } else if (typeof window.fetchUserProfile === 'function') {
            window.fetchUserProfile();
          }
        } catch (profileErr) {
          console.warn('Profile UI update notice:', profileErr);
        }

        // Store active download details for manual download action
        window._activeSrtDownload = {
          blobUrl: blobUrl,
          downloadFileName: downloadFileName
        };

        const cardDlBtn = document.getElementById('srtDirectDownloadCardBtn');
        if (cardDlBtn) {
          cardDlBtn.href = blobUrl;
          cardDlBtn.setAttribute('download', downloadFileName);
          if (cardDlBtn) cardDlBtn.style.display = 'inline-flex';
        }

        // Hide in-player scanner, hide srtForm & progress card completely so old buttons don't stay behind!
        const scannerEl = document.getElementById('srtProcessingScanner');
        if (scannerEl) scannerEl.style.display = 'none';
        const srtFormContainer = document.getElementById('srtForm');
        if (srtFormContainer) srtFormContainer.style.display = 'none';
        const srtProgCard = document.getElementById('srtProgressCard');
        if (srtProgCard) srtProgCard.style.display = 'none';

        // Display Single Format Download Button directly under the video player
        const curSelectedLang = document.getElementById('srtLanguage')?.value || 'si-unicode';
        const singleBtnText = document.getElementById('srtSingleDownloadBtnText');
        const readyLangBadge = document.getElementById('srtReadyLangBadge');
        if (curSelectedLang === 'si-legacy') {
          if (singleBtnText) singleBtnText.innerHTML = '📥 Download Legacy (FM-Abhaya) Subtitles (.SRT)';
          if (readyLangBadge) readyLangBadge.textContent = 'Legacy FM-Abhaya';
        } else if (curSelectedLang === 'si-unicode') {
          if (singleBtnText) singleBtnText.innerHTML = '📥 Download Normal (Unicode) Subtitles (.SRT)';
          if (readyLangBadge) readyLangBadge.textContent = 'Normal Unicode';
        } else {
          if (singleBtnText) singleBtnText.innerHTML = '📥 Download English Subtitles (.SRT)';
          if (readyLangBadge) readyLangBadge.textContent = 'English Subtitles';
        }
        const singleDlBox = document.getElementById('srtSingleDownloadContainer');
        if (singleDlBox) {
          singleDlBox.style.display = 'block';
          try { singleDlBox.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (e) {}
        }
        const srtBtnDone = document.getElementById('srtSubmitBtn');
        if (srtBtnDone) srtBtnDone.disabled = false;

        // Auto play preview video & sync custom modern player HUD
        const previewVideoEl = document.getElementById('srtLivePreviewVideo');
        if (previewVideoEl) {
          if (window.CapZonePlayer) window.CapZonePlayer.syncSource(previewVideoEl);
          if (previewVideoEl.src) previewVideoEl.play().catch(()=>{});
        }

        // Populate and display Celebratory Congratulations Box (if present)
        const celebrationBox = document.getElementById('srtCelebrationContainer');
        const detailsEl = document.getElementById('srtCelebrationDetails');
        if (celebrationBox) {
          if (celebrationBox) celebrationBox.style.display = 'block';
          if (detailsEl) {
            detailsEl.innerHTML = `
              <div class="flex items-center justify-between text-xs py-0.5 border-b border-white/5">
                <span class="text-slate-400">ගොනුවේ නම:</span>
                <span class="text-white font-semibold truncate max-w-[210px]">${downloadFileName}</span>
              </div>
              <div class="flex items-center justify-between text-xs py-0.5 border-b border-white/5">
                <span class="text-slate-400">භාෂාව:</span>
                <span class="text-emerald-400 font-bold">${lang}</span>
              </div>
              <div class="flex items-center justify-between text-xs py-0.5">
                <span class="text-slate-400">උපසිරැසි Blocks:</span>
                <span class="text-purple-300 font-bold">${data.blocks || 'සම්පූර්ණයි'}</span>
              </div>
            `;
          }
          try { celebrationBox.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (e) { }
          if (typeof window.onSubtitlesGeneratedSuccess === 'function') { window.onSubtitlesGeneratedSuccess(data); }
        }

        // Hide cancel button and default action row
        const cancelBtn = document.getElementById('srtCancelBtn');
        if (cancelBtn) cancelBtn.style.display = 'none';
        const actRow = document.getElementById('srtActionButtonsRow');
        if (actRow) actRow.style.display = 'none';

        setTimeout(() => {
          if (typeof window.loadAndRenderProjects === 'function') {
            window.loadAndRenderProjects(false);
          }
        }, 1500);
      }

      window.downloadAndDismissSrtPopup = function () {
        try {
          if (typeof window.downloadSrtFormat === 'function') {
            const curFmt = document.getElementById('srtLanguage')?.value || 'si-unicode';
            window.downloadSrtFormat(curFmt === 'si-legacy' ? 'legacy' : (curFmt === 'en' ? 'english' : 'unicode'));
          } else if (window._activeSrtDownload && window._activeSrtDownload.blobUrl) {
            const { blobUrl, downloadFileName } = window._activeSrtDownload;
            const downloadAnchor = document.createElement('a');
            if (downloadAnchor) downloadAnchor.style.display = 'none';
            downloadAnchor.href = blobUrl;
            downloadAnchor.download = downloadFileName;
            document.body.appendChild(downloadAnchor);
            downloadAnchor.click();
            setTimeout(() => { downloadAnchor.remove(); }, 500);
          }
        } catch (e) {
          console.warn('Dismiss download notice:', e);
        }

        // Cleanly close modal popup
        window.closeModal('srtModal');

        // Reset form ready for next subtitle task
        document.getElementById('srtSubmitBtn').disabled = false;
        window.safeSetDisplay('srtForm', 'block');
        window.safeSetDisplay('srtProgressCard', 'none');
        const celebrationBox = document.getElementById('srtCelebrationContainer');
        if (celebrationBox) celebrationBox.style.display = 'none';
        const actRow = document.getElementById('srtActionButtonsRow');
        if (actRow) actRow.style.display = 'flex';
        const cancelBtn = document.getElementById('srtCancelBtn');
        if (cancelBtn) cancelBtn.style.display = 'inline-block';
        const modalBox = document.getElementById('srtForm')?.closest('.glass-card');
        if (modalBox) modalBox.classList.remove('kaveez-glowing-aura');

        if (typeof window.loadAndRenderProjects === 'function') {
          window.loadAndRenderProjects(true);
        }
      };
      window.renderSrtResult = renderSrtResult;

      // Real XMLHttpRequest Upload with smooth Progress Tracker
      const xhr = new XMLHttpRequest();
      window.currentSrtXhr = xhr;

      xhr.upload.onprogress = function (event) {
        if (window._isSrtCancelled) return;
        if (event.lengthComputable && event.total > 0) {
          const uploadFraction = event.loaded / event.total;
          const mappedPct = Math.min(35, Math.round(5 + (uploadFraction * 30)));
          window._currentSrtPercent = Math.max(window._currentSrtPercent || 0, mappedPct);
          const rawUploadPct = Math.round(uploadFraction * 100);
          updateSrtStepUI(2, {
            percent: window._currentSrtPercent,
            statusMsg: `ගොනුව Upload වෙමින් පවතී... (${rawUploadPct}%)`
          });
        }
      };

      xhr.onload = async function () {
        if (window._isSrtCancelled) return;
        window.currentSrtXhr = null;

        // Smooth Progress Micro-Ticker for backend processing (35% -> 94%)
        if (window.currentSrtSmoothTimer) clearInterval(window.currentSrtSmoothTimer);
        window.currentSrtSmoothTimer = setInterval(() => {
          if (window._isSrtCancelled) return;
          if (window._currentSrtPercent < 94) {
            window._currentSrtPercent = Math.min(94, window._currentSrtPercent + 1);
            const bar = document.getElementById('srtProgressBar');
            if (bar) bar.style.width = window._currentSrtPercent + '%';
            const pctEl = document.getElementById('srtProgressPct');
            if (pctEl) pctEl.innerText = window._currentSrtPercent + '%';
            const scPctEl = document.getElementById('srtScannerPct');
            if (scPctEl) scPctEl.innerText = window._currentSrtPercent + '%';
          }
        }, 1200);

        if (xhr.status !== 200) {
          if (window.currentSrtSmoothTimer) {
            clearInterval(window.currentSrtSmoothTimer);
            window.currentSrtSmoothTimer = null;
          }
          let errData = {};
          try { errData = JSON.parse(xhr.responseText || '{}'); } catch (e) { }
          if (es) { try { es.close(); } catch (e) { } }
          document.getElementById('srtSubmitBtn').disabled = false;
          window.safeSetDisplay('srtForm', 'block');
          window.safeSetDisplay('srtProgressCard', 'none');
          window.safeSetDisplay('srtResultArea', 'none');
          const modalBox = document.getElementById('srtForm')?.closest('.glass-card');
          if (modalBox) modalBox.classList.remove('kaveez-glowing-aura');

          if (errData.code === 'INSUFFICIENT_BALANCE' || errData.code === 'QUOTA_EXCEEDED' || errData.code === 'NO_PACKAGE_ACTIVE' || errData.error === 'NO_SUBSCRIPTION_ACTIVE') {
            showPopup(errData.error || 'Payment or subscription required.', 'Subscription Notice', 'warning');
            setTimeout(() => {
              const modal = document.getElementById('subscriptionModal');
              if (modal) { modal.style.display = 'flex'; modal.style.opacity = '1'; modal.style.pointerEvents = 'auto'; }
            }, 1500);
            return;
          }

          if (errData.code === 'ACCOUNT_DEACTIVATED') {
            showPopup(errData.error || 'Your account is deactivated by administrator.', 'Account Blocked', 'error');
            return;
          }
          if (window.handleGeminiErrorCode(errData)) return;
          if (errData.error) { showPopup(errData.error, 'Notice', 'error'); return; }
          showDeveloperWarning();
          return;
        }

        let data = {};
        try { data = JSON.parse(xhr.responseText || '{}'); } catch (e) { }

        // Asynchronous task accepted by server
        if (data.status === 'processing') {
          updateSrtStepUI(3, { percent: Math.max(window._currentSrtPercent || 0, 50), part: 0, totalParts: 4, statusMsg: 'උපසිරැසි සැකසෙමින් පවතී (Processing dialogue)...' });
          let isPollDone = false;
          let pollCount = 0;
          const maxPolls = 1200; // 60 minutes max for up to 2-hour videos
          window.currentSrtPollInterval = setInterval(async () => {
            if (window._isSrtCancelled) {
              clearInterval(window.currentSrtPollInterval);
              window.currentSrtPollInterval = null;
              return;
            }
            if (isPollDone) {
              clearInterval(window.currentSrtPollInterval);
              window.currentSrtPollInterval = null;
              return;
            }
            pollCount++;
            if (pollCount > maxPolls) {
              isPollDone = true;
              if (window.currentSrtPollInterval) {
                clearInterval(window.currentSrtPollInterval);
                window.currentSrtPollInterval = null;
              }
              if (window.currentSrtSmoothTimer) {
                clearInterval(window.currentSrtSmoothTimer);
                window.currentSrtSmoothTimer = null;
              }
              if (es) { try { es.close(); } catch (e) { } }
              document.getElementById('srtSubmitBtn').disabled = false;
              window.safeSetDisplay('srtForm', 'block');
              window.safeSetDisplay('srtProgressCard', 'none');
              window.safeSetDisplay('srtResultArea', 'none');
              const modalBox = document.getElementById('srtForm')?.closest('.glass-card');
              if (modalBox) modalBox.classList.remove('kaveez-glowing-aura');
              showDeveloperWarning();
              return;
            }
            try {
              const pRes = await fetch(`${window.API_BASE_URL || ''}/api/srt-result?clientId=${clientId}`);
              if (window._isSrtCancelled) return;
              if (pRes.ok) {
                const pData = await pRes.json();
                if (pData.status === 'completed' && pData.data) {
                  isPollDone = true;
                  if (window.currentSrtPollInterval) {
                    clearInterval(window.currentSrtPollInterval);
                    window.currentSrtPollInterval = null;
                  }
                  if (window.currentSrtSmoothTimer) {
                    clearInterval(window.currentSrtSmoothTimer);
                    window.currentSrtSmoothTimer = null;
                  }
                  if (es) { try { es.close(); } catch (e) { } }
                  window._lastPollResult = pData.data;
                  renderSrtResult(pData.data);
                } else if (pData.status === 'error') {
                  var __pErrData = pData;
                  isPollDone = true;
                  if (window.currentSrtPollInterval) {
                    clearInterval(window.currentSrtPollInterval);
                    window.currentSrtPollInterval = null;
                  }
                  if (window.currentSrtSmoothTimer) {
                    clearInterval(window.currentSrtSmoothTimer);
                    window.currentSrtSmoothTimer = null;
                  }
                  if (es) { try { es.close(); } catch (e) { } }
                  document.getElementById('srtSubmitBtn').disabled = false;
                  window.safeSetDisplay('srtForm', 'block');
                  window.safeSetDisplay('srtProgressCard', 'none');
                  window.safeSetDisplay('srtResultArea', 'none');
                  const modalBox = document.getElementById('srtForm')?.closest('.glass-card');
                  if (modalBox) modalBox.classList.remove('kaveez-glowing-aura');
                  if (!window.handleGeminiErrorCode(__pErrData)) { showPopup((__pErrData && __pErrData.error) || 'Subtitle error', 'Error', 'error'); }
                }
              }
            } catch (e) { }
          }, 3000);
          return;
        }

        if (data.srt && data.srt.trim()) {
          if (es) { try { es.close(); } catch (e) { } }
          renderSrtResult(data);
        } else if (data.code === 'INSUFFICIENT_BALANCE' || data.code === 'QUOTA_EXCEEDED' || data.code === 'NO_PACKAGE_ACTIVE' || data.error === 'NO_SUBSCRIPTION_ACTIVE') {
          if (es) { try { es.close(); } catch (e) { } }
          showPopup(data.error || 'Payment or subscription required.', 'Subscription Notice', 'warning');
          setTimeout(() => {
            const modal = document.getElementById('subscriptionModal');
            if (modal) { modal.style.display = 'flex'; modal.style.opacity = '1'; modal.style.pointerEvents = 'auto'; }
          }, 1500);
          document.getElementById('srtSubmitBtn').disabled = false;
          window.safeSetDisplay('srtForm', 'block');
          window.safeSetDisplay('srtProgressCard', 'none');
          window.safeSetDisplay('srtResultArea', 'none');
          const modalBox = document.getElementById('srtForm')?.closest('.glass-card');
          if (modalBox) modalBox.classList.remove('kaveez-glowing-aura');
        } else if (data.code === 'ACCOUNT_DEACTIVATED') {
          if (es) { try { es.close(); } catch (e) { } }
          showPopup(data.error || 'Your account is deactivated by administrator.', 'Account Blocked', 'error');
          document.getElementById('srtSubmitBtn').disabled = false;
          window.safeSetDisplay('srtForm', 'block');
          window.safeSetDisplay('srtProgressCard', 'none');
          window.safeSetDisplay('srtResultArea', 'none');
          const modalBox = document.getElementById('srtForm')?.closest('.glass-card');
          if (modalBox) modalBox.classList.remove('kaveez-glowing-aura');
        } else if (window.handleGeminiErrorCode(data)) {
          if (es) { try { es.close(); } catch (e) { } }
          document.getElementById('srtSubmitBtn').disabled = false;
          window.safeSetDisplay('srtForm', 'block');
          window.safeSetDisplay('srtProgressCard', 'none');
          window.safeSetDisplay('srtResultArea', 'none');
          const modalBox = document.getElementById('srtForm')?.closest('.glass-card');
          if (modalBox) modalBox.classList.remove('kaveez-glowing-aura');
        } else {
          if (es) { try { es.close(); } catch (e) { } }
          document.getElementById('srtSubmitBtn').disabled = false;
          window.safeSetDisplay('srtForm', 'block');
          window.safeSetDisplay('srtProgressCard', 'none');
          window.safeSetDisplay('srtResultArea', 'none');
          const modalBox = document.getElementById('srtForm')?.closest('.glass-card');
          if (modalBox) modalBox.classList.remove('kaveez-glowing-aura');
          showDeveloperWarning();
        }
      };

      xhr.onerror = function () {
        if (window._isSrtCancelled) return;
        if (typeof window.stopSrtFunTicker === 'function') window.stopSrtFunTicker();
        window.currentSrtXhr = null;
        if (window.currentSrtSmoothTimer) {
          clearInterval(window.currentSrtSmoothTimer);
          window.currentSrtSmoothTimer = null;
        }
        if (es) { try { es.close(); } catch (e) { } }
        document.getElementById('srtSubmitBtn').disabled = false;
        window.safeSetDisplay('srtForm', 'block');
        window.safeSetDisplay('srtProgressCard', 'none');
        window.safeSetDisplay('srtResultArea', 'none');
        const modalBox = document.getElementById('srtForm')?.closest('.glass-card');
        if (modalBox) modalBox.classList.remove('kaveez-glowing-aura');
        showDeveloperWarning();
      };

      const userEmail = window.currentUserEmail || localStorage.getItem('capzone_user_email') || 'creator@capzone.top';
      // Turbo parallel chunked upload for files > 4MB (2MB chunks x 6 concurrent workers for instant pipelining)
      if (fileToUpload.size > 4 * 1024 * 1024) {
        try {
          const CHUNK_BYTES = 2 * 1024 * 1024;
          const totalChunks = Math.ceil(fileToUpload.size / CHUNK_BYTES);
          const uploadId = 'up_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7);
          const chunkLoaded = new Array(totalChunks).fill(0);
          window.currentSrtChunkXhrs = [];
          const uploadStartTs = Date.now();
          let nextIdx = 0;

          const reportChunkProgress = () => {
            const totalLoaded = chunkLoaded.reduce((a, b) => a + b, 0);
            const frac = Math.min(1, totalLoaded / Math.max(1, fileToUpload.size));
            const rawPct = Math.round(frac * 100);
            const doneMb = totalLoaded / (1024 * 1024);
            const totMb = fileToUpload.size / (1024 * 1024);
            const elapsed = Math.max(0.35, (Date.now() - uploadStartTs) / 1000);
            const speedMb = (doneMb / elapsed).toFixed(1);
            const upPct = Math.min(34, Math.round(18 + frac * 16));
            window._currentSrtPercent = Math.max(window._currentSrtPercent || 0, upPct);
            updateSrtStepUI(2, {
              percent: window._currentSrtPercent,
              statusMsg: `Turbo Uploading... ${rawPct}% · ${doneMb.toFixed(1)}/${totMb.toFixed(1)} MB (${speedMb} MB/s) ⚡`
            });
          };

          const uploadSingleChunk = async (ci) => {
            const start = ci * CHUNK_BYTES;
            const end = Math.min(fileToUpload.size, start + CHUNK_BYTES);
            const sliceBlob = fileToUpload.slice(start, end);
            let lastErr = null;
            for (let attempt = 0; attempt < 3; attempt++) {
              if (window._isSrtCancelled) return;
              try {
                await new Promise((resolve, reject) => {
                  const cxhr = new XMLHttpRequest();
                  window.currentSrtChunkXhrs.push(cxhr);
                  cxhr.open('POST', `${window.API_BASE_URL || ''}/api/upload-chunk?uploadId=${uploadId}&chunkIndex=${ci}&totalChunks=${totalChunks}&fileName=${encodeURIComponent(uploadMediaName)}`);
                  cxhr.setRequestHeader('Content-Type', 'application/octet-stream');
                  cxhr.setRequestHeader('x-user-email', userEmail);
                  cxhr.upload.onprogress = (ev) => {
                    if (window._isSrtCancelled) return;
                    if (ev.lengthComputable) {
                      chunkLoaded[ci] = Math.min(sliceBlob.size, ev.loaded);
                      reportChunkProgress();
                    }
                  };
                  cxhr.onload = () => {
                    try {
                      const cJson = JSON.parse(cxhr.responseText || '{}');
                      if (cxhr.status >= 200 && cxhr.status < 300 && cJson.success) {
                        chunkLoaded[ci] = sliceBlob.size;
                        reportChunkProgress();
                        resolve(cJson);
                      } else {
                        reject(new Error(cJson.error || `Chunk HTTP ${cxhr.status}`));
                      }
                    } catch (pe) {
                      reject(new Error('Chunk parse error'));
                    }
                  };
                  cxhr.onerror = () => reject(new Error('Network interruption'));
                  cxhr.onabort = () => reject(new Error('Upload cancelled'));
                  cxhr.send(sliceBlob);
                });
                return;
              } catch (e) {
                if (window._isSrtCancelled) return;
                chunkLoaded[ci] = 0;
                lastErr = e;
                await new Promise(r => setTimeout(r, 600 * (attempt + 1)));
              }
            }
            throw lastErr || new Error('Chunk upload failed after retries');
          };
          const devMemWorkers = Number(navigator.deviceMemory || 4);
          const workerCount = Math.min(devMemWorkers <= 2 ? 4 : 6, totalChunks);
          await Promise.all(Array.from({ length: workerCount }, async () => {
            while (nextIdx < totalChunks && !window._isSrtCancelled) {
              const ci = nextIdx++;
              await uploadSingleChunk(ci);
            }
          }));
          window.currentSrtChunkXhrs = [];
          if (window._isSrtCancelled) return;
          updateSrtStepUI(2, { percent: 35, statusMsg: 'Upload අවසන්! Audio විශ්ලේෂණය කරමින්... ⚡' });
          const finRes = await fetch(`${window.API_BASE_URL || ''}/api/upload-chunk?uploadId=${uploadId}&totalChunks=${totalChunks}&fileName=${encodeURIComponent(uploadMediaName)}&finalize=1`, {
            method: 'POST',
            headers: { 'x-user-email': userEmail }
          });
          const finJson = await finRes.json();
          if (!finRes.ok || !finJson.success) throw new Error(finJson.error || 'Chunk assembly failed');
          const assembledName = finJson.serverFile;
          xhr.open('POST', `${window.API_BASE_URL || ''}/api/gateway?op=srt_generate&clientId=${clientId}`);
          xhr.setRequestHeader('Content-Type', 'application/json');
          xhr.setRequestHeader('x-user-email', userEmail);
          xhr.send(JSON.stringify({
            serverFile: assembledName,
            fileName: srtOriginalName,
            title: srtOriginalName,
            email: userEmail,
            language: targetLang,
            fontFormat: fontFmt,
            wordsLimit: document.getElementById('srtWordsLimit')?.value || '1'
          }));
          return;
        } catch (chunkErr) {
          if (typeof window.stopSrtFunTicker === 'function') window.stopSrtFunTicker();
          console.warn('[Chunked Upload Error]:', chunkErr);
          if (es) { try { es.close(); } catch (e) { } }
          document.getElementById('srtSubmitBtn').disabled = false;
          window.safeSetDisplay('srtForm', 'block');
          window.safeSetDisplay('srtProgressCard', 'none');
          showPopup(chunkErr.message || 'Large file upload failed.', 'Upload Notice', 'error');
          return;
        }
      }

      xhr.open('POST', `${window.API_BASE_URL || ''}/api/gateway?op=srt_generate&clientId=${clientId}`);
      xhr.setRequestHeader('x-user-email', userEmail);
      xhr.send(formData);
    }

    function updateSrtLangInfo() {
      const lang = document.getElementById('srtLanguage')?.value;
      const hint = document.getElementById('srtLangHint');
      if (!hint) return;
      if (lang === 'en') {
        hint.innerHTML = '<i data-lucide="sparkles" class="w-3.5 h-3.5 text-blue-400 shrink-0"></i><span>Any video language &rarr; Translated to English (Standard UTF-8)</span>';
      } else {
        hint.innerHTML = '<i data-lucide="sparkles" class="w-3.5 h-3.5 text-purple-400 shrink-0"></i><span>Any video language &rarr; Translated to Sinhala (FM-Abhaya Font)</span>';
      }
      if (window.lucide) lucide.createIcons();
    }

    function copyGeneratedSrt() {
      if (window.lastGeneratedSrtContent) {
        navigator.clipboard.writeText(window.lastGeneratedSrtContent).then(() => {
          if (typeof showPopup === 'function') showPopup('SRT Subtitles copied to clipboard!', 'Copied', 'success');
        }).catch(() => {
          if (typeof showPopup === 'function') showPopup('Failed to copy SRT', 'Error', 'error');
        });
      }
    }

    // Quality Selection State
    let pendingDownload = null;

    function openQualityModal(type, url, format) {
      pendingDownload = { type, url, format };

      const title = document.getElementById('qualityModalTitle');
      const desc = document.getElementById('qualityModalDesc');
      const stdText = document.getElementById('qualityStandardText');
      const maxText = document.getElementById('qualityMaxText');
      const icon = document.getElementById('qualityModalIcon');

      if (format === 'audio') {
        title.textContent = "Select Audio Quality";
        desc.textContent = "Higher bitrate means better sound.";
        stdText.textContent = "Standard Bitrate";
        maxText.textContent = "Highest Quality (320kbps)";
        icon.setAttribute('data-lucide', 'headphones');
      } else {
        title.textContent = "Select Video Quality";
        desc.textContent = "Choose resolution for download.";
        stdText.textContent = "Standard (720p HD)";
        maxText.textContent = "Max Quality (1080p HD)";
        icon.setAttribute('data-lucide', 'video');
      }
      lucide.createIcons();

      const modal = document.getElementById('qualityModal');
      const content = document.getElementById('qualityModalContent');
      modal.style.display = 'flex';
      // Small delay to allow display block to apply before animating opacity
      setTimeout(() => {
        modal.style.opacity = '1';
        content.classList.remove('scale-75');
        content.classList.add('scale-100');
      }, 10);
    }

    function confirmQuality(qualityLevel) {
      if (!pendingDownload) return;

      const modal = document.getElementById('qualityModal');
      const content = document.getElementById('qualityModalContent');
      modal.style.opacity = '0';
      content.classList.remove('scale-100');
      content.classList.add('scale-75');
      setTimeout(() => {
        modal.style.display = 'none';
        handleSocialSubmit(pendingDownload.type, pendingDownload.url, pendingDownload.format, qualityLevel);
        pendingDownload = null;
      }, 300);
    }

    async function handleFbSubmit(e) {
      e.preventDefault();
      handleSocialSubmit('fb', document.getElementById('fbUrlInput').value, 'video');
    }
    async function handleFbAudioSubmit(e) {
      e.preventDefault();
      handleSocialSubmit('fb', document.getElementById('fbUrlInput').value, 'audio');
    }
    async function handleTiktokSubmit(e) {
      e.preventDefault();
      handleSocialSubmit('tiktok', document.getElementById('tiktokUrlInput').value, 'video');
    }
    async function handleTiktokAudioSubmit(e) {
      e.preventDefault();
      handleSocialSubmit('tiktok', document.getElementById('tiktokUrlInput').value, 'audio');
    }

    async function handleSocialSubmit(type, url, format = 'video', qualityLevel = 'max') {
      if (window._capzoneApiProbePromise) { try { await window._capzoneApiProbePromise; } catch (pe) {} }
      const btnId = type + 'SubmitBtn';
      const progId = type + 'ProgressCard';
      const resId = type + 'ResultArea';
      const barId = type + 'ProgressBar';
      const linkId = type + 'DownloadLink';

      document.getElementById(btnId).disabled = true;
      document.getElementById(progId).style.display = 'block';
      document.getElementById(resId).style.display = 'none';

      const clientId = type + '_' + Date.now();
      const es = setupProgressTracker(clientId, type, barId);

      try {
        const res = await fetch(`${window.API_BASE_URL || ''}/api/gateway?op=${type === 'fb' ? 'fb_dl' : 'tt_dl'}`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ op: type === 'fb' ? 'fb_dl' : 'tt_dl', url, clientId, format, qualityLevel })
        });
        const data = await res.json();
        es.close();
        if (data.downloadUrl) {
          const isAudioFormat = (format === 'audio');
          const ext = isAudioFormat ? 'mp3' : 'mp4';
          const platformName = (type === 'fb' ? 'Facebook' : 'TikTok');
          const rawTitle = (data.title && String(data.title).trim()) || (data.filename ? data.filename.replace(/\.[^/.]+$/, "") : `${platformName}_Media`);
          const safeDlFilename = buildCapZoneFileName({
            originalName: rawTitle,
            type: isAudioFormat ? 'audio' : 'video',
            ext: ext
          });
          const rawMediaUrl = window.formatMediaUrl ? window.formatMediaUrl(data.downloadUrl) : data.downloadUrl;
          const isLocalUpload = (data.downloadUrl.startsWith('/uploads/') || data.downloadUrl.startsWith('blob:'));
          const playablePreviewUrl = isLocalUpload
            ? rawMediaUrl
            : `${API_BASE_URL || ''}/api/proxy-download?url=${encodeURIComponent(data.downloadUrl)}&filename=${encodeURIComponent(safeDlFilename)}&inline=1`;
          const finalDlUrl = `${API_BASE_URL || ''}/api/proxy-download?url=${encodeURIComponent(data.downloadUrl)}&filename=${encodeURIComponent(safeDlFilename)}`;

          // In-Browser Live Video / Audio Player Preview
          const videoBox = document.getElementById(type + 'VideoPreviewBox');
          const audioBox = document.getElementById(type + 'AudioPreviewBox');
          const videoPlayer = document.getElementById(type + 'VideoPlayer');
          const audioPlayer = document.getElementById(type + 'AudioPlayer');
          const qBadge = document.getElementById(type + 'ResultQualityBadge');
          const resolvedSocialQ = data.qualityLabel || data.quality || '';
          if (qBadge) {
            qBadge.textContent = resolvedSocialQ || (isAudioFormat
              ? '320kbps MP3'
              : (type === 'tiktok' ? 'Max HD (No Watermark)' : 'Max Original HD MP4'));
          }

          if (format === 'video') {
            if (videoBox) videoBox.style.display = 'block';
            if (audioBox) audioBox.style.display = 'none';
            if (videoPlayer) {
              videoPlayer.preload = 'auto';
              videoPlayer.src = playablePreviewUrl;
              videoPlayer.load();
              if (window.CapZonePlayer) window.CapZonePlayer.syncSource(videoPlayer);
            }
          } else {
            if (audioBox) audioBox.style.display = 'block';
            if (videoBox) videoBox.style.display = 'none';
            if (audioPlayer) {
              audioPlayer.src = playablePreviewUrl;
              audioPlayer.load();
              if (window.CapZonePlayer) window.CapZonePlayer.syncSource(audioPlayer);
            }
          }
          if (!window._dlLogged) {
            const mediaType = isAudioFormat ? 'Audio' : 'Video';
            const projectTitle = `${platformName} ${isAudioFormat ? 'Audio' : 'Video'}${safeDlFilename ? ' (' + safeDlFilename + ')' : ''}`;

            window.saveToRecentProjects({
              id: data.projectId || undefined,
              type: mediaType,
              title: data.title || projectTitle,
              metadata: `${isAudioFormat ? 'Audio MP3' : 'Video MP4'} - ${resolvedSocialQ || 'Max HD'}`,
              media_url: finalDlUrl,
              payload: {
                url: url,
                downloadUrl: finalDlUrl,
                filename: safeDlFilename,
                type: type,
                format: format,
                qualityLevel: qualityLevel
              }
            });
            window._dlLogged = true;
            setTimeout(() => window._dlLogged = false, 1000);
          }
          document.getElementById(barId).style.width = '100%';
          // Build direct URL to server file in uploads/ if local, else proxy
          const diskFileName = (data.downloadUrl && data.downloadUrl.includes('/uploads/'))
            ? data.downloadUrl.split('/uploads/')[1]
            : (data.downloadUrl ? data.downloadUrl.split('/').pop() : (format === 'audio' ? 'social_audio.mp3' : 'social_video.mp4'));

          const resolvedDlUrl = (data.downloadUrl && data.downloadUrl.startsWith('/uploads/'))
            ? `${API_BASE_URL || ''}/api/download?file=${encodeURIComponent(diskFileName)}&name=${encodeURIComponent(safeDlFilename)}`
            : finalDlUrl;

          const detailsEl = document.getElementById(type + 'ResultDetails');
          if (detailsEl && data.title) {
            detailsEl.innerHTML = '<div class="flex items-start justify-between gap-3"><span class="text-slate-500 font-bold shrink-0">Title:</span><span class="font-black text-slate-900 text-right line-clamp-2" style="color:#0f172a !important;">' + String(data.title).replace(/</g, '&lt;') + '</span></div>';
          }
          const linkEl = document.getElementById(linkId);
          if (linkEl) {
            linkEl.style.display = 'flex';
            linkEl.href = resolvedDlUrl;
            linkEl.download = safeDlFilename;
            linkEl.setAttribute('download', safeDlFilename);
            const btnTitle = document.getElementById(type + 'DlBtnTitle');
            if (btnTitle) btnTitle.textContent = format === 'audio' ? 'Save MP3 Audio File' : 'Save MP4 HD Video';
            const btnSub = document.getElementById(type + 'DlBtnSub');
            if (btnSub) btnSub.textContent = safeDlFilename;
          }
          const progEl = document.getElementById(progId);
          if (progEl) progEl.style.display = 'none';
          const resEl = document.getElementById(resId);
          if (resEl) {
            resEl.style.display = 'block';
            try { resEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (e) {}
          }
        } else {
          document.getElementById(progId).style.display = 'none';
          const friendlyErr = getFriendlyMediaError(type, data.error);
          showPopup(friendlyErr, (type === 'fb' ? 'Facebook' : 'TikTok') + ' Notice', 'warning');
        }
      } catch (err) {
        es.close();
        document.getElementById(progId).style.display = 'none';
        const friendlyErr = getFriendlyMediaError(type, err.message);
        showPopup(friendlyErr, (type === 'fb' ? 'Facebook' : 'TikTok') + ' Notice', 'warning');
      } finally {
        document.getElementById(btnId).disabled = false;
      }
    }

    function switchImageTab(tab) {
      if (window.isImageTaskRunning) {
        showPopup('කරුණාකර වීඩියෝවක් තෝරන්න', 'Warning', 'warning');
        return;
      }
      document.getElementById('imageGenerateForm').style.display = tab === 'generate' ? 'block' : 'none';
      document.getElementById('imageEnhanceForm').style.display = tab === 'enhance' ? 'block' : 'none';
      document.getElementById('tabGenerate').className = tab === 'generate' ? 'px-4 py-2 text-sm font-bold text-amber-400 border-b-2 border-amber-400' : 'px-4 py-2 text-sm font-bold text-gray-400';
      document.getElementById('tabEnhance').className = tab === 'enhance' ? 'px-4 py-2 text-sm font-bold text-amber-400 border-b-2 border-amber-400' : 'px-4 py-2 text-sm font-bold text-gray-400';
      document.getElementById('imgResultArea').style.display = 'none';
    }

    async function handleImageGenerateSubmit(e) {
      e.preventDefault();
      const prompt = document.getElementById('imagePromptInput').value;
      if (!prompt) return;

      document.getElementById('imageGenerateBtn').disabled = true;
      document.getElementById('imgProgressCard').style.display = 'block';
      const statusEl = document.getElementById('imgStatusText');
      if (statusEl) statusEl.innerText = 'Initializing...';
      document.getElementById('imgResultArea').style.display = 'none';

      const clientId = 'img_' + Date.now();
      const es = setupProgressTracker(clientId, 'img', 'imgProgressBar');
      window.isImageTaskRunning = true;

      try {
        const res = await fetch(`${window.API_BASE_URL || ''}/api/generate-image`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ prompt, clientId })
        });
        const data = await res.json();

        if (data.success) {
          window.currentImageClientId = clientId;
        } else {
          showPopup(data.error || 'Failed', 'Error', 'error');
          es.close();
          document.getElementById('imageGenerateBtn').disabled = false;
          window.isImageTaskRunning = false;
        }
      } catch (err) {
        es.close();
        showPopup(err.message, 'Error', 'error');
        document.getElementById('imageGenerateBtn').disabled = false;
        window.isImageTaskRunning = false;
      }
    }

    function resetBgRemoverForm() {
      const form = document.getElementById('imageEnhanceForm');
      if (form) form.reset();
      const fileNameEl = document.getElementById('enhanceFileName');
      if (fileNameEl) fileNameEl.textContent = 'Click to Upload Image';
      const fileInput = document.getElementById('enhanceImageInput');
      if (fileInput) fileInput.value = '';
      const resultArea = document.getElementById('imgResultArea');
      if (resultArea) resultArea.style.display = 'none';
      const progressCard = document.getElementById('imgProgressCard');
      if (progressCard) progressCard.style.display = 'none';
      const btn = document.getElementById('imageEnhanceBtn');
      if (btn) btn.disabled = false;
      const previewEl = document.getElementById('imgResultPreview');
      if (previewEl) previewEl.src = '';
      if (window.lucide) window.lucide.createIcons();
    }
    window.resetBgRemoverForm = resetBgRemoverForm;

    async function handleImageEnhanceSubmit(e) {
      e.preventDefault();
      const fileInput = document.getElementById('enhanceImageInput');
      if (!fileInput.files[0]) { showPopup('Upload an image', 'Error', 'error'); return; }
      if (fileInput.files[0].size > 20 * 1024 * 1024) { showPopup('කරුණාකර 20MB ට වඩා කුඩා ඡායාරූපයක් ලබා දෙන්න.', 'File Too Large', 'error'); return; }

      document.getElementById('imageEnhanceBtn').disabled = true;
      document.getElementById('imgProgressCard').style.display = 'block';
      const statusEl = document.getElementById('imgStatusText');
      if (statusEl) statusEl.innerText = 'Removing background...';
      const resultArea = document.getElementById('imgResultArea');
      if (resultArea) resultArea.style.display = 'none';
      const previewEl = document.getElementById('imgResultPreview');
      if (previewEl) previewEl.src = '';

      const clientId = 'img_' + Date.now();
      const es = setupProgressTracker(clientId, 'img', 'imgProgressBar');
      window.isImageTaskRunning = true;
      const formData = new FormData();
      formData.append('image', fileInput.files[0]);

      try {
        formData.append('op', 'bg_remove');
        const res = await fetch(`${window.API_BASE_URL || ''}/api/gateway?op=bg_remove&clientId=${clientId}`, { method: 'POST', body: formData });
        const data = await res.json();

        if (data.success) {
          window.currentImageClientId = clientId;
        } else {
          showPopup('System Error, please contact developer', 'System Error', 'error');
          es.close();
          document.getElementById('imageEnhanceBtn').disabled = false;
          window.isImageTaskRunning = false;
        }
      } catch (err) {
        es.close();
        showPopup('System Error, please contact developer', 'System Error', 'error');
        document.getElementById('imageEnhanceBtn').disabled = false;
        window.isImageTaskRunning = false;
      }
    }

    window.allProjects = [];
    window.activeProjectFilter = 'all';
    window.activeModalProject = null;

    // Helper to format relative time nicely
    function formatTimeAgo(dateStr) {
      if (!dateStr) return 'Just now';
      const diffMs = Date.now() - new Date(dateStr).getTime();
      const diffMins = Math.floor(diffMs / 60000);
      if (diffMins < 1) return 'Just now';
      if (diffMins < 60) return `${diffMins}m ago`;
      const diffHours = Math.floor(diffMins / 60);
      if (diffHours < 24) return `${diffHours}h ago`;
      return new Date(dateStr).toLocaleDateString([], { month: 'short', day: 'numeric' });
    }

    // Sync generated work to Cloud / Telegram Backup & Refresh Web History
    window.saveToRecentProjects = async function (projectObj) {
      if (!projectObj) return;
      const email = (window.currentUserEmail || localStorage.getItem('capzone_user_email') || '').toLowerCase().trim();
      if (!email || !email.includes('@') || email === 'creator@capzone.top') return;

      // Optimistic prepend so it shows immediately without waiting for Telegram upload round-trip
      const localEntry = {
        id: projectObj.id || ('local_' + Date.now()),
        email: email,
        type: projectObj.type || 'Subtitle',
        title: projectObj.title || 'CapZone Project',
        metadata: projectObj.metadata || '',
        media_url: projectObj.media_url || '',
        payload: projectObj.payload || null,
        date: new Date().toISOString()
      };
      window.allProjects = [localEntry].concat((window.allProjects || []).filter(p => String(p.id) !== String(localEntry.id)));
      try { window.renderRecentProjects(); } catch (_) {}

      // If backend (e.g. /api/generate-srt or /api/translate-srt) already created projectId & triggered Telegram upload, just refresh list cleanly
      if (!projectObj.id) {
        try {
          await fetch(`${window.API_BASE_URL || ''}/api/user-projects`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'x-user-email': email },
            body: JSON.stringify({
              email,
              type: localEntry.type,
              title: localEntry.title,
              metadata: localEntry.metadata,
              media_url: localEntry.media_url,
              payload: localEntry.payload,
              date: localEntry.date
            })
          });
        } catch (e) {
          console.warn('[Cloud Project Save Notice]:', e && e.message);
        }
      }
      setTimeout(() => {
        if (typeof window.loadAndRenderProjects === 'function') window.loadAndRenderProjects(true);
      }, 2200);
    };

    // Filter projects by category chip
    window.filterProjects = function (category) {
      window.activeProjectFilter = category;
      document.querySelectorAll('.project-filter-btn').forEach(btn => {
        if (btn.getAttribute('data-filter') === category) {
          btn.className = 'project-filter-btn px-3 py-1 rounded-full bg-blue-600 text-white font-bold text-xs shadow-sm transition-all cursor-pointer';
        } else {
          btn.className = 'project-filter-btn px-3 py-1 rounded-full bg-white text-slate-600 border border-slate-200 hover:border-blue-300 font-bold text-xs transition-all cursor-pointer';
        }
      });
      window.renderRecentProjects();
    };

    // Load Cloud + Telegram-backed projects from backend & cache cleanly
    window.loadAndRenderProjects = async function (forceServer) {
      const email = (window.currentUserEmail || localStorage.getItem('capzone_user_email') || '').toLowerCase().trim();
      if (!email || !email.includes('@') || email === 'creator@capzone.top') {
        window.allProjects = [];
        try { window.renderRecentProjects([]); } catch (_) {}
        return;
      }

      const deletedKeysKey = 'capzone_deleted_keys_' + email;
      let deletedKeys = [];
      try { deletedKeys = JSON.parse(localStorage.getItem(deletedKeysKey) || '[]'); } catch (e) {}
      const deletedSet = new Set(deletedKeys.map(String));

      const cacheKey = 'capzone_projects_' + email;
      if (!forceServer) {
        try {
          const cachedRaw = localStorage.getItem(cacheKey);
          if (cachedRaw) {
            const cachedArr = JSON.parse(cachedRaw);
            if (Array.isArray(cachedArr) && cachedArr.length > 0) {
              window.allProjects = cachedArr.filter(p => p && !deletedSet.has(String(p.id)) && (!p.telegram_msg_id || !deletedSet.has(String(p.telegram_msg_id))));
              window.renderRecentProjects();
            }
          }
        } catch (_) {}
      }

      try {
        if (window._capzoneApiProbePromise) { try { await window._capzoneApiProbePromise; } catch(_){} }
        const res = await fetch(`${window.API_BASE_URL || ''}/api/user-projects?email=${encodeURIComponent(email)}&_t=${Date.now()}`, {
          headers: { 'x-user-email': email }
        });
        if (res && res.ok) {
          const rows = await res.json();
          if (Array.isArray(rows)) {
            window.allProjects = rows.filter(p => p && !deletedSet.has(String(p.id)) && (!p.telegram_msg_id || !deletedSet.has(String(p.telegram_msg_id))));
            try { localStorage.setItem(cacheKey, JSON.stringify(window.allProjects.slice(0, 40))); } catch (_) {}
            window.renderRecentProjects();
          }
        }
      } catch (e) {
        console.warn('[Cloud History Fetch Notice]:', e && e.message);
      }
    };

    // Render projects list in sidebar with rich preview cards & action buttons
    window.renderRecentProjects = function (listToRender) {
      const container = document.getElementById('recentProjectsContainer');
      if (!container) return;

      const projects = listToRender || window.allProjects || [];
      const badge = document.getElementById('projectCountBadge');
      if (badge) badge.innerText = projects.length;
      const dockBadge = document.getElementById('mobileDockBadge');
      if (dockBadge) {
        dockBadge.innerText = projects.length;
        dockBadge.style.display = projects.length > 0 ? 'flex' : 'none';
      }

      // Filter by active category
      let filtered = projects;
      if (window.activeProjectFilter && window.activeProjectFilter !== 'all') {
        const cat = window.activeProjectFilter;
        filtered = projects.filter(p => {
          if (cat === 'Image') return p.type === 'Image' || p.type === 'Background';
          if (cat === 'Video') return p.type === 'Video' && p.type !== 'Audio' && !(p.metadata && p.metadata.includes('MP3'));
          if (cat === 'Audio') return p.type === 'Audio' || (p.metadata && (p.metadata.includes('MP3') || p.metadata.includes('Audio')));
          if (cat === 'Subtitle') return p.type === 'Subtitle';
          if (cat === 'Script') return p.type === 'Script';
          return p.type === cat;
        });
      }

      // Deduplicate consecutive or identical projects (by source URL, media URL, or normalized title)
      const uniqueList = [];
      const seenMap = new Map();
      for (const p of filtered) {
        if (!p) continue;
        let normTitle = (p.title || '')
          .toLowerCase()
          .replace(/^(facebook|tiktok)\s*(audio|video)?\s*/i, '')
          .replace(/\.(mp3|mp4|webm|wav|srt|png|jpg|jpeg)$/i, '')
          .replace(/[\(\)\[\]_\-\s]+/g, '')
          .trim();

        let payloadUrl = '';
        if (p.payload) {
          let pl = typeof p.payload === 'string' ? null : p.payload;
          if (!pl) { try { pl = JSON.parse(p.payload); } catch (e) { } }
          if (pl) payloadUrl = pl.url || pl.filename || '';
        }

        let dedupKey = '';
        if (p.type === 'Audio' || p.type === 'Video') {
          // Both Audio and Video of the same media will collapse cleanly into a single card
          dedupKey = payloadUrl || normTitle || String(p.id);
        } else {
          dedupKey = `${p.type || ''}_${payloadUrl || normTitle || String(p.id)}`;
        }

        if (!seenMap.has(dedupKey)) {
          seenMap.set(dedupKey, true);
          uniqueList.push(p);
        }
      }
      filtered = uniqueList;

      if (!filtered || filtered.length === 0) {
        container.innerHTML = `
          <div class="w-full flex flex-col items-center justify-center py-8 rounded-2xl bg-slate-50 border border-dashed border-blue-200">
            <div class="w-12 h-12 bg-blue-100 rounded-2xl flex items-center justify-center mb-2.5 text-blue-600">
              <i data-lucide="folder-open" class="w-6 h-6"></i>
            </div>
            <p class="text-slate-700 text-xs font-extrabold">තවම සෑදූ Subtitles හෝ Media ගොනු නොමැත</p>
            <p class="text-[11px] text-slate-500 mt-0.5 text-center">ඔබ සෑදූ SRT සහ Download ගොනු මෙහි සුරැකිව දිස්වේ.</p>
          </div>`;
        if (window.lucide) window.lucide.createIcons();
        if (typeof window.renderProfileProjectsList === 'function') window.renderProfileProjectsList();
        return;
      }

      const icons = {
        'Subtitle': 'subtitles',
        'Script': 'file-text',
        'Image': 'image',
        'Video': 'video',
        'Audio': 'headphones',
        'Background': 'image-minus'
      };
      const colors = {
        'Subtitle': 'bg-blue-100 text-blue-700 border-blue-200',
        'Script': 'bg-amber-100 text-amber-800 border-amber-200',
        'Image': 'bg-sky-100 text-sky-700 border-sky-200',
        'Video': 'bg-cyan-100 text-cyan-800 border-cyan-200',
        'Audio': 'bg-emerald-100 text-emerald-700 border-emerald-200',
        'Background': 'bg-teal-100 text-teal-700 border-teal-200'
      };
      const esc = (s) => String(s || '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

      let htmlOut = '';
      filtered.forEach(p => {
        const isAudio = p.type === 'Audio' || (p.metadata && (p.metadata.includes('MP3') || p.metadata.includes('Audio')));
        const displayType = isAudio ? 'Audio' : (p.type || 'Media');
        const icon = icons[displayType] || 'folder';
        const colorClass = colors[displayType] || 'bg-slate-100 text-slate-700 border-slate-200';
        const formattedMedia = window.formatMediaUrl(p.media_url);
        const hasThumb = (p.type === 'Image' || p.type === 'Background') && formattedMedia;
        const timeStr = formatTimeAgo(p.date);
        const safeTitle = esc(p.title || (p.payload && p.payload.filename) || (p.payload && p.payload.url) || (displayType + ' Project'));
        const tgBadge = p.telegram_file_id
          ? '<span class="text-[9px] font-black px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 shrink-0">Saved</span>'
          : '<span class="text-[9px] font-bold px-1.5 py-0.5 rounded bg-sky-100 text-sky-700 shrink-0">Saved</span>';

        let thumbnailHtml = '';
        if (hasThumb) {
          thumbnailHtml = `
            <div class="w-11 h-11 rounded-xl overflow-hidden bg-slate-100 border border-slate-200 flex-shrink-0 flex items-center justify-center">
              <img src="${formattedMedia}" loading="lazy" alt="${safeTitle}" class="w-full h-full object-contain p-0.5" onerror="this.onerror=null; this.src='logo.jpg';">
            </div>`;
        } else {
          thumbnailHtml = `
            <div class="w-11 h-11 rounded-xl flex items-center justify-center ${colorClass} border flex-shrink-0">
              <i data-lucide="${icon}" class="w-5 h-5"></i>
            </div>`;
        }

        htmlOut += `
          <div class="cz-history-card shrink-0 snap-start group relative p-3.5 rounded-2xl bg-slate-50/70 hover:bg-white border border-slate-200 hover:border-blue-400 hover:shadow-md transition-all cursor-pointer flex items-center justify-between gap-2.5 shadow-xs" onclick="window.openProjectDetailsModal('${esc(p.id)}')">
            <div class="flex items-center gap-3 min-w-0 flex-1">
              ${thumbnailHtml}
              <div class="flex-1 min-w-0 flex flex-col justify-center">
                <h4 class="text-slate-900 font-extrabold text-xs sm:text-[13px] truncate group-hover:text-blue-700 transition-colors" title="${safeTitle}">${safeTitle}</h4>
                <div class="flex items-center gap-1.5 flex-wrap mt-1">
                  <span class="text-[9px] uppercase font-extrabold px-1.5 py-0.5 rounded border shrink-0 ${colorClass}">${esc(displayType)}</span>
                  ${tgBadge}
                  <span class="text-[10px] text-slate-500 flex items-center gap-1 shrink-0"><i data-lucide="clock" class="w-2.5 h-2.5"></i> ${timeStr}</span>
                </div>
              </div>
            </div>

            <div class="flex items-center gap-1 flex-shrink-0">
              <button type="button" onclick="event.stopPropagation(); window.downloadProjectMedia('${esc(p.id)}')" title="Download File" class="p-1.5 rounded-lg bg-emerald-100 hover:bg-emerald-200 text-emerald-700 transition-colors cursor-pointer" aria-label="Download">
                <i data-lucide="download" class="w-3.5 h-3.5"></i>
              </button>
              <button type="button" onclick="event.stopPropagation(); window.openProjectDetailsModal('${esc(p.id)}')" title="Preview Project" class="p-1.5 rounded-lg bg-blue-100 hover:bg-blue-200 text-blue-700 transition-colors cursor-pointer" aria-label="Preview">
                <i data-lucide="eye" class="w-3.5 h-3.5"></i>
              </button>
              <button type="button" onclick="event.stopPropagation(); window.deleteUserProject('${esc(p.id)}')" title="Delete Project" class="p-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 transition-colors cursor-pointer" aria-label="Delete">
                <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
              </button>
            </div>
          </div>`;
      });

      container.innerHTML = htmlOut;
      if (window.lucide) window.lucide.createIcons({ root: container });
      if (typeof window.renderProfileProjectsList === 'function') window.renderProfileProjectsList();
    };

    // Switch between Studios and Projects History on Mobile
    window.currentMobileView = 'studio';
    window.switchMobileView = function (view) {
      window.currentMobileView = view;
      const aside = document.getElementById('projectsSidebar');
      const studioArea = document.getElementById('studioMainArea');
      const btnStudio = document.getElementById('mobileTabStudioBtn');
      const btnProjects = document.getElementById('mobileTabProjectsBtn');
      const dockStudio = document.getElementById('mobileDockStudio');
      const dockProjects = document.getElementById('mobileDockProjects');

      if (view === 'projects') {
        if (aside) {
          aside.classList.remove('hidden');
          aside.classList.add('block');
        }
        if (studioArea) {
          studioArea.classList.add('hidden');
          studioArea.classList.remove('flex');
        }
        if (btnProjects) {
          btnProjects.className = "py-3 px-3 rounded-xl transition-all duration-300 flex items-center justify-center gap-2 bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow-[0_0_20px_rgba(99,102,241,0.5)] active:scale-95";
        }
        if (btnStudio) {
          btnStudio.className = "py-3 px-3 rounded-xl transition-all duration-300 flex items-center justify-center gap-2 text-gray-300 hover:text-white hover:bg-white/5 active:scale-95";
        }
        if (dockProjects) {
          dockProjects.classList.add('text-indigo-400');
          dockProjects.classList.remove('text-gray-400');
        }
        if (dockStudio) {
          dockStudio.classList.remove('text-indigo-400');
          dockStudio.classList.add('text-gray-400');
        }
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else {
        if (aside) {
          aside.classList.add('hidden');
          aside.classList.remove('block');
        }
        if (studioArea) {
          studioArea.classList.remove('hidden');
          studioArea.classList.add('flex');
        }
        if (btnStudio) {
          btnStudio.className = "py-3 px-3 rounded-xl transition-all duration-300 flex items-center justify-center gap-2 bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow-[0_0_20px_rgba(99,102,241,0.5)] active:scale-95";
        }
        if (btnProjects) {
          btnProjects.className = "py-3 px-3 rounded-xl transition-all duration-300 flex items-center justify-center gap-2 text-gray-300 hover:text-white hover:bg-white/5 active:scale-95";
        }
        if (dockStudio) {
          dockStudio.classList.add('text-indigo-400');
          dockStudio.classList.remove('text-gray-400');
        }
        if (dockProjects) {
          dockProjects.classList.remove('text-indigo-400');
          dockProjects.classList.add('text-gray-400');
        }
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
      if (window.lucide) lucide.createIcons();
    };

    // Open Project Details & Studio Modal with Rich Previews
    window.openProjectDetailsModal = function (projectId) {
      const p = (window.allProjects || []).find(item => String(item.id) === String(projectId));
      if (!p) return;
      window.activeModalProject = p;

      const modal = document.getElementById('projectDetailModal');
      const content = document.getElementById('projectDetailContent');
      if (!modal || !content) return;

      const isAudio = (p.type === 'Audio') || (p.metadata && (p.metadata.includes('MP3') || p.metadata.includes('Audio'))) || (p.media_url && p.media_url.endsWith('.mp3'));
      const displayType = isAudio ? 'AUDIO' : (p.type || 'PROJECT').toUpperCase();

      document.getElementById('projectModalTitle').innerText = p.title || 'Untitled Project';
      document.getElementById('projectModalTypeBadge').innerText = displayType;
      document.getElementById('projectModalDate').innerHTML = `<i data-lucide="clock" class="w-3 h-3"></i> ${new Date(p.date || Date.now()).toLocaleString()}`;

      const formatEl = document.getElementById('projectModalFormatText');
      if (formatEl) formatEl.innerText = p.metadata || (isAudio ? 'MP3 Audio' : 'HD Processed');

      // Handle preview areas
      const mediaArea = document.getElementById('projectModalMediaArea');
      const imgEl = document.getElementById('projectModalImage');
      const vidBox = document.getElementById('projectModalVideoBox');
      const vidEl = document.getElementById('projectModalVideo');
      const directLink = document.getElementById('projectModalVideoDirectLink');
      const audBox = document.getElementById('projectModalAudioBox');
      const audEl = document.getElementById('projectModalAudio');
      const audTitle = document.getElementById('projectModalAudioTitle');
      const textArea = document.getElementById('projectModalTextArea');
      const textContent = document.getElementById('projectModalTextContent');
      const textLabel = document.getElementById('projectModalTextLabel');
      const textMeta = document.getElementById('projectModalTextMeta');

      if (mediaArea) mediaArea.classList.add('hidden');
      if (imgEl) imgEl.classList.add('hidden');
      if (vidBox) vidBox.classList.add('hidden');
      if (audBox) audBox.classList.add('hidden');
      if (textArea) textArea.classList.add('hidden');

      const formattedMedia = window.formatMediaUrl(p.media_url);
      const isImage = (p.type === 'Image' || p.type === 'Background') && formattedMedia;
      const isVideo = (p.type === 'Video') && formattedMedia && !isAudio;

      if (isImage && imgEl && mediaArea) {
        imgEl.src = formattedMedia;
        imgEl.classList.remove('hidden');
        mediaArea.classList.remove('hidden');
        if (p.type === 'Background') {
          mediaArea.style.backgroundColor = '#1a202c';
          mediaArea.style.backgroundImage = 'repeating-conic-gradient(#2d3748 0% 25%, #1a202c 0% 50%)';
          mediaArea.style.backgroundSize = '16px 16px';
        } else {
          mediaArea.style.backgroundColor = '';
          mediaArea.style.backgroundImage = '';
          mediaArea.style.backgroundSize = '';
        }
      } else if (isAudio && audBox && audEl && mediaArea) {
        mediaArea.style.backgroundColor = '';
        mediaArea.style.backgroundImage = '';
        mediaArea.style.backgroundSize = '';
        audEl.src = formattedMedia;
        if (audTitle) audTitle.innerText = p.title || 'Audio Recording';
        audBox.classList.remove('hidden');
        mediaArea.classList.remove('hidden');
      } else if (isVideo && vidBox && vidEl && mediaArea) {
        mediaArea.style.backgroundColor = '';
        mediaArea.style.backgroundImage = '';
        mediaArea.style.backgroundSize = '';
        vidEl.src = formattedMedia;
        if (directLink) directLink.href = formattedMedia;
        vidBox.classList.remove('hidden');
        mediaArea.classList.remove('hidden');
      }

      // Format readable text for scripts or subtitles
      let readableText = '';
      let parsedPayload = null;
      if (p.payload) {
        try { parsedPayload = typeof p.payload === 'string' ? JSON.parse(p.payload) : p.payload; } catch (e) { }
      }

      if (parsedPayload && parsedPayload.scriptText) {
        readableText = parsedPayload.scriptText;
        if (textLabel) textLabel.innerText = 'Generated Script (Sinhala)';
        if (textMeta) textMeta.innerText = `${readableText.length} characters`;
      } else if (parsedPayload && parsedPayload.srt) {
        readableText = parsedPayload.srt;
        if (textLabel) textLabel.innerText = 'Subtitles Content (.SRT)';
        const linesCount = readableText.split('\n').filter(l => l.trim()).length;
        if (textMeta) textMeta.innerText = `${linesCount} lines`;
      } else if (parsedPayload && parsedPayload.data) {
        readableText = JSON.stringify(parsedPayload.data, null, 2);
        if (textLabel) textLabel.innerText = 'Project Data';
      } else if (p.metadata && p.metadata !== 'Processed successfully' && !p.metadata.includes('MP3') && !p.metadata.includes('MP4')) {
        readableText = p.metadata;
        if (textLabel) textLabel.innerText = 'Project Details';
      }

      if (readableText && textContent && textArea) {
        textContent.innerText = readableText;
        textArea.classList.remove('hidden');
      }

      modal.style.display = 'flex';
      modal.classList.remove('hidden');
      modal.classList.add('flex');
      document.body.classList.add('overflow-hidden');
      setTimeout(() => {
        modal.classList.remove('opacity-0');
        content.classList.remove('scale-95');
        content.classList.add('scale-100');
        if (window.lucide) window.lucide.createIcons();
      }, 10);
    };

    window.closeProjectDetailModal = function () {
      const modal = document.getElementById('projectDetailModal');
      const content = document.getElementById('projectDetailContent');
      if (!modal || !content) return;

      modal.classList.add('opacity-0');
      content.classList.remove('scale-100');
      content.classList.add('scale-95');
      setTimeout(() => {
        modal.classList.remove('flex');
        modal.classList.add('hidden');
        modal.style.display = 'none';
        document.body.classList.remove('overflow-hidden');

        // Pause audio/video cleanly
        const vidEl = document.getElementById('projectModalVideo');
        if (vidEl) { vidEl.pause(); vidEl.removeAttribute('src'); vidEl.load(); }
        const audEl = document.getElementById('projectModalAudio');
        if (audEl) { audEl.pause(); audEl.removeAttribute('src'); audEl.load(); }
      }, 250);
    };

    // Re-Edit Project in its corresponding Studio
    window.reEditActiveProject = function () {
      if (!window.activeModalProject) return;
      window.reEditProject(window.activeModalProject.id);
    };

    window.reEditProject = function (projectId) {
      const p = (window.allProjects || []).find(item => String(item.id) === String(projectId));
      if (!p) return;

      window.closeProjectDetailModal();
      let payload = null;
      if (p.payload) {
        try { payload = typeof p.payload === 'string' ? JSON.parse(p.payload) : p.payload; } catch (e) { }
      }

      if (p.type === 'Script') {
        if (typeof openModal === 'function') openModal('scraperSrtModal');
        const topicInp = document.getElementById('scriptTopic');
        const previewEl = document.getElementById('scriptOutputPreview');
        if (topicInp) topicInp.value = (payload && payload.topic) ? payload.topic : p.title;
        if (previewEl && payload && payload.scriptText) {
          previewEl.value = payload.scriptText;
          const resArea = document.getElementById('scraperSrtResultArea');
          if (resArea) resArea.style.display = 'block';
        }
        if (typeof showPopup === 'function') showPopup('Script එක Writer වෙත යවන ලදී!', 'Script Active', 'success');
      } else if (p.type === 'Subtitle') {
        if (typeof openModal === 'function') openModal('srtModal');
        if (payload && payload.srt) {
          const blob = new Blob([payload.srt], { type: 'text/plain' });
          const dlLink = document.getElementById('srtDownloadLink');
          if (dlLink) {
            dlLink.href = URL.createObjectURL(blob);
            const isEnglish = (p.metadata && p.metadata.toLowerCase().includes('english')) || (payload && payload.language && payload.language.toLowerCase().includes('english'));
            const langLabel = isEnglish ? 'English' : 'Sinhala';
            dlLink.download = buildCapZoneFileName({
              originalName: p.title || 'Subtitles',
              type: 'srt',
              lang: langLabel
            });
          }
          const resArea = document.getElementById('srtResultArea');
          if (resArea) resArea.style.display = 'block';
        }
        if (typeof showPopup === 'function') showPopup('Subtitles සාර්ථකව Copy කළා!', 'Copied', 'success');
      } else if (p.type === 'Image' || p.type === 'Background') {
        if (typeof openModal === 'function') openModal('bgRemoverModal');
        if (typeof showPopup === 'function') showPopup('Background Remover Studio එක ක්‍රියාත්මකයි!', 'Studio Active', 'success');
      } else if (p.type === 'Video' || p.type === 'Audio') {
        if (payload && payload.type === 'tiktok') {
          if (typeof openModal === 'function') openModal('tiktokModal');
          if (payload.url && document.getElementById('tiktokUrlInput')) document.getElementById('tiktokUrlInput').value = payload.url;
        } else {
          if (typeof openModal === 'function') openModal('fbModal');
          if (payload && payload.url && document.getElementById('fbUrlInput')) document.getElementById('fbUrlInput').value = payload.url;
        }
        if (typeof showPopup === 'function') showPopup('Media Downloader Studio ක්‍රියාත්මකයි!', 'Studio Active', 'success');
      }
    };

    // Download Active Project Media
    window.downloadActiveProjectMedia = function () {
      if (!window.activeModalProject) return;
      window.downloadProjectMedia(window.activeModalProject.id);
    };

    window.downloadProjectMedia = function (projectId) {
      const p = (window.allProjects || []).find(item => String(item.id) === String(projectId));
      if (!p) return;

      let payload = null;
      if (p.payload) {
        try { payload = typeof p.payload === 'string' ? JSON.parse(p.payload) : p.payload; } catch (e) { }
      }

      // 1. Direct instant text download for Subtitles
      if ((p.type === 'Subtitle' || (p.metadata && p.metadata.includes('Subtitles'))) && payload && payload.srt) {
        const blob = new Blob([payload.srt], { type: 'text/plain;charset=utf-8' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        const isEnglish = (p.metadata && p.metadata.toLowerCase().includes('english')) || (payload && payload.language && payload.language.toLowerCase().includes('english'));
        const langLabel = isEnglish ? 'English' : 'Sinhala';
        const srtTitle = buildCapZoneFileName({
          originalName: p.title || 'Subtitles',
          type: 'srt',
          lang: langLabel
        });
        a.download = srtTitle;
        document.body.appendChild(a);
        a.click();
        setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 200);
        if (typeof showPopup === 'function') showPopup('SRT Subtitles ගොනුව බාගත වීම ආරම්භ විය!', 'බාගත කිරීම සාර්ථකයි', 'success');
        return;
      }

      // 2. Direct instant text download for Scripts
      if (p.type === 'Script' && payload && payload.scriptText) {
        const blob = new Blob([payload.scriptText], { type: 'text/plain;charset=utf-8' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        const scriptTitle = buildCapZoneFileName({
          originalName: p.title || 'Script',
          type: 'script',
          ext: 'txt'
        });
        a.download = scriptTitle;
        document.body.appendChild(a);
        a.click();
        setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 200);
        if (typeof showPopup === 'function') showPopup('Script ගොනුව බාගත වීම ආරම්භ විය!', 'බාගත කිරීම සාර්ථකයි', 'success');
        return;
      }

      // 3. Media files (MP4 Video, MP3 Audio, PNG Background, JPG Image, SRT)
      const formattedMedia = window.formatMediaUrl(p.media_url);
      if (formattedMedia) {
        let ext = '.mp4';
        let mediaType = 'video';
        if (p.type === 'Background' || (formattedMedia && formattedMedia.endsWith('.png'))) { ext = '.png'; mediaType = 'nobg'; }
        else if (p.type === 'Image' || (formattedMedia && (formattedMedia.endsWith('.jpg') || formattedMedia.endsWith('.jpeg')))) { ext = '.jpg'; mediaType = 'image'; }
        else if (p.type === 'Audio' || (formattedMedia && formattedMedia.endsWith('.mp3')) || (p.metadata && p.metadata.includes('MP3'))) { ext = '.mp3'; mediaType = 'audio'; }
        else if (p.type === 'Subtitle' || (formattedMedia && formattedMedia.endsWith('.srt'))) { ext = '.srt'; mediaType = 'srt'; }

        const isEnglish = (p.metadata && p.metadata.toLowerCase().includes('english')) || (payload && payload.language && payload.language.toLowerCase().includes('english'));
        const langLabel = isEnglish ? 'English' : 'Sinhala';
        let cleanTitle = buildCapZoneFileName({
          originalName: p.title || 'CapZone_Project',
          type: mediaType,
          lang: langLabel,
          ext: ext.replace('.', '')
        });

        fetch(formattedMedia)
          .then(res => res.blob())
          .then(blob => {
            const mimeType = ext === '.png' ? 'image/png'
              : ext === '.mp3' ? 'audio/mpeg'
                : ext === '.jpg' ? 'image/jpeg'
                  : ext === '.srt' ? 'text/plain'
                    : 'video/mp4';
            const typedBlob = new Blob([blob], { type: mimeType });
            const blobUrl = URL.createObjectURL(typedBlob);
            const a = document.createElement('a');
            a.href = blobUrl;
            a.download = cleanTitle;
            document.body.appendChild(a);
            a.click();
            setTimeout(() => {
              URL.revokeObjectURL(blobUrl);
              a.remove();
            }, 200);
            if (typeof showPopup === 'function') showPopup('ගොනුව සාර්ථකව බාගත වෙමින් පවතී!', 'Download Active', 'success');
          })
          .catch(() => {
            const a = document.createElement('a');
            a.href = formattedMedia;
            a.download = cleanTitle;
            document.body.appendChild(a);
            a.click();
            a.remove();
          });
      } else {
        if (typeof showPopup === 'function') showPopup('බාගත කිරීමට File එකක් නොමැත.', 'තොරතුරු', 'info');
      }
    };

    // Delete User Project
    window.deleteActiveProjectModal = function () {
      if (!window.activeModalProject) return;
      window.deleteUserProject(window.activeModalProject.id);
    };

    window.deleteUserProject = function (projectId) {
      const email = window.currentUserEmail || localStorage.getItem('capzone_user_email') || 'creator@capzone.top';
      window.customConfirm('මෙම Project එක සම්පූර්ණයෙන්ම Delete කිරීමට අවශ්‍ය බව තහවුරු කරන්න.', () => {
        const p = (window.allProjects || []).find(item => String(item.id) === String(projectId));
        const pTitle = p ? (p.title || '') : '';
        const pType = p ? (p.type || '') : '';
        const pTgMsgId = p ? (p.telegram_msg_id || '') : '';
        const pMediaUrl = p ? (p.media_url || '') : '';

        // 1. Maintain persistent deletion blacklist in localStorage
        const deletedKeysKey = 'capzone_deleted_keys_' + email;
        let deletedKeys = [];
        try { deletedKeys = JSON.parse(localStorage.getItem(deletedKeysKey) || '[]'); } catch (e) { }
        if (projectId) deletedKeys.push(String(projectId));
        if (pTgMsgId) deletedKeys.push(String(pTgMsgId));
        if (deletedKeys.length > 200) deletedKeys = deletedKeys.slice(-200);
        localStorage.setItem(deletedKeysKey, JSON.stringify(deletedKeys));

        // 2. Remove immediately from local state & cache
        window.allProjects = (window.allProjects || []).filter(item => {
          if (String(item.id) === String(projectId)) return false;
          if (pTgMsgId && String(item.telegram_msg_id) === String(pTgMsgId)) return false;
          return true;
        });

        const cacheKey = 'capzone_projects_' + email;
        localStorage.setItem(cacheKey, JSON.stringify(window.allProjects));
        window.renderRecentProjects();
        window.closeProjectDetailModal();

        // 3. Send DELETE to server with all matching criteria
        try {
          const deleteUrl = `${window.API_BASE_URL || ''}/api/user-projects?id=${encodeURIComponent(projectId)}&email=${encodeURIComponent(email)}&tg_msg_id=${encodeURIComponent(pTgMsgId)}&title=${encodeURIComponent(pTitle)}&type=${encodeURIComponent(pType)}`;
          fetch(deleteUrl, {
            method: 'DELETE',
            headers: {
              'Content-Type': 'application/json',
              'x-user-email': email
            }
          }).catch(e => console.warn('Could not delete project from cloud DB:', e));
        } catch (e) { }

        if (typeof showPopup === 'function') showPopup('Project එක ඔබගේ ගිණුමෙන් සාර්ථකව ඉවත් කරන ලදී!', 'Project Deleted', 'success');
      });
    };

    window.copyProjectText = function () {
      const textEl = document.getElementById('projectModalTextContent');
      if (!textEl || !textEl.innerText) return;
      navigator.clipboard.writeText(textEl.innerText).then(() => {
        if (typeof showPopup === 'function') showPopup('Content එක සාර්ථකව Copy විය!', 'Copied', 'success');
      });
    };

    window.toggleApi = function () {};
    window.updateApiToggleUI = function () {};

    // 🔔 Notice Modal Controllers
    function openNoticeModal() {
      if (localStorage.getItem('capzone_dismiss_notice_modal') === 'true') {
        return;
      }
      const modal = document.getElementById('capzoneNoticeModal');
      if (modal) {
        modal.classList.remove('opacity-0', 'pointer-events-none');
        const box = modal.querySelector('div');
        if (box) {
          box.classList.remove('scale-95');
          box.classList.add('scale-100');
        }
      }
    }

    function closeNoticeModal() {
      const chk = document.getElementById('dontShowNoticeAgain');
      if (chk && chk.checked) {
        localStorage.setItem('capzone_dismiss_notice_modal', 'true');
      }
      const modal = document.getElementById('capzoneNoticeModal');
      if (modal) {
        modal.classList.add('opacity-0', 'pointer-events-none');
        const box = modal.querySelector('div');
        if (box) {
          box.classList.remove('scale-100');
          box.classList.add('scale-95');
        }
      }
    }
    window.openNoticeModal = openNoticeModal;
    window.closeNoticeModal = closeNoticeModal;

    // 🎬 Video Edit Under Development Modal Controllers
    function openVideoEditDevModal(event) {
      if (event && event.preventDefault) event.preventDefault();
      const modal = document.getElementById('videoEditDevModal');
      if (modal) {
        modal.classList.remove('opacity-0', 'pointer-events-none');
        const box = modal.querySelector('div');
        if (box) {
          box.classList.remove('scale-95');
          box.classList.add('scale-100');
        }
      }
    }

    function closeVideoEditDevModal() {
      const modal = document.getElementById('videoEditDevModal');
      if (modal) {
        modal.classList.add('opacity-0', 'pointer-events-none');
        const box = modal.querySelector('div');
        if (box) {
          box.classList.remove('scale-100');
          box.classList.add('scale-95');
        }
      }
    }
    window.openVideoEditDevModal = openVideoEditDevModal;
    window.closeVideoEditDevModal = closeVideoEditDevModal;

    // 🔀 Unified Mobile Tab Switcher
    window.switchTab = function(tab) {
      if (tab === 'subtitles' || tab === 'srt') window.switchView('view-captions');
      else if (tab === 'youtube') window.switchView('view-youtube');
      else if (tab === 'downloader') window.switchView('view-youtube');
      else if (tab === 'facebook' || tab === 'fb') window.switchView('view-facebook');
      else if (tab === 'tiktok' || tab === 'tt') window.switchView('view-tiktok');
      else if (tab === 'translate') window.switchView('view-translate');
      else if (tab === 'converter') window.switchView('view-converter-studio');
      else if (tab === 'bg' || tab === 'image') window.switchView('view-bg-remover');
      else window.switchView('view-home');
    };

    document.addEventListener('DOMContentLoaded', () => {
      if (typeof window.loadAndRenderProjects === 'function') {
        window.loadAndRenderProjects();
      }
      setInterval(() => {
        if (document.visibilityState === 'visible' && typeof window.loadAndRenderProjects === 'function') {
          window.loadAndRenderProjects();
        }
      }, 45000);

      // Boot hook cleanly without forcing notice blocker popup
    });

    let customDialogCallback = null;

    function showCustomDialog(options) {
      const modal = document.getElementById('customDialogModal');
      const backdrop = document.getElementById('customDialogBackdrop');
      const content = document.getElementById('customDialogContent');
      const title = document.getElementById('customDialogTitle');
      const message = document.getElementById('customDialogMessage');
      const cancelBtn = document.getElementById('customDialogCancelBtn');
      const confirmBtn = document.getElementById('customDialogConfirmBtn');
      const icon = document.getElementById('customDialogIcon');

      title.innerText = options.title || 'Notice';
      message.innerText = options.message || '';
      customDialogCallback = options.onConfirm || null;

      if (options.type === 'confirm') {
        cancelBtn.classList.remove('hidden');
        confirmBtn.innerText = options.confirmText || 'Yes, Delete';
        if (options.isPayment) {
          icon.className = 'w-16 h-16 rounded-full bg-gradient-to-tr from-amber-500 to-orange-500 flex items-center justify-center mb-4 shadow-lg shadow-amber-500/30';
          icon.innerHTML = '<i data-lucide="zap" class="w-8 h-8 text-white"></i>';
        } else {
          icon.className = 'w-16 h-16 rounded-full bg-gradient-to-tr from-red-500 to-pink-500 flex items-center justify-center mb-4 shadow-lg shadow-red-500/30';
          icon.innerHTML = '<i data-lucide="trash-2" class="w-8 h-8 text-white"></i>';
        }
      } else {
        cancelBtn.classList.add('hidden');
        confirmBtn.innerText = 'OK';
        icon.className = 'w-16 h-16 rounded-full bg-gradient-to-tr from-blue-500 to-cyan-500 flex items-center justify-center mb-4 shadow-lg shadow-blue-500/30';
        icon.innerHTML = '<i data-lucide="info" class="w-8 h-8 text-white"></i>';
      }

      if (window.lucide) window.lucide.createIcons();

      modal.classList.remove('hidden');
      modal.classList.add('flex');
      setTimeout(() => {
        backdrop.classList.remove('opacity-0');
        content.classList.remove('scale-95', 'opacity-0');
      }, 10);
    }

    function closeCustomDialog() {
      const modal = document.getElementById('customDialogModal');
      const backdrop = document.getElementById('customDialogBackdrop');
      const content = document.getElementById('customDialogContent');

      backdrop.classList.add('opacity-0');
      content.classList.add('scale-95', 'opacity-0');
      setTimeout(() => {
        modal.classList.add('hidden');
        modal.classList.remove('flex');
      }, 300);
    }

    document.getElementById('customDialogCancelBtn')?.addEventListener('click', closeCustomDialog);
    document.getElementById('customDialogConfirmBtn')?.addEventListener('click', () => {
      closeCustomDialog();
      if (customDialogCallback) customDialogCallback();
    });

    window.customAlert = (msg) => showCustomDialog({ title: 'Information', message: msg, type: 'alert' });
    window.customConfirm = (msg, cb) => showCustomDialog({ title: 'Confirmation', message: msg, type: 'confirm', onConfirm: cb });

    // Filter Studio Tools by Category (Exact Filter Logic)
    window.currentCategoryFilter = 'all';
    window.filterStudioCategory = function(cat, btn) {
      window.currentCategoryFilter = cat;
      const pills = document.querySelectorAll('.cat-filter-pill');
      pills.forEach(p => {
        p.classList.remove('bg-amber-100', 'text-amber-900', 'border-amber-300', 'shadow-sm');
        p.classList.add('bg-white', 'text-slate-600', 'border-slate-200');
      });
      if (btn) {
        btn.classList.remove('bg-white', 'text-slate-600', 'border-slate-200');
        btn.classList.add('bg-amber-100', 'text-amber-900', 'border-amber-300', 'shadow-sm');
      }
      window.applyToolFilters();
    };

    window.filterStudioTools = function(query) {
      window.currentSearchQuery = (query || '').toLowerCase().trim();
      window.applyToolFilters();
    };

    window.applyToolFilters = function() {
      const q = window.currentSearchQuery || '';
      const cat = window.currentCategoryFilter || 'all';
      const cards = document.querySelectorAll('.studio-tool-card');
      cards.forEach(card => {
        const text = card.textContent.toLowerCase();
        const cardCat = (card.getAttribute('data-category') || 'all').toLowerCase();
        const matchesQuery = !q || text.includes(q);
        
        let matchesCat = true;
        if (cat === 'all') {
          matchesCat = true;
        } else if (cat === 'popular') {
          matchesCat = cardCat.includes('popular');
        } else if (cat === 'video') {
          matchesCat = cardCat.includes('video');
        } else if (cat === 'audio') {
          matchesCat = cardCat.includes('audio');
        } else if (cat === 'translate') {
          matchesCat = cardCat.includes('translate');
        } else if (cat === 'image') {
          matchesCat = cardCat.includes('image');
        } else if (cat === 'font') {
          matchesCat = cardCat.includes('font');
        } else if (cat === 'converter') {
          matchesCat = cardCat.includes('converter') || cardCat.includes('docs');
        }

        if (matchesQuery && matchesCat) {
          card.style.display = '';
        } else {
          card.style.display = 'none';
        }
      });
    };

    // Helper functions to open download modals with preselected format
    window.openYouTubeModalWithFormat = function(format, e) {
      if (e) e.stopPropagation();
      const videoRadio = document.getElementById('ytFormatVideo');
      const audioRadio = document.getElementById('ytFormatAudio');
      if (format === 'audio') {
        if (audioRadio) audioRadio.checked = true;
      } else {
        if (videoRadio) videoRadio.checked = true;
      }
      if (typeof window.syncYtFormatQualityVisibility === 'function') {
        window.syncYtFormatQualityVisibility();
      }
      if (typeof openToolWithIntercept === 'function') openToolWithIntercept('youtubeModal', e);
    };

    window.openFbModalWithFormat = function(format, e) {
      if (e) e.stopPropagation();
      if (typeof openToolWithIntercept === 'function') openToolWithIntercept('fbModal', e);
    };

    window.openTikTokModalWithFormat = function(format, e) {
      if (e) e.stopPropagation();
      if (typeof openToolWithIntercept === 'function') openToolWithIntercept('tiktokModal', e);
    };

    window.currentTranslateSrtFile = null;
    window.lastTranslatedSrtData = null;
    window.lastTranslatedPreviewMode = 'unicode';

    window.updateSrtTranslateFileInfo = function (input) {
      if (input.files && input.files[0]) {
        window.currentTranslateSrtFile = input.files[0];
        const fileNameEl = document.getElementById('srtTranslateFileName');
        const fileSizeEl = document.getElementById('srtTranslateFileSize');
        if (fileNameEl) fileNameEl.textContent = window.currentTranslateSrtFile.name;
        if (fileSizeEl) fileSizeEl.textContent = (window.currentTranslateSrtFile.size / 1024).toFixed(1) + ' KB - Ready for translation';
      }
    };

    window.renderTranslatedBlocksList = function(mode) {
      const data = window.lastTranslatedSrtData;
      if (!data || typeof window.parseSrtToBlocks !== 'function') return;
      const useLegacy = (mode === 'legacy' && data.srtLegacy);
      const rawSrt = useLegacy ? data.srtLegacy : (data.srtUnicode || data.srt || '');
      const blocks = window.parseSrtToBlocks(rawSrt);
      const badge = document.getElementById('srtTranslateBlocksCountBadge');
      if (badge) badge.textContent = blocks.length + ' Blocks';
      const container = document.getElementById('srtTranslateBlocksContainer');
      if (!container) return;

      container.innerHTML = '';
      const frag = document.createDocumentFragment();
      blocks.forEach((b, i) => {
        const card = document.createElement('div');
        card.className = 'p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1';

        const meta = document.createElement('div');
        meta.className = 'flex items-center justify-between text-[10px] text-indigo-600 font-bold';
        const idxEl = document.createElement('span');
        idxEl.textContent = '#' + (i + 1);
        const timeEl = document.createElement('span');
        const startTxt = window.formatTimeSec ? window.formatTimeSec(b.start) : b.start;
        const endTxt = window.formatTimeSec ? window.formatTimeSec(b.end) : b.end;
        timeEl.textContent = startTxt + ' \u2192 ' + endTxt;
        meta.appendChild(idxEl);
        meta.appendChild(timeEl);

        const bodyEl = document.createElement('div');
        bodyEl.className = useLegacy
          ? 'text-sm text-slate-900 legacy-font leading-relaxed'
          : 'text-xs text-slate-800 unicode-font leading-relaxed font-semibold';
        bodyEl.textContent = b.text || '';

        card.appendChild(meta);
        card.appendChild(bodyEl);
        frag.appendChild(card);
      });
      container.appendChild(frag);
    };

    window.setTranslatePreviewFont = function(mode) {
      window.lastTranslatedPreviewMode = (mode === 'legacy') ? 'legacy' : 'unicode';
      const btnU = document.getElementById('btnTransPreviewUnicode');
      const btnL = document.getElementById('btnTransPreviewLegacy');
      if (btnU && btnL) {
        if (window.lastTranslatedPreviewMode === 'legacy') {
          btnL.className = 'px-2.5 py-1 rounded-lg text-[10px] font-black bg-amber-400 text-slate-950 cursor-pointer transition-all';
          btnU.className = 'px-2.5 py-1 rounded-lg text-[10px] font-bold bg-slate-200 text-slate-700 hover:bg-slate-300 cursor-pointer transition-all';
        } else {
          btnU.className = 'px-2.5 py-1 rounded-lg text-[10px] font-black bg-emerald-600 text-white cursor-pointer transition-all';
          btnL.className = 'px-2.5 py-1 rounded-lg text-[10px] font-bold bg-slate-200 text-slate-700 hover:bg-slate-300 cursor-pointer transition-all';
        }
      }
      window.renderTranslatedBlocksList(window.lastTranslatedPreviewMode);
    };

    window.handleSrtTranslateSubmit = async function (e) {
      if (e) e.preventDefault();
      if (window._capzoneApiProbePromise) { try { await window._capzoneApiProbePromise; } catch (pe) {} }
      const file = window.currentTranslateSrtFile || (document.getElementById('srtTranslateFileInput') ? document.getElementById('srtTranslateFileInput').files[0] : null);
      if (!file) {
        if (typeof showPopup === 'function') showPopup('කරුණාකර .SRT උපසිරැසි ගොනුවක් තෝරන්න.', 'File Required', 'warning');
        return;
      }
      if (typeof window.fetchUserProfile === 'function') {
        try { await window.fetchUserProfile(); } catch (_) {}
      }
      if (!window.currentUserData || !window.currentUserData.has_api_key || !window.currentUserData.gemini_key_valid) {
        window.showMissingApiKeyModal('API Key එකක් නොමැතිව .SRT Translate කරන්න බැහැ — කරුණාකර Profile හි ඔබගේ Gemini API Key එක Save කරන්න.');
        return;
      }

      const targetLang = document.getElementById('srtTranslateTargetLang') ? document.getElementById('srtTranslateTargetLang').value : 'si-unicode';
      const progressCard = document.getElementById('srtTranslateProgressCard');
      const resultCard = document.getElementById('srtTranslateResultCard');
      const submitBtn = document.getElementById('srtTranslateSubmitBtn');
      const progressText = document.getElementById('srtTranslateProgressText');

      if (progressCard) progressCard.style.display = 'block';
      if (resultCard) resultCard.style.display = 'none';
      if (submitBtn) { submitBtn.disabled = true; submitBtn.classList.add('opacity-50'); }

      try {
        const srtText = await file.text();
        if (!srtText || !srtText.includes('-->')) {
          throw new Error('වලංගු .SRT ගොනුවක් නොවේ (Missing timestamp arrows).');
        }

        if (progressText) progressText.innerHTML = '<svg class="w-4 h-4 text-indigo-400 animate-spin inline mr-1" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83"/></svg> පරිවර්තනය සිදුවෙමින් පවතී (' + targetLang + ')...';

        const uEmail = (window.currentUserEmail || localStorage.getItem('capzone_user_email') || '').toLowerCase().trim();
        const res = await fetch((window.API_BASE_URL || '') + '/api/translate-srt', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-user-email': uEmail
          },
          body: JSON.stringify({
            srt: srtText,
            targetLanguage: targetLang,
            filename: file.name
          })
        });

        const data = await res.json();
        if (!data || !data.success || !data.srt) {
          if (window.handleGeminiErrorCode(data)) { if (progressCard) progressCard.style.display = 'none'; return; }
          throw new Error(data && data.error ? data.error : 'SRT පරිවර්තනය අසාර්ථක විය.');
        }
        if (data.user && typeof window.updateUserProfileUI === 'function') window.updateUserProfileUI(data.user);
        else if (typeof window.fetchUserProfile === 'function') window.fetchUserProfile();

        window.lastTranslatedSrtData = data;
        if (progressCard) progressCard.style.display = 'none';
        if (resultCard) resultCard.style.display = 'block';

        const detailsEl = document.getElementById('srtTranslateResultDetails');
        if (detailsEl) {
          detailsEl.innerHTML = '';
          const rows = [
            ['ගොනුව:', data.filename || file.name, 'font-bold text-slate-900'],
            ['භාෂාව:', targetLang, 'font-bold text-emerald-600'],
            ['Subtitle Blocks:', String(data.blocks || 'OK'), 'font-bold text-slate-900']
          ];
          rows.forEach(([k, v, cls]) => {
            const line = document.createElement('div');
            line.className = 'flex justify-between gap-2';
            const lk = document.createElement('span'); lk.textContent = k;
            const lv = document.createElement('span'); lv.className = cls; lv.textContent = v;
            line.appendChild(lk); line.appendChild(lv);
            detailsEl.appendChild(line);
          });
        }

        const toggleBox = document.getElementById('srtTranslateFontToggle');
        if (toggleBox) {
          toggleBox.style.display = (data.srtLegacy && targetLang.startsWith('si')) ? 'flex' : 'none';
        }
        window.setTranslatePreviewFont(targetLang === 'si-legacy' ? 'legacy' : 'unicode');

        if (typeof window.saveToRecentProjects === 'function') {
          window.saveToRecentProjects({
            id: data.projectId || undefined,
            type: 'Subtitle',
            title: data.filename || ((file.name || 'Subtitles') + ' (' + targetLang + ')'),
            metadata: 'Translated SRT - ' + (data.blocks || 0) + ' Blocks',
            media_url: data.downloadUrl ? `${window.API_BASE_URL || ''}${data.downloadUrl}` : '',
            payload: { srt: data.srt, filename: data.filename || file.name, blocks: data.blocks, language: targetLang }
          });
        }

        try { resultCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (eScroll) {}
      } catch (err) {
        if (progressCard) progressCard.style.display = 'none';
        if (typeof showPopup === 'function') {
          showPopup(err.message || 'Translation failed', 'Error', 'error');
        } else {
          alert('Error: ' + err.message);
        }
      } finally {
        if (submitBtn) { submitBtn.disabled = false; submitBtn.classList.remove('opacity-50'); }
      }
    };

    window.downloadTranslatedSrtFile = function () {
      if (!window.lastTranslatedSrtData || !window.lastTranslatedSrtData.srt) {
        if (typeof showPopup === 'function') showPopup('බාගත කිරීමට දත්ත නොමැත.', 'Notice', 'warning');
        return;
      }
      const data = window.lastTranslatedSrtData;
      const targetLang = (document.getElementById('srtTranslateTargetLang') ? document.getElementById('srtTranslateTargetLang').value : 'Translated');
      const mode = window.lastTranslatedPreviewMode || (targetLang === 'si-legacy' ? 'legacy' : 'unicode');
      const srtOut = (mode === 'legacy' && data.srtLegacy) ? data.srtLegacy : (data.srtUnicode || data.srt);

      let baseName = 'Subtitles';
      if (window.currentTranslateSrtFile && window.currentTranslateSrtFile.name) {
        baseName = window.currentTranslateSrtFile.name.replace(/\.[^/.]+$/, '');
      }
      baseName = baseName.replace(/[^a-zA-Z0-9_\u0D80-\u0DFF-]/g, '_');
      const suffixTag = targetLang.startsWith('si') ? (mode === 'legacy' ? 'Sinhala_FM_Abhaya' : 'Sinhala_Unicode') : targetLang;
      let filename = data.filename && mode === (targetLang === 'si-legacy' ? 'legacy' : 'unicode')
        ? data.filename
        : (baseName + '_Translated_' + suffixTag + '_www.capzone.top.srt');
      if (!/www\.capzone\.top/i.test(filename)) {
        filename = filename.replace(/(?:_CapZone)?\.srt$/i, '') + '_www.capzone.top.srt';
      }

      const blob = new Blob([srtOut], { type: 'text/plain;charset=utf-8' });
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.style.display = 'none';
      a.href = blobUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => { a.remove(); URL.revokeObjectURL(blobUrl); }, 500);
    };

    // ==========================================
    // 🎬 YOUTUBE STUDIO CLIENT ENGINE
    // ==========================================
    let _ytProbeTimer = null;
    let _lastProbedYtUrl = '';
    let _ytDetectedData = null;
    let _ytProbePromise = null;

    window.syncYtFormatQualityVisibility = function () {
      const isAudio = !!document.getElementById('ytFormatAudio')?.checked;
      const placeholderEl = document.getElementById('ytQualityPlaceholder');
      const vGroup = document.getElementById('ytVideoQualityGroup');
      const aGroup = document.getElementById('ytAudioQualityGroup');
      const hasVideo = !!(_ytDetectedData && Array.isArray(_ytDetectedData.qualities) && _ytDetectedData.qualities.length > 0);
      if (!hasVideo) {
        if (vGroup) vGroup.classList.add('hidden');
        if (aGroup) aGroup.classList.add('hidden');
        if (placeholderEl) placeholderEl.classList.remove('hidden');
        return;
      }
      if (placeholderEl) placeholderEl.classList.add('hidden');
      if (isAudio) {
        if (aGroup) aGroup.classList.remove('hidden');
        if (vGroup) vGroup.classList.add('hidden');
      } else {
        if (vGroup) vGroup.classList.remove('hidden');
        if (aGroup) aGroup.classList.add('hidden');
      }
    };

    window.resetYouTubeQualityPicker = function (hintText, placeholderMsg) {
      _ytDetectedData = null;
      const hintEl = document.getElementById('ytQualityHint');
      const placeholderEl = document.getElementById('ytQualityPlaceholder');
      const vGroup = document.getElementById('ytVideoQualityGroup');
      const aGroup = document.getElementById('ytAudioQualityGroup');
      if (vGroup) vGroup.innerHTML = '';
      if (aGroup) aGroup.innerHTML = '';
      if (hintEl) hintEl.textContent = hintText || 'Detect video first';
      if (placeholderEl) {
        if (placeholderMsg && placeholderMsg.startsWith('<')) placeholderEl.innerHTML = placeholderMsg;
        else placeholderEl.textContent = placeholderMsg || 'Paste a YouTube link above to load genuine available qualities';
      }
      window.syncYtFormatQualityVisibility();
    };

    window.onYouTubeUrlInputChange = function (val) {
      const url = (val || '').trim();
      if (_ytProbeTimer) clearTimeout(_ytProbeTimer);
      const idMatch = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|shorts\/|embed\/|live\/))([\w-]{11})/i);
      if (!idMatch) {
        _lastProbedYtUrl = '';
        window.resetYouTubeQualityPicker('Detect video first', 'Paste a YouTube link above to load genuine available qualities');
        const metaCard = document.getElementById('ytProbeMetaCard');
        if (metaCard && !url) metaCard.classList.add('hidden');
        return;
      }
      if (url !== _lastProbedYtUrl) {
        window.resetYouTubeQualityPicker('Scanning...', 'Detecting available video & audio qualities...');
        _ytProbeTimer = setTimeout(() => {
          if (url !== _lastProbedYtUrl) window.fetchYouTubeAvailableQualities(url);
        }, 350);
      }
    };

    window.fetchYouTubeAvailableQualities = async function (rawUrlArg) {
      const inp = document.getElementById('youtubeUrlInput');
      const url = ((typeof rawUrlArg === 'string' ? rawUrlArg : (inp ? inp.value : '')) || '').trim();
      if (!url || !/(?:youtube\.com|youtu\.be)/i.test(url)) return null;
      _lastProbedYtUrl = url;

      const metaCard = document.getElementById('ytProbeMetaCard');
      const thumbEl = document.getElementById('ytProbeThumb');
      const titleEl = document.getElementById('ytProbeTitle');
      const statusEl = document.getElementById('ytProbeStatus');
      const btnEl = document.getElementById('ytCheckQualitiesBtn');

      if (metaCard) metaCard.classList.remove('hidden');
      if (statusEl) statusEl.textContent = 'Checking genuine resolutions...';
      window.resetYouTubeQualityPicker('Scanning...', 'Detecting available video & audio qualities...');
      if (btnEl) { btnEl.disabled = true; btnEl.textContent = 'Checking...'; }

      const runPromise = (async () => {
        try {
          if (window._capzoneApiProbePromise) { try { await window._capzoneApiProbePromise; } catch (_) {} }
          const res = await fetch((window.API_BASE_URL || '') + '/api/youtube-formats', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ url })
          });
          const data = await res.json();
          if (data && data.success && Array.isArray(data.qualities) && data.qualities.length > 0) {
            _ytDetectedData = data;
            if (thumbEl && data.thumbnail) thumbEl.src = data.thumbnail;
            if (titleEl && data.title) titleEl.textContent = data.title;
            if (statusEl) statusEl.textContent = `${data.qualities.length} genuine qualities detected (${data.qualities[0].shortLabel} max)`;
            const hintEl = document.getElementById('ytQualityHint');
            if (hintEl) hintEl.textContent = `${data.qualities.length} Real Qualities`;

            const vGroup = document.getElementById('ytVideoQualityGroup');
            if (vGroup) {
              vGroup.innerHTML = '';
              data.qualities.forEach((qObj, idx) => {
                const lbl = document.createElement('label');
                lbl.className = 'cursor-pointer';
                const radio = document.createElement('input');
                radio.type = 'radio';
                radio.name = 'ytQuality';
                radio.value = qObj.quality;
                radio.className = 'peer sr-only';
                if (idx === 0) radio.checked = true;
                const pill = document.createElement('div');
                pill.className = 'py-2 px-1 rounded-xl bg-white border border-slate-200 peer-checked:border-red-500 peer-checked:bg-red-500 peer-checked:text-white transition-all text-center text-[11px] font-bold text-slate-700 shadow-xs leading-tight';
                const mainTxt = document.createElement('div');
                mainTxt.textContent = qObj.shortLabel || qObj.quality;
                pill.appendChild(mainTxt);
                if (qObj.sizeMb > 0) {
                  const subTxt = document.createElement('div');
                  subTxt.className = 'text-[9px] opacity-80 font-semibold';
                  subTxt.textContent = `~${qObj.sizeMb}MB`;
                  pill.appendChild(subTxt);
                }
                lbl.appendChild(radio);
                lbl.appendChild(pill);
                vGroup.appendChild(lbl);
              });
            }

            const aGroup = document.getElementById('ytAudioQualityGroup');
            const audioOpts = (Array.isArray(data.audioOptions) && data.audioOptions.length > 0)
              ? data.audioOptions
              : [
                  { quality: '320k', shortLabel: '320 kbps', label: '320 kbps Ultra MP3' },
                  { quality: '192k', shortLabel: '192 kbps', label: '192 kbps High MP3' },
                  { quality: '128k', shortLabel: '128 kbps', label: '128 kbps Standard MP3' }
                ];
            if (aGroup) {
              aGroup.innerHTML = '';
              audioOpts.forEach((aObj, idx) => {
                const lbl = document.createElement('label');
                lbl.className = 'cursor-pointer';
                const radio = document.createElement('input');
                radio.type = 'radio';
                radio.name = 'ytAudioBitrate';
                radio.value = aObj.quality;
                radio.className = 'peer sr-only';
                if (idx === 0) radio.checked = true;
                const pill = document.createElement('div');
                pill.className = 'py-2.5 px-1 rounded-xl bg-white border border-slate-200 peer-checked:border-red-500 peer-checked:bg-red-500 peer-checked:text-white transition-all text-center text-xs font-bold text-slate-700 shadow-xs leading-tight';
                const mainTxt = document.createElement('div');
                mainTxt.textContent = aObj.shortLabel || aObj.quality;
                pill.appendChild(mainTxt);
                if (aObj.subLabel) {
                  const subTxt = document.createElement('div');
                  subTxt.className = 'text-[9px] opacity-80 font-semibold';
                  subTxt.textContent = aObj.subLabel;
                  pill.appendChild(subTxt);
                }
                lbl.appendChild(radio);
                lbl.appendChild(pill);
                aGroup.appendChild(lbl);
              });
            }

            window.syncYtFormatQualityVisibility();
            return data;
          } else {
            const errTxt = (data && data.error) ? data.error : 'Could not detect video qualities for this link.';
            if (statusEl) statusEl.textContent = errTxt;
            window.resetYouTubeQualityPicker('Not detected', '<button type="button" onclick="window.fetchYouTubeAvailableQualities()" class="text-red-600 font-extrabold underline cursor-pointer">Could not detect qualities — Click to Retry</button>');
            return null;
          }
        } catch (_) {
          if (statusEl) statusEl.textContent = 'Connection error while detecting video qualities.';
          window.resetYouTubeQualityPicker('Retry detection', '<button type="button" onclick="window.fetchYouTubeAvailableQualities()" class="text-red-600 font-extrabold underline cursor-pointer">Quality scan failed — Click to Retry</button>');
          return null;
        } finally {
          if (btnEl) { btnEl.disabled = false; btnEl.textContent = '🔍 Check All Qualities'; }
        }
      })();

      _ytProbePromise = runPromise;
      return runPromise;
    };

    window.handleYouTubeSubmit = async function (e) {
      if (e) e.preventDefault();
      if (window._capzoneApiProbePromise) { try { await window._capzoneApiProbePromise; } catch (pe) {} }
      const urlInput = document.getElementById('youtubeUrlInput');
      const url = (urlInput ? urlInput.value : '').trim();
      if (!url) {
        if (typeof showPopup === 'function') showPopup('කරුණාකර YouTube Link එකක් ඇතුළත් කරන්න.', 'URL Required', 'warning');
        return;
      }

      if (_ytProbePromise) { try { await _ytProbePromise; } catch (_) {} }
      if (!_ytDetectedData || url !== _lastProbedYtUrl) {
        await window.fetchYouTubeAvailableQualities(url);
      }
      if (!_ytDetectedData || !Array.isArray(_ytDetectedData.qualities) || _ytDetectedData.qualities.length === 0) {
        if (typeof showPopup === 'function') showPopup('මෙම YouTube වීඩියෝවේ පවතින qualities හඳුනා ගැනීමට නොහැකි විය. කරුණාකර link එක පරීක්ෂා කර නැවත උත්සාහ කරන්න.', 'Quality Detection Failed', 'warning');
        return;
      }

      const formatEl = document.querySelector('input[name="ytFormat"]:checked');
      const format = formatEl ? formatEl.value : 'video';
      const selectedQuality = (format === 'audio')
        ? (document.querySelector('input[name="ytAudioBitrate"]:checked')?.value || (_ytDetectedData.audioOptions?.[0]?.quality) || '320k')
        : (document.querySelector('input[name="ytQuality"]:checked')?.value || _ytDetectedData.qualities[0].quality);

      const progressCard = document.getElementById('youtubeProgressCard');
      const resultCard = document.getElementById('youtubeResultCard');
      const submitBtn = document.getElementById('youtubeSubmitBtn');
      const progressBar = document.getElementById('youtubeProgressBar');

      if (progressCard) progressCard.style.display = 'block';
      if (progressBar) progressBar.style.width = '8%';
      if (resultCard) resultCard.style.display = 'none';
      if (submitBtn) { submitBtn.disabled = true; submitBtn.classList.add('opacity-50'); }

      const clientId = 'youtube_' + Date.now();
      const es = (typeof setupProgressTracker === 'function') ? setupProgressTracker(clientId, 'youtube', 'youtubeProgressBar') : null;

      try {
        const uEmail = (window.currentUserEmail || localStorage.getItem('capzone_user_email') || '').toLowerCase().trim();
        const res = await fetch((window.API_BASE_URL || '') + '/api/youtube-download', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-user-email': uEmail
          },
          body: JSON.stringify({
            url: url,
            format: format,
            quality: selectedQuality,
            clientId: clientId
          })
        });

        const data = await res.json();
        if (!data || !data.success || !data.downloadUrl) {
          throw new Error(data && data.error ? data.error : 'YouTube මාධ්‍ය බාගත කිරීම අසාර්ථක විය.');
        }

        if (progressBar) progressBar.style.width = '100%';
        if (progressCard) progressCard.style.display = 'none';
        if (resultCard) resultCard.style.display = 'block';

        const isAudioFormat = (format === 'audio');
        const qNum = String(selectedQuality).replace(/[^0-9]/g, '') || (isAudioFormat ? '320' : '1080');
        const displayQuality = data.qualityLabel || data.quality || (isAudioFormat
          ? (qNum + ' kbps MP3 (High Quality)')
          : (qNum === '2160' ? '2160p 4K UHD MP4' : (qNum === '1440' ? '1440p 2K QHD MP4' : (qNum === '1080' ? '1080p Full HD MP4' : (qNum === '720' ? '720p HD MP4' : qNum + 'p MP4')))));

        const qBadge = document.getElementById('ytResultQualityBadge');
        if (qBadge) qBadge.textContent = displayQuality;

        const detailsEl = document.getElementById('youtubeResultDetails');
        if (detailsEl) {
          detailsEl.innerHTML = '';
          const r1 = document.createElement('div');
          r1.className = 'flex items-start justify-between gap-3 pb-2 border-b border-slate-200/60';
          const l1 = document.createElement('span'); l1.className = 'text-xs text-slate-500 font-bold shrink-0'; l1.textContent = 'Title:';
          const v1 = document.createElement('span'); v1.className = 'text-xs font-black text-slate-900 text-right line-clamp-2 leading-relaxed'; v1.setAttribute('style', 'color: #0f172a !important; font-weight: 800;'); v1.textContent = data.title || 'YouTube Media';
          r1.appendChild(l1); r1.appendChild(v1);

          const r2 = document.createElement('div');
          r2.className = 'flex items-center justify-between gap-2 pt-1 text-xs';
          const l2 = document.createElement('span'); l2.className = 'text-slate-500 font-bold'; l2.textContent = 'Quality & Format:';
          const v2 = document.createElement('span'); v2.className = 'font-black text-red-600 bg-red-50 px-2.5 py-0.5 rounded-lg border border-red-200 text-[11px]'; v2.textContent = displayQuality;
          r2.appendChild(l2); r2.appendChild(v2);

          detailsEl.appendChild(r1);
          detailsEl.appendChild(r2);
        }

        const ext = (isAudioFormat ? 'mp3' : 'mp4');
        const rawTitle = (data.title && String(data.title).trim()) || (data.filename ? data.filename : 'YouTube_Media');
        const safeDlFilename = buildCapZoneFileName({
          originalName: rawTitle,
          type: isAudioFormat ? 'audio' : 'video',
          ext: ext
        });

        const formattedPreview = window.formatMediaUrl ? window.formatMediaUrl(data.downloadUrl) : data.downloadUrl;
        const isLocalUpload = (data.downloadUrl.startsWith('/uploads/') || data.downloadUrl.startsWith('blob:'));
        const playablePreview = isLocalUpload
          ? formattedPreview
          : `${window.API_BASE_URL || ''}/api/proxy-download?url=${encodeURIComponent(data.downloadUrl)}&filename=${encodeURIComponent(safeDlFilename)}&inline=1`;

        const videoBox = document.getElementById('youtubeVideoPreviewBox');
        const audioBox = document.getElementById('youtubeAudioPreviewBox');
        const videoPlayer = document.getElementById('youtubeVideoPlayer');
        const audioPlayer = document.getElementById('youtubeAudioPlayer');
        const ytThumbEl = document.getElementById('ytProbeThumb');

        if (!isAudioFormat) {
          if (videoBox) videoBox.style.display = 'block';
          if (audioBox) audioBox.style.display = 'none';
          if (videoPlayer) {
            if (ytThumbEl && ytThumbEl.src && ytThumbEl.src.startsWith('http')) {
              videoPlayer.poster = ytThumbEl.src;
            }
            videoPlayer.preload = 'auto';
            videoPlayer.src = playablePreview;
            videoPlayer.load();
            if (window.CapZonePlayer) window.CapZonePlayer.syncSource(videoPlayer);
          }
        } else {
          if (audioBox) audioBox.style.display = 'block';
          if (videoBox) videoBox.style.display = 'none';
          if (audioPlayer) {
            audioPlayer.src = playablePreview;
            audioPlayer.load();
            if (window.CapZonePlayer) window.CapZonePlayer.syncSource(audioPlayer);
          }
        }

        const diskFileName = (data.downloadUrl && data.downloadUrl.includes('/uploads/'))
          ? data.downloadUrl.split('/uploads/')[1]
          : (data.downloadUrl ? data.downloadUrl.split('/').pop() : ('media.' + ext));

        const finalDlUrl = (data.downloadUrl && data.downloadUrl.startsWith('/uploads/'))
          ? `${window.API_BASE_URL || ''}/api/download?file=${encodeURIComponent(diskFileName)}&name=${encodeURIComponent(safeDlFilename)}`
          : `${window.API_BASE_URL || ''}/api/proxy-download?url=${encodeURIComponent(data.downloadUrl)}&filename=${encodeURIComponent(safeDlFilename)}`;

        const dlBtn = document.getElementById('youtubeDirectDownloadBtn');
        if (dlBtn) {
          dlBtn.style.display = 'flex';
          dlBtn.href = finalDlUrl;
          dlBtn.setAttribute('download', safeDlFilename);
          const ytBtnTitle = document.getElementById('ytDlBtnTitle');
          if (ytBtnTitle) ytBtnTitle.textContent = isAudioFormat ? 'Save MP3 Audio File' : 'Save MP4 HD Video';
          const ytBtnSub = document.getElementById('ytDlBtnSub');
          if (ytBtnSub) ytBtnSub.textContent = safeDlFilename;
        }

        if (typeof window.saveToRecentProjects === 'function') {
          window.saveToRecentProjects({
            type: isAudioFormat ? 'Audio' : 'Video',
            title: data.title || safeDlFilename,
            metadata: displayQuality,
            media_url: finalDlUrl,
            payload: { url, downloadUrl: finalDlUrl, filename: safeDlFilename, format, quality: selectedQuality }
          });
        }

        try { resultCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (eScroll) {}
      } catch (err) {
        if (progressCard) progressCard.style.display = 'none';
        if (typeof showPopup === 'function') {
          showPopup(err.message || 'YouTube download failed', 'Error', 'error');
        } else {
          alert('Error: ' + err.message);
        }
      } finally {
        if (es) { try { es.close(); } catch (eEs) {} }
        if (submitBtn) { submitBtn.disabled = false; submitBtn.classList.remove('opacity-50'); }
      }
    };

    // ==========================================
    // 🎛️ UNIFIED CUSTOM MODERN MEDIA PLAYER ENGINE
    // ==========================================
    window.CapZonePlayer = (function () {
      const SPEEDS = [1, 1.25, 1.5, 2, 0.75];

      function fmtTime(sec) {
        if (!isFinite(sec) || sec < 0) return '0:00';
        const s = Math.floor(sec);
        const h = Math.floor(s / 3600);
        const m = Math.floor((s % 3600) / 60);
        const rem = s % 60;
        const pad = n => (n < 10 ? '0' + n : '' + n);
        return h > 0 ? (h + ':' + pad(m) + ':' + pad(rem)) : (m + ':' + pad(rem));
      }

      const ICON_PLAY = '<svg class="w-4 h-4 fill-current" viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>';
      const ICON_PAUSE = '<svg class="w-4 h-4 fill-current" viewBox="0 0 24 24"><path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"/></svg>';
      const ICON_VOL = '<svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M11 5L6 9H2v6h4l5 4V5zm4.54 3.46a5 5 0 010 7.07m2.83-9.9a9 9 0 010 12.73"/></svg>';
      const ICON_MUTE = '<svg class="w-4 h-4 text-rose-400" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M11 5L6 9H2v6h4l5 4V5zm9 4l-6 6m0-6l6 6"/></svg>';
      const ICON_FS = '<svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M4 8V4h4M20 8V4h-4M4 16v4h4M20 16v4h-4"/></svg>';

      function buildAudioStage(label) {
        const stage = document.createElement('div');
        stage.className = 'px-4 pt-4 pb-2 flex items-center justify-between gap-3 bg-gradient-to-r from-slate-900 via-slate-950 to-slate-900';
        const left = document.createElement('div');
        left.className = 'flex items-center gap-2.5 min-w-0';
        const disc = document.createElement('div');
        disc.className = 'w-9 h-9 rounded-xl bg-gradient-to-tr from-rose-500 to-amber-500 flex items-center justify-center text-white shrink-0 shadow-md';
        disc.innerHTML = '<svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2z"/></svg>';
        const titleBox = document.createElement('div');
        titleBox.className = 'min-w-0';
        titleBox.innerHTML = '<div class="text-xs font-black text-white truncate"></div><div class="text-[10px] text-slate-400 font-semibold">High Quality Audio Stream</div>';
        titleBox.firstChild.textContent = label || 'CapZone Audio Player';
        left.appendChild(disc);
        left.appendChild(titleBox);

        const eq = document.createElement('div');
        eq.className = 'flex items-end gap-1 h-7 shrink-0';
        [0, 0.15, 0.3, 0.1, 0.25, 0.4, 0.2].forEach((delay, idx) => {
          const bar = document.createElement('span');
          bar.className = 'cz-eq-bar w-1 rounded-full bg-amber-400/90';
          bar.style.height = (12 + ((idx * 5) % 16)) + 'px';
          bar.style.animationDelay = delay + 's';
          eq.appendChild(bar);
        });
        stage.appendChild(left);
        stage.appendChild(eq);
        return stage;
      }

      function mountShell(shell) {
        if (!shell || shell.dataset.czMounted === '1') return;
        const kind = shell.getAttribute('data-cz-player') || 'video';
        const media = shell.querySelector(kind === 'audio' ? 'audio' : 'video');
        if (!media) return;
        shell.dataset.czMounted = '1';
        media.controls = false;
        media.removeAttribute('controls');

        if (kind === 'audio') {
          shell.insertBefore(buildAudioStage(shell.getAttribute('data-cz-label')), media);
        } else {
          const wrap = media.parentElement;
          if (wrap && wrap !== shell) {
            wrap.style.cursor = 'pointer';
            wrap.addEventListener('click', (ev) => {
              if (ev.target.closest('button,input')) return;
              if (media.paused) media.play().catch(() => {});
              else media.pause();
            });
          }
        }

        const hud = document.createElement('div');
        hud.className = 'capzone-hud';
        hud.innerHTML = `
          <div class="mb-2 flex items-center">
            <input type="range" min="0" max="100" step="0.1" value="0" data-cz-seek class="capzone-seek" aria-label="Seek timeline" />
          </div>
          <div class="flex items-center justify-between gap-2 text-white">
            <div class="flex items-center gap-1.5 sm:gap-2">
              <button type="button" data-cz-toggle aria-label="Play or Pause" class="w-8 h-8 rounded-xl bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition-all cursor-pointer active:scale-95">${ICON_PLAY}</button>
              <button type="button" data-cz-back title="-5 seconds" class="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[10px] font-black text-slate-200 transition-colors cursor-pointer">-5s</button>
              <button type="button" data-cz-fwd title="+5 seconds" class="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[10px] font-black text-slate-200 transition-colors cursor-pointer">+5s</button>
              <span class="text-[11px] font-mono font-bold text-slate-200 tabular-nums ml-1">
                <span data-cz-cur>0:00</span> <span class="text-slate-500">/</span> <span data-cz-dur>0:00</span>
              </span>
            </div>
            <div class="flex items-center gap-1.5">
              <button type="button" data-cz-speed title="Playback Speed" class="px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[10px] font-mono font-black text-amber-300 transition-colors cursor-pointer">1x</button>
              <button type="button" data-cz-mute aria-label="Mute or Unmute" class="w-8 h-8 rounded-xl bg-white/10 hover:bg-white/20 text-slate-200 flex items-center justify-center transition-colors cursor-pointer">${ICON_VOL}</button>
              ${kind === 'video' ? `<button type="button" data-cz-fs aria-label="Fullscreen" title="Fullscreen" class="w-8 h-8 rounded-xl bg-white/10 hover:bg-white/20 text-slate-200 flex items-center justify-center transition-colors cursor-pointer">${ICON_FS}</button>` : ''}
            </div>
          </div>
        `;
        shell.appendChild(hud);

        const toggleBtn = hud.querySelector('[data-cz-toggle]');
        const seekInput = hud.querySelector('[data-cz-seek]');
        const curEl = hud.querySelector('[data-cz-cur]');
        const durEl = hud.querySelector('[data-cz-dur]');
        const backBtn = hud.querySelector('[data-cz-back]');
        const fwdBtn = hud.querySelector('[data-cz-fwd]');
        const speedBtn = hud.querySelector('[data-cz-speed]');
        const muteBtn = hud.querySelector('[data-cz-mute]');
        const fsBtn = hud.querySelector('[data-cz-fs]');
        let speedIdx = 0;

        function refreshBar() {
          const d = media.duration || 0;
          const c = media.currentTime || 0;
          const pct = d > 0 ? Math.min(100, (c / d) * 100) : 0;
          seekInput.value = String(pct);
          seekInput.style.background = `linear-gradient(90deg, var(--cz-accent) ${pct}%, rgba(255,255,255,0.18) ${pct}%)`;
          curEl.textContent = fmtTime(c);
          durEl.textContent = fmtTime(d);
        }

        function refreshPlayState() {
          const playing = !media.paused && !media.ended;
          shell.classList.toggle('is-playing', playing);
          toggleBtn.innerHTML = playing ? ICON_PAUSE : ICON_PLAY;
        }

        toggleBtn.addEventListener('click', () => {
          if (media.paused || media.ended) media.play().catch(() => {});
          else media.pause();
        });
        backBtn.addEventListener('click', () => {
          media.currentTime = Math.max(0, (media.currentTime || 0) - 5);
          refreshBar();
        });
        fwdBtn.addEventListener('click', () => {
          const maxT = isFinite(media.duration) ? media.duration : (media.currentTime + 5);
          media.currentTime = Math.min(maxT, (media.currentTime || 0) + 5);
          refreshBar();
        });
        speedBtn.addEventListener('click', () => {
          speedIdx = (speedIdx + 1) % SPEEDS.length;
          media.playbackRate = SPEEDS[speedIdx];
          speedBtn.textContent = SPEEDS[speedIdx] + 'x';
        });
        muteBtn.addEventListener('click', () => {
          media.muted = !media.muted;
          muteBtn.innerHTML = media.muted ? ICON_MUTE : ICON_VOL;
        });
        if (fsBtn) {
          fsBtn.addEventListener('click', () => {
            if (document.fullscreenElement === shell) {
              document.exitFullscreen().catch(() => {});
            } else if (shell.requestFullscreen) {
              shell.requestFullscreen().catch(() => {});
            }
          });
        }
        seekInput.addEventListener('input', () => {
          if (media.duration && isFinite(media.duration)) {
            media.currentTime = (parseFloat(seekInput.value) / 100) * media.duration;
            refreshBar();
          }
        });

        ['play', 'pause', 'ended'].forEach(ev => media.addEventListener(ev, refreshPlayState));
        ['loadedmetadata', 'durationchange', 'timeupdate'].forEach(ev => media.addEventListener(ev, refreshBar));
        shell._czRefresh = function () { refreshBar(); refreshPlayState(); };
      }

      function initAll() {
        document.querySelectorAll('.capzone-player-shell[data-cz-player]').forEach(mountShell);
      }

      function syncSource(mediaEl) {
        if (!mediaEl) return;
        const shell = mediaEl.closest('.capzone-player-shell[data-cz-player]');
        if (!shell) return;
        mountShell(shell);
        if (typeof shell._czRefresh === 'function') shell._czRefresh();
      }

      return { initAll, mountShell, syncSource };
    })();

    // ==========================================
    // 👤 PROFILE SAVED PROJECTS & MOBILE APP DOCK HELPERS
    // ==========================================
    window.renderProfileProjectsList = function () {
      const container = document.getElementById('profileProjectsList');
      const countEl = document.getElementById('profileProjectCount');
      const projects = Array.isArray(window.allProjects) ? window.allProjects : [];
      if (countEl) countEl.textContent = String(projects.length);
      if (!container) return;

      container.innerHTML = '';
      if (projects.length === 0) {
        container.innerHTML = '<p class="text-slate-400 text-center py-4 font-medium">No saved projects yet. Generate captions, downloads, or convert files to see them here.</p>';
        return;
      }

      const frag = document.createDocumentFragment();
      projects.slice(0, 12).forEach(p => {
        const row = document.createElement('div');
        row.className = 'flex items-center justify-between gap-2 p-2.5 rounded-xl bg-white border border-slate-200 hover:border-indigo-300 transition-colors';

        const left = document.createElement('div');
        left.className = 'min-w-0 flex-1';
        const title = document.createElement('div');
        title.className = 'font-bold text-slate-900 truncate text-xs';
        title.textContent = p.title || 'Untitled Project';
        const meta = document.createElement('div');
        meta.className = 'text-[10px] text-slate-500 truncate';
        meta.textContent = (p.type || 'Media') + (p.metadata ? ' \u00B7 ' + p.metadata : '');
        left.appendChild(title);
        left.appendChild(meta);

        const actions = document.createElement('div');
        actions.className = 'flex items-center gap-1.5 shrink-0';
        const dlBtn = document.createElement('button');
        dlBtn.type = 'button';
        dlBtn.className = 'px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-bold text-[10px] cursor-pointer';
        dlBtn.textContent = 'Download';
        dlBtn.onclick = function () {
          if (typeof window.downloadProjectMedia === 'function') window.downloadProjectMedia(p.id);
        };
        const viewBtn = document.createElement('button');
        viewBtn.type = 'button';
        viewBtn.className = 'px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold text-[10px] cursor-pointer';
        viewBtn.textContent = 'Open';
        viewBtn.onclick = function () {
          if (typeof window.openProjectDetailsModal === 'function') window.openProjectDetailsModal(p.id);
        };
        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'px-2 py-1 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 font-bold text-[10px] cursor-pointer';
        delBtn.textContent = 'Delete';
        delBtn.onclick = function () {
          if (typeof window.deleteUserProject === 'function') window.deleteUserProject(p.id);
        };
        actions.appendChild(dlBtn);
        actions.appendChild(viewBtn);
        actions.appendChild(delBtn);

        row.appendChild(left);
        row.appendChild(actions);
        frag.appendChild(row);
      });
      container.appendChild(frag);
    };

    window.switchMobileDockTab = function (tabKey, viewId) {
      document.querySelectorAll('.cz-mobile-tab').forEach(btn => {
        const isTarget = btn.getAttribute('data-mobile-tab') === tabKey;
        btn.className = isTarget
          ? 'cz-mobile-tab flex flex-col items-center justify-center gap-0.5 py-1.5 px-1 rounded-xl bg-blue-600 text-white font-black shadow-md shadow-blue-600/30 transition-all active:scale-95 relative cursor-pointer'
          : 'cz-mobile-tab flex flex-col items-center justify-center gap-0.5 py-1.5 px-1 rounded-xl text-slate-500 hover:text-blue-700 font-bold transition-all active:scale-95 relative cursor-pointer';
      });
      const drawer = document.getElementById('projectsSidebarDrawer');
      if (drawer && !drawer.classList.contains('hidden')) drawer.classList.add('hidden');
      if (typeof window.switchView === 'function' && viewId) window.switchView(viewId);
    };

    // ==========================================
    // 🔄 UNIVERSAL DOCUMENT & IMAGE CONVERTER STUDIO ENGINE
    // ==========================================
    window._convSelectedFiles = [];
    window._convTargetFormat = 'pdf';
    window._convStudioMode = 'auto';

    const CONV_COMPAT_MAP = {
      png: ['webp', 'jpg', 'avif', 'ico', 'pdf', 'bmp', 'tiff', 'tga', 'svg', 'docx', 'pptx', 'html'],
      jpg: ['png', 'webp', 'avif', 'pdf', 'ico', 'bmp', 'tiff', 'tga', 'docx', 'pptx', 'html'],
      jpeg: ['png', 'webp', 'avif', 'pdf', 'ico', 'bmp', 'tiff', 'tga', 'docx', 'pptx', 'html'],
      webp: ['png', 'jpg', 'avif', 'pdf', 'ico', 'bmp', 'tiff', 'docx', 'pptx', 'html'],
      avif: ['png', 'jpg', 'webp', 'pdf', 'bmp', 'docx', 'pptx'],
      heic: ['jpg', 'png', 'webp', 'avif', 'pdf', 'docx', 'pptx'],
      heif: ['jpg', 'png', 'webp', 'avif', 'pdf', 'docx', 'pptx'],
      bmp: ['png', 'jpg', 'webp', 'pdf', 'ico', 'tiff', 'docx', 'pptx'],
      tiff: ['png', 'jpg', 'webp', 'pdf', 'bmp', 'docx', 'pptx'],
      tif: ['png', 'jpg', 'webp', 'pdf', 'bmp', 'docx', 'pptx'],
      tga: ['png', 'jpg', 'webp', 'pdf'],
      ico: ['png', 'jpg', 'webp', 'bmp'],
      svg: ['png', 'jpg', 'webp', 'pdf', 'docx', 'pptx'],
      pdf: ['png', 'jpg', 'docx', 'pptx', 'txt', 'html', 'md', 'webp', 'rtf', 'odt', 'csv', 'xlsx', 'json'],
      docx: ['pdf', 'html', 'md', 'txt', 'rtf', 'odt', 'pptx', 'png', 'jpg'],
      doc: ['pdf', 'docx', 'txt', 'html', 'rtf'],
      odt: ['pdf', 'docx', 'pptx', 'txt', 'html', 'rtf'],
      rtf: ['pdf', 'docx', 'pptx', 'txt', 'html', 'odt'],
      xlsx: ['csv', 'json', 'xml', 'html', 'pdf', 'docx', 'pptx', 'txt'],
      xls: ['xlsx', 'csv', 'json', 'html', 'pdf', 'txt'],
      csv: ['xlsx', 'json', 'xml', 'html', 'pdf', 'docx', 'pptx', 'txt'],
      json: ['csv', 'xlsx', 'xml', 'html', 'txt', 'pdf', 'docx', 'pptx'],
      xml: ['json', 'csv', 'xlsx', 'html', 'txt', 'pdf', 'docx', 'pptx'],
      pptx: ['pdf', 'png', 'jpg', 'txt', 'html', 'docx', 'md', 'rtf', 'odt'],
      html: ['pdf', 'docx', 'pptx', 'md', 'txt', 'odt', 'xlsx', 'csv'],
      htm: ['pdf', 'docx', 'pptx', 'md', 'txt'],
      md: ['pdf', 'docx', 'pptx', 'html', 'txt', 'rtf', 'odt'],
      txt: ['pdf', 'docx', 'pptx', 'html', 'md', 'rtf', 'odt', 'srt', 'vtt'],
      srt: ['vtt', 'txt', 'pdf', 'docx', 'html'],
      vtt: ['srt', 'txt', 'pdf', 'docx', 'html']
    };

    window.setConvStudioMode = function (mode, btn) {
      window._convStudioMode = mode;
      document.querySelectorAll('.conv-mode-tab').forEach(b => {
        const active = (b === btn || b.getAttribute('data-conv-tab') === mode);
        b.className = active
          ? 'conv-mode-tab py-2.5 px-3 rounded-xl text-xs font-black bg-white text-slate-900 shadow-xs border border-slate-200 transition-all cursor-pointer flex items-center justify-center gap-1.5'
          : 'conv-mode-tab py-2.5 px-3 rounded-xl text-xs font-bold text-slate-600 hover:text-slate-900 transition-all cursor-pointer flex items-center justify-center gap-1.5';
      });
      if (mode === 'images-pdf') {
        window.selectConvTarget('pdf');
      } else if (mode === 'pdf-export') {
        window.selectConvTarget('png');
      }
    };

    window.selectConvTarget = function (fmt) {
      window._convTargetFormat = (fmt || 'pdf').toLowerCase();
      const badge = document.getElementById('convSelectedTargetBadge');
      if (badge) badge.textContent = window._convTargetFormat.toUpperCase();

      const firstExt = window._convSelectedFiles[0]
        ? (window._convSelectedFiles[0].name.split('.').pop() || '').toLowerCase()
        : '';
      const recommended = CONV_COMPAT_MAP[firstExt] || null;

      document.querySelectorAll('.conv-fmt-btn').forEach(b => {
        const bFmt = b.getAttribute('data-target-fmt');
        const isSel = (bFmt === window._convTargetFormat);
        const isRec = recommended && recommended.includes(bFmt);
        if (isSel) {
          b.className = 'conv-fmt-btn px-3 py-1.5 rounded-xl text-xs font-black bg-amber-500 text-slate-950 border border-amber-500 shadow-xs transition-all cursor-pointer';
        } else if (isRec) {
          b.className = 'conv-fmt-btn px-3 py-1.5 rounded-xl text-xs font-bold bg-amber-50 text-amber-900 border border-amber-300 hover:bg-amber-100 transition-all cursor-pointer';
        } else {
          b.className = 'conv-fmt-btn px-3 py-1.5 rounded-xl text-xs font-bold bg-white text-slate-600 border border-slate-200 hover:border-amber-400 transition-all cursor-pointer';
        }
      });
    };

    window.handleConvStudioFiles = function (fileList) {
      const files = Array.from(fileList || []);
      if (files.length === 0) return;
      window._convSelectedFiles = files;

      const labelEl = document.getElementById('convStudioFileLabel');
      const pillsBox = document.getElementById('convSelectedFilesList');
      if (labelEl) {
        labelEl.textContent = files.length === 1
          ? files[0].name
          : (files.length + ' files selected ready to convert');
      }
      if (pillsBox) {
        pillsBox.classList.remove('hidden');
        pillsBox.classList.add('flex');
        pillsBox.innerHTML = '';
        files.forEach(f => {
          const chip = document.createElement('span');
          chip.className = 'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-white border border-amber-300 text-slate-800 font-bold text-[11px] shadow-xs';
          const kb = (f.size / 1024).toFixed(1) + ' KB';
          chip.textContent = f.name + ' (' + kb + ')';
          pillsBox.appendChild(chip);
        });
      }

      if (files.length > 1) {
        window.selectConvTarget('pdf');
      } else {
        const ext = (files[0].name.split('.').pop() || '').toLowerCase();
        const compat = CONV_COMPAT_MAP[ext];
        if (compat && compat.length > 0) {
          window.selectConvTarget(compat[0]);
        }
      }
      window.safeSetDisplay('convStudioResultCard', 'none');
    };

    window.handleConvStudioSubmit = async function () {
      if (window._capzoneApiProbePromise) { try { await window._capzoneApiProbePromise; } catch (pe) {} }
      const files = window._convSelectedFiles || [];
      if (files.length === 0) {
        if (typeof showPopup === 'function') showPopup('කරුණාකර Image හෝ Document ගොනුවක් Upload කරන්න.', 'File Required', 'warning');
        return;
      }

      const targetFormat = window._convTargetFormat || 'pdf';
      const quality = document.getElementById('convQualityRange')?.value || '92';
      const dpi = document.getElementById('convDpiSelect')?.value || '150';

      const submitBtn = document.getElementById('convStudioSubmitBtn');
      const progCard = document.getElementById('convStudioProgressCard');
      const resCard = document.getElementById('convStudioResultCard');
      const progText = document.getElementById('convStudioProgressText');

      if (submitBtn) submitBtn.disabled = true;
      if (progCard) progCard.style.display = 'block';
      if (resCard) resCard.style.display = 'none';
      if (progText) progText.textContent = `Converting ${files.length} file(s) to ${targetFormat.toUpperCase()}...`;

      try {
        const fd = new FormData();
        files.forEach(f => fd.append('files', f, f.name));
        fd.append('targetFormat', targetFormat);
        fd.append('quality', quality);
        fd.append('dpi', dpi);

        const res = await fetch((window.API_BASE_URL || '') + '/api/convert-file', {
          method: 'POST',
          body: fd
        });
        const data = await res.json();
        if (!res.ok || !data || !data.success) {
          throw new Error((data && data.error) || 'Conversion failed on server.');
        }

        if (progCard) progCard.style.display = 'none';
        if (resCard) resCard.style.display = 'block';

        const badge = document.getElementById('convResultBadge');
        if (badge) badge.textContent = (data.isZip ? 'ZIP ARCHIVE' : targetFormat.toUpperCase());

        const dlLink = document.getElementById('convStudioDownloadLink');
        if (dlLink) {
          dlLink.href = (window.API_BASE_URL || '') + data.downloadUrl;
          dlLink.setAttribute('download', data.downloadFileName);
        }
        const dlSub = document.getElementById('convDlSubLabel');
        if (dlSub) dlSub.textContent = data.downloadFileName;

        const detailsEl = document.getElementById('convResultDetails');
        if (detailsEl) {
          detailsEl.innerHTML = '';
          const fmtSize = b => (b > 1048576 ? (b / 1048576).toFixed(2) + ' MB' : (Math.max(1, Math.round(b / 1024)) + ' KB'));
          const infoRows = [
            ['Output File:', data.downloadFileName],
            ['Converted Size:', fmtSize(data.fileSize || 0) + (data.inputSize ? (' (from ' + fmtSize(data.inputSize) + ')') : '')],
            ['Format:', data.mimeType || targetFormat.toUpperCase()]
          ];
          infoRows.forEach(([k, v]) => {
            const r = document.createElement('div');
            r.className = 'flex items-center justify-between gap-2';
            const lk = document.createElement('span'); lk.className = 'text-slate-500 font-bold'; lk.textContent = k;
            const lv = document.createElement('span'); lv.className = 'text-slate-900 font-black truncate max-w-[230px]'; lv.textContent = v;
            r.appendChild(lk); r.appendChild(lv);
            detailsEl.appendChild(r);
          });
        }

        // Live In-Browser Preview
        const prevBox = document.getElementById('convResultPreviewBox');
        if (prevBox) {
          prevBox.innerHTML = '';
          const fullPreviewUrl = (window.API_BASE_URL || '') + (data.previewUrl || data.downloadUrl);
          if (data.isImage) {
            const img = document.createElement('img');
            img.src = fullPreviewUrl;
            img.alt = data.downloadFileName;
            img.className = 'max-h-72 max-w-full rounded-xl shadow-md object-contain';
            prevBox.appendChild(img);
          } else if (data.isPdf) {
            const iframe = document.createElement('iframe');
            iframe.src = fullPreviewUrl;
            iframe.className = 'w-full h-72 rounded-xl border border-slate-300 bg-white';
            iframe.title = data.downloadFileName;
            prevBox.appendChild(iframe);
          } else if (['txt', 'md', 'csv', 'json', 'xml', 'html', 'srt', 'vtt'].includes(targetFormat) && !data.isZip) {
            const pre = document.createElement('pre');
            pre.className = 'w-full max-h-60 overflow-auto p-3 rounded-xl bg-slate-950 text-emerald-300 text-[11px] font-mono leading-relaxed text-left whitespace-pre-wrap';
            pre.textContent = 'Loading preview...';
            prevBox.appendChild(pre);
            fetch(fullPreviewUrl).then(r => r.text()).then(t => {
              pre.textContent = t.slice(0, 6000) + (t.length > 6000 ? '\n\n... (Download file for full content)' : '');
            }).catch(() => { pre.textContent = 'File ready for download: ' + data.downloadFileName; });
          } else {
            const card = document.createElement('div');
            card.className = 'text-center py-6 space-y-2';
            const badgeIcon = document.createElement('div');
            badgeIcon.className = 'inline-flex px-4 py-2 rounded-2xl bg-emerald-100 text-emerald-800 font-black text-sm border border-emerald-300 uppercase';
            badgeIcon.textContent = data.isZip ? 'ZIP ARCHIVE READY' : (targetFormat.toUpperCase() + ' DOCUMENT READY');
            const subNote = document.createElement('p');
            subNote.className = 'text-xs text-slate-600 font-semibold';
            subNote.textContent = data.downloadFileName + (data.meta && data.meta.pages ? (' \u00B7 ' + data.meta.pages + ' pages') : '');
            card.appendChild(badgeIcon);
            card.appendChild(subNote);
            prevBox.appendChild(card);
          }
        }

        if (typeof window.saveToRecentProjects === 'function') {
          window.saveToRecentProjects({
            type: 'Converter',
            title: data.downloadFileName,
            metadata: 'Converted to ' + targetFormat.toUpperCase(),
            media_url: (window.API_BASE_URL || '') + data.downloadUrl,
            payload: { downloadUrl: data.downloadUrl, filename: data.downloadFileName, targetFormat }
          });
        }

        try { resCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (eScroll) {}
      } catch (err) {
        if (progCard) progCard.style.display = 'none';
        if (typeof showPopup === 'function') showPopup(err.message || 'Conversion failed', 'Conversion Error', 'error');
      } finally {
        if (submitBtn) submitBtn.disabled = false;
      }
    };

    document.addEventListener('DOMContentLoaded', function () {
      if (window.CapZonePlayer) window.CapZonePlayer.initAll();
      const dz = document.getElementById('convStudioDropzone');
      if (dz) {
        ['dragenter', 'dragover'].forEach(ev => dz.addEventListener(ev, e => {
          e.preventDefault(); e.stopPropagation();
          dz.classList.add('border-amber-500', 'bg-amber-100/60');
        }));
        ['dragleave', 'drop'].forEach(ev => dz.addEventListener(ev, e => {
          e.preventDefault(); e.stopPropagation();
          dz.classList.remove('border-amber-500', 'bg-amber-100/60');
        }));
        dz.addEventListener('drop', e => {
          if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) {
            window.handleConvStudioFiles(e.dataTransfer.files);
          }
        });
      }
    });

    if (typeof payhere !== 'undefined') {
      payhere.onCompleted = function onCompleted(orderId) {
        console.log("[PayHere] Payment completed. OrderID:" + orderId);
        const pending = window._pendingPayment || {};
        const uEmail = pending.email || window.currentUserEmail || localStorage.getItem('capzone_user_email');
        confirmPaymentWithBackend(
          uEmail,
          pending.packageType || 'balance_100',
          pending.amount || 100,
          orderId || ('PH_' + Date.now()),
          false,
          pending.description || 'PayHere Payment'
        );
      };

      payhere.onDismissed = function onDismissed() {
        console.log("[PayHere] Payment dismissed by user");
        showPopup('Payment checkout was closed.', 'info');
      };

      payhere.onError = function onError(error) {
        console.error("[PayHere Error]:" + error);
        showPopup('Payment error: ' + error, 'error');
      };
    }
  

    // ==========================================
    // 🖼️ 8. SUPER OBJECT DETECTION BACKGROUND REMOVER LOGIC
    // ==========================================
    window.currentBgFile = null;

    window.handleBgFileSelect = function (input) {
      if (!input || !input.files || !input.files[0]) return;
      const file = input.files[0];
      if (file.size > 30 * 1024 * 1024) {
        if (typeof showPopup === 'function') showPopup('කරුණාකර 30MB ට අඩු ඡායාරූපයක් තෝරන්න.', 'File Too Large', 'warning');
        return;
      }
      window.currentBgFile = file;
      const nameEl = document.getElementById('bgFileName');
      const sizeEl = document.getElementById('bgFileSize');
      const prevArea = document.getElementById('bgOriginalPreviewArea');
      const prevImg = document.getElementById('bgOriginalImg');
      if (nameEl) nameEl.textContent = file.name;
      if (sizeEl) sizeEl.textContent = (file.size / (1024 * 1024)).toFixed(2) + ' MB - Ready for cutout';

      const prevUrl = URL.createObjectURL(file);
      if (prevImg) {
        prevImg.onload = function () { try { URL.revokeObjectURL(prevUrl); } catch (_) {} };
        prevImg.src = prevUrl;
      }
      if (prevArea) prevArea.style.display = 'block';
    };

    window.resetBgRemover = function () {
      window.currentBgFile = null;
      const fileIn = document.getElementById('bgFileInput');
      if (fileIn) fileIn.value = '';
      const nameEl = document.getElementById('bgFileName');
      const sizeEl = document.getElementById('bgFileSize');
      const prevArea = document.getElementById('bgOriginalPreviewArea');
      const prevImg = document.getElementById('bgOriginalImg');
      const resArea = document.getElementById('bgResultArea');
      const progCard = document.getElementById('bgProgressCard');
      const btn = document.getElementById('bgSubmitBtn');
      const scanOverlay = document.getElementById('bgLiveScanOverlay');
      if (scanOverlay) scanOverlay.style.display = 'none';
      if (nameEl) nameEl.textContent = 'Click or Drag & Drop Image';
      if (sizeEl) sizeEl.textContent = 'PNG, JPG, WEBP, HEIC, BMP up to 25 MB';
      if (prevArea) prevArea.style.display = 'none';
      if (prevImg) prevImg.src = '';
      if (resArea) resArea.style.display = 'none';
      if (progCard) progCard.style.display = 'none';
      if (btn) btn.disabled = false;
    };

    window.applyBgCutoutResult = function (resultData) {
      if (!resultData) return;
      if (window._bgPollTimer) { clearInterval(window._bgPollTimer); window._bgPollTimer = null; }
      const rawUrl = resultData.previewUrl || resultData.url || resultData.downloadUrl || '';
      const rawDlUrl = resultData.downloadUrl || resultData.url || resultData.previewUrl || '';
      if (!rawUrl) return;
      const baseOrigin = window.API_BASE_URL || '';
      const fullImgUrl = rawUrl.startsWith('http') ? rawUrl : (baseOrigin + rawUrl);
      const fullDlUrl = rawDlUrl.startsWith('http') ? rawDlUrl : (baseOrigin + rawDlUrl);
      const bustUrl = fullImgUrl + (fullImgUrl.includes('?') ? '&' : '?') + 't=' + Date.now();

      const scanOverlay = document.getElementById('bgLiveScanOverlay');
      const progCard = document.getElementById('bgProgressCard');
      const progBar = document.getElementById('bgProgressBar');
      const resArea = document.getElementById('bgResultArea');
      const btn = document.getElementById('bgSubmitBtn');
      const resImg = document.getElementById('bgResultImg');
      const dlBtn = document.getElementById('bgDownloadBtn');
      const dlSub = document.getElementById('bgDlBtnSub');

      if (scanOverlay) scanOverlay.style.display = 'none';
      if (progBar) progBar.style.width = '100%';
      if (progCard) progCard.style.display = 'none';
      if (btn) btn.disabled = false;
      if (resArea) resArea.style.display = 'block';
      if (resImg) resImg.src = bustUrl;

      const origBgBase = (window.currentBgFile && window.currentBgFile.name) ? window.currentBgFile.name : (resultData.fileName || resultData.filename || 'cutout');
      const outName = buildCapZoneFileName({ originalName: origBgBase, type: 'nobg', ext: 'png' });
      if (dlBtn) {
        let dlTarget = fullDlUrl;
        if (dlTarget.includes('/api/download') && !dlTarget.includes('name=')) {
          dlTarget += (dlTarget.includes('?') ? '&' : '?') + 'name=' + encodeURIComponent(outName);
        }
        dlBtn.href = dlTarget;
        dlBtn.setAttribute('download', outName);
      }
      if (dlSub) dlSub.textContent = outName;
    };

    window.handleBgRemoverSubmit = async function (e) {
      if (e) e.preventDefault();
      if (!window.currentBgFile) {
        if (typeof showPopup === 'function') showPopup('කරුණාකර පසුබිම ඉවත් කිරීමට ඡායාරූපයක් තෝරන්න.', 'Image Required', 'warning');
        return;
      }

      if (window._bgPollTimer) { clearInterval(window._bgPollTimer); window._bgPollTimer = null; }
      if (window._capzoneApiProbePromise) { try { await window._capzoneApiProbePromise; } catch (pe) {} }

      const chosenModel = 'isnet-general-use';

      const prevArea = document.getElementById('bgOriginalPreviewArea');
      const scanOverlay = document.getElementById('bgLiveScanOverlay');
      const progCard = document.getElementById('bgProgressCard');
      const progBar = document.getElementById('bgProgressBar');
      const resArea = document.getElementById('bgResultArea');
      const btn = document.getElementById('bgSubmitBtn');

      if (prevArea) prevArea.style.display = 'block';
      if (scanOverlay) scanOverlay.style.display = 'block';
      if (progCard) progCard.style.display = 'block';
      if (progBar) progBar.style.width = '18%';
      if (resArea) resArea.style.display = 'none';
      if (btn) btn.disabled = true;

      const clientId = 'bg_' + Date.now();
      const es = (typeof setupProgressTracker === 'function') ? setupProgressTracker(clientId, 'bg', 'bgProgressBar') : null;
      let resolved = false;

      const stopPoll = () => {
        if (window._bgPollTimer) { clearInterval(window._bgPollTimer); window._bgPollTimer = null; }
        if (es) try { es.close(); } catch(err){}
      };
      window._bgStopPoll = stopPoll;

      try {
        const formData = new FormData();
        formData.append('image', window.currentBgFile);
        formData.append('op', 'bg_remove');
        formData.append('model', chosenModel);

        const uEmail = (window.currentUserEmail || localStorage.getItem('capzone_user_email') || '').toLowerCase().trim();
        const url = (window.API_BASE_URL || '') + '/api/remove-bg?clientId=' + clientId + '&model=' + encodeURIComponent(chosenModel);
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'x-user-email': uEmail },
          body: formData
        });

        const data = await res.json();
        if (!data || !data.success) {
          throw new Error(data && data.error ? data.error : 'Background removal failed.');
        }

        if (data.downloadUrl || data.url) {
          resolved = true;
          stopPoll();
          window.applyBgCutoutResult(data);
          return;
        }

        const startedAt = Date.now();
        window._bgPollTimer = setInterval(async () => {
          if (resolved || (resArea && resArea.style.display === 'block')) {
            resolved = true;
            stopPoll();
            return;
          }
          if (Date.now() - startedAt > 180000) {
            stopPoll();
            if (scanOverlay) scanOverlay.style.display = 'none';
            if (progCard) progCard.style.display = 'none';
            if (btn) btn.disabled = false;
            if (typeof showPopup === 'function') showPopup('Background removal timed out. Please try again.', 'Background Remover', 'error');
            return;
          }
          try {
            const pRes = await fetch((window.API_BASE_URL || '') + '/api/progress-status?clientId=' + encodeURIComponent(clientId));
            if (!pRes.ok) return;
            const pData = await pRes.json();
            if (pData && pData.status === 'completed' && pData.data) {
              resolved = true;
              stopPoll();
              window.applyBgCutoutResult(pData.data);
            } else if (pData && pData.status === 'error') {
              resolved = true;
              stopPoll();
              if (scanOverlay) scanOverlay.style.display = 'none';
              if (progCard) progCard.style.display = 'none';
              if (btn) btn.disabled = false;
              if (!window._bgErrShownFor || window._bgErrShownFor !== clientId) {
                window._bgErrShownFor = clientId;
                if (typeof showPopup === 'function') showPopup(pData.message || 'Background removal failed.', 'Background Remover', 'error');
              }
            } else if (pData && pData.message) {
              const stEl = document.getElementById('bgStatusText');
              if (stEl) stEl.textContent = pData.message;
            }
          } catch (pollErr) {}
        }, 1100);

      } catch (err) {
        stopPoll();
        if (scanOverlay) scanOverlay.style.display = 'none';
        if (progCard) progCard.style.display = 'none';
        if (btn) btn.disabled = false;
        if (!window._bgErrShownFor || window._bgErrShownFor !== clientId) {
          window._bgErrShownFor = clientId;
          if (typeof showPopup === 'function') showPopup(err.message || 'Background removal error', 'Background Remover', 'error');
        }
      }
    };



    
    window.handleStudioDirectDownload = async function (e, anchor) {
      if (!anchor) return false;
      const url = anchor.getAttribute('href') || '';
      const fname = anchor.getAttribute('download') || 'Media_www.capzone.top.mp4';
      if (!url || url === '#') {
        if (e) e.preventDefault();
        if (typeof showPopup === 'function') showPopup('කරුණාකර පළමුව Link එක paste කර Video හෝ MP3 button එක click කරන්න.', 'Media Not Ready', 'info');
        return false;
      }
      if (e) e.preventDefault();
      // For direct media/file server streams, let Chrome download natively with Content-Length + Content-Disposition instead of buffering 100MB+ into JS RAM
      if (url.includes('/api/download') || url.includes('/api/proxy-download')) {
        try {
          const headRes = await fetch(url, { method: 'HEAD' });
          if (!headRes.ok) throw new Error('HTTP ' + headRes.status);
          const tmp = document.createElement('a');
          tmp.style.display = 'none';
          tmp.href = url;
          tmp.download = fname;
          tmp.rel = 'noopener';
          document.body.appendChild(tmp);
          tmp.click();
          setTimeout(() => { try { document.body.removeChild(tmp); } catch(err2){} }, 500);
          return false;
        } catch (headErr) {
          console.warn('[StudioDownload] HEAD check fallback:', headErr && headErr.message);
        }
      }
      try {
        const res = await fetch(url);
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const blob = await res.blob();
        const blobUrl = URL.createObjectURL(blob);
        const tmp = document.createElement('a');
        tmp.style.display = 'none';
        tmp.href = blobUrl;
        tmp.download = fname;
        document.body.appendChild(tmp);
        tmp.click();
        setTimeout(() => { try { document.body.removeChild(tmp); URL.revokeObjectURL(blobUrl); } catch(err){} }, 2500);
      } catch (err) {
        if (typeof showPopup === 'function') showPopup('Download කිරීමේදී දෝෂයක් ඇති විය (' + (err.message || 'Unavailable') + '). කරුණාකර නැවත Download හෝ Refresh කර උත්සාහ කරන්න.', 'Download Notice', 'warning');
      }
      return false;
    };
  

  (function(){
    function syncTabs(id){
      document.querySelectorAll('.cz-tabbar [data-cz-tab]').forEach(function(b){
        var t=b.getAttribute('data-cz-tab');
        var on = t===id || (t==='view-youtube' && (id==='view-facebook'||id==='view-tiktok'));
        b.classList.toggle('cz-active', on);
      });
    }
    var tries=0;
    var iv=setInterval(function(){
      tries++;
      if (typeof window.switchView==='function' && !window.switchView.__czTabs){
        var orig=window.switchView;
        var wrapped=function(id){ var r=orig.apply(this,arguments); try{syncTabs(id);}catch(e){} return r; };
        wrapped.__czTabs=true;
        window.switchView=wrapped;
        syncTabs('view-home');
        clearInterval(iv);
      }
      if (tries>40) clearInterval(iv);
    },150);
  })();