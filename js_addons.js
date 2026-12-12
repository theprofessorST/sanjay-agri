/* =========================================================
 * js_addons.js — संपूर्ण एकीकृत एडऑन मॉड्यूल (v18 + फुल-स्क्रीन सुरक्षा लॉक):
 * 0. 🔒 फुल-स्क्रीन ऐप लॉक गेट (बिना सही PIN कोई पेज या डेटा नहीं खुलेगा)
 * 1. ☀️ तेज़ धूप मोड (Outdoor High-Contrast Mode)
 * 2. 📷 बिल व डीजल पर्ची फोटो अटैचमेंट (Google Drive ऑटो-अपलोड)
 * 3. 🔗 किसान सेल्फ-पासबुक पोर्टल (khata.html शेयर व QR कार्ड)
 * 4. 📅 सभी तारीखों की बुकिंग सूची: नई तारीख ऊपर, पुरानी नीचे
 * 5. 🛢️ डीजल ड्रम लाइव स्टॉक इतिहास, एडिट व डिलीट
 * ========================================================= */

var AUTH_GATE_KEY = "sanjay_agri_auth_v1";
var addonApiUrlCache = "";
var pendingSlips = { exp: null, pump: null, kutai: null, mc: null };
var drumEditCtx = { kind: "", id: "" };
var gateRoleSel = "owner";
var addonsBooted = false;
var _origInitSaved = null;

function escAddHtml(s) {
  return String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function getAddonApiUrl() {
  if (addonApiUrlCache) return Promise.resolve(addonApiUrlCache);
  var names = ["SCRIPT_URL", "API_URL", "GAS_URL", "WEB_APP_URL", "APPS_SCRIPT_URL", "SHEET_API_URL", "BACKEND_URL", "CLOUD_URL"];
  for (var i = 0; i < names.length; i++) {
    try {
      var v = window[names[i]];
      if (typeof v === "string" && v.indexOf("script.google.com/macros/s/") !== -1) {
        addonApiUrlCache = v.trim();
        return Promise.resolve(addonApiUrlCache);
      }
    } catch (e) {}
  }
  try {
    if (window.APP_CONFIG) {
      var c = window.APP_CONFIG;
      var u = c.apiUrl || c.scriptUrl || c.url || c.gasUrl || "";
      if (u && u.indexOf("script.google.com") !== -1) {
        addonApiUrlCache = u.trim();
        return Promise.resolve(addonApiUrlCache);
      }
    }
  } catch (e) {}

  return fetch("./config.js?t=" + Date.now())
    .then(function (r) { return r.text(); })
    .then(function (txt) {
      var m = txt.match(/https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/(?:exec|dev)/);
      if (m && m[0]) {
        addonApiUrlCache = m[0];
        return addonApiUrlCache;
      }
      return "";
    })
    .catch(function () { return ""; });
}

// =========================================================
// 0. 🔒 फुल-स्क्रीन ऐप लॉक गेट (तुरंत एक्टिव — डेटा लोड से पहले)
// =========================================================
function isAppAuthorized() {
  try { return store.get(AUTH_GATE_KEY) === "1"; } catch (e) { return false; }
}

function injectLockGateStyle() {
  if ($("lockGateStyle")) return;
  var st = document.createElement("style");
  st.id = "lockGateStyle";
  st.textContent =
    "body.app-locked .hdr,body.app-locked .wrap,body.app-locked .nav{display:none!important;}" +
    "#appLockGate{position:fixed;inset:0;z-index:99999;background:linear-gradient(155deg,#1e3a8a 0%,#1d4ed8 55%,#0f172a 100%);display:flex;align-items:center;justify-content:center;padding:16px;overflow-y:auto;}" +
    ".lg-card{width:100%;max-width:360px;background:#fff;border-radius:18px;padding:22px 18px;box-shadow:0 18px 40px rgba(0,0,0,.35);text-align:center;}" +
    ".lg-tab{flex:1;padding:9px 6px;border:1.5px solid #cbd5e1;border-radius:9px;background:#f8fafc;color:#334155;font-weight:900;font-size:13px;cursor:pointer;}" +
    ".lg-tab.act{background:#1e40af;color:#fff;border-color:#1e40af;}" +
    ".lg-err{display:none;background:#fef2f2;color:#b91c1c;border:1px solid #fecaca;border-radius:8px;padding:8px;font-size:12px;font-weight:800;margin-top:9px;}";
  document.head.appendChild(st);
}

function showAppLockGate() {
  injectLockGateStyle();
  document.body.classList.add("app-locked");
  if ($("appLockGate")) return;

  var isTeamUrl = (window.location.search || "").indexOf("mode=team") !== -1;
  gateRoleSel = isTeamUrl ? "staff" : "owner";
  var base = window.location.origin + window.location.pathname.replace(/\/[^\/]*$/, "/");

  var gate = document.createElement("div");
  gate.id = "appLockGate";
  gate.innerHTML =
    '<div class="lg-card">' +
      '<div style="font-size:40px;margin-bottom:4px">🚜🔒</div>' +
      '<div style="font-size:19px;font-weight:900;color:#1e3a8a">संजय एग्रीकल्चर वर्क्स</div>' +
      '<div style="font-size:11.5px;color:#64748b;font-weight:700;margin-bottom:14px">यह प्रबंधन पैनल पासवर्ड से सुरक्षित है</div>' +
      '<div style="display:flex;gap:7px;margin-bottom:12px">' +
        '<button type="button" id="gtBtnOwn" class="lg-tab' + (gateRoleSel === "owner" ? " act" : "") + '" onclick="setGateRole(\'owner\')">👑 मालिक</button>' +
        '<button type="button" id="gtBtnStf" class="lg-tab' + (gateRoleSel === "staff" ? " act" : "") + '" onclick="setGateRole(\'staff\')">👷 टीम</button>' +
      '</div>' +
      '<div style="text-align:left;font-size:11.5px;font-weight:800;color:#334155;margin-bottom:5px" id="gtPinLbl">' +
        (gateRoleSel === "owner" ? "👑 मालिक पासवर्ड (PIN) दर्ज करें" : "👷 टीम पासवर्ड (PIN) दर्ज करें") +
      '</div>' +
      '<input type="password" id="gtPinInp" class="inp" inputmode="numeric" placeholder="••••" autocomplete="off" style="text-align:center;font-size:22px;letter-spacing:5px;font-weight:900;margin-bottom:11px">' +
      '<button type="button" id="gtSubBtn" class="btn" onclick="submitGateLogin()" style="padding:12px;font-size:14.5px">🔓 लॉगिन करें</button>' +
      '<div id="gtErr" class="lg-err"></div>' +
      '<div style="margin-top:16px;padding-top:12px;border-top:1px dashed #cbd5e1">' +
        '<div style="font-size:11px;color:#475569;font-weight:800;margin-bottom:7px">क्या आप किसान / ग्राहक हैं? यहाँ जाएँ:</div>' +
        '<div class="g2">' +
          '<a href="' + base + 'khata.html" class="btn b-ind" style="padding:8px 5px;font-size:11.5px">📒 मेरी पासबुक</a>' +
          '<a href="' + base + 'book.html" class="btn b-grn" style="padding:8px 5px;font-size:11.5px">📅 ऑनलाइन बुकिंग</a>' +
        '</div>' +
      '</div>' +
    '</div>';
  document.body.appendChild(gate);

  var inp = $("gtPinInp");
  if (inp) {
    inp.addEventListener("keydown", function (ev) {
      if (ev.key === "Enter") submitGateLogin();
    });
    setTimeout(function () { try { inp.focus(); } catch (e) {} }, 150);
  }
}

function setGateRole(r) {
  gateRoleSel = r;
  if ($("gtBtnOwn")) $("gtBtnOwn").className = "lg-tab" + (r === "owner" ? " act" : "");
  if ($("gtBtnStf")) $("gtBtnStf").className = "lg-tab" + (r === "staff" ? " act" : "");
  if ($("gtPinLbl")) $("gtPinLbl").innerText = r === "owner" ? "👑 मालिक पासवर्ड (PIN) दर्ज करें" : "👷 टीम पासवर्ड (PIN) दर्ज करें";
  if ($("gtErr")) $("gtErr").style.display = "none";
  if ($("gtPinInp")) { $("gtPinInp").value = ""; $("gtPinInp").focus(); }
}

function showGateErr(msg) {
  var el = $("gtErr");
  if (!el) return;
  el.innerText = msg;
  el.style.display = "block";
}

function submitGateLogin() {
  var pin = ($("gtPinInp") && $("gtPinInp").value) ? $("gtPinInp").value.trim() : "";
  if (!pin) { showGateErr("⚠️ कृपया पासवर्ड (PIN) दर्ज करें।"); return; }
  if (!navigator.onLine) { showGateErr("📵 पहली बार लॉगिन के लिए इंटरनेट चालू होना ज़रूरी है।"); return; }

  var btn = $("gtSubBtn");
  if ($("gtErr")) $("gtErr").style.display = "none";
  if (btn) { btn.disabled = true; btn.innerText = "⏳ पासवर्ड जाँचा जा रहा है..."; }

  var payload = { action: "verifyPin", pin: pin, roleType: gateRoleSel };

  getAddonApiUrl().then(function (apiUrl) {
    if (apiUrl) {
      return fetch(apiUrl, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify(payload)
      }).then(function (r) { return r.json(); });
    }
    if (typeof google !== "undefined" && google.script && google.script.run) {
      return new Promise(function (resolve, reject) {
        google.script.run.withSuccessHandler(resolve).withFailureHandler(reject).verifyAppPin(pin, gateRoleSel);
      });
    }
    throw new Error("सर्वर लिंक (config.js) नहीं मिला");
  }).then(function (res) {
    if (res && res.status === "ok" && res.role) {
      store.set(AUTH_GATE_KEY, "1");
      store.set("dhan_kutai_user_role", res.role);
      if (res.role === "owner" && (window.location.search || "").indexOf("mode=team") !== -1) {
        try { window.history.replaceState({}, "", window.location.pathname); } catch (e) {}
      }
      document.body.classList.remove("app-locked");
      var g = $("appLockGate");
      if (g) g.remove();
      if (typeof _origInitSaved === "function") _origInitSaved();
      addonsInit();
      toast(res.role === "owner" ? "✅ मालिक लॉगिन सफल!" : "✅ टीम लॉगिन सफल!");
    } else {
      if (btn) { btn.disabled = false; btn.innerText = "🔓 लॉगिन करें"; }
      var m = (res && res.message) ? res.message : "गलत पासवर्ड!";
      if (m.indexOf("अमान्य action") !== -1) {
        m = "⚠️ पहले Apps Script में नया Code.gs सेव करके New version Deploy करें।";
      }
      showGateErr("❌ " + m);
    }
  }).catch(function () {
    if (btn) { btn.disabled = false; btn.innerText = "🔓 लॉगिन करें"; }
    showGateErr("⚠️ सर्वर से संपर्क नहीं हो सका। इंटरनेट जाँचकर दोबारा प्रयास करें।");
  });
}

