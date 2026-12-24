/* =========================================================
 * js_suite.js — 5 स्मार्ट बिज़नेस फीचर्स (लाइव GPS इंजन v19 सहित)
 * 1. सुबह का ड्राइवर रूट-चार्ट (1-क्लिक WhatsApp)
 * 2. खेत नापने का लाइव GPS बीघा / कट्ठा / एकड़ कैलकुलेटर
 * 3. ट्रैक्टर कागज़ात, बीमा व ड्राइवर लाइसेंस एक्सपायरी अलर्ट
 * 4. बोलकर एंट्री (हिंदी Voice Input 🎤)
 * 5. 1-क्लिक लोकल बैकअप डाउनलोड व रीस्टोर (.json)
 * ========================================================= */

var gpsPolyPts = [];
var gpsCalcResult = { sqFt: 0, bigha: 0, kattha: 0, acre: 0 };
var gpsWatchId = null;
var gpsLivePos = null;
var gpsBusy = false;
var edDocId = null;
var activeVoiceRec = null;
var activeVoiceBtn = null;

function escSuiteHtml(s) {
  return String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function ensureSuiteData() {
  if (!D.settings) D.settings = {};
  if (!D.settings.bighaSqFt || +D.settings.bighaSqFt < 1000) D.settings.bighaSqFt = 27225;
  if (!D.settings.docAlertDays || +D.settings.docAlertDays < 1) D.settings.docAlertDays = 15;
  if (!Array.isArray(D.docs)) D.docs = [];
  if (!D.docs.length && !D.settings._docsSeeded) {
    D.docs = [
      { id: "DOC-1", veh: "ट्रैक्टर 1", docType: "बीमा (Insurance)", number: "", expiryISO: "", note: "" },
      { id: "DOC-2", veh: "ट्रैक्टर 1", docType: "RC / फिटनेस", number: "", expiryISO: "", note: "" },
      { id: "DOC-3", veh: "ट्रैक्टर 2", docType: "बीमा (Insurance)", number: "", expiryISO: "", note: "" },
      { id: "DOC-4", veh: "ड्राइवर", docType: "ड्राइविंग लाइसेंस", number: "", expiryISO: "", note: "" }
    ];
    D.settings._docsSeeded = true;
  }
}

function suiteInit() {
  if (typeof D === "undefined") return;
  ensureSuiteData();
  injectSuiteButtons();
  renderDocAlerts();
  renderLocalBackupCard();
  initVoiceInputs();
  if ($("btnRouteChart") && typeof role !== "undefined") {
    $("btnRouteChart").style.display = role === "staff" ? "none" : "flex";
  }
}

// =========================================================
// ऑटो UI बटन इंजेक्शन
// =========================================================
function injectSuiteButtons() {
  var bkDateBar = $("bkBoldDate");
  if (bkDateBar && !$("btnRouteChart")) {
    var rBtn = document.createElement("button");
    rBtn.id = "btnRouteChart";
    rBtn.type = "button";
    rBtn.className = "btn b-wa";
    rBtn.style.cssText = "padding:8px 10px;font-size:12px;margin-bottom:8px";
    rBtn.innerHTML = "📲 सुबह का ड्राइवर रूट-चार्ट भेजें (WhatsApp)";
    rBtn.onclick = openRouteChartModal;
    bkDateBar.parentNode.insertBefore(rBtn, bkDateBar.nextSibling);
  }

  var mcRatesBtn = $("btnMcRates");
  if (mcRatesBtn && !$("btnOpenBigha")) {
    var bBtn = document.createElement("button");
    bBtn.id = "btnOpenBigha";
    bBtn.type = "button";
    bBtn.style.cssText = "background:#dcfce7;color:#166534;border:1px solid #86efac;border-radius:6px;padding:4px 8px;font-size:10.5px;font-weight:800;cursor:pointer";
    bBtn.innerHTML = "📐 खेत नापें";
    bBtn.onclick = openBighaModal;
    mcRatesBtn.parentNode.insertBefore(bBtn, mcRatesBtn);
  }

  var srvBox = $("srvBox");
  if (srvBox && !$("docAlertBox")) {
    var dBox = document.createElement("div");
    dBox.id = "docAlertBox";
    dBox.className = "sbox";
    dBox.style.cssText = "display:none;background:#fef2f2;border-color:#dc2626";
    srvBox.parentNode.insertBefore(dBox, srvBox.nextSibling);
  }

  var setTab = $("tabSettings");
  if (setTab && !$("btnOpenDocsSet")) {
    var hrBtn = setTab.querySelector("button[onclick*='openHourModal']");
    if (hrBtn) {
      var docBtn = document.createElement("button");
      docBtn.id = "btnOpenDocsSet";
      docBtn.type = "button";
      docBtn.className = "btn b-cyn";
      docBtn.style.cssText = "margin-top:8px";
      docBtn.innerHTML = "📄 ट्रैक्टर कागज़ात, बीमा व लाइसेंस अलर्ट";
      docBtn.onclick = openDocsModal;
      hrBtn.parentNode.insertBefore(docBtn, hrBtn.nextSibling);
    }
  }
}

// =========================================================
// 1. सुबह का ड्राइवर रूट-चार्ट (1-क्लिक WhatsApp)
// =========================================================
function ensureRouteModal() {
  if ($("routeModal")) return;
  var div = document.createElement("div");
  div.id = "routeModal";
  div.className = "ov";
  div.style.zIndex = "2600";
  div.innerHTML =
    '<div class="mbox">' +
      '<div class="fl" style="margin-bottom:8px;border-bottom:1px solid #e2e8f0;padding-bottom:6px">' +
        '<span style="font-weight:900;font-size:15px;color:#15803d">📲 सुबह का ड्राइवर रूट-चार्ट</span>' +
        '<button type="button" onclick="hide(\'routeModal\')" style="background:#f1f5f9;border:none;border-radius:6px;padding:4px 9px;font-weight:800;cursor:pointer">✕</button>' +
      '</div>' +
      '<div class="g2" style="margin-bottom:8px">' +
        '<div><label class="lbl">📅 तारीख</label><input type="date" id="rcDt" class="inp" onchange="updRoutePreview()" style="padding:7px;font-size:12.5px;font-weight:800"></div>' +
        '<div><label class="lbl">🚜 ट्रैक्टर चुनें</label><select id="rcTr" class="inp" onchange="updRoutePreview()" style="padding:7px;font-size:12.5px;font-weight:800"></select></div>' +
      '</div>' +
      '<div class="fg"><label class="lbl">👷 किस ड्राइवर को भेजना है?</label><select id="rcDrv" class="inp" style="padding:7px;font-size:12.5px"></select></div>' +
      '<div class="fg"><label class="lbl">मैसेज प्रीव्यू:</label>' +
        '<textarea id="rcPreview" class="inp" rows="9" style="font-size:11.5px;line-height:1.45;background:#f8fafc;resize:vertical"></textarea>' +
      '</div>' +
      '<div class="g2">' +
        '<button type="button" class="btn b-wa" onclick="sendRouteWa()" style="padding:10px;font-size:12.5px">💬 WhatsApp भेजें</button>' +
        '<button type="button" class="btn b-dk" onclick="copyRouteTxt()" style="padding:10px;font-size:12.5px">📋 कॉपी करें</button>' +
      '</div>' +
    '</div>';
  document.body.appendChild(div);
}

function openRouteChartModal() {
  ensureRouteModal();
  var s = D.settings;
  $("rcDt").value = fDateISO || offISO(0);
  $("rcTr").innerHTML =
    '<option value="0">दोनों ट्रैक्टर (पूरा रूट)</option>' +
    '<option value="1">T-1: ' + escSuiteHtml(s.t1Model) + '</option>' +
    '<option value="2">T-2: ' + escSuiteHtml(s.t2Model) + '</option>';

  var contacts = [];
  (D.teamContacts || []).forEach(function (m) {
    if (m.name) contacts.push({ name: m.name + (m.role ? " (" + m.role + ")" : ""), phone: (m.phone || "").replace(/\D/g, "") });
  });
  (D.workers || []).forEach(function (w) {
    var ph = (w.phone || "").replace(/\D/g, "");
    if (ph.length >= 10 && !contacts.some(function (c) { return c.phone === ph; })) {
      contacts.push({ name: w.name, phone: ph });
    }
  });
  $("rcDrv").innerHTML = '<option value="">-- किसी भी WhatsApp चैट पर चुनें --</option>' +
    contacts.filter(function (c) { return c.phone.length >= 10; }).map(function (c) {
      return '<option value="' + c.phone + '">' + escSuiteHtml(c.name) + ' (' + c.phone + ')</option>';
    }).join("");

  updRoutePreview();
  show("routeModal");
}

function updRoutePreview() {
  var iso = $("rcDt").value || offISO(0);
  var trF = +$("rcTr").value || 0;
  var inf = dispISO(iso), s = D.settings;
  var all = sortBk(iso).filter(function (b) {
    if (b.status === "DONE" || b.status === "CANCELLED") return false;
    if (trF > 0 && (+b.tractorId || 1) !== trF) return false;
    return true;
  });

  if (!all.length) {
    $("rcPreview").value = "📅 " + inf.s + " (" + inf.day + ") के लिए कोई बाकी बुकिंग नहीं है।";
    return;
  }

  var groups = {};
  all.forEach(function (b) {
    var tid = +b.tractorId === 2 ? 2 : 1;
    var tNm = tid === 2 ? (s.t2Model + (s.t2Veh ? " (" + s.t2Veh + ")" : "")) : (s.t1Model + (s.t1Veh ? " (" + s.t1Veh + ")" : ""));
    if (!groups[tNm]) groups[tNm] = [];
    groups[tNm].push(b);
  });

  var lines = [
    "🚜 *" + (s.shopName || "संजय एग्रीकल्चर वर्क्स") + " — दैनिक रूट-चार्ट*",
    "📅 दिनांक: *" + inf.s + " (" + inf.day + ")*",
    "===================="
  ];

  Object.keys(groups).forEach(function (tNm) {
    var list = groups[tNm];
    var machSet = {};
    list.forEach(function (b) { machSet[b.workType || "धान कुटाई"] = 1; });
    lines.push("🚜 *" + tNm + "*");
    lines.push("⚙️ ले जाने वाली मशीन: *" + Object.keys(machSet).join(", ") + "*");
    lines.push("--------------------");

    list.forEach(function (b, idx) {
      var wt = b.workType || "धान कुटाई";
      var est = wt === "धान कुटाई"
        ? (pTxt(b.paddyQty, b.paddyUnit) || (b.estTeena > 0 ? ("~" + b.estTeena + " टीना") : ""))
        : (b.workEst || "");
      var ph = (b.custPhone && b.custPhone !== "-") ? b.custPhone : "";
      var gps = (typeof getBkGps === "function") ? getBkGps(b) : (b.gps || "");
      var mUrl = (typeof gpsMapUrl === "function") ? gpsMapUrl(gps) : "";

      var row = "*#" + (b.order || idx + 1) + "* " + (b.timeDisplay ? ("⏰ " + b.timeDisplay + " — ") : "") +
        "*" + b.custName + "*" + (b.custVillage && b.custVillage !== "-" ? (" (" + b.custVillage + ")") : "") +
        "\n   • काम: " + wt + (est ? (" | " + est) : "") +
        (ph ? ("\n   • 📞 " + ph) : "") +
        (b.note ? ("\n   • 📝 " + b.note) : "") +
        (mUrl ? ("\n   • 📍 लोकेशन: " + mUrl) : "");
      lines.push(row);
    });
    lines.push("");
  });

  lines.push("कृपया समय पर पहुँचें और काम पूरा होते ही ऐप में एंट्री दर्ज करें। 🙏");
  $("rcPreview").value = lines.join("\n");
}

function sendRouteWa() {
  var txt = ($("rcPreview").value || "").trim();
  if (!txt) return;
  var ph = ($("rcDrv").value || "").replace(/\D/g, "");
  var url = (ph.length >= 10 ? ("https://api.whatsapp.com/send?phone=91" + ph + "&text=") : "https://api.whatsapp.com/send?text=") + encodeURIComponent(txt);
  window.open(url, "_blank");
}

function copyRouteTxt() {
  var txt = ($("rcPreview").value || "").trim();
  if (!txt) return;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(txt).then(function () { toast("📋 रूट-चार्ट कॉपी हो गया!"); });
  } else {
    $("rcPreview").select();
    document.execCommand("copy");
    toast("📋 रूट-चार्ट कॉपी हो गया!");
  }
}

