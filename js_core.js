/* =========================================================
 * js_core.js — 100% सुरक्षित सिंक इंजन (Dirty Flag, सिंक क्यू, मर्ज व ऑटो-रीट्राई)
 * ========================================================= */

var $ = function(id) { return document.getElementById(id); };
var show = function(id) { var el = $(id); if (el) el.style.display = 'flex'; };
var hide = function(id) { var el = $(id); if (el) el.style.display = 'none'; };

var mem = {};
var store = {
  get: function(k) { try { return localStorage.getItem(k); } catch (e) { return mem[k] || null; } },
  set: function(k, v) { try { localStorage.setItem(k, v); } catch (e) { mem[k] = v; } }
};

var KEY = "sanjay_agri_final_v1";
var DIRTY_KEY = "sanjay_agri_dirty_v1";
var SAFE_KEY = "sanjay_agri_prev_safe_v1";
var DAYS = ["रविवार", "सोमवार", "मंगलवार", "बुधवार", "गुरुवार", "शुक्रवार", "शनिवार"];

var DEF_TM = [
  { id: "TM-1", name: "संजय कुशवाहा", phone: "9140606330", role: "मालिक" },
  { id: "TM-2", name: "त्रिलोकी कुशवाहा", phone: "9838267597", role: "टीम" },
  { id: "TM-3", name: "विनोद कुशवाहा", phone: "8115681667", role: "ड्राइवर + टीम" },
  { id: "TM-4", name: "ठकुरी राम", phone: "8736818816", role: "ड्राइवर + टीम" }
];

var DEF_WK = [
  { id: "W-1", name: "विनोद कुशवाहा", phone: "8115681667", payType: "both", rate: 15, fixedRate: 400, fixedPeriod: "दिन", totalQuintal: 0, totalEarned: 0, totalPaid: 0 },
  { id: "W-2", name: "ठकुरी राम", phone: "8736818816", payType: "quintal", rate: 15, fixedRate: 0, fixedPeriod: "दिन", totalQuintal: 0, totalEarned: 0, totalPaid: 0 }
];

var cMode = 'select', bkMode = 'select', trId = 1, calcChg = 0, role = 'staff', lgTp = 'owner';
var syncing = false, pendingSync = false, syncRetryTimer = null, cloudLoaded = false;
var fDateISO = "", actBkId = null, mcActBkId = null, edTxId = null, edCId = null, edTmId = null, edWId = null;
var cfCb = null, wAct = { id: null, tp: null }, cpCId = null, promCId = null;
var cFil = 'all', expM = 'exp', repP = 'today';

var D = {
  _rev: 0,
  _updatedAt: 0,
  settings: {
    shopName: "संजय एग्रीकल्चर वर्क्स",
    upiId: "9876543210@paytm",
    teenaKg: 15,
    ratePerQuintal: 200,
    passOwner: "9999",
    passStaff: "1111",
    t1Model: "महिंद्रा 575 DI",
    t1Veh: "UP 65 AB 1234",
    t2Model: "महिंद्रा 275 DI",
    t2Veh: "UP 65 CD 5678",
    serviceLimitQtl: 100,
    t1LastServiceQtl: 0,
    t2LastServiceQtl: 0,
    defaultPumpName: "पेट्रोल पंप",
    baseWebUrl: "",
    machineRates: [],
    openingDrumLitre: 0,
    drumAvgRate: 90,
    bighaSqFt: 27225,
    docAlertDays: 15,
    hourMeter: {
      t1: { current: 0, mobil: 0, hydraulic: 0, filter: 0, blade: 0 },
      t2: { current: 0, mobil: 0, hydraulic: 0, filter: 0, blade: 0 },
      limits: { mobil: 250, hydraulic: 500, filter: 100, blade: 150 }
    }
  },
  customers: [
    { id: "CUST-CASH", name: "नकद ग्राहक", phone: "-", village: "सामान्य", paddyQty: "", paddyUnit: "कुंतल", currentBalance: 0, promiseDate: "", gps: "" }
  ],
  workers: DEF_WK.slice(),
  workerLedger: [],
  attendance: [],
  teamContacts: DEF_TM.slice(),
  bookings: [],
  bookingRequests: [],
  handledRequestIds: [],
  transactions: [],
  machineWorks: [],
  expenses: [],
  pumpLedger: [],
  parts: [],
  partsHistory: [],
  docs: [],
  otherIncomes: [],
  customerPayments: []
};

function isDirty() { return store.get(DIRTY_KEY) === "1"; }
function setDirty(v) { store.set(DIRTY_KEY, v ? "1" : "0"); updNet(); }

function isObjDataEmpty(obj) {
  if (!obj || typeof obj !== "object") return true;
  var cCnt = Array.isArray(obj.customers) ? obj.customers.filter(function(c) { return c && c.id !== "CUST-CASH"; }).length : 0;
  var txCnt = Array.isArray(obj.transactions) ? obj.transactions.length : 0;
  var bkCnt = Array.isArray(obj.bookings) ? obj.bookings.length : 0;
  var mcCnt = Array.isArray(obj.machineWorks) ? obj.machineWorks.length : 0;
  var exCnt = Array.isArray(obj.expenses) ? obj.expenses.length : 0;
  var wlCnt = Array.isArray(obj.workerLedger) ? obj.workerLedger.length : 0;
  var pmCnt = Array.isArray(obj.pumpLedger) ? obj.pumpLedger.length : 0;
  var cpCnt = Array.isArray(obj.customerPayments) ? obj.customerPayments.length : 0;
  return (cCnt + txCnt + bkCnt + mcCnt + exCnt + wlCnt + pmCnt + cpCnt) === 0;
}

function alertBox(m, ic) { $('alIc').innerText = ic || "ℹ️"; $('alMg').innerText = m; show('alModal'); }
function confirmBox(m, fn) { cfCb = fn; $('cfMg').innerText = m; show('cfModal'); }
function ansCf(ok) { hide('cfModal'); if (ok && cfCb) { var f = cfCb; cfCb = null; f(); } else cfCb = null; }
function toast(m) { var t = $('toast'); t.innerText = m; t.style.display = 'block'; setTimeout(function() { t.style.display = 'none'; }, 3000); }
function rnd(n) { return Math.round((Number(n) || 0) * 100) / 100; }

