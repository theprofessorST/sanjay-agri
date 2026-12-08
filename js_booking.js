/* =========================================================
 * js_booking.js — बुकिंग, कभी भी एडिट (समय/ट्रैक्टर/तारीख/मशीन), कैंसिल/रीस्टोर व GPS
 * ========================================================= */

var edBkId = null;

function nowTimeHHMM() {
  var d = new Date();
  return ("0" + d.getHours()).slice(-2) + ":" + ("0" + d.getMinutes()).slice(-2);
}

function bkWorkBadge(wt) {
  var t = wt || "धान कुटाई";
  if (t === "धान कुटाई") {
    return '<span style="display:inline-block;background:#dcfce7;color:#166534;border:1px solid #86efac;font-size:10px;font-weight:900;padding:1px 6px;border-radius:4px">🌾 धान कुटाई</span>';
  }
  return '<span style="display:inline-block;background:#ede9fe;color:#5b21b6;border:1px solid #c4b5fd;font-size:10px;font-weight:900;padding:1px 6px;border-radius:4px">🚜 ' + t + '</span>';
}

function onBkWorkTypeChg() {
  var isKutai = ($('bkWorkType').value || "धान कुटाई") === "धान कुटाई";
  $('bkPaddyWrap').style.display = isKutai ? 'block' : 'none';
  $('bkMcEstWrap').style.display = isKutai ? 'none' : 'block';
}

function sortBk(iso) {
  var l = D.bookings.filter(function(b) { return b.dateISO === iso; });
  l.sort(function(a, b) {
    var ca = a.status === "CANCELLED" ? 1 : 0;
    var cb = b.status === "CANCELLED" ? 1 : 0;
    if (ca !== cb) return ca - cb;
    return ((+a.order || 999) - (+b.order || 999)) || (a.timeRaw || "99:99").localeCompare(b.timeRaw || "99:99");
  });
  var ord = 1;
  l.forEach(function(b) {
    if (b.status !== "CANCELLED") b.order = ord++;
  });
  return l;
}

function setBkOff(n) {
  fDateISO = offISO(n);
  $('fBkDate').value = fDateISO;
  [0, 1, 2].forEach(function(i) { $('ch' + i).className = (i === n) ? 'chip act' : 'chip'; });
  renderBookings();
}

function onBkDatePick() {
  var v = $('fBkDate').value; if (!v) return;
  fDateISO = v;
  [0, 1, 2].forEach(function(i) { $('ch' + i).className = (v === offISO(i)) ? 'chip act' : 'chip'; });
  renderBookings();
}

function setBkMode(m) {
  bkMode = m;
  $('bBkOld').className = m === 'select' ? 'tbtn act' : 'tbtn';
  $('bBkNew').className = m === 'new' ? 'tbtn act' : 'tbtn';
  $('bxBkOld').style.display = m === 'select' ? 'block' : 'none';
  $('bxBkNew').style.display = m === 'new' ? 'block' : 'none';
  if (m === 'select') onBkCustChg();
  else {
    $('bkQty').value = "";
    if ($('bkGps')) $('bkGps').value = "";
  }
}

function onBkCustChg() {
  var c = D.customers.find(function(x) { return x.id === $('sBkCust').value; });
  $('bkQty').value = (c && c.paddyQty) ? c.paddyQty : "";
  if (c && c.paddyUnit) $('bkUnit').value = c.paddyUnit;
  if ($('bkGps')) $('bkGps').value = (c && c.gps) ? c.gps : "";
}

function mvBk(id, dir) {
  if (role === 'staff') { alertBox("आप एडमिन नहीं हैं। क्रम नहीं बदल सकते।", "🔒"); return; }
  var t = D.bookings.find(function(b) { return b.id === id; }); if (!t || t.status === "CANCELLED") return;
  var l = sortBk(t.dateISO).filter(function(b) { return b.status !== "CANCELLED"; });
  var i = l.findIndex(function(b) { return b.id === id; }), ni = i + dir;
  if (ni < 0 || ni >= l.length) return;
  var tmp = l[i].order; l[i].order = l[ni].order; l[ni].order = tmp;
  saveLoc(); renderBookings(); refDash();
  if (navigator.onLine) syncCloud(true);
}