// =========================================================
// 2. खेत नापने का लाइव GPS बीघा / कट्ठा / एकड़ कैलकुलेटर
// =========================================================
function ensureBighaModal() {
  if ($("alModal")) $("alModal").style.zIndex = "5001";
  if ($("cfModal")) $("cfModal").style.zIndex = "5000";
  if ($("bighaModal")) return;

  var div = document.createElement("div");
  div.id = "bighaModal";
  div.className = "ov";
  div.style.zIndex = "2600";
  div.innerHTML =
    '<div class="mbox" style="max-width:430px">' +
      '<div class="fl" style="margin-bottom:8px;border-bottom:1px solid #e2e8f0;padding-bottom:6px">' +
        '<span style="font-weight:900;font-size:15px;color:#15803d">📐 खेत क्षेत्रफल कैलकुलेटर (GPS + फीट)</span>' +
        '<button type="button" onclick="closeBighaModal()" style="background:#f1f5f9;border:none;border-radius:6px;padding:4px 9px;font-weight:800;cursor:pointer">✕</button>' +
      '</div>' +

      '<div class="fl" style="background:#fffbeb;border:1px solid #fcd34d;border-radius:8px;padding:6px 8px;margin-bottom:8px;font-size:11px">' +
        '<span style="font-weight:800;color:#92400e">1 बीघा (वर्ग फुट):</span>' +
        '<div style="display:flex;gap:5px;align-items:center">' +
          '<input type="number" id="bgSqFtSet" class="inp" style="width:92px;padding:4px 6px;font-size:12px;font-weight:900" oninput="onBighaSetChg()">' +
          '<span style="font-size:10px;color:#78350f">(20 कट्ठा)</span>' +
        '</div>' +
      '</div>' +

      '<div class="trow">' +
        '<button type="button" id="bgTabGps" class="tbtn act" onclick="setBgMode(\'gps\')">📍 GPS कोनों से नापें</button>' +
        '<button type="button" id="bgTabMan" class="tbtn" onclick="setBgMode(\'man\')">📏 फीट (लं. × चौ.)</button>' +
      '</div>' +

      '<div id="bgGpsPane">' +
        '<div id="bgGpsStatus" style="background:#f8fafc;border:1.5px solid #cbd5e1;border-radius:8px;padding:7px 9px;margin-bottom:7px;font-size:11px;font-weight:800;color:#334155;line-height:1.4">' +
          '🟡 GPS सिग्नल चालू किया जा रहा है...' +
        '</div>' +
        '<div style="font-size:10.5px;color:#475569;margin-bottom:7px;line-height:1.35">खेत के हर कोने पर जाकर <strong>📍 कोना जोड़ें</strong> दबाएँ (कम से कम 3 कोने)।</div>' +
        '<div class="g2" style="margin-bottom:7px">' +
          '<button type="button" id="bgAddCornerBtn" class="btn b-grn" onclick="addGpsCorner()" style="padding:9px;font-size:12px">📍 कोना जोड़ें (GPS)</button>' +
          '<div style="display:flex;gap:4px">' +
            '<button type="button" class="tbtn" onclick="restartBighaGpsWatch()" style="font-size:11px;padding:6px 4px" title="GPS रिफ्रेश">🔄</button>' +
            '<button type="button" class="tbtn" onclick="undoGpsCorner()" style="font-size:11px;padding:6px 4px">↩️ हटाएँ</button>' +
            '<button type="button" class="tbtn" onclick="clearGpsCorners()" style="font-size:11px;padding:6px 4px;color:#dc2626">🗑️</button>' +
          '</div>' +
        '</div>' +
        '<div id="bgPolySvg" style="display:none;background:#f0fdf4;border:1px solid #bbf7d0;border-radius:8px;padding:6px;text-align:center;margin-bottom:7px"></div>' +
        '<div id="bgPtsList" style="max-height:95px;overflow-y:auto;font-size:10.5px;color:#334155;margin-bottom:8px"></div>' +
      '</div>' +

      '<div id="bgManPane" style="display:none;margin-bottom:8px">' +
        '<div style="font-size:11px;color:#475569;margin-bottom:6px">खेत की लंबाई और चौड़ाई फीट में भरें (टेढ़े खेत के लिए दोनों आमने-सामने भुजाएँ भर सकते हैं):</div>' +
        '<div class="g2" style="margin-bottom:6px">' +
          '<div><label class="lbl" style="font-size:10.5px">लंबाई 1 (फीट) *</label><input type="number" id="bgL1" class="inp" placeholder="उदा. 200" oninput="calcManArea()" style="padding:7px"></div>' +
          '<div><label class="lbl" style="font-size:10.5px">लंबाई 2 (वैकल्पिक)</label><input type="number" id="bgL2" class="inp" placeholder="बराबर हो तो खाली" oninput="calcManArea()" style="padding:7px"></div>' +
        '</div>' +
        '<div class="g2">' +
          '<div><label class="lbl" style="font-size:10.5px">चौड़ाई 1 (फीट) *</label><input type="number" id="bgW1" class="inp" placeholder="उदा. 150" oninput="calcManArea()" style="padding:7px"></div>' +
          '<div><label class="lbl" style="font-size:10.5px">चौड़ाई 2 (वैकल्पिक)</label><input type="number" id="bgW2" class="inp" placeholder="बराबर हो तो खाली" oninput="calcManArea()" style="padding:7px"></div>' +
        '</div>' +
      '</div>' +

      '<div style="background:#eff6ff;border:1.5px solid #93c5fd;border-radius:10px;padding:9px;margin-bottom:9px">' +
        '<div class="g3" style="text-align:center;margin-bottom:5px">' +
          '<div><div style="font-size:10px;color:#1e40af;font-weight:700">बीघा</div><strong style="font-size:17px;color:#1d4ed8" id="bgOutBigha">0.00</strong></div>' +
          '<div><div style="font-size:10px;color:#6b21a8;font-weight:700">कट्ठा</div><strong style="font-size:17px;color:#7c3aed" id="bgOutKattha">0.00</strong></div>' +
          '<div><div style="font-size:10px;color:#15803d;font-weight:700">एकड़</div><strong style="font-size:17px;color:#16a34a" id="bgOutAcre">0.00</strong></div>' +
        '</div>' +
        '<div style="text-align:center;font-size:10.5px;color:#475569;font-weight:700" id="bgOutSqFt">कुल क्षेत्रफल: 0 वर्ग फुट</div>' +
      '</div>' +

      '<div class="g3">' +
        '<button type="button" class="bsm" style="background:#2563eb;padding:8px 4px" onclick="applyAreaToMachine(\'बीघा\')">✓ बीघा भरें</button>' +
        '<button type="button" class="bsm" style="background:#7c3aed;padding:8px 4px" onclick="applyAreaToMachine(\'कट्ठा\')">✓ कट्ठा भरें</button>' +
        '<button type="button" class="bsm" style="background:#16a34a;padding:8px 4px" onclick="applyAreaToMachine(\'एकड़\')">✓ एकड़ भरें</button>' +
      '</div>' +
    '</div>';
  document.body.appendChild(div);
}