function injectLogoutBtnInLoginModal() {
  var lgModal = $("lgModal");
  if (!lgModal || $("btnAppLogout")) return;
  var mbox = lgModal.querySelector(".mbox");
  if (!mbox) return;
  var btn = document.createElement("button");
  btn.id = "btnAppLogout";
  btn.type = "button";
  btn.className = "btn b-red";
  btn.style.cssText = "margin-top:10px;padding:9px;font-size:12.5px";
  btn.innerText = "🔒 लॉगआउट करें (ऐप लॉक करें)";
  btn.onclick = lockAndLogoutApp;
  mbox.appendChild(btn);
}

function lockAndLogoutApp() {
  var warn = (typeof isDirty === "function" && isDirty())
    ? "⚠️ ध्यान दें: इस फोन की कुछ एंट्रियाँ अभी '🟠 सेव बाकी' हैं! लॉगआउट करने से पहले सिंक कर लें। क्या फिर भी ऐप लॉक करना चाहते हैं?"
    : "क्या आप इस फोन से ऐप को लॉगआउट और लॉक करना चाहते हैं? दोबारा खोलने के लिए PIN डालना होगा।";
  confirmBox(warn, function () {
    hide("lgModal");
    store.set(AUTH_GATE_KEY, "0");
    store.set("dhan_kutai_user_role", "staff");
    if (typeof isDirty !== "function" || !isDirty()) {
      try { localStorage.removeItem(KEY); } catch (e) {}
    }
    window.location.reload();
  });
}

// अगर यह फोन पहले से लॉगिन नहीं है, तो तुरंत स्क्रीन छिपा दें
if (!isAppAuthorized()) {
  injectLockGateStyle();
  if (document.body) document.body.classList.add("app-locked");
}

// =========================================================
// 1. ☀️ तेज़ धूप मोड (Outdoor High-Contrast Mode)
// =========================================================
function injectSunModeStyle() {
  if ($("sunModeStyle")) return;
  var st = document.createElement("style");
  st.id = "sunModeStyle";
  st.textContent =
    ".slip-bar{display:flex;align-items:center;justify-content:space-between;gap:6px;background:#f8fafc;border:1.5px dashed #94a3b8;border-radius:9px;padding:7px 9px;margin:0 0 9px 0;flex-wrap:wrap;}" +
    ".slip-chip{display:inline-flex;align-items:center;gap:3px;background:#dbeafe;color:#1d4ed8;border:1px solid #93c5fd;border-radius:5px;padding:2px 6px;font-size:10px;font-weight:900;cursor:pointer;margin-top:3px;text-decoration:none;}" +
    "body.sun-mode{background:#ffffff!important;color:#000000!important;font-size:15px!important;}" +
    "body.sun-mode .hdr{background:#000000!important;color:#ffffff!important;border-bottom:3px solid #facc15!important;}" +
    "body.sun-mode .hdr .sub{color:#fef08a!important;opacity:1!important;font-weight:700!important;}" +
    "body.sun-mode .card,body.sun-mode .tcard,body.sun-mode .cbox,body.sun-mode .wcard,body.sun-mode .bkc,body.sun-mode .calc,body.sun-mode .pair,body.sun-mode .pmp-box,body.sun-mode .mbox,body.sun-mode .stat{" +
      "background:#ffffff!important;color:#000000!important;border:2.5px solid #000000!important;box-shadow:none!important;" +
    "}" +
    "body.sun-mode .duec{background:#000000!important;color:#ffffff!important;border:2.5px solid #000000!important;}" +
    "body.sun-mode .duec .dbtn{background:#facc15!important;color:#000000!important;font-weight:900!important;border:2px solid #000000!important;}" +
    "body.sun-mode .inp,body.sun-mode select,body.sun-mode textarea{" +
      "background:#ffffff!important;color:#000000!important;border:2.5px solid #000000!important;font-size:15.5px!important;font-weight:800!important;" +
    "}" +
    "body.sun-mode .lbl,body.sun-mode .slbl,body.sun-mode .ssub{color:#000000!important;font-weight:900!important;font-size:12px!important;}" +
    "body.sun-mode .txi{border-bottom:2px solid #000000!important;}" +
    "body.sun-mode .txi span,body.sun-mode .tmet span{color:#111111!important;font-weight:700!important;}" +
    "body.sun-mode .btn{border:2px solid #000000!important;font-weight:900!important;font-size:14.5px!important;}" +
    "body.sun-mode .tbtn,body.sun-mode .chip{background:#ffffff!important;color:#000000!important;border:2px solid #000000!important;font-weight:900!important;}" +
    "body.sun-mode .tbtn.act,body.sun-mode .chip.act,body.sun-mode .trbtn.act{background:#000000!important;color:#facc15!important;border:2px solid #000000!important;}" +
    "body.sun-mode .trbtn{background:#ffffff!important;color:#000000!important;border:2px solid #000000!important;font-weight:900!important;}" +
    "body.sun-mode .nav{background:#ffffff!important;border-top:3px solid #000000!important;}" +
    "body.sun-mode .ni{color:#000000!important;font-weight:900!important;}" +
    "body.sun-mode .ni.act{background:#000000!important;color:#facc15!important;border-radius:8px!important;}" +
    "body.sun-mode .pbt th{background:#000000!important;color:#ffffff!important;}" +
    "body.sun-mode .pbt td{border-bottom:1.5px solid #000000!important;color:#000000!important;font-weight:700!important;}" +
    "body.sun-mode .slip-bar{background:#fefce8!important;border:2px solid #000000!important;}" +
    "body.sun-mode .slip-chip{background:#000000!important;color:#facc15!important;border-color:#000000!important;}";
  document.head.appendChild(st);
}