function addBooking() {
  if (!fDateISO) { alertBox("कृपया तारीख चुनें।", "⚠️"); return; }
  var wt = $('bkWorkType') ? ($('bkWorkType').value || "धान कुटाई") : "धान कुटाई";
  var isKutai = wt === "धान कुटाई";
  var pq = isKutai ? $('bkQty').value.trim() : "";
  var pu = $('bkUnit').value || "कुंतल";
  var mcEst = !isKutai && $('bkMcEst') ? $('bkMcEst').value.trim() : "";
  var gps = $('bkGps') ? $('bkGps').value.trim() : "";
  var tm = $('bkTm').value || nowTimeHHMM(), c = null;

  if (bkMode === 'new') {
    var nm = $('bkN').value.trim();
    if (!nm) { alertBox("ग्राहक का नाम लिखें।", "⚠️"); return; }
    c = {
      id: "CUST-" + Date.now(), name: nm, phone: $('bkP').value.trim() || "-",
      village: $('bkV').value.trim() || "-", paddyQty: pq, paddyUnit: pu,
      currentBalance: 0, promiseDate: "", gps: gps
    };
    D.customers.push(c); updCustDD();
  } else {
    c = D.customers.find(function(x) { return x.id === $('sBkCust').value; }) || D.customers[0];
    if (pq && c) { c.paddyQty = pq; c.paddyUnit = pu; }
    if (gps && c && c.id !== "CUST-CASH") c.gps = gps;
  }

  var tr = +$('bkTr').value || 1, inf = dispISO(fDateISO);
  var ex = sortBk(fDateISO).filter(function(b) { return b.status !== "CANCELLED"; });
  D.bookings.push({
    id: "BK-" + Date.now(), dateISO: fDateISO, dateDisplay: inf.s, dayName: inf.day,
    order: ex.length + 1, timeRaw: tm, timeDisplay: tm12(tm),
    workType: wt, workEst: mcEst, gps: gps || (c && c.gps) || "",
    custId: c.id, custName: c.name, custPhone: c.phone, custVillage: c.village,
    paddyQty: isKutai ? (pq || c.paddyQty || "") : "", paddyUnit: pu || c.paddyUnit || "कुंतल",
    tractorId: tr, tractorName: tr === 1 ? D.settings.t1Model : D.settings.t2Model,
    estTeena: isKutai ? (+$('bkEst').value || 0) : 0,
    note: $('bkNt').value.trim(), status: "PENDING"
  });

  saveLoc(); updVilFil();
  ['bkN', 'bkP', 'bkV', 'bkQty', 'bkEst', 'bkNt', 'bkMcEst', 'bkGps'].forEach(function(k) { if ($(k)) $(k).value = ""; });
  setBkMode('select'); renderBookings(); renderCusts(); refDash();
  toast("✅ #" + (ex.length + 1) + " " + c.name + " (" + wt + ") बुक!");
  if (navigator.onLine) syncCloud(true);
}

