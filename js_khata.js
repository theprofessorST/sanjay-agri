/* =========================================================
 * js_khata.js — सभी पासबुक एंट्री में डिलीट बटन, 1 दिन = 1 फिक्स लॉक व उधार उम्र
 * ========================================================= */

// --- टीम / ड्राइवर मॉड्यूल ---
function onWTp() {
  var t = $('wTp').value;
  $('bxWQt').style.display = (t !== 'fixed') ? 'block' : 'none';
  $('bxWFx').style.display = (t !== 'quintal') ? 'grid' : 'none';
}

function wOpts(emp) {
  return '<option value="">' + emp + '</option>' + D.workers.map(function(w) {
    var tg = w.payType === 'both'
      ? ' [ड्राइवर+टीम ₹' + w.rate + '/Qtl]'
      : (w.payType === 'fixed' ? ' [फिक्स ₹' + w.fixedRate + '/' + w.fixedPeriod + ']' : ' [₹' + w.rate + '/Qtl]');
    return '<option value="' + w.id + '">' + w.name + tg + '</option>';
  }).join("");
}

function updWDD() {
  var s1 = $('sW1'), s2 = $('sW2'), p1 = s1.value, p2 = s2.value;
  s1.innerHTML = wOpts("-- कोई नहीं --");
  s2.innerHTML = wOpts("-- कोई नहीं (अकेला) --");
  if (p1 && D.workers.some(function(w) { return w.id === p1; })) s1.value = p1;
  else if (D.workers[0]) s1.value = D.workers[0].id;
  if (p2 && D.workers.some(function(w) { return w.id === p2; }) && p2 !== s1.value) s2.value = p2;
  else if (D.workers[1]) s2.value = D.workers[1].id;

  var mcDrv = $('mcDrv');
  if (mcDrv) {
    var pd = mcDrv.value;
    mcDrv.innerHTML = '<option value="">-- ड्राइवर चुनें --</option>' + D.workers.map(function(w) {
      return '<option value="' + w.id + '">' + w.name + '</option>';
    }).join("");
    if (pd && D.workers.some(function(w) { return w.id === pd; })) mcDrv.value = pd;
    else if (D.workers[0]) mcDrv.value = D.workers[0].id;
  }
}

function onWChg(sl) {
  if ($('sW1').value && $('sW2').value && $('sW1').value === $('sW2').value) {
    toast("⚠️ एक ही सदस्य दोनों बॉक्स में नहीं हो सकता");
    $('sW' + sl).value = "";
  }
  var w = D.workers.find(function(x) { return x.id === $('sW' + sl).value; });
  var ri = $('iWR' + sl), lb = $('lWR' + sl);
  if (!w) {
    ri.value = ""; ri.placeholder = "0"; ri.readOnly = true; ri.classList.add('lock');
    lb.innerText = 'दर ' + sl + ' (₹)';
  } else if (w.payType === 'fixed') {
    ri.value = ""; ri.placeholder = "फिक्स"; ri.readOnly = true; ri.classList.add('lock');
    lb.innerText = 'फिक्स ड्राइवर 🔒';
  } else {
    ri.value = w.rate || 0;
    var lk = role === 'staff';
    ri.readOnly = lk; ri.classList.toggle('lock', lk);
    lb.innerText = 'दर ' + sl + ' (₹/Qtl) ' + (lk ? '🔒' : '✏️');
  }
  recalc();
}

// दैनिक फिक्स सदस्य के लिए 1 तारीख में अधिकतम 1 ही बार फिक्स राशि जोड़ने का नियम
function ensureDailyFixedWageOnce(w, iso, ds) {
  if (!w || w.payType === 'quintal' || w.fixedPeriod !== 'दिन' || !(+w.fixedRate > 0)) return false;
  if (!Array.isArray(D.attendance)) D.attendance = [];
  var targetISO = iso || offISO(0);

  var hasAtt = D.attendance.some(function(a) { return a.dateISO === targetISO && a.workerId === w.id; });
  var hasDailyFix = D.workerLedger.some(function(l) {
    return l.workerId === w.id && l.dateISO === targetISO && l.type === 'fixed' && !l.mcId;
  });
  if (hasAtt || hasDailyFix) return false;

  var disp = ds || dispISO(targetISO).s;
  var amt = +w.fixedRate || 0;
  D.attendance.unshift({
    id: "ATT-" + targetISO + "-" + w.id,
    dateISO: targetISO, dateDisplay: disp,
    workerId: w.id, workerName: w.name,
    status: "P", credit: amt
  });
  D.workerLedger.push({
    id: "WL-ATT-" + targetISO + "-" + w.id,
    dateISO: targetISO, dateDisplay: disp,
    workerId: w.id, workerName: w.name,
    type: "fixed", quintal: 0, rate: amt, credit: amt, debit: 0,
    note: "दैनिक फिक्स मजदूरी (पूरा दिन)"
  });
  return true;
}

function saveWorker() {
  var n = $('wN').value.trim(), ph = $('wP').value.trim() || "-", tp = $('wTp').value;
  var qr = tp !== 'fixed' ? (+$('wRt').value || 0) : 0;
  var fr = tp !== 'quintal' ? (+$('wFRt').value || 0) : 0;
  var fp = $('wFPr').value;

  if (!n) { alertBox("नाम भरें।", "⚠️"); return; }
  if (tp !== 'fixed' && qr <= 0) { alertBox("प्रति क्विंटल दर भरें।", "⚠️"); return; }
  if (tp !== 'quintal' && fr <= 0) { alertBox("फिक्स राशि भरें।", "⚠️"); return; }

  if (edWId) {
    var w = D.workers.find(function(x) { return x.id === edWId; });
    if (w) { w.name = n; w.phone = ph; w.payType = tp; w.rate = qr; w.fixedRate = fr; w.fixedPeriod = fp; }
    cancelEditW(); toast("✅ टीम सदस्य अपडेट!");
  } else {
    D.workers.push({ id: "W-" + Date.now(), name: n, phone: ph, payType: tp, rate: qr, fixedRate: fr, fixedPeriod: fp, totalQuintal: 0, totalEarned: 0, totalPaid: 0 });
    cancelEditW(); toast("✅ नया सदस्य जुड़ा!");
  }
  saveLoc(); updWDD(); onWChg(1); onWChg(2); renderWList();
  if (typeof renderAttendance === 'function') renderAttendance();
  refDash();
  if (navigator.onLine) syncCloud(true);
}