function makeQrUrl(text, size) {
  var sz = size || 220;
  if (!text) return "";
  try {
    if (typeof window.qrcode === "function") {
      if (window.qrcode.stringToBytesFuncs && window.qrcode.stringToBytesFuncs["UTF-8"]) {
        window.qrcode.stringToBytes = window.qrcode.stringToBytesFuncs["UTF-8"];
      }
      var qr = window.qrcode(0, "M");
      qr.addData(text);
      qr.make();
      var count = qr.getModuleCount();
      var pad = 12;
      var cell = Math.max(2, Math.floor((sz - pad * 2) / count));
      var dim = count * cell + pad * 2;
      var cv = document.createElement("canvas");
      cv.width = dim; cv.height = dim;
      var ctx = cv.getContext("2d");
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, dim, dim);
      ctx.fillStyle = "#000000";
      for (var r = 0; r < count; r++) {
        for (var c = 0; c < count; c++) {
          if (qr.isDark(r, c)) ctx.fillRect(pad + c * cell, pad + r * cell, cell, cell);
        }
      }
      return cv.toDataURL("image/png");
    }
  } catch (e) {}
  return "https://quickchart.io/qr?size=" + sz + "&margin=2&text=" + encodeURIComponent(text);
}

function patchLocalUpiQrs() {
  if (typeof recalc === "function" && !recalc._qrPatched) {
    var _origRecalc = recalc;
    recalc = function() {
      _origRecalc();
      if ($('imgQr') && calcChg > 0) {
        var u = "upi://pay?pa=" + encodeURIComponent((D.settings.upiId || "").trim()) +
          "&pn=" + encodeURIComponent(D.settings.shopName || "") + "&am=" + calcChg + "&cu=INR";
        $('imgQr').src = makeQrUrl(u, 180);
      }
    };
    recalc._qrPatched = true;
  }
  if (typeof mcRecalc === "function" && !mcRecalc._qrPatched) {
    var _origMcRecalc = mcRecalc;
    mcRecalc = function() {
      _origMcRecalc();
      if ($('mcImgQr') && mcCalcNet > 0) {
        var u = "upi://pay?pa=" + encodeURIComponent((D.settings.upiId || "").trim()) +
          "&pn=" + encodeURIComponent(D.settings.shopName || "") + "&am=" + mcCalcNet + "&cu=INR";
        $('mcImgQr').src = makeQrUrl(u, 180);
      }
    };
    mcRecalc._qrPatched = true;
  }
}

function getAppBaseLink() {
  var raw = ($('stUrl') && $('stUrl').value) ? $('stUrl').value.trim() : (D.settings.baseWebUrl || "").trim();
  if (!raw || raw.indexOf("script.google.com") !== -1) {
    raw = window.location.origin + window.location.pathname.replace(/\/[^\/]*$/, "/");
  }
  return raw.replace(/\/index\.html$/i, "/").replace(/\/+$/, "") + "/";
}

function renderShareAppCard() {
  var setTab = $('tabSettings');
  if (!setTab || $('shareAppCard')) return;
  var grid = setTab.querySelector('.desk-grid-2');
  var rightCol = grid ? grid.children[1] : setTab;
  if (!rightCol) return;

  var card = document.createElement('div');
  card.id = 'shareAppCard';
  card.className = 'card';
  card.style.cssText = 'background:#ecfeff;border:1.5px solid #67e8f9';
  card.innerHTML =
    '<div style="font-weight:900;font-size:13.5px;color:#0e7490;margin-bottom:4px">📲 टीम व परिवार को ऐप लिंक भेजें</div>' +
    '<div style="font-size:11px;color:#155e75;margin-bottom:9px;line-height:1.45">' +
      'हर नए फोन पर ऐप सुरक्षित <strong>👷 टीम मोड</strong> में ही खुलेगा। परिवार के सदस्य को मालिक एक्सेस देने के लिए अलग से अपना <strong>मालिक PIN</strong> बताएँ।' +
    '</div>' +
    '<div class="g2" style="margin-bottom:7px">' +
      '<button type="button" class="btn b-wa" onclick="shareAppLink(\'team\')" style="padding:9px 6px;font-size:11.5px">👷 टीम को भेजें</button>' +
      '<button type="button" class="btn b-ind" onclick="shareAppLink(\'family\')" style="padding:9px 6px;font-size:11.5px">👨‍👩‍👦 परिवार को भेजें</button>' +
    '</div>' +
    '<button type="button" class="tbtn" onclick="copyAppLink()" style="width:100%;padding:7px;font-size:11.5px">📋 टीम ऐप लिंक कॉपी करें</button>';

  rightCol.insertBefore(card, rightCol.firstChild);
}

function shareAppLink(mode) {
  var base = getAppBaseLink();
  var shop = D.settings.shopName || "संजय एग्रीकल्चर वर्क्स";
  var url = mode === 'team' ? (base + "?mode=team") : base;
  var msg = mode === 'team'
    ? ("🚜 *" + shop + " — टीम ऐप* 🌾\n\n1️⃣ नीचे दिए लिंक को Chrome में खोलें:\n" + url + "\n\n2️⃣ ऊपर तीन डॉट (⋮) ➔ *Add to Home screen / Install app* दबाकर फोन में सेव कर लें।\n\n📌 इसमें आपको रोज़ की बुकिंग, कौन-सी मशीन ले जानी है और कुटाई/मशीन एंट्री की सुविधा मिलेगी।")
    : ("🚜 *" + shop + " — प्रबंधन ऐप* 🌾\n\n1️⃣ इस लिंक को Chrome या Safari में खोलकर *Add to Home Screen* कर लें:\n" + url + "\n\n2️⃣ पूरा मालिक खाता खोलने के लिए ऊपर दाईं तरफ *👷 टीम* बटन दबाएँ और *मालिक पासवर्ड* डालें।");
  window.open("https://api.whatsapp.com/send?text=" + encodeURIComponent(msg), "_blank");
}

