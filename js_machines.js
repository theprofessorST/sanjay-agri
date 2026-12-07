/* =========================================================
 * js_machines.js — रोटावेटर, ज़ीरो टिलेज, डिस्क प्लाऊ/हैरो, लेज़र लेवलर व बुकिंग लिंकिंग
 * ========================================================= */

var DEF_MACHINES = [
  { name: "रोटावेटर", unit: "बीघा", rate: 400 },
  { name: "ज़ीरो टिलेज (बुवाई)", unit: "बीघा", rate: 450 },
  { name: "डिस्क प्लाऊ", unit: "बीघा", rate: 500 },
  { name: "डिस्क हैरो", unit: "बीघा", rate: 350 },
  { name: "लेज़र लैंड लेवलर", unit: "घंटा", rate: 1000 },
  { name: "कल्टीवेटर (जुताई)", unit: "बीघा", rate: 300 },
  { name: "रबी फसल कटाई (रीपर/थ्रेशर)", unit: "बीघा", rate: 600 },
  { name: "ट्रॉली / ढुलाई", unit: "फेरा", rate: 300 },
  { name: "अन्य मशीन", unit: "बीघा", rate: 400 }
];

var MC_UNITS = ["बीघा", "कट्ठा", "एकड़", "घंटा", "फेरा"];
var mcTrId = 1, mcCMode = 'select', mcEdId = null, mcCalcNet = 0;
var mcRows = [];

function ensureMachineData() {
  if (!Array.isArray(D.machineWorks)) D.machineWorks = [];
  if (!Array.isArray(D.settings.machineRates) || !D.settings.machineRates.length) {
    D.settings.machineRates = DEF_MACHINES.map(function(m) { return Object.assign({}, m); });
  }
}

function mcInitUI() {
  ensureMachineData();
  if (!$('mcDt').value) $('mcDt').value = offISO(0);

  var s = D.settings;
  $('mcLTr1').innerText = s.t1Model + " (" + s.t1Veh + ")";
  $('mcLTr2').innerText = s.t2Model + " (" + s.t2Veh + ")";

  var drvSel = $('mcDrv'), prevDrv = drvSel.value;
  drvSel.innerHTML = '<option value="">-- ड्राइवर चुनें --</option>' + D.workers.map(function(w) {
    return '<option value="' + w.id + '">' + w.name + '</option>';
  }).join("");
  if (prevDrv && D.workers.some(function(w) { return w.id === prevDrv; })) drvSel.value = prevDrv;
  else if (D.workers[0]) drvSel.value = D.workers[0].id;

  var cSel = $('mcCust'), prevC = cSel.value;
  cSel.innerHTML = D.customers.map(function(c) {
    return '<option value="' + c.id + '">' + c.name + (c.village !== '-' ? ' (' + c.village + ')' : '') + '</option>';
  }).join("");
  if (prevC && D.customers.some(function(c) { return c.id === prevC; })) cSel.value = prevC;

  var fSel = $('mcFilType'), prevF = fSel.value;
  fSel.innerHTML = '<option value="">सभी मशीनें</option>' + D.settings.machineRates.map(function(m) {
    return '<option value="' + m.name + '">' + m.name + '</option>';
  }).join("");
  if (prevF) fSel.value = prevF;

  var st = role === 'staff';
  $('btnMcRates').style.display = st ? 'none' : 'inline-block';
  if ($('mcDrvWrap')) $('mcDrvWrap').style.display = st ? 'none' : '';
  if ($('mcDrvWageBox')) $('mcDrvWageBox').style.display = st ? 'none' : '';
  if ($('mcHistoryCard')) $('mcHistoryCard').style.display = st ? 'none' : 'block';
  if ($('mcBkClrBtn')) $('mcBkClrBtn').innerText = st ? '← बुकिंग लिस्ट' : 'हटाएँ';

  if (st) {
    $('mcRateCardBox').style.display = 'none';
    $('mcDisc').readOnly = true; $('mcDisc').classList.add('lock'); $('mcDisc').value = '';
    $('mcDrvWage').readOnly = true; $('mcDrvWage').classList.add('lock'); $('mcDrvWage').value = '';
  } else {
    $('mcDisc').readOnly = false; $('mcDisc').classList.remove('lock');
    $('mcDrvWage').readOnly = false; $('mcDrvWage').classList.remove('lock');
  }

  if (!mcRows.length) mcAddRow();
  else mcRenderRows();
  mcOnCustChg();
  mcRenderList();
}