function setGpsStatusUI(kind, html) {
  var el = $("bgGpsStatus");
  if (!el) return;
  if (kind === "ok") {
    el.style.background = "#f0fdf4";
    el.style.borderColor = "#86efac";
    el.style.color = "#166534";
  } else if (kind === "err") {
    el.style.background = "#fef2f2";
    el.style.borderColor = "#fca5a5";
    el.style.color = "#b91c1c";
  } else {
    el.style.background = "#fffbeb";
    el.style.borderColor = "#fcd34d";
    el.style.color = "#92400e";
  }
  el.innerHTML = html;
}

function stopBighaGpsWatch() {
  if (gpsWatchId !== null && navigator.geolocation) {
    try { navigator.geolocation.clearWatch(gpsWatchId); } catch (e) {}
  }
  gpsWatchId = null;
}

function startBighaGpsWatch(lowAccFallback) {
  stopBighaGpsWatch();
  if (!navigator.geolocation) {
    setGpsStatusUI("err", "🔴 इस ब्राउज़र में GPS उपलब्ध नहीं है। '📏 फीट' टैब का उपयोग करें।");
    return;
  }

  setGpsStatusUI("wait", lowAccFallback
    ? "🟡 नेटवर्क-GPS से लोकेशन खोजी जा रही है..."
    : "🟡 GPS सिग्नल खोजा जा रहा है... (खुले खेत में 3–5 सेकंड रुकें)");

  try {
    if (navigator.permissions && navigator.permissions.query) {
      navigator.permissions.query({ name: "geolocation" }).then(function (st) {
        if (st && st.state === "denied") {
          setGpsStatusUI("err", "🔒 Location अनुमति ब्लॉक है! Chrome एड्रेस बार (ताला/सेटिंग आइकन) ➔ Permissions ➔ Location को 'Allow' करें।");
        }
      }).catch(function () {});
    }
  } catch (e) {}

  gpsWatchId = navigator.geolocation.watchPosition(
    function (pos) {
      var acc = Math.round(pos.coords.accuracy || 0);
      gpsLivePos = {
        lat: pos.coords.latitude,
        lng: pos.coords.longitude,
        acc: acc,
        ts: Date.now()
      };
      var quality = acc <= 12 ? "🟢 लाइव GPS लॉक (बढ़िया)" : (acc <= 30 ? "🟢 लाइव GPS तैयार" : "🟡 GPS मिला (कमज़ोर सिग्नल)");
      setGpsStatusUI(acc <= 30 ? "ok" : "wait",
        quality + " — सटीकता: <strong>±" + acc + "m</strong><br>" +
        '<span style="font-size:10px;opacity:.85">📍 ' + gpsLivePos.lat.toFixed(6) + ", " + gpsLivePos.lng.toFixed(6) + "</span>"
      );
    },
    function (err) {
      var code = err && err.code;
      if (code === 1) {
        stopBighaGpsWatch();
        setGpsStatusUI("err", "🔒 Location अनुमति बंद है! ऊपर Chrome एड्रेस बार (ताला/सेटिंग आइकन) ➔ Permissions ➔ Location ➔ Allow करें, फिर 🔄 दबाएँ।");
      } else if (!lowAccFallback) {
        startBighaGpsWatch(true);
      } else if (code === 2) {
        setGpsStatusUI("err", "📍 फोन की Location (GPS) बंद है या सिग्नल नहीं मिल रहा। ऊपर से Location चालू करके 🔄 दबाएँ।");
      } else {
        setGpsStatusUI("wait", "⏱️ GPS सिग्नल धीमा है। खुले आसमान के नीचे 🔄 दबाकर दोबारा कोशिश करें।");
      }
    },
    { enableHighAccuracy: !lowAccFallback, timeout: 15000, maximumAge: lowAccFallback ? 15000 : 2000 }
  );
}