// =========================================================
// बुकिंग एडिट व कैंसिल / रीस्टोर मोडल (कभी भी बदलाव करें)
// =========================================================
function ensureBkEditModal() {
  if ($('bkEditModal')) return;
  var div = document.createElement('div');
  div.id = 'bkEditModal';
  div.className = 'ov';
  div.style.zIndex = '2500';
  div.innerHTML =
    '<div class="mbox">' +
      '<div class="fl" style="margin-bottom:8px;border-bottom:1px solid #e2e8f0;padding-bottom:6px">' +
        '<span style="font-weight:900;font-size:15px;color:#1e40af">✏️ बुकिंग बदलाव / कैंसिल</span>' +
        '<button type="button" onclick="hide(\'bkEditModal\')" style="background:#f1f5f9;border:none;border-radius:6px;padding:4px 9px;font-weight:800;cursor:pointer">✕</button>' +
      '</div>' +
      '<div id="ebCustInfo" style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;padding:7px 9px;font-size:12px;margin-bottom:9px"></div>' +

      '<div class="g2" style="margin-bottom:8px">' +
        '<div><label class="lbl">📅 तारीख बदलें *</label><input type="date" id="ebDate" class="inp" style="font-weight:800;padding:7px;font-size:12.5px"></div>' +
        '<div><label class="lbl">⏰ समय बदलें *</label>' +
          '<div style="display:flex;gap:4px">' +
            '<input type="time" id="ebTime" class="inp" style="font-weight:800;padding:7px;font-size:12.5px">' +
            '<button type="button" class="bsm" style="background:#0891b2;padding:5px 7px;font-size:10px" onclick="setEbNowTime()" title="अभी का समय भरें">⏱️ अभी</button>' +
          '</div>' +
        '</div>' +
      '</div>' +

      '<div class="g2" style="margin-bottom:8px">' +
        '<div><label class="lbl">🚜 ट्रैक्टर मॉडल *</label><select id="ebTr" class="inp" style="padding:7px;font-size:12.5px;font-weight:800"></select></div>' +
        '<div><label class="lbl">⚙️ मशीन / कार्य *</label><select id="ebWork" class="inp" onchange="onEbWorkChg()" style="padding:7px;font-size:12.5px;font-weight:800"></select></div>' +
      '</div>' +

      '<div id="ebPaddyWrap">' +
        '<div class="g3" style="margin-bottom:8px">' +
          '<div><label class="lbl" style="font-size:10.5px">🌾 धान मात्रा</label><input type="number" step="0.5" id="ebQty" class="inp" style="padding:7px;font-size:12.5px"></div>' +
          '<div><label class="lbl" style="font-size:10.5px">इकाई</label><select id="ebUnit" class="inp" style="padding:7px;font-size:12.5px"><option value="कुंतल">कुंतल</option><option value="बोरी">बोरी</option></select></div>' +
          '<div><label class="lbl" style="font-size:10.5px">अनुमानित टीना</label><input type="number" id="ebEst" class="inp" style="padding:7px;font-size:12.5px"></div>' +
        '</div>' +
      '</div>' +

      '<div id="ebMcWrap" style="display:none;margin-bottom:8px">' +
        '<label class="lbl">📐 अनुमानित काम (बीघा / घंटा / फेरा)</label>' +
        '<input id="ebMcEst" class="inp" placeholder="उदा. 3 बीघा या 2 घंटे" style="padding:7px;font-size:12.5px">' +
      '</div>' +

      '<div class="g2" style="margin-bottom:8px">' +
        '<div><label class="lbl">📝 नोट / खेत पता</label><input id="ebNote" class="inp" style="padding:7px;font-size:12.5px"></div>' +
        '<div><label class="lbl">📌 बुकिंग स्थिति</label>' +
          '<select id="ebStatus" class="inp" style="padding:7px;font-size:12.5px;font-weight:800">' +
            '<option value="PENDING">⏳ बाकी (चालू)</option>' +
            '<option value="DONE">✅ पूर्ण (DONE)</option>' +
            '<option value="CANCELLED">❌ कैंसिल (Cancel)</option>' +
          '</select>' +
        '</div>' +
      '</div>' +

      '<div class="fg">' +
        '<label class="lbl">📍 खेत / खलिहान GPS लोकेशन</label>' +
        '<div class="qrow">' +
          '<input id="ebGps" class="inp" placeholder="GPS या Maps लिंक" style="padding:7px;font-size:12px">' +
          '<button type="button" class="bsm" style="background:#0284c7;padding:7px" onclick="captureGps(\'ebGps\')">📍 लोकेशन लें</button>' +
        '</div>' +
      '</div>' +

      '<div style="display:flex;flex-direction:column;gap:7px;margin-top:8px">' +
        '<button type="button" class="btn" onclick="saveEditBk()" style="padding:10px;font-size:13.5px">💾 बदलाव सुरक्षित करें</button>' +
        '<div class="g2">' +
          '<button type="button" id="ebCanBtn" class="btn b-red" onclick="quickToggleCancelBk()" style="padding:9px;font-size:12px">❌ बुकिंग कैंसिल करें</button>' +
          '<button type="button" class="tbtn" onclick="hide(\'bkEditModal\')" style="padding:9px">बंद करें</button>' +
        '</div>' +
      '</div>' +
    '</div>';
  document.body.appendChild(div);
}

function setEbNowTime() {
  if ($('ebTime')) $('ebTime').value = nowTimeHHMM();
  toast("⏱️ अभी का समय (" + tm12(nowTimeHHMM()) + ") भर गया");
}

function onEbWorkChg() {
  var isK = ($('ebWork').value || "धान कुटाई") === "धान कुटाई";
  $('ebPaddyWrap').style.display = isK ? 'block' : 'none';
  $('ebMcWrap').style.display = isK ? 'none' : 'block';
}

