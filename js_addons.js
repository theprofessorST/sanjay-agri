/* =========================================================
 * js_addons.js — 3 नए प्रो एडऑन मॉड्यूल:
 * 1. ☀️ तेज़ धूप मोड (Outdoor High-Contrast Mode)
 * 2. 📷 बिल व डीजल पर्ची फोटो अटैचमेंट (Google Drive ऑटो-अपलोड)
 * 3. 🔗 किसान सेल्फ-पासबुक पोर्टल (khata.html शेयर व QR कार्ड)
 * ========================================================= */

var addonApiUrlCache = "";
var pendingSlips = { exp: null, pump: null, kutai: null, mc: null };
var addonsBooted = false;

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
      try {
        cb(null, cv.toDataURL("image/jpeg", quality || 0.72));
      } catch (e) {
        cb(e);
      }
    };
    img.onerror = function () { cb(new Error("फोटो लोड नहीं हो सकी")); };
    img.src = ev.target.result;
  };
  reader.onerror = function () { cb(new Error("फ़ाइल पढ़ी नहीं जा सकी")); };
  reader.readAsDataURL(file);
}

function injectSlipUploadBars() {
  var targets = [
    { key: "exp",   btnSelector: "#pExp button[onclick*='saveExp']",             label: "⛽ डीजल / खर्च पर्ची फोटो" },
    { key: "pump",  btnSelector: "#pPump button[onclick*='savePumpEntry']",      label: "🛢️ पेट्रोल पंप पर्ची फोटो" },
    { key: "kutai", btnSelector: "#bSaveTx",                                     label: "🌾 तौल / बिल पर्ची फोटो" },
    { key: "mc",    btnSelector: "#mcBtnSave",                                   label: "🚜 खेत / मशीन पर्ची फोटो" }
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
  var stat = $("slipStat_" + key);
  var act = $("slipAct_" + key);
  var btn = $("slipBtn_" + key);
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

    var payload = {
      action: "uploadSlip",
      base64: dataUrl,
      mimeType: "image/jpeg",
      category: key
    };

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
          google.script.run
            .withSuccessHandler(resolve)
            .withFailureHandler(reject)
            .uploadSlipToDrive(payload);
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

// --- पर्ची प्रीव्यू मोडल ---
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

// --- मौजूदा लिस्टों में 🧾 पर्ची बटन जोड़ना ---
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
// सेव व रेंडर फ़ंक्शंस में सुरक्षित हुक लगाना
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
      if (n === "expenses") decorateExpSlips();
      if (n === "dashboard") decorateDashSlips();
      if (n === "machines") decorateMcSlips();
    };
    switchTab._addonHooked = true;
  }
}

function addonsInit() {
  if (typeof D === "undefined") return;
  injectSunModeStyle();
  injectSunToggleBtn();
  injectSlipUploadBars();
  renderKhataPortalCard();
  ensurePbPortalBtn();
  hookAddonFunctions();
  decorateDashSlips();
  decorateExpSlips();
  decorateMcSlips();
  addonsBooted = true;
}

// init() के तुरंत बाद अपने आप चालू हो जाए
if (typeof init === "function" && !init._addonWrapped) {
  var _origInitForAddons = init;
  init = function () {
    _origInitForAddons();
    addonsInit();
  };
  init._addonWrapped = true;
}

(function autoBootAddons() {
  var check = function () {
    if (!addonsBooted && typeof D !== "undefined") addonsInit();
  };
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () { setTimeout(check, 250); });
  } else {
    setTimeout(check, 250);
  }
})();