function restartBighaGpsWatch() {
  gpsLivePos = null;
  startBighaGpsWatch(false);
  toast("🔄 GPS सिग्नल रिफ्रेश किया जा रहा है...");
}

function openBighaModal() {
  ensureSuiteData();
  ensureBighaModal();
  $("bgSqFtSet").value = D.settings.bighaSqFt || 27225;
  renderGpsPolyUI();
  show("bighaModal");
  if ($("bgGpsPane") && $("bgGpsPane").style.display !== "none") {
    startBighaGpsWatch(false);
  }
}

function closeBighaModal() {
  stopBighaGpsWatch();
  hide("bighaModal");
}

function setBgMode(m) {
  $("bgTabGps").className = m === "gps" ? "tbtn act" : "tbtn";
  $("bgTabMan").className = m === "man" ? "tbtn act" : "tbtn";
  $("bgGpsPane").style.display = m === "gps" ? "block" : "none";
  $("bgManPane").style.display = m === "man" ? "block" : "none";
  if (m === "gps") {
    calcGpsPolyArea();
    startBighaGpsWatch(false);
  } else {
    stopBighaGpsWatch();
    calcManArea();
  }
}

function onBighaSetChg() {
  var v = +$("bgSqFtSet").value || 27225;
  if (v >= 1000) {
    D.settings.bighaSqFt = v;
    saveLoc();
    updateAreaDisplay(gpsCalcResult.sqFt);
  }
}

function gpsDistMeters(a, b) {
  var rad = Math.PI / 180;
  var dx = (b.lng - a.lng) * rad * 6378137 * Math.cos(((a.lat + b.lat) / 2) * rad);
  var dy = (b.lat - a.lat) * rad * 6378137;
  return Math.sqrt(dx * dx + dy * dy);
}

function pushGpsCornerPoint(lat, lng, acc) {
  var pt = { lat: lat, lng: lng, acc: Math.round(acc || 0) };
  var sameSpot = false;
  if (gpsPolyPts.length) {
    sameSpot = gpsDistMeters(gpsPolyPts[gpsPolyPts.length - 1], pt) < 1;
  }
  gpsPolyPts.push(pt);
  renderGpsPolyUI();
  calcGpsPolyArea();
  toast(sameSpot
    ? ("✅ कोना #" + gpsPolyPts.length + " जुड़ा (अगले कोने पर चलकर फिर दबाएँ)")
    : ("✅ कोना #" + gpsPolyPts.length + " जुड़ गया (±" + pt.acc + "m)"));
}

function setCornerBtnBusy(busy) {
  gpsBusy = !!busy;
  var btn = $("bgAddCornerBtn");
  if (!btn) return;
  btn.disabled = gpsBusy;
  btn.innerText = gpsBusy ? "⏳ GPS लिया जा रहा..." : "📍 कोना जोड़ें (GPS)";
}