function injectSunToggleBtn() {
  var hact = document.querySelector(".hdr .hact");
  if (!hact || $("sunModeBtn")) return;
  var btn = document.createElement("button");
  btn.id = "sunModeBtn";
  btn.type = "button";
  btn.className = "bdg";
  btn.style.cssText = "background:#fef08a;color:#854d0e;border:1px solid #facc15;padding:4px 7px;font-weight:900";
  btn.title = "तेज़ धूप मोड (हाई-कंट्रास्ट)";
  btn.innerText = "☀️";
  btn.onclick = toggleSunMode;
  hact.insertBefore(btn, hact.firstChild);
  applySunModeUI(store.get("sanjay_agri_sun_mode") === "1", true);
}

function applySunModeUI(on, silent) {
  document.body.classList.toggle("sun-mode", !!on);
  var btn = $("sunModeBtn");
  if (btn) {
    btn.innerText = on ? "🌙" : "☀️";
    btn.style.background = on ? "#facc15" : "#fef08a";
    btn.style.color = "#000000";
    btn.title = on ? "सामान्य मोड पर लौटें" : "तेज़ धूप मोड चालू करें";
  }
  if (!silent) toast(on ? "☀️ तेज़ धूप मोड चालू (बड़े व गाढ़े अक्षर)" : "🌤️ सामान्य मोड चालू");
}

function toggleSunMode() {
  var next = !document.body.classList.contains("sun-mode");
  store.set("sanjay_agri_sun_mode", next ? "1" : "0");
  applySunModeUI(next, false);
}

// =========================================================
// 2. 🔗 किसान सेल्फ-पासबुक पोर्टल (khata.html शेयर व QR कार्ड)
// =========================================================
function getKhataPortalUrl(phone) {
  var base = (typeof getAppBaseLink === "function")
    ? getAppBaseLink()
    : (window.location.origin + window.location.pathname.replace(/\/[^\/]*$/, "/"));
  var url = base.replace(/\/+$/, "") + "/khata.html";
  var dig = String(phone || "").replace(/\D/g, "");
  if (dig.length >= 10) url += "?p=" + dig.slice(-10);
  return url;
}

function renderKhataPortalCard() {
  var setTab = $("tabSettings");
  if (!setTab || $("khataPortalCard")) return;
  var grid = setTab.querySelector(".desk-grid-2");
  var rightCol = grid ? grid.children[1] : setTab;
  if (!rightCol) return;

  var url = getKhataPortalUrl("");
  var qrSrc = (typeof makeQrUrl === "function") ? makeQrUrl(url, 170) : "";

  var card = document.createElement("div");
  card.id = "khataPortalCard";
  card.className = "card";
  card.style.cssText = "background:#eff6ff;border:1.5px solid #93c5fd;text-align:center";
  card.innerHTML =
    '<div style="font-weight:900;font-size:13.5px;color:#1e40af;margin-bottom:3px">📒 किसान सेल्फ-पासबुक पोर्टल</div>' +
    '<div style="font-size:11px;color:#1e3a8a;margin-bottom:7px;line-height:1.4">किसान अपना मोबाइल नंबर डालकर खुद अपनी पासबुक, बकाया व UPI QR देख सकेंगे।</div>' +
    (qrSrc ? '<img id="imgKhataQr" src="' + qrSrc + '" alt="Khata QR" style="width:135px;height:135px;margin:4px auto;display:block;border-radius:8px;background:#fff;border:1px solid #93c5fd">' : '') +
    '<div style="font-size:10px;color:#475569;word-break:break-all;margin:4px 0 8px">' + escAddHtml(url) + '</div>' +
    '<div class="g2" style="margin-bottom:6px">' +
      '<button type="button" class="btn b-wa" onclick="shareKhataPortalWa()" style="padding:8px 5px;font-size:11.5px">💬 लिंक भेजें</button>' +
      '<a href="' + escAddHtml(url) + '" target="_blank" class="btn" style="padding:8px 5px;font-size:11.5px">🔗 खोलकर देखें</a>' +
    '</div>' +
    '<button type="button" class="tbtn" onclick="copyKhataPortalUrl()" style="width:100%;padding:6px;font-size:11px">📋 पासबुक पोर्टल लिंक कॉपी करें</button>';

  var locCard = $("localBackupCard");
  if (locCard && locCard.nextSibling) rightCol.insertBefore(card, locCard.nextSibling);
  else rightCol.appendChild(card);
}

function shareKhataPortalWa(phone, custName, bal) {
  var shop = (D.settings && D.settings.shopName) ? D.settings.shopName : "संजय एग्रीकल्चर वर्क्स";
  var url = getKhataPortalUrl(phone || "");
  var ph = String(phone || "").replace(/\D/g, "");
  var msg = "";
  if (custName) {
    msg = "📒 *" + shop + " — ऑनलाइन डिजिटल पासबुक*\n" +
      "नमस्ते " + custName + " जी,\n" +
      "आप नीचे दिए लिंक पर क्लिक करके अपना पूरा हिसाब, बकाया" + (bal > 0 ? (" (₹" + bal + ")") : "") + " व ऑनलाइन UPI पेमेंट देख सकते हैं:\n" +
      url + "\n\nधन्यवाद! 🙏";
  } else {
    msg = "📒 *" + shop + " — किसान ऑनलाइन पासबुक पोर्टल*\n" +
      "अपना कुटाई/मशीन हिसाब और बकाया देखने के लिए नीचे लिंक खोलें और अपना मोबाइल नंबर डालें:\n" +
      url + "\n\nधन्यवाद! 🙏";
  }
  var waUrl = (ph.length >= 10 ? ("https://api.whatsapp.com/send?phone=91" + ph.slice(-10) + "&text=") : "https://api.whatsapp.com/send?text=") + encodeURIComponent(msg);
  window.open(waUrl, "_blank");
}

function copyKhataPortalUrl() {
  var url = getKhataPortalUrl("");
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(url).then(function () { toast("📋 पासबुक पोर्टल लिंक कॉपी हो गया!"); });
  } else {
    alertBox("यह पासबुक पोर्टल लिंक कॉपी करें:\n\n" + url, "📋");
  }
}

function ensurePbPortalBtn() {
  var pbModal = $("pbModal");
  if (!pbModal || $("pbKhataPortalBtn")) return;
  var nopr = pbModal.querySelector(".nopr");
  if (!nopr) return;
  var btn = document.createElement("button");
  btn.id = "pbKhataPortalBtn";
  btn.type = "button";
  btn.className = "btn b-ind";
  btn.style.cssText = "display:none;padding:9px;font-size:12px";
  btn.innerText = "🔗 किसान को लाइव ऑनलाइन पासबुक लिंक भेजें";
  nopr.insertBefore(btn, nopr.firstChild);
}