function editBk(id) {
  if (role === 'staff') { alertBox("आप एडमिन नहीं हैं। बुकिंग में बदलाव नहीं कर सकते।", "🔒"); return; }
  var b = D.bookings.find(function(x) { return x.id === id; }); if (!b) return;
  ensureBkEditModal();
  edBkId = id;

  var s = D.settings;
  $('ebCustInfo').innerHTML =
    '<strong>👤 ' + b.custName + '</strong>' +
    (b.custVillage && b.custVillage !== '-' ? ' (' + b.custVillage + ')' : '') +
    (b.custPhone && b.custPhone !== '-' ? ' | 📱 ' + b.custPhone : '');

  $('ebDate').value = b.dateISO || offISO(0);
  $('ebTime').value = b.timeRaw || nowTimeHHMM();

  $('ebTr').innerHTML =
    '<option value="1">T-1: ' + s.t1Model + (s.t1Veh ? ' (' + s.t1Veh + ')' : '') + '</option>' +
    '<option value="2">T-2: ' + s.t2Model + (s.t2Veh ? ' (' + s.t2Veh + ')' : '') + '</option>';
  $('ebTr').value = String(+b.tractorId === 2 ? 2 : 1);

  var workOpts = ["धान कुटाई"];
  if (Array.isArray(s.machineRates) && s.machineRates.length) {
    s.machineRates.forEach(function(m) {
      if (m.name && workOpts.indexOf(m.name) === -1) workOpts.push(m.name);
    });
  } else {
    ["रोटावेटर", "ज़ीरो टिलेज (बुवाई)", "डिस्क प्लाऊ", "डिस्क हैरो", "लेज़र लैंड लेवलर", "कल्टीवेटर (जुताई)", "रबी फसल कटाई (रीपर/थ्रेशर)", "ट्रॉली / ढुलाई", "अन्य मशीन"].forEach(function(n) {
      workOpts.push(n);
    });
  }
  var curWt = b.workType || "धान कुटाई";
  if (workOpts.indexOf(curWt) === -1) workOpts.push(curWt);

  $('ebWork').innerHTML = workOpts.map(function(n) {
    return '<option value="' + n + '">' + (n === "धान कुटाई" ? "🌾 " : "🚜 ") + n + '</option>';
  }).join("");
  $('ebWork').value = curWt;

  $('ebQty').value = b.paddyQty || "";
  $('ebUnit').value = b.paddyUnit || "कुंतल";
  $('ebEst').value = b.estTeena || "";
  $('ebMcEst').value = b.workEst || "";
  $('ebNote').value = b.note || "";
  $('ebGps').value = getBkGps(b);
  $('ebStatus').value = b.status || "PENDING";

  var isCan = b.status === "CANCELLED";
  $('ebCanBtn').innerText = isCan ? "♻️ फिर से चालू करें" : "❌ बुकिंग कैंसिल करें";
  $('ebCanBtn').className = isCan ? "btn b-grn" : "btn b-red";

  onEbWorkChg();
  show('bkEditModal');
}

function saveEditBk() {
  var b = D.bookings.find(function(x) { return x.id === edBkId; }); if (!b) return;
  var oldDate = b.dateISO;
  var newDate = $('ebDate').value || oldDate || offISO(0);
  var newTm = $('ebTime').value || b.timeRaw || nowTimeHHMM();
  var newTr = +$('ebTr').value === 2 ? 2 : 1;
  var newWt = $('ebWork').value || "धान कुटाई";
  var isK = newWt === "धान कुटाई";
  var newSt = $('ebStatus').value || "PENDING";
  var newGps = $('ebGps').value.trim();

  var inf = dispISO(newDate);
  b.dateISO = newDate;
  b.dateDisplay = inf.s;
  b.dayName = inf.day;
  b.timeRaw = newTm;
  b.timeDisplay = tm12(newTm);
  b.tractorId = newTr;
  b.tractorName = newTr === 1 ? D.settings.t1Model : D.settings.t2Model;
  b.workType = newWt;
  b.paddyQty = isK ? $('ebQty').value.trim() : "";
  b.paddyUnit = $('ebUnit').value || "कुंतल";
  b.estTeena = isK ? (+$('ebEst').value || 0) : 0;
  b.workEst = !isK ? $('ebMcEst').value.trim() : "";
  b.note = $('ebNote').value.trim();
  b.gps = newGps;
  b.status = newSt;

  if (oldDate !== newDate) {
    var activeOnNew = D.bookings.filter(function(x) { return x.dateISO === newDate && x.id !== b.id && x.status !== "CANCELLED"; });
    b.order = activeOnNew.length + 1;
    sortBk(oldDate);
    sortBk(newDate);
  } else {
    sortBk(newDate);
  }

  if (newGps && b.custId && b.custId !== "CUST-CASH") {
    var c = D.customers.find(function(x) { return x.id === b.custId; });
    if (c) c.gps = newGps;
  }

  if (newSt === "CANCELLED") {
    if (actBkId === b.id) clearActBk();
    if (mcActBkId === b.id && typeof mcClearActBk === 'function') mcClearActBk(false);
  }

  saveLoc(); hide('bkEditModal'); renderBookings(); renderCusts(); refDash();
  toast(newSt === "CANCELLED" ? "❌ बुकिंग कैंसिल के रूप में सेव!" : "✅ बुकिंग बदलाव सेव हो गया!");
  if (navigator.onLine) syncCloud(true);
}

function quickToggleCancelBk() {
  if (!edBkId) return;
  var id = edBkId;
  hide('bkEditModal');
  cancelBk(id);
}