function addGpsCorner() {
  if (!navigator.geolocation) {
    alertBox("इस ब्राउज़र में GPS उपलब्ध नहीं है।", "⚠️");
    return;
  }
  if (gpsBusy) {
    toast("⏳ लोकेशन ली जा रही है, 2 सेकंड रुकें...");
    return;
  }

  // यदि लाइव GPS पिछले 25 सेकंड में लॉक हो चुका है तो 0 सेकंड में कोना जोड़ें
  if (gpsLivePos && (Date.now() - gpsLivePos.ts) < 25000) {
    pushGpsCornerPoint(gpsLivePos.lat, gpsLivePos.lng, gpsLivePos.acc);
    return;
  }

  // अन्यथा सीधे हाई-एक्युरेसी -> नेटवर्क-GPS फ़ॉलबैक से लोकेशन लें
  setCornerBtnBusy(true);
  toast("📍 कोने का GPS लिया जा रहा है...");

  var onGot = function (pos) {
    setCornerBtnBusy(false);
    var acc = Math.round(pos.coords.accuracy || 0);
    gpsLivePos = { lat: pos.coords.latitude, lng: pos.coords.longitude, acc: acc, ts: Date.now() };
    setGpsStatusUI(acc <= 30 ? "ok" : "wait",
      "🟢 GPS लॉक — सटीकता: <strong>±" + acc + "m</strong><br>" +
      '<span style="font-size:10px;opacity:.85">📍 ' + gpsLivePos.lat.toFixed(6) + ", " + gpsLivePos.lng.toFixed(6) + "</span>"
    );
    pushGpsCornerPoint(gpsLivePos.lat, gpsLivePos.lng, acc);
    if (gpsWatchId === null) startBighaGpsWatch(false);
  };

  var onFail = function (err) {
    setCornerBtnBusy(false);
    var code = err && err.code;
    if (code === 1) {
      setGpsStatusUI("err", "🔒 Location अनुमति ब्लॉक है! Chrome एड्रेस बार (ताला आइकन) ➔ Permissions ➔ Location ➔ Allow करें।");
      alertBox("Location अनुमति बंद है।\n\nChrome में ऊपर बाईं तरफ ताला/सेटिंग आइकन ➔ Permissions ➔ Location को 'Allow' करें।", "🔒");
    } else if (code === 2) {
      setGpsStatusUI("err", "📍 फोन की Location बंद है या GPS सिग्नल नहीं मिल रहा।");
      alertBox("फोन की Location (GPS) बंद है या सिग्नल नहीं मिल रहा।\n\nफोन की Settings ➔ Location ➔ Google Location Accuracy चालू करके पुनः प्रयास करें।", "📍");
    } else {
      setGpsStatusUI("wait", "⏱️ GPS सिग्नल मिलने में समय लगा। खुले खेत में 🔄 दबाकर दोबारा प्रयास करें।");
      alertBox("GPS सिग्नल नहीं मिला। खुले खेत में 5 सेकंड रुककर पहले 🔄 रिफ्रेश दबाएँ, फिर 'कोना जोड़ें' दबाएँ।", "⏱️");
    }
  };

  navigator.geolocation.getCurrentPosition(
    onGot,
    function (err) {
      if (err && err.code === 1) { onFail(err); return; }
      navigator.geolocation.getCurrentPosition(
        onGot,
        onFail,
        { enableHighAccuracy: false, timeout: 12000, maximumAge: 15000 }
      );
    },
    { enableHighAccuracy: true, timeout: 10000, maximumAge: 3000 }
  );
}

function undoGpsCorner() {
  if (!gpsPolyPts.length) return;
  gpsPolyPts.pop();
  renderGpsPolyUI();
  calcGpsPolyArea();
}

function clearGpsCorners() {
  gpsPolyPts = [];
  renderGpsPolyUI();
  updateAreaDisplay(0);
}

function renderGpsPolyUI() {
  var box = $("bgPtsList"), svgBox = $("bgPolySvg");
  if (!box) return;
  if (!gpsPolyPts.length) {
    box.innerHTML = '<div style="text-align:center;color:#94a3b8;padding:6px">अभी कोई कोना दर्ज नहीं है</div>';
    if (svgBox) svgBox.style.display = "none";
    return;
  }
  box.innerHTML = gpsPolyPts.map(function (pt, idx) {
    return '<div class="fl" style="padding:3px 6px;background:#f8fafc;border-radius:5px;margin-bottom:3px;border:1px solid #e2e8f0">' +
      '<span><strong>कोना #' + (idx + 1) + ':</strong> ' + pt.lat.toFixed(5) + ', ' + pt.lng.toFixed(5) + '</span>' +
      '<span style="color:' + (pt.acc <= 12 ? "#16a34a" : "#d97706") + ';font-weight:800">±' + pt.acc + 'm</span></div>';
  }).join("");

  if (svgBox && gpsPolyPts.length >= 3) {
    var lats = gpsPolyPts.map(function (p) { return p.lat; });
    var lngs = gpsPolyPts.map(function (p) { return p.lng; });
    var minLat = Math.min.apply(null, lats), maxLat = Math.max.apply(null, lats);
    var minLng = Math.min.apply(null, lngs), maxLng = Math.max.apply(null, lngs);
    var spanLat = Math.max(0.00001, maxLat - minLat);
    var spanLng = Math.max(0.00001, maxLng - minLng);
    var ptsStr = gpsPolyPts.map(function (p) {
      var x = 15 + ((p.lng - minLng) / spanLng) * 190;
      var y = 105 - ((p.lat - minLat) / spanLat) * 90;
      return x.toFixed(1) + "," + y.toFixed(1);
    }).join(" ");
    svgBox.innerHTML = '<svg width="220" height="115" viewBox="0 0 220 115" style="display:block;margin:0 auto">' +
      '<polygon points="' + ptsStr + '" fill="rgba(34,197,94,0.22)" stroke="#16a34a" stroke-width="2.5"/></svg>';
    svgBox.style.display = "block";
  } else if (svgBox) {
    svgBox.style.display = "none";
  }
}

function calcGpsPolyArea() {
  if (gpsPolyPts.length < 3) { updateAreaDisplay(0); return; }
  var lat0 = 0, lng0 = 0;
  gpsPolyPts.forEach(function (p) { lat0 += p.lat; lng0 += p.lng; });
  lat0 /= gpsPolyPts.length;
  lng0 /= gpsPolyPts.length;

  var R = 6378137, rad = Math.PI / 180;
  var cosLat = Math.cos(lat0 * rad);
  var xy = gpsPolyPts.map(function (p) {
    return {
      x: (p.lng - lng0) * rad * R * cosLat,
      y: (p.lat - lat0) * rad * R
    };
  });

  var sum = 0;
  for (var i = 0; i < xy.length; i++) {
    var j = (i + 1) % xy.length;
    sum += (xy[i].x * xy[j].y) - (xy[j].x * xy[i].y);
  }
  var areaM2 = Math.abs(sum) / 2;
  var sqFt = areaM2 * 10.7639104167;
  updateAreaDisplay(sqFt);
}

function calcManArea() {
  var l1 = +($("bgL1") && $("bgL1").value) || 0;
  var l2 = +($("bgL2") && $("bgL2").value) || l1;
  var w1 = +($("bgW1") && $("bgW1").value) || 0;
  var w2 = +($("bgW2") && $("bgW2").value) || w1;
  if (l1 <= 0 || w1 <= 0) { updateAreaDisplay(0); return; }
  var sqFt = ((l1 + l2) / 2) * ((w1 + w2) / 2);
  updateAreaDisplay(sqFt);
}

function updateAreaDisplay(sqFt) {
  var bSq = +D.settings.bighaSqFt || 27225;
  var bigha = sqFt / bSq;
  var kattha = bigha * 20;
  var acre = sqFt / 43560;
  gpsCalcResult = { sqFt: Math.round(sqFt), bigha: rnd(bigha), kattha: rnd(kattha), acre: rnd(acre) };

  if ($("bgOutBigha")) $("bgOutBigha").innerText = gpsCalcResult.bigha.toFixed(2);
  if ($("bgOutKattha")) $("bgOutKattha").innerText = gpsCalcResult.kattha.toFixed(2);
  if ($("bgOutAcre")) $("bgOutAcre").innerText = gpsCalcResult.acre.toFixed(2);
  if ($("bgOutSqFt")) $("bgOutSqFt").innerText = "कुल क्षेत्रफल: " + gpsCalcResult.sqFt.toLocaleString("en-IN") + " वर्ग फुट";
}