function startMcFromBooking(b) {
  ensureMachineData();
  mcCancelEdit();
  mcActBkId = b.id;

  mcSelTr(+b.tractorId || 1);
  $('mcDt').value = b.dateISO || offISO(0);
  mcSetCMode('select');

  $('mcCust').innerHTML = D.customers.map(function(c) {
    return '<option value="' + c.id + '">' + c.name + (c.village !== '-' ? ' (' + c.village + ')' : '') + '</option>';
  }).join("");
  $('mcCust').value = b.custId;

  var wt = b.workType || "रोटावेटर";
  var def = D.settings.machineRates.find(function(m) { return m.name === wt; }) || D.settings.machineRates[0] || DEF_MACHINES[0];
  mcRows = [{
    machine: def.name,
    unit: def.unit,
    qty: "",
    passes: 1,
    startTime: "",
    endTime: "",
    durationTxt: "",
    rate: def.rate
  }];

  $('mcNt').value = b.note || "";
  $('mcBkATxt').innerHTML = "📅 <strong>#" + (b.order || 1) + " | " + b.dateDisplay + "</strong> — " + b.custName + " (" + wt + (b.workEst ? " • " + b.workEst : "") + ")";
  $('mcBkABan').style.display = "flex";

  switchTab('machines');
  mcRenderRows();
  mcOnCustChg();
  mcRecalc();
}

function mcClearActBk(goBack) {
  mcActBkId = null;
  if ($('mcBkABan')) $('mcBkABan').style.display = "none";
  if (goBack && role === 'staff') switchTab('booking');
}

function mcSelTr(i) {
  mcTrId = i;
  $('mcTr1').className = i === 1 ? 'trbtn act' : 'trbtn';
  $('mcTr2').className = i === 2 ? 'trbtn act' : 'trbtn';
}

function mcSetCMode(m) {
  mcCMode = m;
  $('mcCMode1').className = m === 'select' ? 'tbtn act' : 'tbtn';
  $('mcCMode2').className = m === 'new' ? 'tbtn act' : 'tbtn';
  $('mcBxCOld').style.display = m === 'select' ? 'block' : 'none';
  $('mcBxCNew').style.display = m === 'new' ? 'block' : 'none';
  if (m === 'new') $('mcOldDue').innerText = "₹0 (नया)";
  else mcOnCustChg();
  mcRecalc();
}

function mcEffectiveOldDue(cust) {
  if (!cust) return 0;
  var bal = +cust.currentBalance || 0;
  if (mcEdId) {
    var oldW = D.machineWorks.find(function(x) { return x.id === mcEdId; });
    if (oldW && (oldW.custId === cust.id || oldW.custName === cust.name)) {
      bal = rnd(bal - ((+oldW.charge || 0) - (+oldW.paid || 0)));
    }
  }
  return bal;
}

function mcOnCustChg() {
  if (mcCMode === 'new') return;
  var c = D.customers.find(function(x) { return x.id === $('mcCust').value; });
  $('mcOldDue').innerText = c ? "₹" + mcEffectiveOldDue(c) : "₹0";
  mcRecalc();
}