function editW(id) {
  var w = D.workers.find(function(x) { return x.id === id; }); if (!w) return;
  edWId = id; $('wEBan').style.display = 'flex'; $('wTitle').innerText = '✏️ टीम सदस्य एडिट'; $('bSaveW').innerText = '💾 सेव करें';
  $('wN').value = w.name; $('wP').value = w.phone !== '-' ? w.phone : '';
  $('wTp').value = w.payType || 'quintal'; onWTp();
  $('wRt').value = w.rate || ''; $('wFRt').value = w.fixedRate || ''; $('wFPr').value = w.fixedPeriod || 'दिन';
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function cancelEditW() {
  edWId = null; $('wEBan').style.display = 'none';
  $('wTitle').innerText = '👷 नया टीम सदस्य / ड्राइवर जोड़ें'; $('bSaveW').innerText = '➕ टीम सदस्य सुरक्षित करें';
  ['wN', 'wP', 'wRt', 'wFRt'].forEach(function(k) { $(k).value = ""; });
  $('wTp').value = 'quintal'; onWTp();
}

function delW(id) {
  var w = D.workers.find(function(x) { return x.id === id; }); if (!w) return;
  confirmBox('"' + w.name + '" को हटाएँ?', function() {
    D.workers = D.workers.filter(function(x) { return x.id !== id; });
    saveLoc(); updWDD(); onWChg(1); onWChg(2); renderWList();
    if (typeof renderAttendance === 'function') renderAttendance();
    refDash();
    if (navigator.onLine) syncCloud(true);
  });
}

function openWAct(id, tp) {
  var w = D.workers.find(function(x) { return x.id === id; }); if (!w) return;
  wAct = { id: id, tp: tp };
  var bal = rnd(w.totalEarned - w.totalPaid);
  $('waDt').value = offISO(0);
  if (tp === 'fix') {
    $('waTtl').innerText = "➕ फिक्स सैलरी / हाजिरी जोड़ें";
    $('waSub').innerText = w.name + " (₹" + w.fixedRate + "/" + w.fixedPeriod + ")";
    $('waAmt').value = w.fixedRate || 0; $('waNt').value = "फिक्स (" + w.fixedPeriod + ")";
    $('waMdBox').style.display = 'none'; $('waBtn').style.background = '#7c3aed';
  } else {
    $('waTtl').innerText = "💰 टीम भुगतान करें";
    $('waSub').innerText = w.name + " — बाकी: ₹" + bal;
    $('waAmt').value = bal > 0 ? bal : ""; $('waMd').value = "नकद"; $('waNt').value = "भुगतान";
    $('waMdBox').style.display = 'block'; $('waBtn').style.background = '#0284c7';
  }
  show('waModal');
}

function cfmWAct() {
  if (!wAct.id) return;
  var w = D.workers.find(function(x) { return x.id === wAct.id; });
  var actTp = wAct.tp;
  var iso = $('waDt').value || offISO(0), amt = +$('waAmt').value, nt = $('waNt').value.trim(), pm = $('waMd').value || "नकद";
  if (!w || amt <= 0) { alertBox("सही राशि भरें।", "⚠️"); return; }

  var ds = dispISO(iso).s;

  if (actTp === 'fix' && w.fixedPeriod === 'दिन') {
    var alreadyDaily = D.workerLedger.some(function(l) {
      return l.workerId === w.id && l.dateISO === iso && l.type === 'fixed' && !l.mcId;
    });
    if (alreadyDaily) {
      wAct.id = null;
      hide('waModal');
      alertBox('"' + w.name + '" की ' + ds + ' की दैनिक फिक्स मजदूरी पहले से दर्ज है!\n\n1 दिन में केवल 1 ही बार फिक्स पैसा जुड़ेगा। पूरा/आधा/छुट्टी बदलने के लिए ऊपर दैनिक हाजिरी शीट इस्तेमाल करें।', "🔒");
      return;
    }
  }

  wAct.id = null;
  hide('waModal');

  var ts = Date.now(), wlId = "WL-" + ts;
  if (actTp === 'fix') {
    if (w.fixedPeriod === 'दिन') {
      wlId = "WL-ATT-" + iso + "-" + w.id;
      if (!Array.isArray(D.attendance)) D.attendance = [];
      var attObj = { id: "ATT-" + iso + "-" + w.id, dateISO: iso, dateDisplay: ds, workerId: w.id, workerName: w.name, status: "P", credit: amt };
      var aIdx = D.attendance.findIndex(function(a) { return a.dateISO === iso && a.workerId === w.id; });
      if (aIdx !== -1) D.attendance[aIdx] = attObj;
      else D.attendance.unshift(attObj);
    }
    D.workerLedger.push({ id: wlId, dateISO: iso, dateDisplay: ds, workerId: w.id, workerName: w.name, type: "fixed", quintal: 0, rate: amt, credit: amt, debit: 0, note: nt || "फिक्स" });
    toast("✅ ₹" + amt + " फिक्स जुड़ा");
  } else {
    D.workerLedger.push({ id: wlId, dateISO: iso, dateDisplay: ds, workerId: w.id, workerName: w.name, type: "payment", quintal: 0, rate: 0, credit: 0, debit: amt, note: nt || pm });
    D.expenses.unshift({ id: "EXP-" + ts, wlId: wlId, dateISO: iso, date: ds, timestamp: ts, tractorId: 0, tractorName: "टीम", cat: "टीम भुगतान", payMode: pm, amt: amt, litre: 0, note: w.name + " (" + (nt || "भुगतान") + ")" });
    toast("✅ ₹" + amt + " भुगतान दर्ज");
  }
  normW(); saveLoc(); renderWList();
  if (typeof renderAttendance === 'function') renderAttendance();
  renderExp(); refDash();
  if (navigator.onLine) syncCloud(true);
}

// टीम पासबुक से किसी भी एंट्री (कुटाई / फिक्स / भुगतान) को हटाना
function delWLEntry(wlId, wId) {
  if (role !== 'owner') { alertBox("आप एडमिन नहीं हैं।", "🔒"); return; }
  var idx = D.workerLedger.findIndex(function(x) { return x.id === wlId; });
  if (idx === -1) return;
  var e = D.workerLedger[idx];

  var msg = "";
  if (e.type === 'payment') {
    msg = '"' + e.workerName + '" की ' + (e.dateDisplay || e.dateISO) + ' वाली ₹' + e.debit + ' की भुगतान एंट्री हटाएँ? (रोकड़ व खर्च हिसाब भी अपने आप सही हो जाएगा)';
  } else if (e.type === 'fixed') {
    msg = '"' + e.workerName + '" की ' + (e.dateDisplay || e.dateISO) + ' वाली ₹' + e.credit + ' की फिक्स/हाजिरी एंट्री हटाएँ?';
  } else {
    msg = '"' + e.workerName + '" की ' + (e.dateDisplay || e.dateISO) + ' वाली ₹' + (+e.credit || 0) + ' (' + (+e.quintal || 0).toFixed(2) + ' Qtl) की कुटाई पासबुक एंट्री हटाएँ?\n(केवल इस टीम सदस्य की पासबुक से हटेगी, ग्राहक का बिल सुरक्षित रहेगा)';
  }

  confirmBox(msg, function() {
    D.workerLedger.splice(idx, 1);

    if (e.type === 'payment') {
      var eIdx = D.expenses.findIndex(function(ex) { return ex.wlId && ex.wlId === e.id; });
      if (eIdx === -1) {
        eIdx = D.expenses.findIndex(function(ex) {
          return ex.cat === 'टीम भुगतान' &&
            recISO(ex) === e.dateISO &&
            rnd(ex.amt) === rnd(e.debit) &&
            String(ex.note || '').indexOf(e.workerName) === 0;
        });
      }
      if (eIdx !== -1) D.expenses.splice(eIdx, 1);
    }

    if (String(e.id || '').indexOf('WL-ATT-') === 0 && Array.isArray(D.attendance)) {
      var attId = 'ATT-' + String(e.id).slice(7);
      D.attendance = D.attendance.filter(function(a) { return a.id !== attId; });
    }

    var w = D.workers.find(function(x) { return x.id === wId; });
    if (w) { w.totalQuintal = 0; w.totalEarned = 0; w.totalPaid = 0; }

    normW(); saveLoc(); renderWList();
    if (typeof renderAttendance === 'function') renderAttendance();
    renderExp(); refDash();
    openWPB(wId);
    toast("🗑️ एंट्री हट गई व पासबुक अपडेट हो गई!");
    if (navigator.onLine) syncCloud(true);
  });
}

function renderWList() {
  $('wList').innerHTML = !D.workers.length
    ? '<div style="text-align:center;color:#94a3b8;font-size:12px">कोई टीम सदस्य नहीं</div>'
    : D.workers.map(function(w) {
      var bal = rnd(w.totalEarned - w.totalPaid), fx = w.payType !== 'quintal', pc = (w.phone || "").replace(/\D/g, "");
      var tg = w.payType === 'both'
        ? '<span class="tag tbb">ड्राइवर ₹' + w.fixedRate + '/' + w.fixedPeriod + ' + ₹' + w.rate + '/Qtl</span>'
        : (w.payType === 'fixed' ? '<span class="tag tbf">फिक्स ₹' + w.fixedRate + '/' + w.fixedPeriod + '</span>' : '<span class="tag tbq">₹' + w.rate + '/Qtl</span>');
      return '<div class="wcard"><div class="fl" style="align-items:flex-start;flex-wrap:wrap"><div><strong style="font-size:14px">' + w.name + '</strong>' +
        '<div style="font-size:10.5px;color:#64748b">📱 ' + w.phone + ' | <strong>' + w.totalQuintal.toFixed(2) + ' Qtl</strong></div></div>' + tg + '</div>' +
        '<div class="wst"><div><div style="font-size:9.5px;color:#64748b">कुल बनी</div><strong style="color:#1e40af">₹' + w.totalEarned + '</strong></div>' +
        '<div><div style="font-size:9.5px;color:#64748b">दिया गया</div><strong style="color:#16a34a">₹' + w.totalPaid + '</strong></div>' +
        '<div><div style="font-size:9.5px;color:#64748b">बाकी</div><strong style="color:' + (bal > 0 ? '#dc2626' : '#16a34a') + '">₹' + bal + '</strong></div></div>' +
        '<div class="fl" style="flex-wrap:wrap"><div style="display:flex;gap:4px">' +
        '<button type="button" class="bsm" style="background:#0f172a" onclick="openWPB(\'' + w.id + '\')">📋 पासबुक</button>' +
        (fx ? '<button type="button" class="bsm" style="background:#7c3aed" onclick="openWAct(\'' + w.id + '\',\'fix\')">+ फिक्स</button>' : '') +
        '<button type="button" class="bsm" style="background:#0284c7" onclick="openWAct(\'' + w.id + '\',\'pay\')">₹ भुगतान</button></div>' +
        '<div style="display:flex;gap:4px"><button type="button" class="ib ie" onclick="editW(\'' + w.id + '\')">✏️</button>' +
        '<button type="button" class="ib id" onclick="delW(\'' + w.id + '\')">🗑️</button>' +
        (pc.length >= 10 ? '<a href="tel:' + pc + '" class="ib ic">📞</a>' : '') + '</div></div></div>';
    }).join("");
}

// =========================================================
// ग्राहक उधार उम्र (Due Aging: 30+ / 60+ / 90+ दिन) गणना
// =========================================================
function getCustDueAgeDays(c) {
  if (!c || !(+c.currentBalance > 0)) return 0;
  var charges = [];
  (D.transactions || []).forEach(function(t) {
    if (t.custId === c.id || (!t.custId && t.custName === c.name)) {
      var ch = +t.charge || 0;
      if (ch > 0) charges.push({ iso: recISO(t), amt: ch });
    }
  });
  (D.machineWorks || []).forEach(function(m) {
    if (m.custId === c.id || (!m.custId && m.custName === c.name)) {
      var ch = +m.charge || 0;
      if (ch > 0) charges.push({ iso: recISO(m), amt: ch });
    }
  });
  charges.sort(function(a, b) { return b.iso.localeCompare(a.iso); });

  var oldestISO = "";
  if (charges.length) {
    var rem = +c.currentBalance || 0;
    for (var i = 0; i < charges.length; i++) {
      oldestISO = charges[i].iso;
      rem = rnd(rem - charges[i].amt);
      if (rem <= 0) break;
    }
    if (rem > 0 && c.dueSinceISO && c.dueSinceISO < oldestISO) {
      oldestISO = c.dueSinceISO;
    }
  } else if (c.dueSinceISO) {
    oldestISO = c.dueSinceISO;
  }

  if (!oldestISO || !/^\d{4}-\d{2}-\d{2}$/.test(oldestISO)) return 0;
  var p = oldestISO.split("-");
  var dOld = new Date(+p[0], +p[1] - 1, +p[2]);
  var now = new Date(), dNow = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.max(0, Math.round((dNow - dOld) / 86400000));
}

function dueAgeBadgeHtml(days) {
  if (days >= 90) {
    return '<span style="display:inline-block;background:#fee2e2;color:#b91c1c;border:1px solid #fca5a5;font-size:9.5px;font-weight:900;padding:1px 5px;border-radius:4px;margin-top:2px">🚨 ' + days + ' दिन पुराना (90+)</span>';
  }
  if (days >= 60) {
    return '<span style="display:inline-block;background:#ffedd5;color:#c2410c;border:1px solid #fdba74;font-size:9.5px;font-weight:900;padding:1px 5px;border-radius:4px;margin-top:2px">🔥 ' + days + ' दिन पुराना (60+)</span>';
  }
  if (days >= 30) {
    return '<span style="display:inline-block;background:#fef3c7;color:#92400e;border:1px solid #fcd34d;font-size:9.5px;font-weight:900;padding:1px 5px;border-radius:4px;margin-top:2px">⏳ ' + days + ' दिन पुराना (30+)</span>';
  }
  if (days >= 7) {
    return '<span style="display:inline-block;background:#f1f5f9;color:#475569;border:1px solid #cbd5e1;font-size:9.5px;font-weight:700;padding:1px 5px;border-radius:4px;margin-top:2px">📅 ' + days + ' दिन से बाकी</span>';
  }
  return '';
}

// --- ग्राहक खाता, खेत GPS व वसूली की वादा तारीख ---
function openDueCustomers() { setCFil('due'); switchTab('customers'); }
function setCFil(m) {
  cFil = m;
  var map = { all: 'bCFAll', due: 'bCFDue', d30: 'bCF30', d60: 'bCF60', d90: 'bCF90' };
  Object.keys(map).forEach(function(k) {
    var el = $(map[k]);
    if (el) el.className = (k === m) ? 'tbtn act' : 'tbtn';
  });
  renderCusts();
}

function updCustDD() {
  var h = D.customers.map(function(c) {
    var pt = pTxt(c.paddyQty, c.paddyUnit);
    return '<option value="' + c.id + '">' + c.name + (c.village !== '-' ? ' (' + c.village + ')' : '') + (pt ? ' — ' + pt : '') + '</option>';
  }).join("");
  $('sCust').innerHTML = h;
  $('sBkCust').innerHTML = h;
  if ($('mcCust')) {
    var prevM = $('mcCust').value;
    $('mcCust').innerHTML = D.customers.map(function(c) {
      return '<option value="' + c.id + '">' + c.name + (c.village !== '-' ? ' (' + c.village + ')' : '') + '</option>';
    }).join("");
    if (prevM && D.customers.some(function(c) { return c.id === prevM; })) $('mcCust').value = prevM;
  }
}

function editC(id) {
  var c = D.customers.find(function(x) { return x.id === id; }); if (!c) return;
  edCId = id; $('cEBan').style.display = 'flex'; $('cTitle').innerText = '✏️ ग्राहक एडिट'; $('bSaveC').innerText = '💾 सेव करें';
  $('cN').value = c.name; $('cP').value = c.phone !== '-' ? c.phone : ''; $('cV').value = c.village !== '-' ? c.village : '';
  $('cQ').value = c.paddyQty || ''; $('cU').value = c.paddyUnit || 'कुंतल';
  if ($('cGps')) $('cGps').value = c.gps || '';
  $('cD').value = c.currentBalance || 0; $('cProm').value = c.promiseDate || '';
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function cancelEditC() {
  edCId = null; $('cEBan').style.display = 'none';
  $('cTitle').innerText = '➕ नया ग्राहक जोड़ें'; $('bSaveC').innerText = 'ग्राहक सेव करें';
  ['cN', 'cP', 'cV', 'cQ', 'cGps', 'cD', 'cProm'].forEach(function(k) { if ($(k)) $(k).value = ""; });
}

function delC(id) {
  if (id === "CUST-CASH") { toast("नकद ग्राहक नहीं हट सकता"); return; }
  var c = D.customers.find(function(x) { return x.id === id; }); if (!c) return;
  confirmBox('"' + c.name + '" को हटाएँ?', function() {
    D.customers = D.customers.filter(function(x) { return x.id !== id; });
    saveLoc(); updCustDD(); updVilFil(); renderCusts(); refDash();
    if (navigator.onLine) syncCloud(true);
  });
}

function saveCustomer() {
  var n = $('cN').value.trim(), ph = $('cP').value.trim() || "-", v = $('cV').value.trim() || "-";
  var q = $('cQ').value.trim(), u = $('cU').value, d = +$('cD').value || 0, pr = $('cProm').value || "";
  var gps = $('cGps') ? $('cGps').value.trim() : "";
  if (!n) { alertBox("ग्राहक का नाम भरें।", "⚠️"); return; }

  if (edCId) {
    var c = D.customers.find(function(x) { return x.id === edCId; });
    if (c) {
      c.name = n; c.phone = ph; c.village = v; c.paddyQty = q; c.paddyUnit = u;
      c.gps = gps; c.currentBalance = d; c.promiseDate = d > 0 ? pr : "";
      if (d > 0 && !c.dueSinceISO) c.dueSinceISO = offISO(0);
      if (d <= 0) c.dueSinceISO = "";
    }
    D.bookings.forEach(function(b) {
      if (b.custId === edCId) {
        b.custName = n; b.custPhone = ph; b.custVillage = v;
        if (q) { b.paddyQty = q; b.paddyUnit = u; }
        if (gps) b.gps = gps;
      }
    });
    cancelEditC(); toast("✅ ग्राहक अपडेट!");
  } else {
    D.customers.push({
      id: "CUST-" + Date.now(), name: n, phone: ph, village: v, paddyQty: q, paddyUnit: u,
      gps: gps, currentBalance: d, promiseDate: d > 0 ? pr : "", dueSinceISO: d > 0 ? offISO(0) : ""
    });
    cancelEditC(); toast("✅ नया ग्राहक जुड़ा!");
  }
  saveLoc(); updCustDD(); updVilFil(); renderCusts(); renderBookings(); refDash();
  if (navigator.onLine) syncCloud(true);
}

function openPromModal(id) {
  var c = D.customers.find(function(x) { return x.id === id; }); if (!c) return;
  promCId = id;
  $('promSub').innerText = c.name + " — बकाया: ₹" + c.currentBalance;
  $('promDt').value = c.promiseDate || offISO(1);
  show('promModal');
}

function savePromDate() {
  var c = D.customers.find(function(x) { return x.id === promCId; }); if (!c) return;
  c.promiseDate = $('promDt').value || "";
  saveLoc(); hide('promModal'); renderCusts(); refDash();
  toast(c.promiseDate ? "🔔 वादा तारीख सेव हो गई!" : "वादा तारीख हटा दी गई");
  if (navigator.onLine) syncCloud(true);
}

function openCPay(id) {
  var c = D.customers.find(function(x) { return x.id === id; }); if (!c) return;
  cpCId = id;
  $('cpSub').innerText = c.name + " — बकाया: ₹" + c.currentBalance;
  $('cpDt').value = offISO(0);
  $('cpCs').value = +c.currentBalance > 0 ? c.currentBalance : "";
  $('cpUp').value = ""; $('cpNt').value = "";
  show('cpModal');
}

function cfmCPay() {
  if (!cpCId) return;
  var c = D.customers.find(function(x) { return x.id === cpCId; });
  var iso = $('cpDt').value || offISO(0), pc = +$('cpCs').value || 0, pu = +$('cpUp').value || 0, amt = rnd(pc + pu), nt = $('cpNt').value.trim();
  if (!c || amt <= 0) { alertBox("नकद या UPI में राशि भरें।", "⚠️"); return; }

  cpCId = null;
  hide('cpModal');

  var md = (pc > 0 && pu > 0) ? "नकद+UPI" : (pu > 0 ? "UPI" : "नकद");
  var ob = +c.currentBalance || 0, nb = rnd(ob - amt), ds = dispISO(iso).s;
  c.currentBalance = nb;
  if (nb <= 0) { c.promiseDate = ""; c.dueSinceISO = ""; }

  D.customerPayments.unshift({ id: "CP-" + Date.now(), dateISO: iso, dateDisplay: ds, timestamp: Date.now(), custId: c.id, custName: c.name, paidCash: pc, paidUpi: pu, amount: amt, mode: md, note: nt });
  saveLoc(); renderCusts(); refDash();
  if (navigator.onLine) syncCloud(true);

  $('bmH').innerText = "बकाया जमा रसीद तैयार!";
  $('bmS').innerText = D.settings.shopName;
  $('bmTxt').innerHTML = "<strong>👤 ग्राहक:</strong> " + c.name + "<br><strong>📅 तारीख:</strong> " + ds +
    "<br><strong>पुराना बकाया:</strong> ₹" + ob + "<br><strong>जमा:</strong> <strong style='color:#16a34a'>₹" + amt + " (" + md + ")</strong>" +
    "<br><strong>नया बकाया:</strong> <strong style='color:" + (nb > 0 ? "#dc2626" : "#16a34a") + "'>₹" + nb + "</strong>";

  var wm = "🌾 *" + D.settings.shopName + "* 🌾\n💰 *बकाया रसीद*\n👤 " + c.name + "\n📅 " + ds +
    "\nपुराना बकाया: ₹" + ob + "\n✅ *जमा: ₹" + amt + " (" + md + ")*\n📌 *शेष बकाया: ₹" + nb + "*\nधन्यवाद! 🙏";
  var ph = (c.phone || "").replace(/\D/g, "");
  $('bmWa').href = (ph.length >= 10 ? "https://api.whatsapp.com/send?phone=91" + ph + "&text=" : "https://api.whatsapp.com/send?text=") + encodeURIComponent(wm);
  if (ph.length >= 10) { $('bmCl').href = "tel:" + ph; $('bmCl').style.display = "flex"; } else $('bmCl').style.display = "none";
  show('billModal');
}

function delCPayEntry(cpId, cId) {
  if (role !== 'owner') { alertBox("आप एडमिन नहीं हैं।", "🔒"); return; }
  var idx = D.customerPayments.findIndex(function(x) { return x.id === cpId; });
  if (idx === -1) return;
  var p = D.customerPayments[idx];

  confirmBox('"' + p.custName + '" की ' + (p.dateDisplay || p.dateISO) + ' वाली ₹' + p.amount + ' जमा एंट्री हटाएँ? (बकाया वापस जुड़ जाएगा)', function() {
    D.customerPayments.splice(idx, 1);
    var c = D.customers.find(function(x) { return x.id === cId; });
    if (c) c.currentBalance = rnd((+c.currentBalance || 0) + (+p.amount || 0));
    saveLoc(); renderCusts(); refDash();
    openCPB(cId);
    toast("🗑️ जमा एंट्री हट गई व बकाया अपडेट हो गया!");
    if (navigator.onLine) syncCloud(true);
  });
}

// ग्राहक पासबुक से किसी भी एंट्री (कुटाई / कृषि मशीन / बकाया जमा) को हटाना
function delCPBItem(kind, itemId, cId) {
  if (role !== 'owner') { alertBox("आप एडमिन नहीं हैं।", "🔒"); return; }
  if (kind === 'cp') { delCPayEntry(itemId, cId); return; }

  if (kind === 'tx') {
    var tIdx = D.transactions.findIndex(function(x) { return x.id === itemId; });
    if (tIdx === -1) return;
    var tx = D.transactions[tIdx];
    confirmBox('"' + tx.custName + '" की ' + tx.date + ' वाली ₹' + tx.charge + ' की कुटाई एंट्री हटाएँ? (ग्राहक बकाया व टीम पासबुक भी अपने आप सही हो जाएगी)', function() {
      if (typeof revTx === 'function') revTx(tx);
      else {
        var c = D.customers.find(function(x) { return x.id === cId; });
        if (c) c.currentBalance = rnd((+c.currentBalance || 0) - ((+tx.charge || 0) - (+tx.paid || 0)));
      }
      D.transactions.splice(tIdx, 1);
      saveLoc(); renderWList(); renderCusts(); refDash();
      openCPB(cId);
      toast("🗑️ कुटाई एंट्री हट गई व खाते अपडेट हो गए!");
      if (navigator.onLine) syncCloud(true);
    });
    return;
  }

  if (kind === 'mc') {
    var mIdx = (D.machineWorks || []).findIndex(function(x) { return x.id === itemId; });
    if (mIdx === -1) return;
    var mc = D.machineWorks[mIdx];
    confirmBox('"' + mc.custName + '" की ' + mc.date + ' वाली ₹' + mc.charge + ' की कृषि मशीन एंट्री हटाएँ? (ग्राहक बकाया भी अपने आप सही हो जाएगा)', function() {
      if (typeof mcRevWork === 'function') mcRevWork(mc);
      else {
        var c = D.customers.find(function(x) { return x.id === cId; });
        if (c) c.currentBalance = rnd((+c.currentBalance || 0) - ((+mc.charge || 0) - (+mc.paid || 0)));
        D.workerLedger = D.workerLedger.filter(function(l) { return !(l.mcId && l.mcId === mc.id); });
        normW();
      }
      D.machineWorks.splice(mIdx, 1);
      saveLoc(); renderWList(); renderCusts();
      if (typeof mcRenderList === 'function') mcRenderList();
      refDash();
      openCPB(cId);
      toast("🗑️ मशीन एंट्री हट गई व खाते अपडेट हो गए!");
      if (navigator.onLine) syncCloud(true);
    });
  }
}

function renderCusts() {
  var q = ($('cSrch').value || "").trim().toLowerCase(), vil = $('fCVil').value || "";
  var minAge = cFil === 'd30' ? 30 : (cFil === 'd60' ? 60 : (cFil === 'd90' ? 90 : 0));

  var enriched = D.customers.map(function(c) {
    return { c: c, age: getCustDueAgeDays(c) };
  }).filter(function(item) {
    var c = item.c;
    if ((cFil === 'due' || minAge > 0) && !(+c.currentBalance > 0)) return false;
    if (minAge > 0 && item.age < minAge) return false;
    if (vil && c.village !== vil) return false;
    if (q && ((c.name + " " + c.village + " " + c.phone).toLowerCase().indexOf(q) === -1)) return false;
    return true;
  });

  if (cFil !== 'all') {
    enriched.sort(function(a, b) {
      return (b.age - a.age) || ((+b.c.currentBalance || 0) - (+a.c.currentBalance || 0));
    });
  }

  var upiId = (D.settings && D.settings.upiId) ? D.settings.upiId.trim() : "";

  $('cList').innerHTML = !enriched.length
    ? '<div style="text-align:center;color:#94a3b8;font-size:12px;padding:10px">इस फ़िल्टर में कोई ग्राहक नहीं मिला</div>'
    : enriched.map(function(item) {
      var c = item.c, age = item.age;
      var ph = (c.phone || "").replace(/\D/g, ""), hp = ph.length >= 10, pt = pTxt(c.paddyQty, c.paddyUnit);
      var promTxt = (c.promiseDate && +c.currentBalance > 0) ? dispISO(c.promiseDate).s : "";
      var gpsBtn = (typeof gpsBtnHtml === 'function') ? gpsBtnHtml(c.gps) : '';
      var ageTag = dueAgeBadgeHtml(age);

      var upiMsg = (+c.currentBalance > 0 && upiId)
        ? ("\n💳 *ऑनलाइन भुगतान (UPI ID):* " + upiId + "\n🔗 upi://pay?pa=" + encodeURIComponent(upiId) + "&pn=" + encodeURIComponent(D.settings.shopName) + "&am=" + c.currentBalance + "&cu=INR")
        : "";
      var ageLine = (age >= 15 && +c.currentBalance > 0) ? (" (" + age + " दिन से बकाया)") : "";
      var waTxt = "🌾 *" + D.settings.shopName + "* 🌾\nनमस्ते " + c.name + " जी,\nआपका कुल बकाया *₹" + c.currentBalance + "*" + ageLine + " है।" + upiMsg + "\nकृपया शीघ्र हिसाब चुकता करें। धन्यवाद! 🙏";
      var wa = hp ? "https://api.whatsapp.com/send?phone=91" + ph + "&text=" + encodeURIComponent(waTxt) : "#";

      return '<div class="txi" style="flex-direction:column;align-items:stretch;gap:6px"><div class="fl" style="align-items:flex-start">' +
        '<div><strong>' + c.name + '</strong>' + (c.village !== '-' ? ' <span style="font-size:10px;background:#e2e8f0;padding:1px 5px;border-radius:4px">' + c.village + '</span>' : '') +
        '<br><span style="font-size:10.5px;color:#64748b">📱 ' + c.phone + '</span>' +
        (pt ? '<br><span class="pbdg">🌾 ' + pt + '</span>' : '') +
        (promTxt ? ' <span class="prom-bdg">🔔 वादा: ' + promTxt + '</span>' : '') +
        (ageTag ? '<br>' + ageTag : '') + '</div>' +
        '<div style="text-align:right;font-weight:900;font-size:14px;color:' + (c.currentBalance > 0 ? '#dc2626' : '#16a34a') + '">₹' + c.currentBalance + '</div></div>' +
        '<div class="fl"><div style="display:flex;gap:4px">' +
        '<button type="button" class="bsm" style="background:#0f172a" onclick="openCPB(\'' + c.id + '\')">📋 पासबुक</button>' +
        '<button type="button" class="bsm" style="background:#16a34a" onclick="openCPay(\'' + c.id + '\')">₹ जमा</button></div>' +
        '<div style="display:flex;gap:4px">' +
        gpsBtn +
        (+c.currentBalance > 0 ? '<button type="button" class="ib ip" onclick="openPromModal(\'' + c.id + '\')" title="वादा तारीख">🔔</button>' : '') +
        '<button type="button" class="ib ie" onclick="editC(\'' + c.id + '\')">✏️</button>' +
        (c.id !== 'CUST-CASH' ? '<button type="button" class="ib id" onclick="delC(\'' + c.id + '\')">🗑️</button>' : '') +
        (hp ? '<a href="tel:' + ph + '" class="ib ic">📞</a><a href="' + wa + '" target="_blank" class="ib iw" title="UPI सहित WhatsApp रिमाइंडर">💬</a>' : '') +
        '</div></div></div>';
    }).join("");
}

// --- प्रिंटेबल पासबुक (टीम व एकीकृत ग्राहक पासबुक) और बकाया वसूली शीट ---
function openWPB(id) {
  var w = D.workers.find(function(x) { return x.id === id; }); if (!w) return;
  var isOwn = role === 'owner';
  $('pbHdr').style.display = 'block'; $('pbGrid').style.display = 'grid';
  $('pbShop').innerText = D.settings.shopName; $('pbSub').innerText = "टीम / ड्राइवर डेट-वाइस पासबुक";
  $('pbDt').innerText = "दिनांक: " + dispISO(offISO(0)).s;
  $('pbNm').innerText = w.name; $('pbPh').innerText = "📱 " + w.phone; $('pbSign').innerText = "हस्ताक्षर (टीम)";
  $('pbInf').innerText = w.payType === 'both'
    ? "ड्राइवर+टीम (फिक्स ₹" + w.fixedRate + "/" + w.fixedPeriod + " + ₹" + w.rate + "/Qtl)"
    : (w.payType === 'fixed' ? "फिक्स ड्राइवर (₹" + w.fixedRate + "/" + w.fixedPeriod + ")" : "प्रति क्विंटल (₹" + w.rate + "/Qtl)");
  $('pbL1').innerText = "कुल बनी (+)"; $('pbL2').innerText = "भुगतान (-)";
  $('pbTh').innerHTML = '<th>तारीख</th><th>विवरण</th><th style="text-align:right">बनी (+)</th><th style="text-align:right">दिया (-)</th><th style="text-align:right">शेष</th>' + (isOwn ? '<th class="nopr" style="text-align:center">हटाएँ</th>' : '');

  var es = D.workerLedger.filter(function(l) { return l.workerId === id; }).sort(function(a, b) { return (a.dateISO || "").localeCompare(b.dateISO || ""); });
  var rb = 0, s1 = 0, s2 = 0, sq = 0;
  $('pbTb').innerHTML = !es.length
    ? '<tr><td colspan="' + (isOwn ? 6 : 5) + '" style="text-align:center;padding:10px">कोई एंट्री नहीं</td></tr>'
    : es.map(function(e, i) {
      if (!e.id) e.id = "WL-FIX-" + Date.now() + "-" + i;
      var cr = +e.credit || 0, dr = +e.debit || 0; s1 += cr; s2 += dr; sq += +e.quintal || 0; rb = rnd(rb + cr - dr);
      var tp = e.type === 'payment' ? '💸 भुगतान' : (e.type === 'fixed' ? '🚜 फिक्स/हाजिरी' : '🌾 कुटाई');
      var delTd = isOwn
        ? '<td class="nopr" style="text-align:center">' +
            '<button type="button" class="ib id" style="width:23px;height:23px;font-size:11px" onclick="delWLEntry(\'' + e.id + '\',\'' + id + '\')" title="एंट्री हटाएँ">🗑️</button>' +
          '</td>'
        : '';
      return '<tr><td style="white-space:nowrap;font-weight:700">' + (e.dateDisplay || e.dateISO) + '</td><td><strong>' + tp + '</strong>' +
        (e.quintal > 0 ? ' (' + (+e.quintal).toFixed(2) + ' Qtl @ ₹' + e.rate + ')' : '') +
        (e.note ? '<br><span style="font-size:9.5px;color:#64748b">' + e.note + '</span>' : '') + '</td>' +
        '<td style="text-align:right;color:#1e40af;font-weight:800">' + (cr > 0 ? '+₹' + cr : '-') + '</td>' +
        '<td style="text-align:right;color:#15803d;font-weight:800">' + (dr > 0 ? '-₹' + dr : '-') + '</td>' +
        '<td style="text-align:right;font-weight:900;color:' + (rb > 0 ? '#dc2626' : '#16a34a') + '">₹' + rb + '</td>' + delTd + '</tr>';
    }).join("");

  $('pbS1').innerText = "₹" + rnd(s1); $('pbS2').innerText = "₹" + rnd(s2); $('pbSB').innerText = "₹" + rnd(s1 - s2);
  var pc = (w.phone || "").replace(/\D/g, "");
  var wt = "📒 *" + D.settings.shopName + " — टीम पासबुक*\n👷 " + w.name + "\n🌾 काम: " + sq.toFixed(2) + " Qtl\n💰 बनी: ₹" + rnd(s1) + "\n✅ भुगतान: ₹" + rnd(s2) + "\n📌 *बाकी: ₹" + rnd(s1 - s2) + "*";
  $('pbWa').href = (pc.length >= 10 ? "https://api.whatsapp.com/send?phone=91" + pc + "&text=" : "https://api.whatsapp.com/send?text=") + encodeURIComponent(wt);
  show('pbModal');
}

function openCPB(id) {
  var c = D.customers.find(function(x) { return x.id === id; }); if (!c) return;
  var isOwn = role === 'owner';
  $('pbHdr').style.display = 'block'; $('pbGrid').style.display = 'grid';
  $('pbShop').innerText = D.settings.shopName; $('pbSub').innerText = "ग्राहक डेट-वाइस खाता पासबुक (कुटाई + कृषि मशीन)";
  $('pbDt').innerText = "दिनांक: " + dispISO(offISO(0)).s;
  $('pbNm').innerText = c.name + (c.village !== '-' ? ' (' + c.village + ')' : '');
  $('pbPh').innerText = "📱 " + c.phone; $('pbSign').innerText = "हस्ताक्षर (ग्राहक)";
  $('pbInf').innerText = "वर्तमान बकाया: ₹" + c.currentBalance + (pTxt(c.paddyQty, c.paddyUnit) ? " | 🌾 " + pTxt(c.paddyQty, c.paddyUnit) : "");
  $('pbL1').innerText = "कुल शुल्क (+)"; $('pbL2').innerText = "कुल जमा (-)";
  $('pbTh').innerHTML = '<th>तारीख</th><th>विवरण</th><th style="text-align:right">शुल्क (+)</th><th style="text-align:right">जमा (-)</th><th style="text-align:right">शेष</th>' + (isOwn ? '<th class="nopr" style="text-align:center">हटाएँ</th>' : '');

  var rs = [];
  D.transactions.forEach(function(t) {
    if (t.custId === id || (!t.custId && t.custName === c.name)) {
      var discTag = (+t.discount > 0) ? (" [छूट ₹" + t.discount + "]") : "";
      rs.push({
        iso: recISO(t), d: t.date, kind: "tx", itemId: t.id,
        ds: "<strong>🌾 कुटाई</strong> (" + t.teena + " टीना / " + (+t.quintal).toFixed(2) + " Qtl @ ₹" + t.rate + ")" + discTag + (t.note ? "<br><span style='font-size:9.5px;color:#64748b'>" + t.note + "</span>" : ""),
        ch: +t.charge || 0, pd: +t.paid || 0, ts: t.timestamp || 0
      });
    }
  });
  (D.machineWorks || []).forEach(function(m) {
    if (m.custId === id || (!m.custId && m.custName === c.name)) {
      var dTag = (+m.discount > 0) ? (" [छूट ₹" + m.discount + "]") : "";
      rs.push({
        iso: recISO(m), d: m.date, kind: "mc", itemId: m.id,
        ds: "<strong>🚜 " + m.summary + "</strong>" + dTag + (m.note ? "<br><span style='font-size:9.5px;color:#64748b'>" + m.note + "</span>" : ""),
        ch: +m.charge || 0, pd: +m.paid || 0, ts: m.timestamp || 0
      });
    }
  });
  D.customerPayments.forEach(function(p) {
    if (p.custId === id) {
      rs.push({
        iso: p.dateISO, d: p.dateDisplay, kind: "cp", itemId: p.id,
        ds: "<strong>💰 बकाया जमा</strong> (" + p.mode + ")" + (p.note ? "<br><span style='font-size:9.5px;color:#64748b'>" + p.note + "</span>" : ""),
        ch: 0, pd: +p.amount || 0, ts: p.timestamp || 0
      });
    }
  });
  rs.sort(function(a, b) { return a.iso.localeCompare(b.iso) || (a.ts - b.ts); });

  var rb = 0, sc = 0, sp = 0;
  $('pbTb').innerHTML = !rs.length
    ? '<tr><td colspan="' + (isOwn ? 6 : 5) + '" style="text-align:center;padding:10px">कोई लेनदेन नहीं</td></tr>'
    : rs.map(function(r) {
      sc += r.ch; sp += r.pd; rb = rnd(rb + r.ch - r.pd);
      var delTd = isOwn
        ? '<td class="nopr" style="text-align:center">' +
            (r.itemId ? '<button type="button" class="ib id" style="width:23px;height:23px;font-size:11px" onclick="delCPBItem(\'' + r.kind + '\',\'' + r.itemId + '\',\'' + id + '\')" title="एंट्री हटाएँ">🗑️</button>' : '<span style="color:#cbd5e1">-</span>') +
          '</td>'
        : '';
      return '<tr><td style="white-space:nowrap;font-weight:700">' + r.d + '</td><td>' + r.ds + '</td>' +
        '<td style="text-align:right;color:#1e40af;font-weight:800">' + (r.ch > 0 ? '+₹' + r.ch : '-') + '</td>' +
        '<td style="text-align:right;color:#15803d;font-weight:800">' + (r.pd > 0 ? '-₹' + r.pd : '-') + '</td>' +
        '<td style="text-align:right;font-weight:900;color:' + (rb > 0 ? '#dc2626' : '#16a34a') + '">₹' + rb + '</td>' + delTd + '</tr>';
    }).join("");

  $('pbS1').innerText = "₹" + rnd(sc); $('pbS2').innerText = "₹" + rnd(sp); $('pbSB').innerText = "₹" + c.currentBalance;
  var pc = (c.phone || "").replace(/\D/g, "");
  var wt = "📒 *" + D.settings.shopName + " — ग्राहक पासबुक*\n👤 " + c.name + "\n💰 कुल शुल्क: ₹" + rnd(sc) + "\n✅ कुल जमा: ₹" + rnd(sp) + "\n📌 *वर्तमान बकाया: ₹" + c.currentBalance + "*";
  $('pbWa').href = (pc.length >= 10 ? "https://api.whatsapp.com/send?phone=91" + pc + "&text=" : "https://api.whatsapp.com/send?text=") + encodeURIComponent(wt);
  show('pbModal');
}

function openDuesSheet() {
  var vil = $('fCVil').value || "";
  var dc = D.customers.filter(function(c) { return (+c.currentBalance > 0) && (!vil || c.village === vil); })
    .sort(function(a, b) { return (a.village || "").localeCompare(b.village || "") || (b.currentBalance - a.currentBalance); });

  $('pbHdr').style.display = 'none'; $('pbGrid').style.display = 'none';
  $('pbShop').innerText = D.settings.shopName;
  $('pbSub').innerText = "बकाया वसूली सूची" + (vil ? " — " + vil : " (सभी गाँव)");
  $('pbDt').innerText = "दिनांक: " + dispISO(offISO(0)).s;
  $('pbSign').innerText = "वसूलीकर्ता हस्ताक्षर";
  $('pbTh').innerHTML = '<th>क्र.</th><th>ग्राहक / गाँव</th><th>मोबाइल</th><th style="text-align:right">बकाया (₹)</th><th>उम्र / वादा</th>';

  var tot = 0;
  $('pbTb').innerHTML = !dc.length
    ? '<tr><td colspan="5" style="text-align:center;padding:10px">कोई बकाया नहीं</td></tr>'
    : dc.map(function(c, i) {
      tot += +c.currentBalance;
      var age = getCustDueAgeDays(c);
      var pr = c.promiseDate ? dispISO(c.promiseDate).s : "";
      var info = (age >= 15 ? (age + " दिन") : "") + (pr ? ((age >= 15 ? "<br>" : "") + "🔔 " + pr) : "");
      return '<tr><td>' + (i + 1) + '</td><td><strong>' + c.name + '</strong><br><span style="font-size:9.5px;color:#64748b">' + c.village + '</span></td>' +
        '<td style="white-space:nowrap">' + c.phone + '</td><td style="text-align:right;font-weight:900;color:#dc2626">₹' + c.currentBalance + '</td>' +
        '<td style="font-size:9.5px;color:#c2410c">' + info + '</td></tr>';
    }).join("") + '<tr style="background:#fef2f2;font-weight:900"><td colspan="3" style="text-align:right">कुल बकाया:</td><td style="text-align:right;color:#dc2626">₹' + rnd(tot) + '</td><td></td></tr>';

  var wl = ["📋 *" + D.settings.shopName + " — बकाया सूची*" + (vil ? " (" + vil + ")" : "")];
  dc.forEach(function(c, i) {
    var age = getCustDueAgeDays(c);
    wl.push((i + 1) + ". " + c.name + " (" + c.village + ") — *₹" + c.currentBalance + "*" + (age >= 30 ? " [" + age + " दिन]" : ""));
  });
  wl.push("------------\n*कुल बकाया: ₹" + rnd(tot) + "*");
  $('pbWa').href = "https://api.whatsapp.com/send?text=" + encodeURIComponent(wl.join("\n"));
  show('pbModal');
}