function applyAreaToMachine(unit) {
  var val = unit === "बीघा" ? gpsCalcResult.bigha : (unit === "कट्ठा" ? gpsCalcResult.kattha : gpsCalcResult.acre);
  if (!val || val <= 0) { alertBox("पहले खेत का क्षेत्रफल निकालें।", "⚠️"); return; }

  closeBighaModal();
  switchTab("machines");
  if (typeof mcRows !== "undefined") {
    if (!mcRows.length && typeof mcAddRow === "function") mcAddRow();
    if (mcRows[0]) {
      mcRows[0].unit = unit;
      mcRows[0].qty = val;
      if (typeof mcRenderRows === "function") mcRenderRows();
      if (typeof mcRecalc === "function") mcRecalc();
    }
  }
  toast("✅ " + val + " " + unit + " मशीन बिल में भर गया!");
}

// =========================================================
// 3. ट्रैक्टर कागज़ात, बीमा व ड्राइवर लाइसेंस एक्सपायरी अलर्ट
// =========================================================
function daysUntilISO(iso) {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  var p = iso.split("-"), exp = new Date(+p[0], +p[1] - 1, +p[2]);
  var now = new Date(), td = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((exp - td) / 86400000);
}

function renderDocAlerts() {
  ensureSuiteData();
  var box = $("docAlertBox");
  if (!box) return;
  var lim = +D.settings.docAlertDays || 15;
  var items = [];

  (D.docs || []).forEach(function (d) {
    if (!d.expiryISO) return;
    var diff = daysUntilISO(d.expiryISO);
    if (diff !== null && diff <= lim) {
      var stTxt = diff < 0
        ? ('<strong style="color:#dc2626">समाप्त (' + Math.abs(diff) + ' दिन पहले)</strong>')
        : (diff === 0 ? '<strong style="color:#dc2626">आज आखिरी दिन!</strong>' : ('<strong style="color:#d97706">' + diff + ' दिन बाकी</strong>'));
      items.push(
        '<div class="srow">' +
          '<span>📄 <strong>' + escSuiteHtml(d.veh) + ' — ' + escSuiteHtml(d.docType) + '</strong>: ' + stTxt + ' (' + dispISO(d.expiryISO).s + ')</span>' +
          '<button type="button" class="bsm" style="background:#0891b2" onclick="openDocsModal()">अपडेट</button>' +
        '</div>'
      );
    }
  });

  if (items.length) {
    box.innerHTML =
      '<div class="fl" style="margin-bottom:4px">' +
        '<span style="font-weight:900;font-size:12px">📄 ट्रैक्टर कागज़ात / बीमा / लाइसेंस अलर्ट</span>' +
        '<button type="button" class="bsm" style="background:#0f172a;font-size:9.5px;padding:3px 7px" onclick="openDocsModal()">सब देखें</button>' +
      '</div>' + items.join("");
    box.style.display = "block";
  } else {
    box.style.display = "none";
  }
}

function ensureDocsModal() {
  if ($("docsModal")) return;
  var div = document.createElement("div");
  div.id = "docsModal";
  div.className = "ov";
  div.style.zIndex = "2600";
  div.innerHTML =
    '<div class="mbox" style="max-width:440px">' +
      '<div class="fl" style="margin-bottom:8px;border-bottom:1px solid #e2e8f0;padding-bottom:6px">' +
        '<span style="font-weight:900;font-size:15px;color:#0e7490">📄 ट्रैक्टर कागज़ात, बीमा व लाइसेंस</span>' +
        '<button type="button" onclick="hide(\'docsModal\')" style="background:#f1f5f9;border:none;border-radius:6px;padding:4px 9px;font-weight:800;cursor:pointer">✕</button>' +
      '</div>' +
      '<div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:9px;padding:9px;margin-bottom:10px">' +
        '<div id="docEBan" class="eban"><span>✏️ कागज़ात एडिट</span><button type="button" onclick="cancelEditDoc()" style="background:#fff;border:1px solid #d97706;color:#92400e;border-radius:5px;padding:1px 6px;font-size:10px;font-weight:800">रद्द</button></div>' +
        '<div class="g2" style="margin-bottom:6px">' +
          '<div><label class="lbl" style="font-size:10.5px">ट्रैक्टर / ड्राइवर *</label><input id="dcVeh" class="inp" placeholder="उदा. ट्रैक्टर 1 / विनोद" style="padding:7px;font-size:12.5px"></div>' +
          '<div><label class="lbl" style="font-size:10.5px">कागज़ प्रकार *</label><select id="dcType" class="inp" style="padding:7px;font-size:12.5px">' +
            '<option value="बीमा (Insurance)">बीमा (Insurance)</option>' +
            '<option value="RC / फिटनेस">RC / फिटनेस</option>' +
            '<option value="ड्राइविंग लाइसेंस">ड्राइविंग लाइसेंस</option>' +
            '<option value="प्रदूषण (PUC)">प्रदूषण (PUC)</option>' +
            '<option value="परमिट / टैक्स">परमिट / टैक्स</option>' +
            '<option value="अन्य कागज़">अन्य कागज़</option>' +
          '</select></div>' +
        '</div>' +
        '<div class="g2" style="margin-bottom:6px">' +
          '<div><label class="lbl" style="font-size:10.5px">पॉलिसी / नंबर</label><input id="dcNum" class="inp" placeholder="नंबर (वैकल्पिक)" style="padding:7px;font-size:12.5px"></div>' +
          '<div><label class="lbl" style="font-size:10.5px">एक्सपायरी तारीख *</label><input type="date" id="dcExp" class="inp" style="padding:7px;font-size:12.5px;font-weight:800"></div>' +
        '</div>' +
        '<input id="dcNt" class="inp" placeholder="नोट / एजेंट का नाम (वैकल्पिक)" style="padding:7px;font-size:12px;margin-bottom:7px">' +
        '<button type="button" id="bSaveDoc" class="btn b-cyn" onclick="saveDocItem()" style="padding:8px;font-size:12.5px">💾 कागज़ सेव करें</button>' +
      '</div>' +
      '<div id="docsListBox"></div>' +
    '</div>';
  document.body.appendChild(div);
}

function openDocsModal() {
  ensureSuiteData();
  ensureDocsModal();
  cancelEditDoc();
  renderDocsList();
  show("docsModal");
}