// =========================================================
// 3. 📷 बिल व डीजल पर्ची फोटो अटैचमेंट (Google Drive)
// =========================================================
function compressImageToJpeg(file, maxDim, quality, cb) {
  var reader = new FileReader();
  reader.onload = function (ev) {
    var img = new Image();
    img.onload = function () {
      var w = img.width, h = img.height;
      if (w > maxDim || h > maxDim) {
        if (w >= h) { h = Math.round((h * maxDim) / w); w = maxDim; }
        else { w = Math.round((w * maxDim) / h); h = maxDim; }
      }
      var cv = document.createElement("canvas");
      cv.width = w; cv.height = h;
      var ctx = cv.getContext("2d");
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
      try { cb(null, cv.toDataURL("image/jpeg", quality || 0.72)); } catch (e) { cb(e); }
    };
    img.onerror = function () { cb(new Error("फोटो लोड नहीं हो सकी")); };
    img.src = ev.target.result;
  };
  reader.onerror = function () { cb(new Error("फ़ाइल पढ़ी नहीं जा सकी")); };
  reader.readAsDataURL(file);
}

function injectSlipUploadBars() {
  var targets = [
    { key: "exp",   btnSelector: "#pExp button[onclick*='saveExp']",        label: "⛽ डीजल / खर्च पर्ची फोटो" },
    { key: "pump",  btnSelector: "#pPump button[onclick*='savePumpEntry']", label: "🛢️ पेट्रोल पंप पर्ची फोटो" },
    { key: "kutai", btnSelector: "#bSaveTx",                                label: "🌾 तौल / बिल पर्ची फोटो" },
    { key: "mc",    btnSelector: "#mcBtnSave",                              label: "🚜 खेत / मशीन पर्ची फोटो" }
  ];

  targets.forEach(function (t) {
    var barId = "slipBar_" + t.key;
    if ($(barId)) return;
    var saveBtn = document.querySelector(t.btnSelector);
    if (!saveBtn || !saveBtn.parentNode) return;

    var bar = document.createElement("div");
    bar.id = barId;
    bar.className = "slip-bar";
    bar.innerHTML =
      '<div style="display:flex;align-items:center;gap:6px;min-width:0">' +
        '<button type="button" class="bsm" id="slipBtn_' + t.key + '" style="background:#0f172a;padding:6px 9px;font-size:11px" onclick="triggerSlipPick(\'' + t.key + '\')">📷 ' + t.label + '</button>' +
        '<span id="slipStat_' + t.key + '" style="font-size:10.5px;color:#64748b;font-weight:700">वैकल्पिक</span>' +
      '</div>' +
      '<div id="slipAct_' + t.key + '" style="display:none;gap:4px;align-items:center"></div>' +
      '<input type="file" id="slipInp_' + t.key + '" accept="image/*" style="display:none" onchange="onSlipFilePicked(\'' + t.key + '\',this)">';

    saveBtn.parentNode.insertBefore(bar, saveBtn);
  });
}

function triggerSlipPick(key) {
  if (!navigator.onLine) {
    alertBox("पर्ची फोटो Google Drive में अपलोड करने के लिए इंटरनेट चालू होना ज़रूरी है।", "📵");
    return;
  }
  var inp = $("slipInp_" + key);
  if (inp) { inp.value = ""; inp.click(); }
}

function updateSlipBarUI(key, uploading) {
  var stat = $("slipStat_" + key), act = $("slipAct_" + key), btn = $("slipBtn_" + key);
  if (!stat || !act) return;

  if (uploading) {
    stat.innerText = "⏳ Drive में सेव हो रही...";
    stat.style.color = "#d97706";
    if (btn) btn.disabled = true;
    act.style.display = "none";
    return;
  }
  if (btn) btn.disabled = false;

  var sl = pendingSlips[key];
  if (sl && sl.url) {
    stat.innerText = "✅ पर्ची जुड़ गई";
    stat.style.color = "#15803d";
    act.style.display = "flex";
    act.innerHTML =
      '<button type="button" class="bsm" style="background:#2563eb;padding:4px 7px;font-size:10px" onclick="openSlipViewer(\'' + sl.url + '\',\'' + (sl.thumbUrl || '') + '\',\'संलग्न पर्ची\')">👁️ देखें</button>' +
      '<button type="button" class="bsm" style="background:#fee2e2;color:#dc2626;padding:4px 6px;font-size:10px" onclick="clearPendingSlip(\'' + key + '\')">✕</button>';
  } else {
    stat.innerText = "वैकल्पिक";
    stat.style.color = "#64748b";
    act.style.display = "none";
    act.innerHTML = "";
  }
}

function clearPendingSlip(key) {
  pendingSlips[key] = null;
  updateSlipBarUI(key, false);
}

function onSlipFilePicked(key, inputEl) {
  var file = inputEl && inputEl.files && inputEl.files[0];
  if (!file) return;
  updateSlipBarUI(key, true);
  toast("📷 पर्ची फोटो कंप्रेस व अपलोड हो रही है...");

  compressImageToJpeg(file, 1280, 0.72, function (err, dataUrl) {
    if (err || !dataUrl) {
      updateSlipBarUI(key, false);
      alertBox("फोटो पढ़ने में समस्या आई। कृपया दूसरी फोटो चुनें।", "⚠️");
      return;
    }

    var payload = { action: "uploadSlip", base64: dataUrl, mimeType: "image/jpeg", category: key };

    getAddonApiUrl().then(function (apiUrl) {
      if (apiUrl) {
        return fetch(apiUrl, {
          method: "POST",
          headers: { "Content-Type": "text/plain;charset=utf-8" },
          body: JSON.stringify(payload)
        }).then(function (r) { return r.json(); });
      }
      if (typeof google !== "undefined" && google.script && google.script.run) {
        return new Promise(function (resolve, reject) {
          google.script.run.withSuccessHandler(resolve).withFailureHandler(reject).uploadSlipToDrive(payload);
        });
      }
      throw new Error("API URL नहीं मिला");
    }).then(function (res) {
      if (res && res.status === "success" && res.url) {
        pendingSlips[key] = { url: res.url, thumbUrl: res.thumbUrl || "", fileId: res.fileId || "" };
        updateSlipBarUI(key, false);
        toast("✅ पर्ची Google Drive में सेव हो गई! अब नीचे सेव बटन दबाएँ।");
      } else {
        updateSlipBarUI(key, false);
        alertBox("पर्ची अपलोड नहीं हो सकी: " + ((res && res.message) ? res.message : "Apps Script New version Deploy जाँचें।"), "⚠️");
      }
    }).catch(function (e) {
      updateSlipBarUI(key, false);
      alertBox("पर्ची अपलोड में नेटवर्क त्रुटि।\n" + (e && e.message ? e.message : ""), "⚠️");
    });
  });
}

function ensureSlipViewerModal() {
  if ($("slipViewModal")) return;
  var div = document.createElement("div");
  div.id = "slipViewModal";
  div.className = "ov";
  div.style.zIndex = "3500";
  div.innerHTML =
    '<div class="mbox" style="max-width:440px;text-align:center">' +
      '<div class="fl" style="margin-bottom:8px;border-bottom:1px solid #e2e8f0;padding-bottom:6px">' +
        '<span style="font-weight:900;font-size:14.5px;color:#1e3a8a" id="svTitle">🧾 संलग्न बिल / पर्ची</span>' +
        '<button type="button" onclick="hide(\'slipViewModal\')" style="background:#f1f5f9;border:none;border-radius:6px;padding:4px 9px;font-weight:800;cursor:pointer">✕</button>' +
      '</div>' +
      '<div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:10px;padding:6px;margin-bottom:10px;min-height:140px;display:flex;align-items:center;justify-content:center;flex-direction:column">' +
        '<img id="svImg" src="" alt="Slip" style="max-width:100%;max-height:60vh;border-radius:7px;display:block">' +
        '<div id="svErr" style="display:none;font-size:12px;color:#64748b;padding:14px">प्रीव्यू लोड नहीं हुआ — नीचे Google Drive बटन से पूरी फोटो देखें।</div>' +
      '</div>' +
      '<div class="g2">' +
        '<a id="svDriveA" href="#" target="_blank" class="btn" style="padding:9px;font-size:12.5px">🔗 Google Drive में खोलें</a>' +
        '<button type="button" class="tbtn" onclick="hide(\'slipViewModal\')" style="padding:9px">✕ बंद करें</button>' +
      '</div>' +
    '</div>';
  document.body.appendChild(div);
}