function mcToggleRates() {
  if (role === 'staff') { alertBox("केवल मालिक डिफ़ॉल्ट दरें बदल सकते हैं।", "🔒"); return; }
  var bx = $('mcRateCardBox');
  if (bx.style.display === 'none') {
    ensureMachineData();
    $('mcRateCardList').innerHTML = D.settings.machineRates.map(function(m, idx) {
      return '<div class="qrow" style="margin-bottom:6px;align-items:center">' +
        '<div style="font-size:11.5px;font-weight:800;color:#1e293b">' + m.name +
        ' <span style="font-size:9.5px;color:#64748b">(/' + m.unit + ')</span></div>' +
        '<input type="number" id="mcDefRt_' + idx + '" class="inp" value="' + (m.rate || 0) + '" style="padding:6px 8px;font-size:12.5px"></div>';
    }).join("");
    bx.style.display = 'block';
  } else {
    bx.style.display = 'none';
  }
}

function mcSaveRateCard() {
  D.settings.machineRates.forEach(function(m, idx) {
    var el = $('mcDefRt_' + idx);
    if (el) m.rate = +el.value || 0;
  });
  saveLoc();
  $('mcRateCardBox').style.display = 'none';
  toast("✅ मशीन डिफ़ॉल्ट दरें सेव हो गईं!");
  if (navigator.onLine) syncCloud(true);
}

function mcAddRow(preset) {
  ensureMachineData();
  var def = D.settings.machineRates[0] || DEF_MACHINES[0];
  mcRows.push(preset || {
    machine: def.name,
    unit: def.unit,
    qty: "",
    passes: 1,
    startTime: "",
    endTime: "",
    durationTxt: "",
    rate: def.rate
  });
  mcRenderRows();
  mcRecalc();
}

function mcRemRow(idx) {
  if (mcRows.length <= 1) { toast("कम से कम 1 मशीन ज़रूरी है"); return; }
  mcRows.splice(idx, 1);
  mcRenderRows();
  mcRecalc();
}

function mcOnMachChg(idx, val) {
  var r = mcRows[idx]; if (!r) return;
  r.machine = val;
  var found = D.settings.machineRates.find(function(m) { return m.name === val; });
  if (found) {
    r.unit = found.unit;
    r.rate = found.rate;
  }
  mcRenderRows();
  mcRecalc();
}

function mcOnUnitChg(idx, val) {
  var r = mcRows[idx]; if (!r) return;
  r.unit = val;
  if (val === 'घंटा') r.passes = 1;
  mcRenderRows();
  mcRecalc();
}

function mcOnTimeChg(idx, field, val) {
  var r = mcRows[idx]; if (!r) return;
  r[field] = val;
  if (r.startTime && r.endTime) {
    var sp = r.startTime.split(":"), ep = r.endTime.split(":");
    var sMin = (+sp[0]) * 60 + (+sp[1]), eMin = (+ep[0]) * 60 + (+ep[1]);
    var diff = eMin - sMin;
    if (diff < 0) diff += 24 * 60;
    var hrs = Math.floor(diff / 60), mins = diff % 60;
    r.qty = (diff / 60).toFixed(2);
    r.durationTxt = hrs + " घं " + mins + " मि";
    var qEl = $('mcQty_' + idx), dEl = $('mcDur_' + idx);
    if (qEl) qEl.value = r.qty;
    if (dEl) dEl.innerText = "⏱️ " + r.durationTxt + " (" + r.qty + " घंटे)";
  }
  mcRecalc();
}

function mcOnValChg(idx, field, val) {
  var r = mcRows[idx]; if (!r) return;
  r[field] = val;
  if (field === 'qty' && r.unit === 'घंटा') r.durationTxt = "";
  mcRecalc();
}

function mcRowAmount(r) {
  var q = parseFloat(r.qty) || 0;
  var p = r.unit === 'घंटा' ? 1 : Math.max(1, parseFloat(r.passes) || 1);
  var rt = parseFloat(r.rate) || 0;
  return rnd(q * p * rt);
}