function copyAppLink() {
  var url = getAppBaseLink() + "?mode=team";
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(url).then(function() { toast("📋 टीम लिंक कॉपी हो गया!"); })
      .catch(function() { alertBox("यह टीम लिंक कॉपी करें:\n\n" + url, "📋"); });
  } else {
    alertBox("यह टीम लिंक कॉपी करें:\n\n" + url, "📋");
  }
}

function offISO(n) {
  var d = new Date();
  d.setDate(d.getDate() + n);
  return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2);
}

function recISO(r) {
  if (r.dateISO && /^\d{4}-\d{2}-\d{2}$/.test(r.dateISO)) return r.dateISO;
  if (r.timestamp) {
    var d = new Date(r.timestamp);
    return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2);
  }
  if (r.date) {
    var m = String(r.date).match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
    if (m) return m[3] + "-" + ("0" + m[2]).slice(-2) + "-" + ("0" + m[1]).slice(-2);
  }
  return offISO(0);
}

function dispISO(iso) {
  if (!iso) return { s: "", day: "", tag: "" };
  var p = iso.split("-"), d = new Date(+p[0], +p[1] - 1, +p[2]);
  var tag = iso === offISO(0) ? " (आज)" : (iso === offISO(1) ? " (कल)" : (iso === offISO(2) ? " (परसों)" : ""));
  return {
    s: ("0" + d.getDate()).slice(-2) + "/" + ("0" + (d.getMonth() + 1)).slice(-2) + "/" + d.getFullYear(),
    day: DAYS[d.getDay()],
    tag: tag
  };
}

function tm12(t) {
  if (!t) return "";
  var p = t.split(":");
  if (p.length < 2) return t;
  var h = +p[0], sfx = h < 12 ? "सुबह" : (h < 17 ? "दोपहर" : "शाम");
  return ((h % 12) || 12) + ":" + p[1] + " " + sfx;
}

function pTxt(q, u) {
  var n = parseFloat(q);
  return (!isNaN(n) && n > 0) ? (n + " " + (u || "कुंतल")) : "";
}

function normW() {
  ['workerLedger', 'attendance', 'otherIncomes', 'customerPayments', 'bookingRequests', 'handledRequestIds', 'pumpLedger', 'machineWorks', 'parts', 'partsHistory', 'docs'].forEach(function(k) {
    if (!Array.isArray(D[k])) D[k] = [];
  });
  if (typeof ensureMachineData === 'function') ensureMachineData();
  if (typeof ensureProData === 'function') ensureProData();
  if (typeof ensurePartsData === 'function') ensurePartsData();
  if (typeof ensureSuiteData === 'function') ensureSuiteData();
  D.workers.forEach(function(w) {
    if (w.payType === 'fixed' && (w.fixedRate === undefined || w.fixedRate === null)) { w.fixedRate = +w.rate || 0; w.rate = 0; }
    if (w.fixedRate === undefined) w.fixedRate = 0;
    var es = D.workerLedger.filter(function(l) { return l.workerId === w.id; });
    if (es.length) {
      var q = 0, e = 0, p = 0;
      es.forEach(function(l) { q += +l.quintal || 0; e += +l.credit || 0; p += +l.debit || 0; });
      w.totalQuintal = rnd(q); w.totalEarned = rnd(e); w.totalPaid = rnd(p);
    } else if ((+w.totalEarned || 0) > 0 || (+w.totalPaid || 0) > 0) {
      var td = offISO(0), ds = dispISO(td).s;
      if ((+w.totalEarned || 0) > 0) D.workerLedger.push({ id: "WL-OP-E-" + w.id, dateISO: td, dateDisplay: ds, workerId: w.id, workerName: w.name, type: "fixed", quintal: +w.totalQuintal || 0, rate: 0, credit: +w.totalEarned, debit: 0, note: "पिछला बकाया" });
      if ((+w.totalPaid || 0) > 0) D.workerLedger.push({ id: "WL-OP-P-" + w.id, dateISO: td, dateDisplay: ds, workerId: w.id, workerName: w.name, type: "payment", quintal: 0, rate: 0, credit: 0, debit: +w.totalPaid, note: "पिछला भुगतान" });
    }
  });
}

// fromCloud = true होने पर डेटा साफ (Synced) माना जाएगा, अन्यथा हर लोकल बदलाव Dirty मार्क होगा
function saveLoc(fromCloud) {
  if (!fromCloud) D._updatedAt = Date.now();
  store.set(KEY, JSON.stringify(D));
  setDirty(!fromCloud);
}

function applyIncomingCloudData(d) {
  if (!isObjDataEmpty(D)) {
    try { store.set(SAFE_KEY, JSON.stringify(D)); } catch (e) {}
  }
  var keepGhUrl = (location.hostname.indexOf("github.io") !== -1)
    ? (window.location.origin + window.location.pathname.replace(/\/[^\/]*$/, "/"))
    : "";
  if (d._rev !== undefined) D._rev = Number(d._rev) || 0;
  if (d.settings) D.settings = Object.assign(D.settings, d.settings);
  if (keepGhUrl && (!D.settings.baseWebUrl || D.settings.baseWebUrl.indexOf("script.google.com") !== -1)) {
    D.settings.baseWebUrl = keepGhUrl;
  }
  ['customers', 'workers', 'workerLedger', 'attendance', 'teamContacts', 'bookings', 'transactions', 'machineWorks', 'expenses', 'pumpLedger', 'parts', 'partsHistory', 'docs', 'otherIncomes', 'customerPayments'].forEach(function(k) {
    if (Array.isArray(d[k]) && (d[k].length || (k !== 'customers' && k !== 'workers' && k !== 'teamContacts' && k !== 'parts' && k !== 'docs'))) D[k] = d[k];
  });
  if (Array.isArray(d.bookingRequests)) {
    D.bookingRequests = d.bookingRequests.filter(function(x) { return D.handledRequestIds.indexOf(x.id) === -1; });
  }
  normW();
  saveLoc(true);
  refreshAllViews();
}