function openSlipViewer(url, thumbUrl, title) {
  if (!url) return;
  ensureSlipViewerModal();
  $("svTitle").innerText = "🧾 " + (title || "संलग्न पर्ची");
  $("svDriveA").href = url;

  var preview = thumbUrl || "";
  if (!preview) {
    var m = String(url).match(/\/d\/([A-Za-z0-9_-]+)/);
    if (m && m[1]) preview = "https://drive.google.com/thumbnail?id=" + m[1] + "&sz=w1000";
  }

  var img = $("svImg"), err = $("svErr");
  err.style.display = "none";
  if (preview) {
    img.style.display = "block";
    img.onerror = function () { img.style.display = "none"; err.style.display = "block"; };
    img.src = preview;
  } else {
    img.style.display = "none";
    err.style.display = "block";
  }
  show("slipViewModal");
}

function makeSlipChipEl(url, thumbUrl, title) {
  var b = document.createElement("button");
  b.type = "button";
  b.className = "slip-chip nopr";
  b.innerText = "🧾 पर्ची देखें";
  b.onclick = function (ev) {
    ev.stopPropagation();
    openSlipViewer(url, thumbUrl || "", title || "पर्ची");
  };
  return b;
}

function decorateExpSlips() {
  var listEl = $("eList");
  if (!listEl || (expM !== "exp" && expM !== "pump")) return;
  var arr = expM === "pump" ? (D.pumpLedger || []) : (D.expenses || []);
  var rows = listEl.querySelectorAll(".txi");
  rows.forEach(function (row, idx) {
    var rec = arr[idx];
    if (rec && rec.slipUrl && !row.querySelector(".slip-chip")) {
      var left = row.firstElementChild;
      if (left) {
        left.appendChild(document.createElement("br"));
        left.appendChild(makeSlipChipEl(rec.slipUrl, rec.slipThumb, (rec.cat || rec.pumpName || "डीजल पर्ची") + " (" + (rec.date || rec.dateDisplay || "") + ")"));
      }
    }
  });
}

function decorateDashSlips() {
  var listEl = $("recentTx");
  if (!listEl) return;
  var arr = (D.transactions || []).slice(0, 10);
  var rows = listEl.querySelectorAll(".txi");
  rows.forEach(function (row, idx) {
    var rec = arr[idx];
    if (rec && rec.slipUrl && !row.querySelector(".slip-chip")) {
      var left = row.firstElementChild;
      if (left) {
        left.appendChild(document.createElement("br"));
        left.appendChild(makeSlipChipEl(rec.slipUrl, rec.slipThumb, "कुटाई बिल — " + (rec.custName || "")));
      }
    }
  });
}

function decorateMcSlips() {
  var listEl = $("mcWorkList");
  if (!listEl) return;
  var rows = listEl.querySelectorAll(".txi");
  rows.forEach(function (row) {
    if (row.querySelector(".slip-chip")) return;
    var m = (row.innerHTML || "").match(/MC-[0-9A-Za-z_-]+/);
    if (!m) return;
    var rec = (D.machineWorks || []).find(function (x) { return x.id === m[0]; });
    if (rec && rec.slipUrl) {
      var left = row.firstElementChild;
      if (left) {
        left.appendChild(document.createElement("br"));
        left.appendChild(makeSlipChipEl(rec.slipUrl, rec.slipThumb, "मशीन बिल — " + (rec.custName || "")));
      }
    }
  });
}

function decorateCpbSlipsAndLink(custId) {
  var c = (D.customers || []).find(function (x) { return x.id === custId; });
  ensurePbPortalBtn();
  var pBtn = $("pbKhataPortalBtn");
  if (pBtn) {
    if (c && c.id !== "CUST-CASH") {
      pBtn.style.display = "flex";
      pBtn.onclick = function () { shareKhataPortalWa(c.phone, c.name, +c.currentBalance || 0); };
    } else {
      pBtn.style.display = "none";
    }
  }
  if (!c) return;

  var rs = [];
  (D.transactions || []).forEach(function (t) {
    if (t.custId === custId || (!t.custId && t.custName === c.name)) {
      rs.push({ iso: recISO(t), ts: t.timestamp || 0, slipUrl: t.slipUrl || "", slipThumb: t.slipThumb || "", ttl: "कुटाई — " + c.name });
    }
  });
  (D.machineWorks || []).forEach(function (m) {
    if (m.custId === custId || (!m.custId && m.custName === c.name)) {
      rs.push({ iso: recISO(m), ts: m.timestamp || 0, slipUrl: m.slipUrl || "", slipThumb: m.slipThumb || "", ttl: "मशीन — " + c.name });
    }
  });
  (D.customerPayments || []).forEach(function (p) {
    if (p.custId === custId) {
      rs.push({ iso: p.dateISO, ts: p.timestamp || 0, slipUrl: p.slipUrl || "", slipThumb: p.slipThumb || "", ttl: "जमा — " + c.name });
    }
  });
  rs.sort(function (a, b) { return a.iso.localeCompare(b.iso) || (a.ts - b.ts); });

  var trs = $("pbTb") ? $("pbTb").querySelectorAll("tr") : [];
  trs.forEach(function (tr, i) {
    var r = rs[i];
    if (r && r.slipUrl && tr.children[1] && !tr.children[1].querySelector(".slip-chip")) {
      tr.children[1].appendChild(document.createElement("br"));
      tr.children[1].appendChild(makeSlipChipEl(r.slipUrl, r.slipThumb, r.ttl));
    }
  });
}