function mcRenderRows() {
  var lk = role === 'staff';
  $('mcRowsBox').innerHTML = mcRows.map(function(r, idx) {
    var isHr = r.unit === 'घंटा';
    var amt = mcRowAmount(r);
    var mOpts = D.settings.machineRates.map(function(m) {
      return '<option value="' + m.name + '"' + (m.name === r.machine ? ' selected' : '') + '>' + m.name + '</option>';
    }).join("");
    var uOpts = MC_UNITS.map(function(u) {
      return '<option value="' + u + '"' + (u === r.unit ? ' selected' : '') + '>' + u + '</option>';
    }).join("");

    var timeHtml = isHr
      ? '<div class="g2" style="margin-bottom:6px;background:#eef2ff;padding:6px;border-radius:7px;border:1px solid #c7d2fe">' +
          '<div><label class="lbl" style="font-size:10px;color:#3730a3">⏱️ शुरू समय</label><input type="time" class="inp" value="' + (r.startTime || '') + '" onchange="mcOnTimeChg(' + idx + ',\'startTime\',this.value)" style="padding:6px;font-size:12.5px"></div>' +
          '<div><label class="lbl" style="font-size:10px;color:#3730a3">⏱️ बंद समय</label><input type="time" class="inp" value="' + (r.endTime || '') + '" onchange="mcOnTimeChg(' + idx + ',\'endTime\',this.value)" style="padding:6px;font-size:12.5px"></div>' +
          '<div id="mcDur_' + idx + '" style="grid-column:span 2;font-size:10.5px;font-weight:800;color:#4338ca;text-align:center">' +
            (r.durationTxt ? ('⏱️ ' + r.durationTxt + ' (' + r.qty + ' घंटे)') : 'शुरू व बंद समय चुनें या नीचे सीधे घंटे लिखें') +
          '</div></div>'
      : '';

    return '<div style="background:#fff;border:1.5px solid #cbd5e1;border-radius:9px;padding:8px;margin-bottom:7px">' +
      '<div class="fl" style="margin-bottom:6px">' +
        '<span style="font-size:11px;font-weight:900;color:#1e40af">मशीन #' + (idx + 1) + '</span>' +
        '<div style="display:flex;align-items:center;gap:6px">' +
          '<strong id="mcRowAmt_' + idx + '" style="font-size:12px;color:#16a34a">₹' + amt + '</strong>' +
          (mcRows.length > 1 ? '<button type="button" class="bsm" style="background:#fee2e2;color:#dc2626;padding:3px 6px" onclick="mcRemRow(' + idx + ')">✕</button>' : '') +
        '</div>' +
      '</div>' +
      '<div class="qrow" style="margin-bottom:6px">' +
        '<select class="inp" onchange="mcOnMachChg(' + idx + ',this.value)" style="padding:7px;font-size:12.5px">' + mOpts + '</select>' +
        '<select class="inp" onchange="mcOnUnitChg(' + idx + ',this.value)" style="padding:7px;font-size:12.5px">' + uOpts + '</select>' +
      '</div>' +
      timeHtml +
      '<div class="' + (isHr ? 'g2' : 'g3') + '">' +
        '<div><label class="lbl" style="font-size:10px">' + (isHr ? 'कुल घंटे *' : 'मात्रा (' + r.unit + ') *') + '</label>' +
          '<input id="mcQty_' + idx + '" type="number" step="0.01" class="inp" value="' + (r.qty || '') + '" placeholder="' + (isHr ? '2.5' : '2') + '" oninput="mcOnValChg(' + idx + ',\'qty\',this.value)" style="padding:7px;font-size:13px;font-weight:800;color:#2563eb"></div>' +
        (!isHr ? '<div><label class="lbl" style="font-size:10px">चक्कर (बार)</label>' +
          '<input type="number" step="1" min="1" class="inp" value="' + (r.passes || 1) + '" oninput="mcOnValChg(' + idx + ',\'passes\',this.value)" style="padding:7px;font-size:13px;font-weight:800"></div>' : '') +
        '<div><label class="lbl" style="font-size:10px">दर (₹/' + r.unit + ')' + (lk ? ' 🔒' : '') + '</label>' +
          '<input type="number" step="1" class="inp ' + (lk ? 'lock' : '') + '" ' + (lk ? 'readonly ' : '') + 'value="' + (r.rate || 0) + '" onclick="chkOwn(this)" oninput="mcOnValChg(' + idx + ',\'rate\',this.value)" style="padding:7px;font-size:13px;font-weight:800"></div>' +
      '</div>' +
    '</div>';
  }).join("");
}