function refreshAllViews() {
  loadStUI(); updCustDD(); updVilFil(); updWDD();
  onWChg(1); onWChg(2); updTrLbl();
  renderBookings(); renderWList(); renderCusts(); renderExp(); renderTm();
  if (typeof mcInitUI === 'function') mcInitUI();
  if (typeof renderDrumStock === 'function') renderDrumStock();
  if (typeof renderAttendance === 'function') renderAttendance();
  if (typeof renderParts === 'function') renderParts();
  if (typeof renderDocAlerts === 'function') renderDocAlerts();
  if (typeof renderMachineProfitChart === 'function') renderMachineProfitChart();
  refDash(); updBookQr();
}

function init() {
  patchLocalUpiQrs();
  var raw = store.get(KEY);
  if (raw) {
    try {
      var p = JSON.parse(raw);
      if (p && typeof p === 'object') {
        if (p._rev !== undefined) D._rev = Number(p._rev) || 0;
        if (p._updatedAt !== undefined) D._updatedAt = Number(p._updatedAt) || 0;
        if (p.settings) D.settings = Object.assign(D.settings, p.settings);
        ['customers', 'workers', 'workerLedger', 'attendance', 'teamContacts', 'bookings', 'bookingRequests', 'handledRequestIds', 'transactions', 'machineWorks', 'expenses', 'pumpLedger', 'parts', 'partsHistory', 'docs', 'otherIncomes', 'customerPayments'].forEach(function(k) {
          if (Array.isArray(p[k]) && (p[k].length || (k !== 'customers' && k !== 'workers' && k !== 'teamContacts' && k !== 'parts' && k !== 'docs'))) D[k] = p[k];
        });
      }
    } catch (e) {}
  }
  if (!D.teamContacts.length) D.teamContacts = DEF_TM.slice();
  if (!D.workers.length) D.workers = DEF_WK.slice();
  normW();

  var isTeamParam = (window.location.search || "").indexOf("mode=team") !== -1;
  var savedRole = store.get("dhan_kutai_user_role");
  if (isTeamParam) {
    role = 'staff';
    store.set("dhan_kutai_user_role", "staff");
  } else if (savedRole === 'owner') {
    role = 'owner';
  } else {
    role = 'staff';
  }

  fDateISO = offISO(0);

  loadStUI();
  renderShareAppCard();
  updCustDD();
  updVilFil();
  updWDD();
  updTrLbl();
  if (typeof onBkWorkTypeChg === 'function') onBkWorkTypeChg();
  setBkOff(0);
  if (typeof mcInitUI === 'function') mcInitUI();
  if (typeof proInit === 'function') proInit();
  if (typeof renderParts === 'function') renderParts();
  if (typeof suiteInit === 'function') suiteInit();
  applyRole();
  onWChg(1); onWChg(2);
  recalc();
  refDash();
  updBookQr();
  setupNet();

  if (navigator.onLine) {
    // महत्वपूर्ण सुरक्षा: यदि फोन में बिना सिंक हुआ नया डेटा पड़ा है, तो पहले उसे शीट में सिंक/मर्ज करें — पुराना डेटा ऊपर न चढ़ाएँ!
    if (isDirty() && !isObjDataEmpty(D)) {
      toast("🟠 फोन की बाकी एंट्रियाँ सुरक्षित सिंक हो रही हैं...");
      syncCloud(true);
    } else {
      loadFromCloud(true);
    }

    if (typeof google !== "undefined" && google.script && google.script.run) {
      google.script.run.withSuccessHandler(function(u) {
        if (u && (!D.settings.baseWebUrl || (location.hostname.indexOf("github.io") !== -1 && D.settings.baseWebUrl.indexOf("script.google.com") !== -1))) {
          D.settings.baseWebUrl = u;
          $('stUrl').value = u;
          store.set(KEY, JSON.stringify(D));
          updBookQr();
        }
      }).getWebAppUrl();
    }
  }
}

function loadFromCloud(sil) {
  if (!navigator.onLine || typeof google === "undefined" || !google.script || !google.script.run) {
    if (!sil) toast("📵 ऑफलाइन मोड");
    return;
  }

  // सुरक्षा लॉक: फोन में बिना सिंक हुआ डेटा हो तो क्लाउड से ओवरराइट कभी न करें — पहले सिंक व मर्ज करें
  if (isDirty() && !isObjDataEmpty(D)) {
    if (!sil) toast("🟠 पहले फोन की नई एंट्रियाँ शीट में सुरक्षित सिंक हो रही हैं...");
    syncCloud(sil);
    return;
  }

  if (!sil) toast("🔄 Google Sheet से ताज़ा डेटा ला रहे हैं...");
  google.script.run.withSuccessHandler(function(r) {
    if (r && r.status === "success" && r.data) {
      var d = r.data;
      cloudLoaded = true;

      // बीच में यदि यूज़र ने कोई नई एंट्री कर दी हो तो उसे ओवरराइट न करें
      if (isDirty() && !isObjDataEmpty(D)) {
        syncCloud(true);
        return;
      }

      if (!isObjDataEmpty(D) && isObjDataEmpty(d)) {
        if (!sil) alertBox("क्लाउड अभी खाली है, इसलिए आपके फोन का सुरक्षित डेटा नहीं बदला गया। ऊपर '🟠 सेव बाकी' या '🟢 सिंक' दबाकर फोन का डेटा शीट में भेजें।", "🛡️");
        return;
      }

      applyIncomingCloudData(d);
      if (!sil) toast(r.recovered ? "✅ Google Sheet से पूरा डेटा रिकवर हो गया!" : "✅ ताज़ा डेटा अपडेट हो गया!");
    } else if (!sil && r && r.status === "error") {
      alertBox("डेटा लोड त्रुटि:\n" + (r.message || "अज्ञात समस्या"), "⚠️");
    }
  }).withFailureHandler(function(err) {
    var msg = (err && err.message) ? ("\n\nकारण: " + err.message) : "";
    if (!sil) alertBox("डेटा लोड नहीं हो सका।" + msg, "⚠️");
  }).loadDataFromDrive();
}