function cancelBk(id) {
  if (role === 'staff') { alertBox("आप एडमिन नहीं हैं। बुकिंग कैंसिल नहीं कर सकते।", "🔒"); return; }
  var b = D.bookings.find(function(x) { return x.id === id; }); if (!b) return;
  var isCan = b.status === "CANCELLED";

  var msg = isCan
    ? '"' + b.custName + '" की कैंसिल बुकिंग फिर से चालू करें?'
    : '"' + b.custName + '" (' + b.dateDisplay + (b.timeDisplay ? ' ' + b.timeDisplay : '') + ') की बुकिंग कैंसिल करें?';

  confirmBox(msg, function() {
    b.status = isCan ? "PENDING" : "CANCELLED";
    if (b.status === "CANCELLED") {
      if (actBkId === b.id) clearActBk();
      if (mcActBkId === b.id && typeof mcClearActBk === 'function') mcClearActBk(false);
    } else {
      var actCnt = D.bookings.filter(function(x) { return x.dateISO === b.dateISO && x.id !== b.id && x.status !== "CANCELLED"; }).length;
      b.order = actCnt + 1;
    }
    sortBk(b.dateISO);
    saveLoc(); renderBookings(); refDash();
    toast(isCan ? "♻️ बुकिंग फिर से चालू हो गई!" : "❌ बुकिंग कैंसिल कर दी गई!");
    if (navigator.onLine) syncCloud(true);
  });
}

function delBk(id) {
  if (role === 'staff') { alertBox("आप एडमिन नहीं हैं।", "🔒"); return; }
  confirmBox("क्या यह बुकिंग हमेशा के लिए डिलीट करनी है?", function() {
    D.bookings = D.bookings.filter(function(b) { return b.id !== id; });
    saveLoc(); renderBookings(); refDash();
    if (navigator.onLine) syncCloud(true);
  });
}

function bkWa(b) {
  var wt = b.workType || "धान कुटाई";
  var msg = "";
  if (b.status === "CANCELLED") {
    msg = "🌾 *" + D.settings.shopName + "* 🌾\nनमस्ते " + b.custName + " जी,\n" +
      "📅 *" + b.dateDisplay + "* की आपकी *" + wt + "* की बुकिंग कैंसिल (रद्द) कर दी गई है।\n" +
      "नई तारीख या समय के लिए संपर्क करें। धन्यवाद! 🙏";
  } else {
    var workLine = wt === "धान कुटाई"
      ? " आपका *धान कूटने* का नंबर (*#" + (b.order || 1) + "*) है।"
      : " आपका *" + wt + "* कार्य का नंबर (*#" + (b.order || 1) + "*) है।";
    msg = "🌾 *" + D.settings.shopName + "* 🌾\nनमस्ते " + b.custName + " जी,\n" +
      "📅 *" + b.dateDisplay + " (" + b.dayName + ")* को" + (b.timeDisplay ? " *" + b.timeDisplay + "* पर" : "") +
      workLine + "\n🚜 ट्रैक्टर: " + (b.tractorName || "T-1") + "\nकृपया तैयारी रखें। धन्यवाद! 🙏";
  }
  var pc = (b.custPhone || "").replace(/\D/g, "");
  return (pc.length >= 10 ? "https://api.whatsapp.com/send?phone=91" + pc + "&text=" : "https://api.whatsapp.com/send?text=") + encodeURIComponent(msg);
}

function getBkGps(b) {
  if (b.gps) return b.gps;
  var c = D.customers.find(function(x) { return x.id === b.custId; });
  return (c && c.gps) ? c.gps : "";
}

function appReq(id) {
  var r = D.bookingRequests.find(function(x) { return x.id === id; }); if (!r) return;
  var c = D.customers.find(function(x) { return x.name === r.custName && x.phone === r.custPhone; });
  if (!c) {
    c = { id: "CUST-" + Date.now(), name: r.custName, phone: r.custPhone || "-", village: r.custVillage || "-", paddyQty: r.paddyQty || "", paddyUnit: r.paddyUnit || "कुंतल", currentBalance: 0, promiseDate: "", gps: "" };
    D.customers.push(c);
  }
  var iso = r.dateISO || offISO(0), inf = dispISO(iso);
  var l = sortBk(iso).filter(function(b) { return b.status !== "CANCELLED"; });
  D.bookings.push({
    id: "BK-" + Date.now(), dateISO: iso, dateDisplay: inf.s, dayName: inf.day,
    order: l.length + 1, timeRaw: r.timeRaw || "09:00", timeDisplay: tm12(r.timeRaw || "09:00"),
    workType: r.workType || "धान कुटाई", workEst: "", gps: c.gps || "",
    custId: c.id, custName: c.name, custPhone: c.phone, custVillage: c.village,
    paddyQty: r.paddyQty || "", paddyUnit: r.paddyUnit || "कुंतल",
    tractorId: 1, tractorName: D.settings.t1Model, estTeena: 0, note: r.note || "", status: "PENDING"
  });
  D.bookingRequests = D.bookingRequests.filter(function(x) { return x.id !== id; });
  if (D.handledRequestIds.indexOf(id) === -1) D.handledRequestIds.push(id);
  fDateISO = iso; $('fBkDate').value = iso;
  saveLoc(); updCustDD(); updVilFil(); renderBookings(); refDash();
  toast("✅ " + r.custName + " कन्फर्म हो गए!");
  if (navigator.onLine) syncCloud(true);
}