function mcRecalc() {
  var gross = 0;
  mcRows.forEach(function(r, idx) {
    var a = mcRowAmount(r);
    gross += a;
    var el = $('mcRowAmt_' + idx);
    if (el) el.innerText = "₹" + a;
  });
  gross = rnd(gross);

  var disc = role === 'staff' ? 0 : Math.max(0, +$('mcDisc').value || 0);
  if (disc > gross) disc = gross;
  var net = rnd(gross - disc);
  mcCalcNet = net;

  var pc = +$('mcCash').value || 0, pu = +$('mcUpi').value || 0, pd = rnd(pc + pu);
  $('mcSumCount').innerText = mcRows.length + (mcRows.length > 1 ? " मशीनें (कॉम्बो)" : " मशीन");
  $('mcGross').innerText = "₹" + gross;
  if (disc > 0) { $('mcRowDisc').style.display = 'flex'; $('mcDiscVal').innerText = "-₹" + disc; }
  else $('mcRowDisc').style.display = 'none';
  $('mcNetChg').innerText = "₹" + net;
  $('mcPaidSub').innerText = "आज जमा: ₹" + pd + ((pc > 0 || pu > 0) ? " (नकद ₹" + pc + " + UPI ₹" + pu + ")" : "");

  if (net > 0) {
    $('mcBxQr').style.display = 'block';
    $('mcAutoUpi').innerText = "✓ पूरा शुल्क (₹" + net + ") UPI में भरें";
    $('mcImgQr').src = "https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=" +
      encodeURIComponent("upi://pay?pa=" + encodeURIComponent(D.settings.upiId.trim()) + "&pn=" + encodeURIComponent(D.settings.shopName) + "&am=" + net + "&cu=INR");
  } else {
    $('mcBxQr').style.display = 'none';
  }

  var od = 0;
  if (mcCMode === 'select') {
    var c = D.customers.find(function(x) { return x.id === $('mcCust').value; });
    if (c) od = mcEffectiveOldDue(c);
  }
  var fb = rnd(od + net - pd);
  $('mcFinDue').innerText = "₹" + Math.abs(fb);
  $('mcFinDue').style.color = fb >= 0 ? "#dc2626" : "#16a34a";
  $('mcFinTag').innerText = fb >= 0 ? "बाकी" : "एडवांस";
}

function mcFillUpi() {
  if (mcCalcNet <= 0) return;
  $('mcCash').value = "";
  $('mcUpi').value = mcCalcNet;
  mcRecalc();
}

function mcReverseImpact(w) {
  var c = D.customers.find(function(x) { return x.id === w.custId || x.name === w.custName; });
  if (c) c.currentBalance = rnd((+c.currentBalance || 0) - ((+w.charge || 0) - (+w.paid || 0)));
  D.workerLedger = D.workerLedger.filter(function(l) { return !(l.mcId && l.mcId === w.id); });
  normW();
}