function syncCloud(sil) {
  if (!navigator.onLine || typeof google === "undefined" || !google.script || !google.script.run) {
    if (!sil) toast("📵 फोन ऑफलाइन है — डेटा फोन में सुरक्षित है");
    return;
  }

  if (!D._allowReset && isObjDataEmpty(D)) {
    if (!sil) {
      alertBox("🛡️ फोन में अभी डेटा खाली है। पुराना डेटा सुरक्षित रखने के लिए पहले Google Sheet से डेटा लोड किया जा रहा है...", "🛡️");
      loadFromCloud(false);
    } else if (!cloudLoaded) {
      loadFromCloud(true);
    }
    return;
  }

  // यदि एक सिंक पहले से चल रहा है, तो अगले को क्यू में लगा दें ताकि कोई एंट्री न छूटे
  if (syncing) {
    pendingSync = true;
    return;
  }

  clearTimeout(syncRetryTimer);
  syncing = true;
  var sentUpdatedAt = D._updatedAt || 0;
  updNet();

  google.script.run
    .withSuccessHandler(function(r) {
      syncing = false;
      delete D._allowReset;

      if (r && r.status === "blocked") {
        updNet();
        if (!sil) alertBox(r.message || "सुरक्षा लॉक ने ओवरराइट रोक दिया।", "🛡️");
        setDirty(false);
        loadFromCloud(true);
        return;
      }

      if (!r || r.status !== "success") {
        setDirty(true);
        var errMsg = (r && r.message) ? r.message : "अज्ञात सर्वर त्रुटि";
        if (!sil) alertBox("सिंक त्रुटि (डेटा फोन में सुरक्षित है):\n" + errMsg, "⚠️");
        else toast("⚠️ सिंक रुका (फोन में सुरक्षित है) — पुनः प्रयास होगा");
        scheduleSyncRetry();
        return;
      }

      cloudLoaded = true;
      if (r.rev) D._rev = Number(r.rev);

      if (r.merged && r.data) {
        applyIncomingCloudData(r.data);
        toast("🔄 दोनों डिवाइस का डेटा सुरक्षित मर्ज होकर सिंक हो गया!");
      } else {
        if (Array.isArray(r.bookingRequests)) {
          D.bookingRequests = r.bookingRequests.filter(function(x) { return D.handledRequestIds.indexOf(x.id) === -1; });
          renderBookings(); refDash();
        }
        if ((D._updatedAt || 0) === sentUpdatedAt) {
          saveLoc(true);
        } else {
          store.set(KEY, JSON.stringify(D));
          pendingSync = true;
        }
      }

      updNet();
      if (!sil) alertBox("सारा हिसाब, पासबुक, हाजिरी, पार्ट्स व बुकिंग Google Sheet में सुरक्षित सिंक हो गया।", "✅");

      if (pendingSync) {
        pendingSync = false;
        setTimeout(function() { syncCloud(true); }, 600);
      }
    })
    .withFailureHandler(function(err) {
      syncing = false;
      delete D._allowReset;
      setDirty(true);
      var msg = (err && err.message) ? ("\n\nकारण: " + err.message) : "";
      if (!sil) alertBox("सिंक नहीं हो सका, डेटा फोन में सुरक्षित है (🟠 सेव बाकी)।" + msg, "⚠️");
      else toast("⚠️ नेटवर्क कमजोर: सिंक बाकी है (डेटा फोन में सुरक्षित)");
      scheduleSyncRetry();
    })
    .saveAllDataToDriveAndSheet(D);
}

function scheduleSyncRetry() {
  clearTimeout(syncRetryTimer);
  syncRetryTimer = setTimeout(function() {
    if (navigator.onLine && !syncing && isDirty() && !isObjDataEmpty(D)) {
      syncCloud(true);
    }
  }, 25000);
}

function triggerManualSync() {
  if (!navigator.onLine) { toast("📵 फोन ऑफलाइन है — डेटा फोन में सुरक्षित है"); return; }
  syncCloud(false);
}

function updNet() {
  var b = $('netBdg'), dot = $('netDot'), txt = $('netTxt');
  if (!b || !dot || !txt) return;
  if (syncing) {
    b.className = "bdg b-syn"; dot.innerText = "🔄"; txt.innerText = "...";
    return;
  }
  var o = navigator.onLine;
  var dirty = isDirty();
  if (!o) {
    b.className = dirty ? "bdg b-syn" : "bdg b-off";
    dot.innerText = dirty ? "🟠" : "⚪";
    txt.innerText = dirty ? "बाकी" : "ऑफलाइन";
  } else if (dirty) {
    b.className = "bdg b-syn";
    dot.innerText = "🟠";
    txt.innerText = "सेव बाकी";
  } else {
    b.className = "bdg b-on";
    dot.innerText = "🟢";
    txt.innerText = "सिंक";
  }
}

function setupNet() {
  updNet();
  window.addEventListener('online', function() {
    updNet();
    if (isDirty() && !isObjDataEmpty(D)) {
      toast("📶 ऑनलाइन! फोन की बाकी एंट्रियाँ सिंक हो रही हैं...");
      syncCloud(true);
    } else if (!cloudLoaded) {
      toast("📶 ऑनलाइन! Google Sheet से डेटा लाया जा रहा है...");
      loadFromCloud(true);
    }
  });
  window.addEventListener('offline', function() { updNet(); toast("📵 ऑफलाइन: डेटा फोन में सेव रहेगा"); });

  // हर 60 सेकंड में केवल तभी सिंक चलाएँ जब फोन में बिना सिंक हुआ नया डेटा मौजूद हो
  setInterval(function() {
    if (navigator.onLine && !syncing && isDirty() && !isObjDataEmpty(D)) syncCloud(true);
  }, 60000);
}