function rejReq(id) {
  confirmBox("यह QR बुकिंग रिक्वेस्ट हटाएँ?", function() {
    D.bookingRequests = D.bookingRequests.filter(function(x) { return x.id !== id; });
    if (D.handledRequestIds.indexOf(id) === -1) D.handledRequestIds.push(id);
    saveLoc(); renderBookings(); refDash();
    if (navigator.onLine) syncCloud(true);
  });
}

function startBk(id) {
  var b = D.bookings.find(function(x) { return x.id === id; }); if (!b || b.status === "CANCELLED") return;
  if (!D.customers.some(function(c) { return c.id === b.custId; })) {
    D.customers.push({ id: b.custId || ("CUST-" + Date.now()), name: b.custName, phone: b.custPhone || "-", village: b.custVillage || "-", paddyQty: b.paddyQty || "", paddyUnit: b.paddyUnit || "कुंतल", currentBalance: 0, promiseDate: "", gps: b.gps || "" });
    updCustDD();
  }

  var wt = b.workType || "धान कुटाई";
  if (wt !== "धान कुटाई" && typeof startMcFromBooking === 'function') {
    startMcFromBooking(b);
    return;
  }

  cancelEditTx();
  actBkId = id;
  selTr(+b.tractorId || 1);
  setCMode('select');
  $('sCust').value = b.custId;
  onCustChg();
  if (b.note) $('iNt').value = b.note;
  var pt = pTxt(b.paddyQty, b.paddyUnit);
  $('bkATxt').innerHTML = "📅 <strong>#" + (b.order || 1) + " | " + b.dateDisplay + "</strong> — " + b.custName + (pt ? " (" + pt + ")" : "");
  $('bkABan').style.display = "flex";
  switchTab('newEntry');
  setTimeout(function() { $('iTn').focus(); }, 120);
}

function clearActBk() { actBkId = null; $('bkABan').style.display = "none"; }