// =========================================================
// 4. 📅 सभी तारीखों की बुकिंग सूची: नई तारीख ऊपर, पुरानी नीचे
// =========================================================
function sortAllBookingsNewestFirst() {
  var box = $("bkAllGrp");
  if (!box || box.children.length < 2) return;
  var kids = Array.prototype.slice.call(box.children);
  var dateHdrRe = /(\d{2})\/(\d{2})\/(\d{4})\s*\(/;
  var groups = [], cur = null;

  kids.forEach(function (el) {
    var isCard = el.classList && el.classList.contains("bkc");
    var m = !isCard ? (el.textContent || "").match(dateHdrRe) : null;
    if (m) {
      cur = { iso: m[3] + "-" + m[2] + "-" + m[1], nodes: [el] };
      groups.push(cur);
    } else if (cur) {
      cur.nodes.push(el);
    }
  });

  if (groups.length < 2) return;
  groups.sort(function (a, b) { return b.iso.localeCompare(a.iso); });

  var frag = document.createDocumentFragment();
  groups.forEach(function (g) {
    g.nodes.forEach(function (n) { frag.appendChild(n); });
  });
  box.appendChild(frag);
}

// =========================================================
// 5. 🛢️ डीजल ड्रम लाइव स्टॉक — इतिहास, एडिट व डिलीट मॉड्यूल
// =========================================================
function decorateDrumStockBox() {
  var box = $("drumStockBox");
  if (!box || $("btnDrumHist")) return;
  var btn = document.createElement("button");
  btn.id = "btnDrumHist";
  btn.type = "button";
  btn.className = "bsm";
  btn.style.cssText = "width:100%;margin-top:6px;padding:7px;background:#0f172a;color:#fff;font-size:11.5px";
  btn.innerHTML = "📋 ड्रम स्टॉक इतिहास (एडिट / डिलीट)";
  btn.onclick = openDrumHistModal;
  box.appendChild(btn);
}

function ensureDrumModals() {
  if ($("cfModal")) $("cfModal").style.zIndex = "5000";
  if ($("alModal")) $("alModal").style.zIndex = "5001";

  if (!$("drumHistModal")) {
    var hm = document.createElement("div");
    hm.id = "drumHistModal";
    hm.className = "ov";
    hm.style.zIndex = "2700";
    hm.innerHTML =
      '<div class="mbox" style="max-width:450px">' +
        '<div class="fl" style="margin-bottom:8px;border-bottom:1px solid #e2e8f0;padding-bottom:6px">' +
          '<span style="font-weight:900;font-size:15px;color:#0f172a">🛢️ डीजल ड्रम स्टॉक (एडिट / डिलीट)</span>' +
          '<button type="button" onclick="hide(\'drumHistModal\')" style="background:#f1f5f9;border:none;border-radius:6px;padding:4px 9px;font-weight:800;cursor:pointer">✕</button>' +
        '</div>' +
        '<div id="dhSummary" style="background:#f0fdf4;border:1.5px solid #86efac;border-radius:9px;padding:8px;margin-bottom:9px;font-size:11.5px"></div>' +
        '<div id="dhBody" style="max-height:58vh;overflow-y:auto;padding-right:2px"></div>' +
        '<button type="button" class="tbtn" onclick="hide(\'drumHistModal\')" style="width:100%;margin-top:9px;padding:8px">✕ बंद करें</button>' +
      '</div>';
    document.body.appendChild(hm);
  }

  if (!$("drumEditModal")) {
    var em = document.createElement("div");
    em.id = "drumEditModal";
    em.className = "ov";
    em.style.zIndex = "2850";
    em.innerHTML =
      '<div class="mbox" style="max-width:410px">' +
        '<div class="fl" style="margin-bottom:8px;border-bottom:1px solid #e2e8f0;padding-bottom:6px">' +
          '<span style="font-weight:900;font-size:14.5px;color:#1e40af" id="deTitle">✏️ ड्रम एंट्री एडिट</span>' +
          '<button type="button" onclick="hide(\'drumEditModal\')" style="background:#f1f5f9;border:none;border-radius:6px;padding:4px 9px;font-weight:800;cursor:pointer">✕</button>' +
        '</div>' +
        '<div class="g2" style="margin-bottom:7px">' +
          '<div><label class="lbl">📅 तारीख *</label><input type="date" id="deDt" class="inp" style="font-weight:800"></div>' +
          '<div id="deTrWrap"><label class="lbl">🚜 ट्रैक्टर *</label><select id="deTr" class="inp"></select></div>' +
          '<div id="dePumpWrap" style="display:none"><label class="lbl">🛢️ पंप का नाम</label><input id="dePump" class="inp" placeholder="पेट्रोल पंप"></div>' +
        '</div>' +
        '<div class="g2" style="margin-bottom:7px">' +
          '<div><label class="lbl">डीजल मात्रा (लीटर) *</label><input type="number" step="0.01" id="deLtr" class="inp" oninput="onDrumEditCalc()" style="font-size:15px;font-weight:900;color:#2563eb"></div>' +
          '<div id="deRtWrap" style="display:none"><label class="lbl">दर (₹/लीटर)</label><input type="number" step="0.1" id="deRt" class="inp" oninput="onDrumEditCalc()" style="font-weight:800"></div>' +
          '<div id="deAmtWrap"><label class="lbl">राशि (₹)</label><input type="number" step="0.01" id="deAmt" class="inp" style="font-weight:900;color:#16a34a"></div>' +
        '</div>' +
        '<div class="g2" id="deBuyExtra" style="display:none;margin-bottom:7px">' +
          '<div><label class="lbl">कुल बिल राशि (₹) *</label><input type="number" step="0.01" id="deBuyAmt" class="inp" style="font-weight:900;color:#dc2626"></div>' +
          '<div><label class="lbl">माध्यम</label><select id="deMd" class="inp"><option value="उधार">उधार</option><option value="नकद">💵 नकद</option><option value="UPI">📱 UPI</option></select></div>' +
        '</div>' +
        '<div class="fg"><label class="lbl">विवरण / नोट</label><input id="deNt" class="inp" placeholder="विवरण लिखें"></div>' +
        '<div class="g2">' +
          '<button type="button" class="tbtn" onclick="hide(\'drumEditModal\')">रद्द</button>' +
          '<button type="button" class="btn" onclick="saveDrumEntryEdit()" style="padding:9px;font-size:13px">💾 बदलाव सेव करें</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(em);
  }
}

function openDrumHistModal() {
  if (role !== "owner") { alertBox("केवल मालिक ड्रम स्टॉक एडिट/डिलीट कर सकते हैं।", "🔒"); return; }
  ensureDrumModals();
  renderDrumHistModal();
  show("drumHistModal");
}

function renderDrumHistModal() {
  var sumEl = $("dhSummary"), bodyEl = $("dhBody");
  if (!sumEl || !bodyEl || typeof getDrumStock !== "function") return;

  var st = getDrumStock();
  sumEl.innerHTML =
    '<div class="g3" style="text-align:center">' +
      '<div><div style="font-size:9.5px;color:#475569">शुरुआती + खरीद</div><strong style="color:#0f172a">' + rnd(st.opening + st.boughtL) + ' L</strong></div>' +
      '<div><div style="font-size:9.5px;color:#475569">ट्रैक्टर में डाला</div><strong style="color:#dc2626">-' + st.usedL + ' L</strong></div>' +
      '<div><div style="font-size:9.5px;color:#475569">बचा स्टॉक</div><strong style="color:#15803d;font-size:14px">' + st.rem + ' L</strong></div>' +
    '</div>';

  var html =
    '<div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;padding:7px 9px;margin-bottom:10px" class="fl">' +
      '<div><strong style="font-size:12px">⚙️ शुरुआती स्टॉक (Opening)</strong><br>' +
        '<span style="font-size:11px;color:#475569">' + st.opening + ' L | औसत दर: ₹' + (+D.settings.drumAvgRate || 90) + '/L</span></div>' +
      '<div style="display:flex;gap:4px">' +
        '<button type="button" class="ib ie" onclick="hide(\'drumHistModal\');openDrumOpModal()" title="शुरुआती स्टॉक बदलें">✏️</button>' +
        (st.opening > 0 ? '<button type="button" class="ib id" onclick="resetDrumOpeningZero()" title="0 करें">🗑️</button>' : '') +
      '</div>' +
    '</div>';

  var fills = (D.expenses || []).filter(function (e) { return e && e.cat === "डीजल" && e.payMode === "ड्रम स्टॉक"; });
  html += '<div style="font-size:11.5px;font-weight:900;color:#b91c1c;margin:6px 0 4px">⛽ ट्रैक्टर में डाला गया डीजल (' + fills.length + ')</div>';
  if (!fills.length) {
    html += '<div style="font-size:11px;color:#94a3b8;padding:4px 0 8px">ड्रम से ट्रैक्टर में कोई एंट्री नहीं है</div>';
  } else {
    html += fills.map(function (e, i) {
      if (!e.id) e.id = "EXP-DRM-FIX-" + Date.now() + "-" + i;
      return '<div class="txi" style="padding:6px 0">' +
        '<div style="min-width:0">' +
          '<strong style="font-size:12.5px;color:#dc2626">-' + (+e.litre || 0) + ' L</strong> ' +
          '<span style="font-size:11px;font-weight:800;color:#1e293b">(' + escAddHtml(e.tractorName || "ट्रैक्टर") + ')</span><br>' +
          '<span style="font-size:10px;color:#64748b">' + escAddHtml(e.date || recISO(e)) + ' | ₹' + (+e.amt || 0) + (e.note ? ' | ' + escAddHtml(e.note) : '') + '</span>' +
        '</div>' +
        '<div style="display:flex;gap:4px;flex-shrink:0">' +
          '<button type="button" class="ib ie" onclick="openDrumEntryEdit(\'exp\',\'' + e.id + '\')" title="एडिट करें">✏️</button>' +
          '<button type="button" class="ib id" onclick="delDrumEntry(\'exp\',\'' + e.id + '\')" title="डिलीट करें">🗑️</button>' +
        '</div></div>';
    }).join("");
  }

  var buys = (D.pumpLedger || []).filter(function (p) { return p && p.type === "buy" && String(p.id || "").indexOf("PMP-EXP-") !== 0; });
  html += '<div style="font-size:11.5px;font-weight:900;color:#15803d;margin:10px 0 4px">🛢️ ड्रम डीजल खरीद (' + buys.length + ')</div>';
  if (!buys.length) {
    html += '<div style="font-size:11px;color:#94a3b8;padding:4px 0">कोई ड्रम खरीद एंट्री नहीं है</div>';
  } else {
    html += buys.map(function (p, i) {
      if (!p.id) p.id = "PMP-FIX-" + Date.now() + "-" + i;
      return '<div class="txi" style="padding:6px 0">' +
        '<div style="min-width:0">' +
          '<strong style="font-size:12.5px;color:#15803d">+' + (+p.litre || 0) + ' L</strong> ' +
          '<span style="font-size:11px;font-weight:800;color:#1e293b">(' + escAddHtml(p.pumpName || "पेट्रोल पंप") + ')</span><br>' +
          '<span style="font-size:10px;color:#64748b">' + escAddHtml(p.dateDisplay || p.dateISO || "") + ' | ₹' + (+p.credit || 0) +
            (+p.ratePerLitre > 0 ? (' @ ₹' + p.ratePerLitre + '/L') : '') + ' | ' + escAddHtml(p.payMode || "उधार") +
            (p.note ? ' | ' + escAddHtml(p.note) : '') + '</span>' +
        '</div>' +
        '<div style="display:flex;gap:4px;flex-shrink:0">' +
          '<button type="button" class="ib ie" onclick="openDrumEntryEdit(\'pump\',\'' + p.id + '\')" title="एडिट करें">✏️</button>' +
          '<button type="button" class="ib id" onclick="delDrumEntry(\'pump\',\'' + p.id + '\')" title="डिलीट करें">🗑️</button>' +
        '</div></div>';
    }).join("");
  }

  bodyEl.innerHTML = html;
}

function resetDrumOpeningZero() {
  confirmBox("शुरुआती ड्रम स्टॉक को 0 लीटर करें?", function () {
    D.settings.openingDrumLitre = 0;
    saveLoc(); renderDrumStock(); renderDrumHistModal();
    toast("🗑️ शुरुआती स्टॉक 0 L हो गया!");
    if (navigator.onLine) syncCloud(true);
  });
}

function openDrumEntryEdit(kind, id) {
  ensureDrumModals();
  drumEditCtx = { kind: kind, id: id };

  if (kind === "exp") {
    var e = (D.expenses || []).find(function (x) { return x.id === id; });
    if (!e) return;
    $("deTitle").innerText = "✏️ ट्रैक्टर में डाला डीजल एडिट";
    $("deTrWrap").style.display = "block"; $("dePumpWrap").style.display = "none";
    $("deRtWrap").style.display = "none"; $("deAmtWrap").style.display = "block";
    $("deBuyExtra").style.display = "none";
    $("deTr").innerHTML =
      '<option value="1">T-1: ' + escAddHtml(D.settings.t1Model) + '</option>' +
      '<option value="2">T-2: ' + escAddHtml(D.settings.t2Model) + '</option>';
    $("deTr").value = (+e.tractorId === 2) ? "2" : "1";
    $("deDt").value = recISO(e); $("deLtr").value = +e.litre || 0;
    $("deAmt").value = +e.amt || 0; $("deNt").value = e.note || "";
  } else {
    var p = (D.pumpLedger || []).find(function (x) { return x.id === id; });
    if (!p) return;
    $("deTitle").innerText = "✏️ ड्रम डीजल खरीद एडिट";
    $("deTrWrap").style.display = "none"; $("dePumpWrap").style.display = "block";
    $("deRtWrap").style.display = "block"; $("deAmtWrap").style.display = "none";
    $("deBuyExtra").style.display = "grid";
    $("deDt").value = p.dateISO || offISO(0);
    $("dePump").value = p.pumpName || D.settings.defaultPumpName || "पेट्रोल पंप";
    $("deLtr").value = +p.litre || 0;
    $("deRt").value = +p.ratePerLitre || (p.litre > 0 ? rnd((+p.credit || 0) / (+p.litre || 1)) : 0);
    $("deBuyAmt").value = +p.credit || 0; $("deMd").value = p.payMode || "उधार"; $("deNt").value = p.note || "";
  }
  show("drumEditModal");
}

function onDrumEditCalc() {
  var ltr = +$("deLtr").value || 0;
  if (drumEditCtx.kind === "exp") {
    var st = getDrumStock();
    if (ltr > 0) $("deAmt").value = Math.round(ltr * st.avgRate);
  } else {
    var rt = +$("deRt").value || 0;
    if (ltr > 0 && rt > 0) $("deBuyAmt").value = rnd(ltr * rt);
  }
}

function saveDrumEntryEdit() {
  var iso = $("deDt").value || offISO(0), ds = dispISO(iso).s;
  var ltr = +$("deLtr").value || 0, nt = $("deNt").value.trim();

  if (drumEditCtx.kind === "exp") {
    var e = (D.expenses || []).find(function (x) { return x.id === drumEditCtx.id; });
    if (!e) return;
    if (ltr <= 0) { alertBox("कृपया सही लीटर मात्रा भरें।", "⚠️"); return; }
    var tr = +$("deTr").value === 2 ? 2 : 1;
    e.dateISO = iso; e.date = ds; e.tractorId = tr;
    e.tractorName = tr === 1 ? D.settings.t1Model : D.settings.t2Model;
    e.litre = rnd(ltr); e.amt = Math.max(0, +$("deAmt").value || 0); e.note = nt;
    toast("✅ डीजल एंट्री अपडेट हो गई!");
  } else {
    var p = (D.pumpLedger || []).find(function (x) { return x.id === drumEditCtx.id; });
    if (!p) return;
    var amt = Math.max(0, +$("deBuyAmt").value || 0);
    if (ltr <= 0 && amt <= 0) { alertBox("कृपया सही लीटर या राशि भरें।", "⚠️"); return; }
    p.dateISO = iso; p.dateDisplay = ds;
    p.pumpName = $("dePump").value.trim() || "पेट्रोल पंप";
    p.litre = rnd(ltr); p.ratePerLitre = rnd(+$("deRt").value || (ltr > 0 ? (amt / ltr) : 0));
    p.credit = rnd(amt); p.payMode = $("deMd").value || "उधार"; p.note = nt;
    toast("✅ ड्रम खरीद एंट्री अपडेट हो गई!");
  }

  hide("drumEditModal");
  saveLoc(); renderDrumStock(); renderExp(); refDash(); renderDrumHistModal();
  if (navigator.onLine) syncCloud(true);
}

function delDrumEntry(kind, id) {
  if (kind === "exp") {
    var idx = (D.expenses || []).findIndex(function (x) { return x.id === id; });
    if (idx === -1) return;
    var e = D.expenses[idx];
    confirmBox((e.tractorName || "ट्रैक्टर") + " में डाले गए " + (+e.litre || 0) + " L डीजल (" + (e.date || "") + ") को हटाएँ? (ड्रम स्टॉक वापस बढ़ जाएगा)", function () {
      D.expenses.splice(idx, 1);
      saveLoc(); renderDrumStock(); renderExp(); refDash(); renderDrumHistModal();
      toast("🗑️ एंट्री हट गई व ड्रम स्टॉक अपडेट!");
      if (navigator.onLine) syncCloud(true);
    });
  } else {
    var pIdx = (D.pumpLedger || []).findIndex(function (x) { return x.id === id; });
    if (pIdx === -1) return;
    var p = D.pumpLedger[pIdx];
    confirmBox((p.pumpName || "पेट्रोल पंप") + " की " + (+p.litre || 0) + " L (₹" + (+p.credit || 0) + ") खरीद एंट्री हटाएँ? (ड्रम स्टॉक व पंप हिसाब दोनों अपडेट हो जाएँगे)", function () {
      D.pumpLedger.splice(pIdx, 1);
      saveLoc(); renderDrumStock(); renderExp(); refDash(); renderDrumHistModal();
      toast("🗑️ खरीद एंट्री हट गई व स्टॉक अपडेट!");
      if (navigator.onLine) syncCloud(true);
    });
  }
}

// =========================================================
// सभी सेव व रेंडर फ़ंक्शंस में सुरक्षित हुक लगाना
// =========================================================
function hookAddonFunctions() {
  if (typeof saveExp === "function" && !saveExp._addonHooked) {
    var _origSaveExp = saveExp;
    saveExp = function () {
      var prevId = D.expenses[0] ? D.expenses[0].id : "";
      var sl = pendingSlips.exp;
      _origSaveExp();
      if (sl && sl.url && D.expenses[0] && D.expenses[0].id !== prevId) {
        D.expenses[0].slipUrl = sl.url;
        D.expenses[0].slipThumb = sl.thumbUrl || "";
        if (D.pumpLedger[0] && String(D.pumpLedger[0].id || "").indexOf("PMP-EXP-") === 0 && D.pumpLedger[0].timestamp === D.expenses[0].timestamp) {
          D.pumpLedger[0].slipUrl = sl.url;
          D.pumpLedger[0].slipThumb = sl.thumbUrl || "";
        }
        clearPendingSlip("exp");
        saveLoc(); renderExp();
        if (navigator.onLine) syncCloud(true);
      }
    };
    saveExp._addonHooked = true;
  }

  if (typeof savePumpEntry === "function" && !savePumpEntry._addonHooked) {
    var _origSavePump = savePumpEntry;
    savePumpEntry = function () {
      var prevId = D.pumpLedger[0] ? D.pumpLedger[0].id : "";
      var sl = pendingSlips.pump;
      _origSavePump();
      if (sl && sl.url && D.pumpLedger[0] && D.pumpLedger[0].id !== prevId) {
        D.pumpLedger[0].slipUrl = sl.url;
        D.pumpLedger[0].slipThumb = sl.thumbUrl || "";
        clearPendingSlip("pump");
        saveLoc(); renderExp();
        if (navigator.onLine) syncCloud(true);
      }
    };
    savePumpEntry._addonHooked = true;
  }

  if (typeof saveEntry === "function" && !saveEntry._addonHooked) {
    var _origSaveEntry = saveEntry;
    saveEntry = function () {
      var prevId = D.transactions[0] ? D.transactions[0].id : "";
      var editingId = (typeof edTxId !== "undefined") ? edTxId : null;
      var sl = pendingSlips.kutai;
      _origSaveEntry();
      if (sl && sl.url) {
        var target = editingId
          ? D.transactions.find(function (x) { return x.id === editingId; })
          : (D.transactions[0] && D.transactions[0].id !== prevId ? D.transactions[0] : null);
        if (target) {
          target.slipUrl = sl.url;
          target.slipThumb = sl.thumbUrl || "";
          clearPendingSlip("kutai");
          saveLoc(); refDash();
          if (navigator.onLine) syncCloud(true);
        }
      }
    };
    saveEntry._addonHooked = true;
  }

  if (typeof mcSave === "function" && !mcSave._addonHooked) {
    var _origMcSave = mcSave;
    mcSave = function () {
      var prevId = (D.machineWorks && D.machineWorks[0]) ? D.machineWorks[0].id : "";
      var sl = pendingSlips.mc;
      _origMcSave();
      if (sl && sl.url && D.machineWorks && D.machineWorks[0] && D.machineWorks[0].id !== prevId) {
        D.machineWorks[0].slipUrl = sl.url;
        D.machineWorks[0].slipThumb = sl.thumbUrl || "";
        clearPendingSlip("mc");
        saveLoc();
        if (typeof mcRenderList === "function") mcRenderList();
        if (navigator.onLine) syncCloud(true);
      }
    };
    mcSave._addonHooked = true;
  }

  if (typeof renderExp === "function" && !renderExp._addonHooked) {
    var _origRenderExp = renderExp;
    renderExp = function () { _origRenderExp(); decorateExpSlips(); };
    renderExp._addonHooked = true;
  }

  if (typeof refDash === "function" && !refDash._addonHooked) {
    var _origRefDash = refDash;
    refDash = function () { _origRefDash(); decorateDashSlips(); };
    refDash._addonHooked = true;
  }

  if (typeof mcRenderList === "function" && !mcRenderList._addonHooked) {
    var _origMcRender = mcRenderList;
    mcRenderList = function () { _origMcRender(); decorateMcSlips(); };
    mcRenderList._addonHooked = true;
  }

  if (typeof openCPB === "function" && !openCPB._addonHooked) {
    var _origOpenCPB = openCPB;
    openCPB = function (id) { _origOpenCPB(id); decorateCpbSlipsAndLink(id); };
    openCPB._addonHooked = true;
  }

  if (typeof renderBookings === "function" && !renderBookings._descPatched) {
    var _origRenderBookingsDesc = renderBookings;
    renderBookings = function () {
      _origRenderBookingsDesc.apply(this, arguments);
      sortAllBookingsNewestFirst();
    };
    renderBookings._descPatched = true;
  }

  if (typeof renderDrumStock === "function" && !renderDrumStock._histPatched) {
    var _origRenderDrumStock = renderDrumStock;
    renderDrumStock = function () {
      _origRenderDrumStock.apply(this, arguments);
      decorateDrumStockBox();
    };
    renderDrumStock._histPatched = true;
  }

  ["openWPB", "openDuesSheet"].forEach(function (fnName) {
    if (typeof window[fnName] === "function" && !window[fnName]._addonHooked) {
      var _orig = window[fnName];
      window[fnName] = function () {
        var r = _orig.apply(this, arguments);
        if ($("pbKhataPortalBtn")) $("pbKhataPortalBtn").style.display = "none";
        return r;
      };
      window[fnName]._addonHooked = true;
    }
  });

  if (typeof switchTab === "function" && !switchTab._addonHooked) {
    var _origSwitch = switchTab;
    switchTab = function (n) {
      _origSwitch(n);
      if (n === "settings") renderKhataPortalCard();
      if (n === "expenses") { decorateExpSlips(); decorateDrumStockBox(); }
      if (n === "dashboard") decorateDashSlips();
      if (n === "machines") decorateMcSlips();
      if (n === "booking") sortAllBookingsNewestFirst();
    };
    switchTab._addonHooked = true;
  }
}

function addonsInit() {
  if (typeof D === "undefined" || !isAppAuthorized()) return;
  injectSunModeStyle();
  injectSunToggleBtn();
  injectSlipUploadBars();
  renderKhataPortalCard();
  ensurePbPortalBtn();
  injectLogoutBtnInLoginModal();
  hookAddonFunctions();
  decorateDashSlips();
  decorateExpSlips();
  decorateMcSlips();
  decorateDrumStockBox();
  sortAllBookingsNewestFirst();
  addonsBooted = true;
}

// init() से पहले सुरक्षा लॉक जाँचें — अनधिकृत फोन पर init() व डेटा लोड बिल्कुल नहीं चलेगा
if (typeof init === "function" && !init._addonWrapped) {
  _origInitSaved = init;
  init = function () {
    if (!isAppAuthorized()) {
      showAppLockGate();
      return;
    }
    document.body.classList.remove("app-locked");
    _origInitSaved();
    addonsInit();
  };
  init._addonWrapped = true;
}

(function autoBootAddons() {
  var check = function () {
    if (!isAppAuthorized()) { showAppLockGate(); return; }
    if (!addonsBooted && typeof D !== "undefined") addonsInit();
  };
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () { setTimeout(check, 250); });
  } else {
    setTimeout(check, 250);
  }
})();