function applyRole() {
  var st = role === 'staff';
  if (st) { mcActBkId = null; }

  $('roleBdg').className = st ? 'bdg b-stf' : 'bdg b-own';
  $('roleBdg').innerHTML = st ? '👷 टीम' : '👑 मालिक';

  ['navDashboard', 'navMachines', 'navLabor', 'navCustomers', 'navExpenses', 'navSettings'].forEach(function(id) {
    if ($(id)) $(id).style.display = st ? 'none' : '';
  });
  if ($('navBooking')) {
    $('navBooking').innerHTML = st ? '<span class="nic">📅</span>आज की बुकिंग' : '<span class="nic">📅</span>बुकिंग';
  }

  if ($('kutaiPairBox')) $('kutaiPairBox').style.display = st ? 'none' : '';
  if ($('kutaiLabRow')) $('kutaiLabRow').style.display = st ? 'none' : '';
  if ($('btnRouteChart')) $('btnRouteChart').style.display = st ? 'none' : 'flex';

  $('rNotice').style.display = st ? 'block' : 'none';
  $('rNotice').innerText = '🔒 टीम मोड: दर, 1 टीना वजन और छूट लॉक है';
  $('ownBkCard').style.display = st ? 'none' : 'block';

  $('iTnKg').readOnly = st; $('iRt').readOnly = st;
  $('iTnKg').classList.toggle('lock', st); $('iRt').classList.toggle('lock', st);
  if (st) { $('iTnKg').value = D.settings.teenaKg; $('iRt').value = D.settings.ratePerQuintal; }
  $('lTnKg').innerText = st ? '1 टीना (Kg) 🔒' : '1 टीना (Kg)';
  $('lRt').innerText = st ? 'दर (₹/Qtl) 🔒' : 'दर (₹/Qtl)';

  if ($('iDisc')) {
    $('iDisc').readOnly = st;
    $('iDisc').classList.toggle('lock', st);
    if (st) $('iDisc').value = '';
  }

  if ($('bCMode2')) $('bCMode2').style.display = '';
  if ($('sCust')) {
    $('sCust').disabled = false;
    $('sCust').classList.remove('lock');
  }

  switchTab(st ? 'booking' : 'dashboard');
  onWChg(1); onWChg(2); recalc(); renderBookings();
  if (typeof mcInitUI === 'function') mcInitUI();
}

function openLogin() { $('iLgP').value = ''; setLgTp(role === 'owner' ? 'staff' : 'owner'); show('lgModal'); }
function setLgTp(t) {
  lgTp = t;
  $('bLgO').className = t === 'owner' ? 'tbtn act' : 'tbtn';
  $('bLgS').className = t === 'staff' ? 'tbtn act' : 'tbtn';
  $('lLgP').innerText = t === 'owner' ? '👑 मालिक पासवर्ड दर्ज करें' : '👷 टीम पासवर्ड दर्ज करें';
}
function verLg() {
  var p = $('iLgP').value.trim();
  if (lgTp === 'owner') {
    if (p === String(D.settings.passOwner || '9999')) {
      role = 'owner';
      store.set("dhan_kutai_user_role", "owner");
      hide('lgModal'); applyRole(); toast("✅ मालिक मोड चालू");
    } else {
      alertBox("गलत मालिक पासवर्ड!", "❌");
    }
  } else {
    if (p === String(D.settings.passStaff || '1111')) {
      role = 'staff';
      store.set("dhan_kutai_user_role", "staff");
      hide('lgModal'); applyRole(); toast("✅ टीम मोड चालू");
    } else {
      alertBox("गलत टीम पासवर्ड!", "❌");
    }
  }
}

function navClk(t) {
  if (role === 'staff' && t !== 'booking' && t !== 'newEntry') {
    alertBox("आप एडमिन नहीं हैं। केवल बुकिंग और कुटाई इस्तेमाल कर सकते हैं।", "🔒");
    return;
  }
  switchTab(t);
}

function switchTab(n) {
  if (role === 'staff') {
    if (n !== 'booking' && n !== 'newEntry' && !(n === 'machines' && mcActBkId)) {
      n = 'booking';
    }
  }
  ['dashboard', 'booking', 'newEntry', 'machines', 'labor', 'customers', 'expenses', 'reports', 'settings'].forEach(function(t) {
    var c = t.charAt(0).toUpperCase() + t.slice(1);
    if ($('tab' + c)) $('tab' + c).style.display = (t === n) ? 'block' : 'none';
    if ($('nav' + c)) $('nav' + c).className = (t === n) ? 'ni act' : 'ni';
  });
  if (n === 'dashboard') { refDash(); if (typeof renderDocAlerts === 'function') renderDocAlerts(); }
  if (n === 'booking') { updVilFil(); renderBookings(); }
  if (n === 'machines' && typeof mcInitUI === 'function') mcInitUI();
  if (n === 'labor') { renderWList(); if (typeof renderAttendance === 'function') renderAttendance(); }
  if (n === 'customers') { updVilFil(); renderCusts(); }
  if (n === 'expenses') { renderExp(); if (typeof renderDrumStock === 'function') renderDrumStock(); if (typeof renderParts === 'function') renderParts(); }
  if (n === 'reports') { renderRep(); if (typeof renderMachineProfitChart === 'function') renderMachineProfitChart(); }
  if (n === 'settings') { renderShareAppCard(); if (typeof renderLocalBackupCard === 'function') renderLocalBackupCard(); updBookQr(); }
}

function openPumpTab() { switchTab('expenses'); setExpM('pump'); }
function chkOwn(el) { if (role === 'staff') { el.blur(); alertBox("आप एडमिन नहीं हैं। इसे एडिट नहीं कर सकते।", "🔒"); } }

function updVilFil() {
  var s = {};
  D.customers.forEach(function(c) { if (c.village && c.village !== '-') s[c.village.trim()] = 1; });
  D.bookings.forEach(function(b) { if (b.custVillage && b.custVillage !== '-') s[b.custVillage.trim()] = 1; });
  var o = '<option value="">🏡 सभी गाँव</option>' + Object.keys(s).sort().map(function(v) { return '<option value="' + v + '">🏡 ' + v + '</option>'; }).join("");
  ['fBkVil', 'fCVil'].forEach(function(id) { var el = $(id); if (el) { var v = el.value; el.innerHTML = o; if (v) el.value = v; } });
}

function trTotQ(id) {
  var q = 0;
  D.transactions.forEach(function(t) { if ((+t.tractorId || 1) === id) q += +t.quintal || 0; });
  return rnd(q);
}