function mcSave() {
  ensureMachineData();
  var validItems = mcRows.filter(function(r) { return (parseFloat(r.qty) || 0) > 0; }).map(function(r) {
    var q = rnd(parseFloat(r.qty) || 0);
    var p = r.unit === 'घंटा' ? 1 : Math.max(1, parseInt(r.passes, 10) || 1);
    var rt = rnd(parseFloat(r.rate) || 0);
    return {
      machine: r.machine, unit: r.unit, qty: q, passes: p,
      startTime: r.startTime || "", endTime: r.endTime || "", durationTxt: r.durationTxt || "",
      rate: rt, amount: rnd(q * p * rt)
    };
  });

  if (!validItems.length) { alertBox("कृपया कम से कम 1 मशीन की मात्रा या घंटे भरें।", "⚠️"); return; }

  var gross = 0; validItems.forEach(function(it) { gross += it.amount; }); gross = rnd(gross);
  var disc = role === 'staff' ? 0 : Math.max(0, +$('mcDisc').value || 0); if (disc > gross) disc = gross;
  var net = rnd(gross - disc);
  var pc = +$('mcCash').value || 0, pu = +$('mcUpi').value || 0, pd = rnd(pc + pu);
  var md = (pc > 0 && pu > 0) ? "नकद+UPI" : (pu > 0 ? "UPI" : (pc > 0 ? "नकद" : "उधार"));
  var drvWage = role === 'staff' ? 0 : Math.max(0, +$('mcDrvWage').value || 0);
  var nt = $('mcNt').value.trim();

  var iso = $('mcDt').value || offISO(0), ds = dispISO(iso).s, ts = Date.now(), recId = "MC-" + ts;

  if (mcEdId) {
    var oi = D.machineWorks.findIndex(function(x) { return x.id === mcEdId; });
    if (oi !== -1) {
      var oldW = D.machineWorks[oi];
      ts = oldW.timestamp || ts; recId = oldW.id;
      mcReverseImpact(oldW);
      D.machineWorks.splice(oi, 1);
    }
  }

  var c = null;
  if (mcCMode === 'new') {
    var nm = $('mcNcN').value.trim();
    if (!nm) { alertBox("नए ग्राहक का नाम लिखें।", "⚠️"); return; }
    c = { id: "CUST-" + Date.now(), name: nm, phone: $('mcNcP').value.trim() || "-", village: $('mcNcV').value.trim() || "-", paddyQty: "", paddyUnit: "कुंतल", currentBalance: 0, promiseDate: "" };
    D.customers.push(c);
  } else {
    c = D.customers.find(function(x) { return x.id === $('mcCust').value; }) || D.customers[0];
  }

  var drv = D.workers.find(function(w) { return w.id === $('mcDrv').value; });
  var summaryTxt = validItems.map(function(it) {
    var qStr = it.unit === 'घंटा' ? (it.durationTxt || (it.qty + " घंटा")) : (it.qty + " " + it.unit + (it.passes > 1 ? (" × " + it.passes + " बार") : ""));
    return it.machine + " (" + qStr + ")";
  }).join(" + ");

  if (drv && drvWage > 0) {
    D.workerLedger.push({
      id: "WL-MC-" + ts, mcId: recId, dateISO: iso, dateDisplay: ds,
      workerId: drv.id, workerName: drv.name, type: "fixed", quintal: 0, rate: drvWage,
      credit: drvWage, debit: 0, note: "🚜 " + summaryTxt + " — " + c.name
    });
    normW();
  }

  var od = +c.currentBalance || 0, fb = rnd(od + net - pd);
  c.currentBalance = fb;
  if (fb <= 0) c.promiseDate = "";

  if (mcActBkId) {
    var bk = D.bookings.find(function(x) { return x.id === mcActBkId; });
    if (bk) bk.status = "DONE";
    mcClearActBk(false);
  }

  var tNm = mcTrId === 1 ? (D.settings.t1Model + " (" + D.settings.t1Veh + ")") : (D.settings.t2Model + " (" + D.settings.t2Veh + ")");
  var rec = {
    id: recId, dateISO: iso, date: ds, timestamp: ts,
    tractorId: mcTrId, tractorName: tNm,
    driverId: drv ? drv.id : "", driverName: drv ? drv.name : "-", driverWage: drvWage,
    custId: c.id, custName: c.name, custPhone: c.phone,
    items: validItems, summary: summaryTxt,
    grossCharge: gross, discount: disc, charge: net,
    oldDue: od, paidCash: pc, paidUpi: pu, paid: pd, finalBal: fb, mode: md, note: nt
  };

  D.machineWorks.unshift(rec);
  D.machineWorks.sort(function(a, b) { return (b.timestamp || 0) - (a.timestamp || 0); });
  saveLoc();

  ['mcNcN', 'mcNcP', 'mcNcV'].forEach(function(k) { $(k).value = ""; });
  mcCancelEdit();
  mcSetCMode('select');
  updCustDD(); updVilFil(); mcInitUI(); renderBookings(); renderWList(); renderCusts(); refDash();
  mcShowBill(rec);

  if (navigator.onLine) syncCloud(true);
  else toast("💾 ऑफलाइन: कृषि कार्य सेव है");
}