function renderDocsList() {
  var box = $("docsListBox");
  if (!box) return;
  var lim = +D.settings.docAlertDays || 15;
  box.innerHTML = !(D.docs || []).length
    ? '<div style="text-align:center;color:#94a3b8;font-size:12px;padding:8px">कोई कागज़ दर्ज नहीं है</div>'
    : D.docs.map(function (d) {
      var diff = daysUntilISO(d.expiryISO);
      var bdg = '<span style="font-size:9.5px;background:#e2e8f0;color:#475569;padding:2px 6px;border-radius:5px;font-weight:800">तारीख नहीं भरी</span>';
      if (diff !== null) {
        if (diff < 0) bdg = '<span style="font-size:9.5px;background:#fee2e2;color:#dc2626;padding:2px 6px;border-radius:5px;font-weight:900">⚠️ समाप्त (' + Math.abs(diff) + ' दिन पहले)</span>';
        else if (diff <= lim) bdg = '<span style="font-size:9.5px;background:#ffedd5;color:#c2410c;padding:2px 6px;border-radius:5px;font-weight:900">⏳ ' + diff + ' दिन बाकी</span>';
        else bdg = '<span style="font-size:9.5px;background:#dcfce7;color:#166534;padding:2px 6px;border-radius:5px;font-weight:800">✅ ' + diff + ' दिन बाकी</span>';
      }
      return '<div class="txi" style="flex-direction:column;align-items:stretch;gap:5px">' +
        '<div class="fl" style="align-items:flex-start">' +
          '<div><strong>' + escSuiteHtml(d.veh) + ' — ' + escSuiteHtml(d.docType) + '</strong>' +
            '<div style="font-size:10.5px;color:#64748b">' + (d.expiryISO ? ("📅 एक्सपायरी: " + dispISO(d.expiryISO).s) : "तारीख सेट करें") +
            (d.number ? (" | नं: " + escSuiteHtml(d.number)) : "") + (d.note ? (" | " + escSuiteHtml(d.note)) : "") + '</div></div>' +
          bdg +
        '</div>' +
        '<div class="fl">' +
          '<button type="button" class="bsm" style="background:#16a34a;font-size:10px" onclick="renewDoc1Yr(\'' + d.id + '\')">🔄 +1 साल रिन्यू</button>' +
          '<div style="display:flex;gap:4px">' +
            '<button type="button" class="ib ie" onclick="editDocItem(\'' + d.id + '\')">✏️</button>' +
            '<button type="button" class="ib id" onclick="delDocItem(\'' + d.id + '\')">🗑️</button>' +
          '</div>' +
        '</div></div>';
    }).join("");
}

function saveDocItem() {
  ensureSuiteData();
  var veh = $("dcVeh").value.trim();
  var tp = $("dcType").value;
  var num = $("dcNum").value.trim();
  var exp = $("dcExp").value;
  var nt = $("dcNt").value.trim();
  if (!veh || !exp) { alertBox("कृपया वाहन/ड्राइवर का नाम और एक्सपायरी तारीख भरें।", "⚠️"); return; }

  if (edDocId) {
    var d = D.docs.find(function (x) { return x.id === edDocId; });
    if (d) { d.veh = veh; d.docType = tp; d.number = num; d.expiryISO = exp; d.note = nt; }
    toast("✅ कागज़ात अपडेट!");
  } else {
    D.docs.unshift({ id: "DOC-" + Date.now(), veh: veh, docType: tp, number: num, expiryISO: exp, note: nt });
    toast("✅ नया कागज़ जुड़ गया!");
  }
  cancelEditDoc(); saveLoc(); renderDocsList(); renderDocAlerts();
  if (navigator.onLine) syncCloud(true);
}

function editDocItem(id) {
  var d = (D.docs || []).find(function (x) { return x.id === id; }); if (!d) return;
  edDocId = id;
  $("docEBan").style.display = "flex";
  $("bSaveDoc").innerText = "💾 बदलाव सेव करें";
  $("dcVeh").value = d.veh || "";
  $("dcType").value = d.docType || "बीमा (Insurance)";
  $("dcNum").value = d.number || "";
  $("dcExp").value = d.expiryISO || "";
  $("dcNt").value = d.note || "";
}

function cancelEditDoc() {
  edDocId = null;
  if ($("docEBan")) $("docEBan").style.display = "none";
  if ($("bSaveDoc")) $("bSaveDoc").innerText = "💾 कागज़ सेव करें";
  ["dcVeh", "dcNum", "dcExp", "dcNt"].forEach(function (k) { if ($(k)) $(k).value = ""; });
}

function renewDoc1Yr(id) {
  var d = (D.docs || []).find(function (x) { return x.id === id; }); if (!d) return;
  var base = d.expiryISO ? new Date(d.expiryISO + "T00:00:00") : new Date();
  if (base < new Date()) base = new Date();
  base.setFullYear(base.getFullYear() + 1);
  var nextISO = base.getFullYear() + "-" + ("0" + (base.getMonth() + 1)).slice(-2) + "-" + ("0" + base.getDate()).slice(-2);
  confirmBox('"' + d.veh + ' — ' + d.docType + '" को 1 साल आगे (' + dispISO(nextISO).s + ') तक रिन्यू करें?', function () {
    d.expiryISO = nextISO;
    saveLoc(); renderDocsList(); renderDocAlerts();
    toast("✅ 1 साल के लिए रिन्यू हो गया!");
    if (navigator.onLine) syncCloud(true);
  });
}

function delDocItem(id) {
  confirmBox("यह कागज़ रिकॉर्ड हटाएँ?", function () {
    D.docs = (D.docs || []).filter(function (x) { return x.id !== id; });
    saveLoc(); renderDocsList(); renderDocAlerts();
    if (navigator.onLine) syncCloud(true);
  });
}

// =========================================================
// 4. बोलकर एंट्री (हिंदी Voice Input 🎤)
// =========================================================
function initVoiceInputs() {
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) return;

  if (!$("vcProStyle")) {
    var st = document.createElement("style");
    st.id = "vcProStyle";
    st.textContent =
      ".vc-wrap{position:relative;width:100%;}" +
      ".vc-btn{position:absolute;right:5px;top:50%;transform:translateY(-50%);background:#eff6ff;color:#1d4ed8;border:1px solid #bfdbfe;border-radius:6px;width:27px;height:27px;display:flex;align-items:center;justify-content:center;font-size:13px;cursor:pointer;padding:0;z-index:2;}" +
      ".vc-btn.rec{background:#dc2626;color:#fff;border-color:#b91c1c;}";
    document.head.appendChild(st);
  }

  var ids = ["bkN", "bkV", "bkNt", "ncN", "ncV", "iNt", "mcNcN", "mcNcV", "mcNt", "cN", "cV", "cSrch", "eNt", "ptName", "ptSrch"];
  ids.forEach(function (id) {
    var el = $(id);
    if (!el || el._vcBound) return;
    el._vcBound = true;

    var wrap = document.createElement("div");
    wrap.className = "vc-wrap";
    if (el.style.marginBottom) {
      wrap.style.marginBottom = el.style.marginBottom;
      el.style.marginBottom = "0";
    }
    el.style.paddingRight = "36px";
    el.parentNode.insertBefore(wrap, el);
    wrap.appendChild(el);

    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "vc-btn";
    btn.title = "बोलकर लिखें (हिंदी)";
    btn.innerText = "🎤";
    btn.onclick = function () { startVoiceFor(el, btn); };
    wrap.appendChild(btn);
  });
}