function chkSrv() {
  var s = D.settings, lim = +s.serviceLimitQtl || 100, h = "";
  if (lim > 0) {
    [1, 2].forEach(function(i) {
      var sn = rnd(trTotQ(i) - (+(i === 1 ? s.t1LastServiceQtl : s.t2LastServiceQtl) || 0));
      if (sn >= lim) {
        h += '<div class="srow"><span>🚜 <strong>' + (i === 1 ? s.t1Model : s.t2Model) + '</strong>: ' + sn + ' Qtl चल चुका (सीमा ' + lim + ')</span><button type="button" class="bsm" style="background:#16a34a" onclick="mkSrv(' + i + ')">✓ सर्विस हुई</button></div>';
      }
    });
  }
  $('srvList').innerHTML = h;
  $('srvBox').style.display = h ? 'block' : 'none';
  if (typeof renderHourAlerts === 'function') renderHourAlerts();
  if (typeof renderDocAlerts === 'function') renderDocAlerts();
}

function mkSrv(i) {
  confirmBox('क्या ' + (i === 1 ? D.settings.t1Model : D.settings.t2Model) + ' की मोबिल/सर्विसिंग हो गई?', function() {
    if (i === 1) D.settings.t1LastServiceQtl = trTotQ(1);
    else D.settings.t2LastServiceQtl = trTotQ(2);
    saveLoc(); chkSrv(); toast("✅ सर्विसिंग अपडेट!");
    if (navigator.onLine) syncCloud(true);
  });
}

function openTeamModal() { cancelEditTm(); $('tmForm').style.display = role === 'owner' ? 'block' : 'none'; renderTm(); show('tmModal'); }
function renderTm() {
  $('tmList').innerHTML = D.teamContacts.map(function(m) {
    var pc = (m.phone || "").replace(/\D/g, "");
    return '<div class="txi" style="padding:7px 0"><div><strong>' + m.name + '</strong> ' +
      (m.role ? '<span style="font-size:9px;background:#e0f2fe;color:#0369a1;padding:1px 5px;border-radius:4px">' + m.role + '</span>' : '') +
      '<br><span style="font-size:11px;color:#475569">📱 ' + m.phone + '</span></div><div style="display:flex;gap:4px">' +
      (pc.length >= 10 ? '<a href="tel:' + pc + '" class="ib ic">📞</a><a href="https://api.whatsapp.com/send?phone=91' + pc + '" target="_blank" class="ib iw">💬</a>' : '') +
      (role === 'owner' ? '<button type="button" class="ib ie" onclick="editTm(\'' + m.id + '\')">✏️</button><button type="button" class="ib id" onclick="delTm(\'' + m.id + '\')">🗑️</button>' : '') +
      '</div></div>';
  }).join("");
}
function editTm(id) {
  var m = D.teamContacts.find(function(x) { return x.id === id; }); if (!m) return;
  edTmId = id; $('tmEBan').style.display = 'flex'; $('tmFTtl').innerText = '✏️ सदस्य बदलें'; $('bSaveTm').innerText = '💾 सेव करें';
  $('tmN').value = m.name; $('tmP').value = m.phone; $('tmR').value = m.role;
}
function cancelEditTm() {
  edTmId = null; $('tmEBan').style.display = 'none'; $('tmFTtl').innerText = '➕ नया सदस्य जोड़ें'; $('bSaveTm').innerText = '💾 नंबर सेव करें';
  ['tmN', 'tmP', 'tmR'].forEach(function(k) { $(k).value = ""; });
}
function saveTm() {
  var n = $('tmN').value.trim(), p = $('tmP').value.trim(), r = $('tmR').value.trim() || "टीम";
  if (!n || !p) { alertBox("नाम और नंबर भरें।", "⚠️"); return; }
  if (edTmId) { var m = D.teamContacts.find(function(x) { return x.id === edTmId; }); if (m) { m.name = n; m.phone = p; m.role = r; } }
  else D.teamContacts.push({ id: "TM-" + Date.now(), name: n, phone: p, role: r });
  cancelEditTm(); saveLoc(); renderTm(); toast("✅ नंबर सेव!");
  if (navigator.onLine) syncCloud(true);
}
function delTm(id) {
  var m = D.teamContacts.find(function(x) { return x.id === id; }); if (!m) return;
  confirmBox('"' + m.name + '" का नंबर हटाएँ?', function() {
    D.teamContacts = D.teamContacts.filter(function(x) { return x.id !== id; });
    saveLoc(); renderTm(); if (navigator.onLine) syncCloud(true);
  });
}

function updTrLbl() {
  var s = D.settings;
  $('lTr1').innerText = s.t1Model + " (" + s.t1Veh + ")";
  $('lTr2').innerText = s.t2Model + " (" + s.t2Veh + ")";
  if ($('mcLTr1')) $('mcLTr1').innerText = s.t1Model + " (" + s.t1Veh + ")";
  if ($('mcLTr2')) $('mcLTr2').innerText = s.t2Model + " (" + s.t2Veh + ")";
  $('eTr').options[0].text = "T-1: " + s.t1Model; $('eTr').options[1].text = "T-2: " + s.t2Model;
  $('inTr').options[1].text = "T-1: " + s.t1Model; $('inTr').options[2].text = "T-2: " + s.t2Model;
  $('bkTr').options[0].text = "T-1: " + s.t1Model; $('bkTr').options[1].text = "T-2: " + s.t2Model;
}

function loadStUI() {
  var s = D.settings;
  $('hdrTitle').innerText = s.shopName; $('stShop').value = s.shopName; $('stUpi').value = s.upiId;
  $('stKg').value = s.teenaKg; $('stRt').value = s.ratePerQuintal;
  $('iTnKg').value = s.teenaKg; $('iRt').value = s.ratePerQuintal;
  $('stSrv').value = s.serviceLimitQtl || 100; $('stPump').value = s.defaultPumpName || "पेट्रोल पंप";
  $('stPO').value = s.passOwner; $('stPS').value = s.passStaff;
  $('stT1M').value = s.t1Model; $('stT1V').value = s.t1Veh; $('stT2M').value = s.t2Model; $('stT2V').value = s.t2Veh;
  $('stUrl').value = s.baseWebUrl || "";
  if ($('pmpDt') && !$('pmpDt').value) $('pmpDt').value = offISO(0);
  if ($('pmpNm') && !$('pmpNm').value) $('pmpNm').value = s.defaultPumpName || "पेट्रोल पंप";
}