function renderBookings() {
  if (role === 'owner' && D.bookingRequests.length) {
    $('qrReqCard').style.display = 'block';
    $('qrReqList').innerHTML = D.bookingRequests.map(function(r) {
      var pt = pTxt(r.paddyQty, r.paddyUnit);
      return '<div class="reqc"><div style="font-size:13px;font-weight:900">' + r.custName +
        ' <span style="font-size:10px;background:#fde68a;padding:1px 5px;border-radius:4px">' + r.custVillage + '</span></div>' +
        '<div style="font-size:10.5px;color:#475569;margin-top:2px">📱 ' + r.custPhone + ' | 📅 <strong>' + r.dateDisplay + '</strong> | ⏰ ' + tm12(r.timeRaw) + (pt ? ' | 🌾 ' + pt : '') + '</div>' +
        (r.note ? '<div style="font-size:10px;color:#64748b">नोट: ' + r.note + '</div>' : '') +
        '<div style="display:flex;gap:6px;margin-top:6px"><button type="button" class="bsm" style="background:#16a34a;flex:1" onclick="appReq(\'' + r.id + '\')">✓ कन्फर्म करें</button>' +
        '<button type="button" class="bsm" style="background:#fee2e2;color:#dc2626" onclick="rejReq(\'' + r.id + '\')">✕</button></div></div>';
    }).join("");
  } else $('qrReqCard').style.display = 'none';

  var inf = dispISO(fDateISO), vil = $('fBkVil').value || "";
  $('bkBoldDate').innerHTML = "📅 " + inf.s + " — " + inf.day + inf.tag;
  var dl = sortBk(fDateISO).filter(function(b) { return !vil || b.custVillage === vil; });
  var activeDl = dl.filter(function(b) { return b.status !== "CANCELLED"; });

  var sumEl = $('bkMachineSummary');
  if (sumEl) {
    var pendingDay = dl.filter(function(b) { return b.status !== "DONE" && b.status !== "CANCELLED"; });
    if (pendingDay.length) {
      var trMap = {};
      pendingDay.forEach(function(b) {
        var trNm = b.tractorName || (+b.tractorId === 2 ? D.settings.t2Model : D.settings.t1Model);
        var wt = b.workType || "धान कुटाई";
        if (!trMap[trNm]) trMap[trNm] = {};
        trMap[trNm][wt] = (trMap[trNm][wt] || 0) + 1;
      });
      var lines = Object.keys(trMap).map(function(trNm) {
        var mList = Object.keys(trMap[trNm]).map(function(wt) {
          return bkWorkBadge(wt) + ' <strong style="color:#0f172a">× ' + trMap[trNm][wt] + '</strong>';
        }).join(" &nbsp;");
        return '<div style="margin-top:5px;background:#fff;padding:6px 8px;border-radius:7px;border:1px solid #fcd34d">🚜 <strong>' + trNm + ':</strong> &nbsp;' + mList + '</div>';
      }).join("");
      sumEl.innerHTML = '<div style="font-weight:900;font-size:12.5px;color:#b45309">📋 इस तारीख को ले जाने वाली मशीनें (' + pendingDay.length + ' ऑर्डर):</div>' + lines;
      sumEl.style.display = 'block';
    } else if (activeDl.length) {
      sumEl.innerHTML = '<div style="font-weight:900;color:#15803d;text-align:center">✅ इस तारीख के सभी ' + activeDl.length + ' सक्रिय काम पूरे हो चुके हैं!</div>';
      sumEl.style.display = 'block';
    } else {
      sumEl.style.display = 'none';
    }
  }

  $('bkDayList').innerHTML = !dl.length
    ? '<div style="text-align:center;color:#64748b;font-size:12px;padding:12px;background:#f8fafc;border-radius:8px">इस तारीख/गाँव में कोई बुकिंग नहीं है।</div>'
    : dl.map(function(b) {
      var dn = b.status === "DONE", cn = b.status === "CANCELLED";
      var wt = b.workType || "धान कुटाई", isKutai = wt === "धान कुटाई";
      var pt = isKutai ? pTxt(b.paddyQty, b.paddyUnit) : (b.workEst || "");
      var btnBg = isKutai ? '#16a34a' : '#7c3aed';
      var btnLbl = isKutai ? '▶ कुटाई' : '▶ मशीन';
      var gpsBtn = (typeof gpsBtnHtml === 'function') ? gpsBtnHtml(getBkGps(b)) : '';
      var actIdx = activeDl.findIndex(function(x) { return x.id === b.id; });
      var cardSty = cn ? ' style="border-left-color:#dc2626;background:#fef2f2;opacity:0.78"' : '';

      var topAct = cn
        ? '<span style="font-size:10.5px;font-weight:900;color:#dc2626;background:#fee2e2;padding:2px 6px;border-radius:5px">❌ कैंसिल</span>'
        : (dn
          ? '<span style="font-size:11px;font-weight:900;color:#16a34a">✓ पूर्ण</span>'
          : '<button type="button" class="bsm" style="background:' + btnBg + '" onclick="startBk(\'' + b.id + '\')">' + btnLbl + '</button>');

      var ownRow = role === 'owner'
        ? '<div style="display:flex;gap:3px;flex-wrap:wrap;justify-content:flex-end">' +
            '<button type="button" class="bmv" style="background:#fef3c7;color:#92400e;border-color:#fcd34d" onclick="editBk(\'' + b.id + '\')" title="समय/ट्रैक्टर/तारीख बदलें">✏️</button>' +
            (!dn ? '<button type="button" class="bmv" style="background:' + (cn ? '#dcfce7;color:#166534;border-color:#86efac' : '#fee2e2;color:#dc2626;border-color:#fca5a5') + '" onclick="cancelBk(\'' + b.id + '\')" title="' + (cn ? 'फिर से चालू करें' : 'बुकिंग कैंसिल करें') + '">' + (cn ? '♻️' : '❌') + '</button>' : '') +
            (!cn && actIdx > 0 ? '<button type="button" class="bmv" onclick="mvBk(\'' + b.id + '\',-1)">⬆️</button>' : '') +
            (!cn && actIdx !== -1 && actIdx < activeDl.length - 1 ? '<button type="button" class="bmv" onclick="mvBk(\'' + b.id + '\',1)">⬇️</button>' : '') +
            '<button type="button" class="bsm" style="background:#fee2e2;color:#dc2626" onclick="delBk(\'' + b.id + '\')" title="डिलीट">🗑️</button>' +
          '</div>'
        : '';

      return '<div class="bkc ' + (dn ? 'done' : '') + '"' + cardSty + '><div style="min-width:0"><div style="font-size:13px;font-weight:900">' +
        (!cn ? '<span class="prbdg">#' + (b.order || 1) + '</span>' : '<span class="prbdg" style="background:#dc2626">✕</span>') +
        '<span' + (cn ? ' style="text-decoration:line-through;color:#64748b"' : '') + '>' + b.custName + '</span>' +
        (b.custVillage && b.custVillage !== '-' ? ' <span style="font-size:10px;background:#e2e8f0;padding:1px 5px;border-radius:4px">' + b.custVillage + '</span>' : '') +
        '</div><div style="margin-top:3px;display:flex;gap:4px;flex-wrap:wrap">' + bkWorkBadge(wt) +
        (b.timeDisplay ? '<span class="tbdg">⏰ ' + b.timeDisplay + '</span>' : '') +
        (pt ? '<span class="pbdg">' + (isKutai ? '🌾 ' : '📐 ') + pt + '</span>' : '') +
        '</div><div style="font-size:10px;color:#475569;margin-top:2px">🚜 ' + (b.tractorName || 'T-1') + (isKutai && b.estTeena > 0 ? ' | ~' + b.estTeena + ' टीना' : '') + (b.note ? ' | ' + b.note : '') + '</div></div>' +
        '<div style="display:flex;flex-direction:column;gap:4px;align-items:flex-end"><div style="display:flex;gap:4px;align-items:center">' +
        topAct + (!cn ? gpsBtn : '') + '<a href="' + bkWa(b) + '" target="_blank" class="ib iw">💬</a></div>' +
        ownRow +
        '</div></div>';
    }).join("");

  var grp = {};
  D.bookings.forEach(function(b) {
    if (!vil || b.custVillage === vil) {
      if (!grp[b.dateISO]) grp[b.dateISO] = [];
      grp[b.dateISO].push(b);
    }
  });
  var dts = Object.keys(grp).sort();
  if (!dts.length) { $('bkAllGrp').innerHTML = '<div style="text-align:center;color:#94a3b8;font-size:12px;padding:8px">अभी कोई बुकिंग नहीं है।</div>'; return; }

  $('bkAllGrp').innerHTML = dts.map(function(dt) {
    var di = dispISO(dt), its = sortBk(dt).filter(function(b) { return !vil || b.custVillage === vil; });
    var actCount = its.filter(function(b) { return b.status !== "CANCELLED"; }).length;
    return '<div class="bkh"><span>📅 ' + di.s + ' (' + di.day + ')' + di.tag + '</span><span style="font-size:11px;background:#3b82f6;padding:2px 7px;border-radius:10px">' + actCount + ' सक्रिय</span></div>' +
      its.map(function(b) {
        var dn = b.status === "DONE", cn = b.status === "CANCELLED";
        var wt = b.workType || "धान कुटाई", isKutai = wt === "धान कुटाई";
        var pt = isKutai ? pTxt(b.paddyQty, b.paddyUnit) : (b.workEst || "");
        var gpsBtn = (typeof gpsBtnHtml === 'function') ? gpsBtnHtml(getBkGps(b)) : '';
        var cardSty = cn ? ' style="border-left-color:#dc2626;background:#fef2f2;opacity:0.78"' : '';
        return '<div class="bkc ' + (dn ? 'done' : '') + '"' + cardSty + '><div style="min-width:0">' +
          (!cn ? '<span class="prbdg">#' + (b.order || 1) + '</span>' : '<span class="prbdg" style="background:#dc2626">✕</span>') +
          '<strong' + (cn ? ' style="text-decoration:line-through;color:#64748b"' : '') + '>' + b.custName + '</strong> ' +
          bkWorkBadge(wt) + ' ' + (b.timeDisplay ? '<span class="tbdg">⏰ ' + b.timeDisplay + '</span>' : '') +
          (pt ? ' <span class="pbdg">' + (isKutai ? '🌾 ' : '📐 ') + pt + '</span>' : '') +
          (cn ? ' <span style="font-size:9.5px;color:#dc2626;font-weight:900">[कैंसिल]</span>' : '') +
          '<br><span style="font-size:10px;color:#64748b">🚜 ' + (b.tractorName || 'T-1') + (b.note ? ' | ' + b.note : '') + '</span></div>' +
          '<div style="display:flex;gap:4px;align-items:center;flex-shrink:0">' +
          (cn ? '' : (dn ? '<span style="color:#16a34a;font-weight:900">✓</span>' : '<button type="button" class="bsm" style="background:' + (isKutai ? '#16a34a' : '#7c3aed') + '" onclick="startBk(\'' + b.id + '\')">▶</button>')) +
          (!cn ? gpsBtn : '') +
          '<a href="' + bkWa(b) + '" target="_blank" class="ib iw">💬</a>' +
          (role === 'owner'
            ? '<button type="button" class="ib ie" onclick="editBk(\'' + b.id + '\')" title="एडिट">✏️</button>' +
              (!dn ? '<button type="button" class="bmv" style="background:' + (cn ? '#dcfce7;color:#166534' : '#fee2e2;color:#dc2626') + '" onclick="cancelBk(\'' + b.id + '\')" title="' + (cn ? 'रीस्टोर' : 'कैंसिल') + '">' + (cn ? '♻️' : '❌') + '</button>' : '') +
              '<button type="button" class="bsm" style="background:#fee2e2;color:#dc2626" onclick="delBk(\'' + b.id + '\')">🗑️</button>'
            : '') +
          '</div></div>';
      }).join("");
  }).join("");
}