function startVoiceFor(inp, btn) {
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { toast("⚠️ इस ब्राउज़र में वॉइस टाइपिंग उपलब्ध नहीं है"); return; }

  var sameBtn = (activeVoiceRec && activeVoiceBtn === btn);
  if (activeVoiceRec) {
    try { activeVoiceRec.stop(); } catch (e) {}
    activeVoiceRec = null;
    activeVoiceBtn = null;
  }
  if (sameBtn) return;

  try {
    var rec = new SR();
    rec.lang = "hi-IN";
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    activeVoiceRec = rec;
    activeVoiceBtn = btn;
    btn.classList.add("rec");
    btn.innerText = "🔴";
    toast("🎤 बोलिए (हिंदी में)...");

    rec.onresult = function (ev) {
      var spoken = (ev.results && ev.results[0] && ev.results[0][0]) ? ev.results[0][0].transcript.trim() : "";
      if (spoken) {
        inp.value = spoken;
        inp.focus();
        inp.dispatchEvent(new Event("input", { bubbles: true }));
        toast("✅ लिखा गया: " + spoken);
      }
    };
    rec.onerror = function () {
      toast("⚠️ आवाज़ नहीं पकड़ी जा सकी, दोबारा बोलें");
    };
    rec.onend = function () {
      btn.classList.remove("rec");
      btn.innerText = "🎤";
      if (activeVoiceRec === rec) {
        activeVoiceRec = null;
        activeVoiceBtn = null;
      }
    };
    rec.start();
  } catch (err) {
    btn.classList.remove("rec");
    btn.innerText = "🎤";
    toast("⚠️ माइक अनुमति जाँचें");
  }
}

// =========================================================
// 5. 1-क्लिक लोकल बैकअप डाउनलोड व रीस्टोर (.json)
// =========================================================
function renderLocalBackupCard() {
  var setTab = $("tabSettings");
  if (!setTab || $("localBackupCard")) return;
  var grid = setTab.querySelector(".desk-grid-2");
  var rightCol = grid ? grid.children[1] : setTab;
  if (!rightCol) return;

  var card = document.createElement("div");
  card.id = "localBackupCard";
  card.className = "card";
  card.style.cssText = "background:#f0fdf4;border:1.5px solid #86efac";
  card.innerHTML =
    '<div style="font-weight:900;font-size:13.5px;color:#166534;margin-bottom:4px">💾 1-क्लिक लोकल बैकअप व रीस्टोर</div>' +
    '<div style="font-size:11px;color:#15803d;margin-bottom:9px;line-height:1.45">बिना इंटरनेट भी पूरा हिसाब फोन में बैकअप फ़ाइल (.json) के रूप में सुरक्षित रखें या नया फोन बदलने पर 1 सेकंड में रीस्टोर करें।</div>' +
    '<div class="g2">' +
      '<button type="button" class="btn b-grn" onclick="downloadLocalBackup()" style="padding:9px 6px;font-size:11.5px">⬇️ बैकअप डाउनलोड</button>' +
      '<button type="button" class="btn b-dk" onclick="triggerLocalRestore()" style="padding:9px 6px;font-size:11.5px">⬆️ फ़ाइल से रीस्टोर</button>' +
    '</div>' +
    '<input type="file" id="locRestoreFile" accept=".json,application/json" style="display:none" onchange="handleLocalRestoreFile(this)">';

  var shareCard = $("shareAppCard");
  if (shareCard && shareCard.nextSibling) rightCol.insertBefore(card, shareCard.nextSibling);
  else rightCol.insertBefore(card, rightCol.firstChild);
}

function downloadLocalBackup() {
  try {
    var payload = JSON.stringify(D, null, 2);
    var blob = new Blob([payload], { type: "application/json" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = "Sanjay_Agri_Backup_" + offISO(0) + ".json";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
    toast("💾 बैकअप फ़ाइल फोन में डाउनलोड हो गई!");
  } catch (e) {
    alertBox("बैकअप डाउनलोड नहीं हो सका।", "⚠️");
  }
}

function triggerLocalRestore() {
  if (role !== "owner") { alertBox("केवल मालिक बैकअप रीस्टोर कर सकते हैं।", "🔒"); return; }
  var inp = $("locRestoreFile");
  if (inp) { inp.value = ""; inp.click(); }
}

function handleLocalRestoreFile(input) {
  var file = input && input.files && input.files[0];
  if (!file) return;
  var reader = new FileReader();
  reader.onload = function (ev) {
    try {
      var parsed = JSON.parse(ev.target.result);
      if (!parsed || typeof parsed !== "object" || (!parsed.settings && !Array.isArray(parsed.customers) && !Array.isArray(parsed.transactions))) {
        alertBox("यह सही बैकअप फ़ाइल नहीं है।", "❌");
        return;
      }
      var txCnt = Array.isArray(parsed.transactions) ? parsed.transactions.length : 0;
      var cCnt = Array.isArray(parsed.customers) ? parsed.customers.length : 0;
      confirmBox('"' + file.name + '" से पूरा डेटा रीस्टोर करें? (इसमें ' + cCnt + ' ग्राहक और ' + txCnt + ' कुटाई एंट्री हैं)', function () {
        if (parsed.settings) D.settings = Object.assign(D.settings, parsed.settings);
        ["customers", "workers", "workerLedger", "attendance", "teamContacts", "bookings", "bookingRequests", "handledRequestIds", "transactions", "machineWorks", "expenses", "pumpLedger", "parts", "partsHistory", "otherIncomes", "customerPayments", "docs"].forEach(function (k) {
          if (Array.isArray(parsed[k])) D[k] = parsed[k];
        });
        normW(); ensureSuiteData(); saveLoc();
        loadStUI(); updCustDD(); updVilFil(); updWDD(); updTrLbl();
        renderBookings(); renderWList(); renderCusts(); renderExp(); renderTm();
        if (typeof mcInitUI === "function") mcInitUI();
        if (typeof renderParts === "function") renderParts();
        if (typeof renderAttendance === "function") renderAttendance();
        renderDocAlerts(); refDash(); updBookQr();
        alertBox("बैकअप सफलतापूर्वक रीस्टोर हो गया!", "✅");
        if (navigator.onLine) syncCloud(true);
      });
    } catch (err) {
      alertBox("फ़ाइल पढ़ने में त्रुटि: सही .json बैकअप फ़ाइल चुनें।", "❌");
    }
  };
  reader.readAsText(file);
}

(function autoBootSuite() {
  var run = function () {
    try { if (typeof suiteInit === "function") suiteInit(); } catch (e) {}
  };
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () { setTimeout(run, 200); });
  } else {
    setTimeout(run, 200);
  }
})();