function saveSettings() {
  var s = D.settings;
  s.shopName = $('stShop').value.trim() || "संजय एग्रीकल्चर वर्क्स";
  s.upiId = $('stUpi').value.trim() || "9876543210@paytm";
  s.teenaKg = +$('stKg').value || 15;
  s.ratePerQuintal = +$('stRt').value || 200;
  s.serviceLimitQtl = +$('stSrv').value || 100;
  s.defaultPumpName = $('stPump').value.trim() || "पेट्रोल पंप";
  s.baseWebUrl = $('stUrl').value.trim();
  s.passOwner = $('stPO').value.trim() || "9999";
  s.passStaff = $('stPS').value.trim() || "1111";
  s.t1Model = $('stT1M').value.trim() || "T1"; s.t1Veh = $('stT1V').value.trim() || "";
  s.t2Model = $('stT2M').value.trim() || "T2"; s.t2Veh = $('stT2V').value.trim() || "";
  saveLoc(); loadStUI(); updTrLbl(); onKgRt(); refDash(); updBookQr();
  alertBox("सेटिंग्स सुरक्षित हो गईं।", "✅");
  if (navigator.onLine) syncCloud(true);
}

function getBookQrUrl() {
  var raw = ($('stUrl').value || D.settings.baseWebUrl || "").trim();
  if (!raw) return "";
  if (raw.indexOf("script.google.com") !== -1) {
    return raw + (raw.indexOf("?") === -1 ? "?mode=book" : "&mode=book");
  }
  if (/book\.html$/i.test(raw)) return raw;
  if (/index\.html$/i.test(raw)) return raw.replace(/index\.html$/i, "book.html");
  return raw.replace(/\/+$/, "") + "/book.html";
}

function updBookQr() {
  var u = getBookQrUrl();
  if (u) {
    $('imgBkQr').src = makeQrUrl(u, 180);
    $('lBkQr').innerText = u;
  } else {
    $('imgBkQr').removeAttribute("src");
    $('lBkQr').innerText = "ऊपर अपना GitHub Pages वेब ऐप लिंक डालें ताकि QR कोड बने।";
  }
}

function openQrPoster() {
  var u = getBookQrUrl();
  if (!u) { alertBox("पहले ऊपर अपना वेब ऐप लिंक डालें।", "⚠️"); return; }
  $('pstShop').innerText = D.settings.shopName || "संजय एग्रीकल्चर वर्क्स";
  $('pstQr').src = makeQrUrl(u, 300);
  var ownerPh = (D.teamContacts[0] && D.teamContacts[0].phone) ? D.teamContacts[0].phone : "";
  $('pstPhone').innerText = ownerPh ? ("📞 संपर्क: " + ownerPh) : "";
  show('posterModal');
}

function printPassbook() {
  document.body.classList.remove('print-poster');
  document.body.classList.add('print-pb');
  window.print();
  setTimeout(function() { document.body.classList.remove('print-pb'); }, 600);
}

function printPoster() {
  document.body.classList.remove('print-pb');
  document.body.classList.add('print-poster');
  window.print();
  setTimeout(function() { document.body.classList.remove('print-poster'); }, 600);
}

function closeSeason() {
  if (role !== 'owner') { alertBox("आप एडमिन नहीं हैं।", "🔒"); return; }
  var sn = $('sClsN').value.trim() || ("Season_" + offISO(0));
  confirmBox('"' + sn + '" सीज़न क्लोज़ करें? पुराना पूरा डेटा Drive में सुरक्षित होगा और ग्राहकों, पंप, पार्ट्स, कागज़ात व ड्रम डीजल का शेष अगले सीज़न में आगे बढ़ जाएगा।', function() {
    var reset = function() {
      var carry = [D.customers[0] || { id: "CUST-CASH", name: "नकद ग्राहक", phone: "-", village: "सामान्य", paddyQty: "", paddyUnit: "कुंतल", currentBalance: 0, promiseDate: "", gps: "" }];
      D.customers.forEach(function(c) {
        if (c.id !== "CUST-CASH" && +c.currentBalance > 0) {
          carry.push({ id: c.id, name: c.name, phone: c.phone, village: c.village, paddyQty: "", paddyUnit: c.paddyUnit || "कुंतल", currentBalance: +c.currentBalance, promiseDate: c.promiseDate || "", gps: c.gps || "", dueSinceISO: c.dueSinceISO || offISO(0) });
        }
      });

      var pmpBal = 0;
      D.pumpLedger.forEach(function(x) { pmpBal += (+x.credit || 0) - (+x.debit || 0); });
      pmpBal = rnd(pmpBal);

      if (typeof getDrumStock === 'function') {
        D.settings.openingDrumLitre = Math.max(0, getDrumStock().rem);
      }

      D.customers = carry;
      D.bookings = []; D.bookingRequests = []; D.handledRequestIds = [];
      D.transactions = []; D.machineWorks = []; D.expenses = []; D.otherIncomes = []; D.customerPayments = [];
      D.workerLedger = []; D.attendance = []; D.partsHistory = [];
      D.pumpLedger = pmpBal > 0 ? [{ id: "PMP-OP-" + Date.now(), dateISO: offISO(0), dateDisplay: dispISO(offISO(0)).s, timestamp: Date.now(), pumpName: D.settings.defaultPumpName || "पेट्रोल पंप", type: "buy", litre: 0, ratePerLitre: 0, credit: pmpBal, debit: 0, payMode: "उधार", note: "पिछले सीज़न का बाकी" }] : [];
      D.workers.forEach(function(w) { w.totalQuintal = 0; w.totalEarned = 0; w.totalPaid = 0; });
      D.settings.t1LastServiceQtl = 0; D.settings.t2LastServiceQtl = 0;

      saveLoc(); $('sClsN').value = "";
      refreshAllViews();
      alertBox("सीज़न सुरक्षित होकर नया सीज़न शुरू हो गया!", "📦");
      if (navigator.onLine) {
        D._allowReset = true;
        syncCloud(true);
      }
    };

    if (navigator.onLine && typeof google !== "undefined" && google.script && google.script.run) {
      toast("📦 Drive बैकअप बन रहा है...");
      google.script.run.withSuccessHandler(reset).withFailureHandler(reset).archiveSeasonData(sn, D);
    } else reset();
  });
}