function mcEdit(id) {
  if (role === 'staff') { alertBox("आप एडमिन नहीं हैं।", "🔒"); return; }
  var w = D.machineWorks.find(function(x) { return x.id === id; }); if (!w) return;
  mcEdId = id;
  mcClearActBk(false);
  $('mcEBan').style.display = 'flex';
  $('mcTitle').innerText = '✏️ कृषि मशीन एंट्री एडिट';
  $('mcBtnSave').innerText = '💾 बदलाव सेव करें';

  mcSelTr(+w.tractorId || 1);
  $('mcDt').value = recISO(w);
  $('mcDrv').value = w.driverId || "";
  mcSetCMode('select');
  var c = D.customers.find(function(x) { return x.id === w.custId || x.name === w.custName; });
  if (c) $('mcCust').value = c.id;
  mcOnCustChg();

  mcRows = (w.items || []).map(function(it) { return Object.assign({}, it); });
  if (!mcRows.length) mcAddRow();
  else mcRenderRows();

  $('mcDisc').value = (+w.discount > 0) ? w.discount : "";
  $('mcDrvWage').value = (+w.driverWage > 0) ? w.driverWage : "";
  $('mcCash').value = (+w.paidCash > 0) ? w.paidCash : "";
  $('mcUpi').value = (+w.paidUpi > 0) ? w.paidUpi : "";
  $('mcNt').value = w.note || "";
  mcRecalc();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function mcCancelEdit() {
  mcEdId = null;
  $('mcEBan').style.display = 'none';
  $('mcTitle').innerText = '🚜 कृषि मशीन / जुताई-बुवाई एंट्री';
  $('mcBtnSave').innerText = '💾 कृषि कार्य सुरक्षित करें';
  ['mcDisc', 'mcDrvWage', 'mcCash', 'mcUpi', 'mcNt'].forEach(function(k) { $(k).value = ""; });
  $('mcDt').value = offISO(0);
  mcRows = [];
  mcAddRow();
  mcOnCustChg();
  mcRecalc();
}

function mcDel(id) {
  if (role === 'staff') { alertBox("आप एडमिन नहीं हैं।", "🔒"); return; }
  var idx = D.machineWorks.findIndex(function(x) { return x.id === id; }); if (idx === -1) return;
  confirmBox('"' + D.machineWorks[idx].custName + '" का ₹' + D.machineWorks[idx].charge + ' वाला कृषि कार्य डिलीट करें?', function() {
    mcReverseImpact(D.machineWorks[idx]);
    D.machineWorks.splice(idx, 1);
    saveLoc(); mcRenderList(); renderWList(); renderCusts(); refDash();
    toast("🗑️ रिकॉर्ड डिलीट व खाता अपडेट!");
    if (navigator.onLine) syncCloud(true);
  });
}

function mcShowBill(w) {
  var pb = "₹" + w.paid + ((w.paidCash > 0 && w.paidUpi > 0) ? " [नकद ₹" + w.paidCash + " + UPI ₹" + w.paidUpi + "]" : " (" + w.mode + ")");
  var linesHtml = (w.items || []).map(function(it) {
    var qStr = it.unit === 'घंटा' ? (it.durationTxt || (it.qty + " घंटा")) : (it.qty + " " + it.unit + (it.passes > 1 ? (" × " + it.passes + " बार") : ""));
    return "• " + it.machine + ": " + qStr + " @ ₹" + it.rate + " = <strong>₹" + it.amount + "</strong>";
  }).join("<br>");

  var linesWa = (w.items || []).map(function(it) {
    var qStr = it.unit === 'घंटा' ? (it.durationTxt || (it.qty + " घंटा")) : (it.qty + " " + it.unit + (it.passes > 1 ? (" × " + it.passes + " बार") : ""));
    return "• " + it.machine + ": " + qStr + " @ ₹" + it.rate + " = ₹" + it.amount;
  }).join("\n");

  $('bmH').innerText = "कृषि कार्य बिल तैयार!";
  $('bmS').innerText = D.settings.shopName;
  $('bmTxt').innerHTML =
    "<strong>🚜 ट्रैक्टर:</strong> " + w.tractorName + "<br>" +
    "<strong>👤 ग्राहक:</strong> " + w.custName + " | 📅 " + w.date + "<br>" +
    linesHtml +
    (+w.discount > 0 ? "<br><strong>छूट:</strong> -₹" + w.discount : "") +
    "<br><strong>शुद्ध शुल्क:</strong> ₹" + w.charge + " | <strong>जमा:</strong> " + pb +
    "<br><strong>अंतिम बाकी:</strong> <strong style='color:" + (w.finalBal > 0 ? "#dc2626" : "#16a34a") + "'>₹" + w.finalBal + "</strong>";

  var wm = "🚜 *" + D.settings.shopName + "* 🌾\nकृषि मशीन कार्य बिल\n------------\n👤 " + w.custName + "\n📅 " + w.date +
    "\n🚜 " + w.tractorName + "\n" + linesWa +
    (+w.discount > 0 ? "\nछूट: -₹" + w.discount : "") +
    "\n💰 शुद्ध शुल्क: ₹" + w.charge + "\nपुराना बाकी: ₹" + w.oldDue + "\nजमा: " + pb +
    "\n*अंतिम बाकी: ₹" + w.finalBal + "*\nधन्यवाद! 🙏";

  var ph = (w.custPhone || "").replace(/\D/g, "");
  $('bmWa').href = (ph.length >= 10 ? "https://api.whatsapp.com/send?phone=91" + ph + "&text=" : "https://api.whatsapp.com/send?text=") + encodeURIComponent(wm);
  if (ph.length >= 10) { $('bmCl').href = "tel:" + ph; $('bmCl').style.display = "flex"; } else $('bmCl').style.display = "none";
  show('billModal');
}

function mcRenderList() {
  ensureMachineData();
  var fil = $('mcFilType') ? $('mcFilType').value : "";
  var list = D.machineWorks.filter(function(w) {
    if (!fil) return true;
    return (w.items || []).some(function(it) { return it.machine === fil; });
  });

  $('mcWorkList').innerHTML = !list.length
    ? '<div style="text-align:center;color:#94a3b8;font-size:12px;padding:10px">अभी कोई कृषि मशीन एंट्री नहीं हुई है।</div>'
    : list.slice(0, 20).map(function(w) {
      return '<div class="txi"><div style="min-width:0"><strong>' + w.custName + '</strong> ' +
        '<span style="font-size:9px;background:#e0e7ff;color:#3730a3;padding:1px 4px;border-radius:3px">T-' + (w.tractorId || 1) + '</span><br>' +
        '<span style="font-size:10.5px;color:#334155;font-weight:700">' + w.summary + '</span><br>' +
        '<span style="font-size:10px;color:#64748b">' + w.date + ' | शुल्क: ₹' + w.charge + ' | जमा: ₹' + w.paid +
        (w.driverName && w.driverName !== '-' ? ' | 👷 ' + w.driverName : '') + '</span></div>' +
        '<div style="text-align:right;flex-shrink:0"><div style="font-weight:900;margin-bottom:3px;color:' + (w.finalBal > 0 ? '#dc2626' : '#16a34a') + '">बाकी: ₹' + w.finalBal + '</div>' +
        (role === 'owner' ? '<div style="display:flex;gap:4px;justify-content:flex-end"><button type="button" class="ib ie" onclick="mcEdit(\'' + w.id + '\')">✏️</button><button type="button" class="ib id" onclick="mcDel(\'' + w.id + '\')">🗑️</button></div>' : '') +
        '</div></div>';
    }).join("");
}
