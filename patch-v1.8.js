"use strict";

/* TripDay v1.8 — multiple itemized budgets and day-grouped PDF schedules. */
let itemBudgetEntriesV18 = [];

function normalizeBudgetEntryV18(raw, fallbackCategory, fallbackName) {
  raw = raw || {};
  const parsed = Number(String(raw.amount ?? raw.budget ?? "").replace(/[^0-9.-]/g, ""));
  return {
    id: raw.id || makeId("budget-"),
    category: String(raw.category || raw.budgetCategory || fallbackCategory || "").trim(),
    name: String(raw.name || raw.budgetName || fallbackName || "").trim(),
    amount: Number.isFinite(parsed) && parsed > 0 ? Math.round(parsed) : 0,
  };
}

function syncLegacyBudgetV18(item) {
  const entries = Array.isArray(item.budgets) ? item.budgets : [];
  item.budget = entries.reduce((total, entry) => total + (Number(entry.amount) || 0), 0);
  item.budgetCategory = entries.length === 1 ? entries[0].category : "";
  item.budgetName = entries.length === 1 ? entries[0].name : "";
  return item;
}

function normalizeItemBudgetsV18(item) {
  let entries = Array.isArray(item.budgets) ? item.budgets : [];
  if (!entries.length && Number(item.budget) > 0) {
    entries = [{
      id: makeId("budget-"),
      category: item.budgetCategory || defaultBudgetCategoryV17(item.cat),
      name: item.budgetName || item.name || "일정 예산",
      amount: Number(item.budget),
    }];
  }
  item.budgets = entries.map((entry) => normalizeBudgetEntryV18(
    entry, defaultBudgetCategoryV17(item.cat), item.name || "일정 예산"
  )).filter((entry) => entry.category || entry.name || entry.amount);
  return syncLegacyBudgetV18(item);
}

const normalizeTripV17ForV18 = normalizeTrip;
normalizeTrip = function (target) {
  const normalized = normalizeTripV17ForV18(target);
  (normalized.items || []).forEach(normalizeItemBudgetsV18);
  return normalized;
};

const convertLegacyItemV17ForV18 = convertLegacyItemV11;
convertLegacyItemV11 = function (raw) {
  const item = convertLegacyItemV17ForV18(raw);
  if (Array.isArray(raw?.budgets)) item.budgets = raw.budgets;
  return normalizeItemBudgetsV18(item);
};

function budgetCategoryOptionsV18(selected) {
  const categories = ["교통비", "숙박비", "식비", "입장·관람비", "쇼핑비", "기타경비"];
  return `<option value="">선택</option>${categories.map((category) => `<option value="${category}"${category === selected ? " selected" : ""}>${category}</option>`).join("")}`;
}

function renderItemBudgetEntriesV18() {
  const box = document.getElementById("itemBudgetList");
  if (!box) return;
  if (!itemBudgetEntriesV18.length) {
    box.innerHTML = '<div class="budget-items-empty">추가한 예산 항목이 없습니다.</div>';
  } else {
    box.innerHTML = itemBudgetEntriesV18.map((entry, index) => `<div class="budget-entry">
      <div class="budget-entry-head"><span>예산 항목 ${index + 1}</span><button class="budget-entry-remove" type="button" onclick="removeItemBudgetEntryV18(${index})" aria-label="예산 항목 삭제">×</button></div>
      <div class="field-row">
        <label class="field"><span>분류</span><select onchange="updateItemBudgetEntryV18(${index},'category',this.value)">${budgetCategoryOptionsV18(entry.category)}</select></label>
        <label class="field"><span>이름</span><input type="text" value="${escapeHtml(entry.name)}" placeholder="예: 아메리카노" oninput="updateItemBudgetEntryV18(${index},'name',this.value)"></label>
      </div>
      <label class="field"><span>예산(원)</span><input type="number" inputmode="numeric" min="0" step="100" value="${entry.amount || ""}" placeholder="0" oninput="updateItemBudgetEntryV18(${index},'amount',this.value)"></label>
    </div>`).join("");
  }
  const total = itemBudgetEntriesV18.reduce((sum, entry) => sum + (Number(entry.amount) || 0), 0);
  document.getElementById("itemBudgetTotal").textContent = `현재 합계 ${formatBudgetV15(total)}`;
}

function addItemBudgetEntryV18() {
  itemBudgetEntriesV18.push({
    id: makeId("budget-"), category: defaultBudgetCategoryV17(selectedCategory), name: "", amount: 0,
  });
  renderItemBudgetEntriesV18();
}

function updateItemBudgetEntryV18(index, key, rawValue) {
  const entry = itemBudgetEntriesV18[index];
  if (!entry) return;
  entry[key] = key === "amount" ? Math.max(0, Math.round(Number(rawValue) || 0)) : rawValue;
  const total = itemBudgetEntriesV18.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
  document.getElementById("itemBudgetTotal").textContent = `현재 합계 ${formatBudgetV15(total)}`;
}

function removeItemBudgetEntryV18(index) {
  itemBudgetEntriesV18.splice(index, 1);
  renderItemBudgetEntriesV18();
}

const openItemEditorV17ForV18 = openItemEditor;
openItemEditor = function (itemId, day) {
  const result = openItemEditorV17ForV18(itemId, day);
  const item = itemId ? trip.items.find((entry) => entry.id === itemId) : null;
  itemBudgetEntriesV18 = item
    ? (item.budgets || []).map((entry) => ({ ...entry })) : [];
  renderItemBudgetEntriesV18();
  return result;
};

function validatedItemBudgetsV18() {
  const valid = [];
  for (const raw of itemBudgetEntriesV18) {
    const entry = normalizeBudgetEntryV18(raw);
    const hasAny = entry.category || entry.name || entry.amount;
    if (!hasAny) continue;
    if (!entry.category || !entry.name || !entry.amount) return null;
    valid.push(entry);
  }
  return valid;
}

saveItem = function () {
  const name = value("itemName");
  if (!name) return toast("일정 이름을 입력해주세요");
  const budgets = validatedItemBudgetsV18();
  if (!budgets) return toast("각 예산의 분류, 이름, 금액을 모두 입력해주세요");
  const old = editingItemId ? trip.items.find((entry) => entry.id === editingItemId) : null;
  const itemId = old ? old.id : makeId("item-");
  const startTime = value("itemTime"), endTime = value("itemEndTime");
  if (endTime && !startTime) return toast("종료 시간을 입력하려면 시작 시간을 먼저 입력해주세요");
  const item = {
    id: itemId, day: value("itemDay"), time: startTime, endTime, name,
    cat: selectedCategory, place: value("itemPlace"), mapUrl: value("itemMapUrl"),
    move: value("itemMove"), budgets,
    alarm: value("itemAlarm"), memo: value("itemMemo"),
    attachments: attachmentBuffer.map((attachment) => ({ ...attachment })),
  };
  syncLegacyBudgetV18(item);
  const oldPlace = old ? (old.place || old.name) : "";
  if (old && oldPlace === (item.place || item.name) && old.lat != null) {
    item.lat = old.lat; item.lng = old.lng; item.geoTried = old.geoTried;
  }
  if (old) trip.items[trip.items.findIndex((entry) => entry.id === itemId)] = item;
  else trip.items.push(item);
  save(); activeDay = item.day;
  if (window.TripDayNative) {
    TripDayNative.cancelAlarm(itemId);
    if (item.alarm) TripDayNative.scheduleAlarm(itemId, item.name, item.day, item.alarm, item.memo || "일정 시간이 되었어요");
  }
  closeSheet(); renderAll();
  toast(old ? "일정을 수정했어요" : "일정을 추가했어요 ✓");
  if (item.lat == null && (item.place || item.name)) geocodeItem(item);
};

function budgetCategoryTotalsV18(item) {
  const totals = new Map();
  (item.budgets || []).forEach((entry) => {
    const category = entry.category || "기타경비";
    totals.set(category, (totals.get(category) || 0) + (Number(entry.amount) || 0));
  });
  return [...totals.entries()];
}

itemCardHtml = function (it) {
  const category = CATEGORIES[it.cat] || CATEGORIES.etc;
  const attachments = Array.isArray(it.attachments) ? it.attachments : [];
  const moveBadge = it.move ? `<span class="badge">${escapeHtml(it.move)}${escapeHtml(durationLabelV15(it))}</span>` : "";
  const totalBudget = (it.budgets || []).reduce((sum, entry) => sum + (Number(entry.amount) || 0), 0);
  const totalBadge = totalBudget > 0 ? `<span class="badge budget-total-badge">💰 총 예산 · ${escapeHtml(formatBudgetV15(totalBudget))}</span>` : "";
  const categoryBadges = budgetCategoryTotalsV18(it).map(([label, amount]) => `<span class="badge budget-category-badge">${escapeHtml(label)} · ${escapeHtml(formatBudgetV15(amount))}</span>`).join("");
  const hasRouteAddress = Boolean(String(it.address || "").trim());
  const alarmBadge = it.alarm ? `<span class="badge alarm">🔔 ${escapeHtml(it.alarm)}</span>` : "";
  return `<article class="schedule-card" data-item="${escapeHtml(it.id)}"><div class="category-icon" style="background:${category.bg};color:${category.fg}">${category.emoji}</div><div class="schedule-body"><div class="schedule-top"><span class="schedule-time">${escapeHtml(it.time || "시간 미정")}</span><span class="schedule-name">${escapeHtml(it.name)}</span></div><div class="schedule-meta">${moveBadge}${totalBadge}${categoryBadges}${alarmBadge}</div>${it.memo ? `<div class="schedule-memo">${escapeHtml(it.memo)}</div>` : ""}<div class="card-actions">${hasRouteAddress ? '<button class="maps-action" type="button">🧭 길찾기</button>' : ""}<button class="calendar-action" type="button">📅 캘린더</button>${attachments.length ? `<button class="file-action" type="button">📎 ${attachments.length}</button>` : ""}<button class="edit-action" type="button">편집</button><button class="delete-action" type="button">삭제</button></div></div></article>`;
};

totalScheduleBudgetV15 = function () {
  const scheduleBudget = (trip.items || []).reduce((total, item) => total + (item.budgets || []).reduce((sum, entry) => sum + (Number(entry.amount) || 0), 0), 0);
  const transportBudget = (trip.transports || []).reduce((total, item) => total + (Number(item.budget) || 0), 0);
  return scheduleBudget + transportBudget;
};

businessBudgetRowsV15 = function () {
  const scheduleRows = (trip.items || []).flatMap((item) => (item.budgets || []).filter((entry) => Number(entry.amount) > 0).map((entry) => ({
    label: entry.category || "기타경비", basis: entry.name || "일정 예산", amount: Number(entry.amount),
  })));
  const transportRows = (trip.transports || []).filter((item) => Number(item.budget) > 0).map((item) => ({
    label: "교통비", basis: transportBudgetNameV16(item), amount: Number(item.budget),
  }));
  return [...transportRows, ...scheduleRows];
};

function stripScheduleIconsV18(value) {
  return String(value || "")
    .replace(/[\u2600-\u27BF]/g, "")
    .replace(/[\uD83C-\uDBFF][\uDC00-\uDFFF]/g, "")
    .replace(/\uFE0F/g, "")
    .replace(/\s{2,}/g, " ").trim();
}

function scheduleDayTitleV18(dayKey, index) {
  const match = String(dayKey || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return `${index + 1}일차`;
  const date = parseDate(dayKey);
  return `${index + 1}일차 ${match[1]}.${match[2]}.${match[3]} (${DOW[date.getDay()]})`;
}

function scheduleGroupsV18() {
  const tripDays = buildDays(trip);
  const groups = tripDays.map((day, index) => ({ title: scheduleDayTitleV18(day.key, index), rows: [] }));
  if (!groups.length) groups.push({ title: "1일차", rows: [] });
  const transportLabels = { air: "항공", train: "기차", ship: "선박" };
  (trip.transports || []).forEach((transport) => groups[0].rows.push({
    time: stripScheduleIconsV18([transport.departure, transport.arrival].filter(Boolean).join(" ~ ")),
    place: stripScheduleIconsV18([transport.fromCity || transport.fromCode, transport.toCity || transport.toCode].filter(Boolean).join(" → ")),
    content: stripScheduleIconsV18([transportLabels[transport.mode] || "기타", transport.number, transport.memo].filter(Boolean).join(" · ")),
    note: "",
  }));
  (trip.items || []).slice().sort((a, b) => String(a.day || "").localeCompare(String(b.day || "")) || String(a.time || "").localeCompare(String(b.time || ""))).forEach((item) => {
    const index = Math.max(0, tripDays.findIndex((day) => day.key === item.day));
    groups[Math.min(index, groups.length - 1)].rows.push({
      time: stripScheduleIconsV18(item.endTime ? `${item.time || ""} ~ ${item.endTime}` : item.time || ""),
      place: stripScheduleIconsV18(item.place || (item.cat === "move" ? item.move : "")),
      content: stripScheduleIconsV18([item.name, item.memo].filter(Boolean).join(" · ")),
      note: "",
    });
  });
  return groups;
}

function selectedTransportModesV18() {
  const labels = { air: "항공", train: "기차", ship: "선박" };
  const selected = (trip.transports || []).map((transport) => labels[transport.mode] || "기타");
  return [...new Set(selected)];
}

openBusinessTripExport = function () {
  closeSheet();
  window.setTimeout(() => {
    const stored = savedTravelerV15();
    document.getElementById("businessTripSummary").innerHTML = `<strong>${escapeHtml(trip.title || "여행")}</strong>${escapeHtml(businessTripPeriodV15())}<br>일정 ${trip.items.length}개 · 교통편 ${(trip.transports || []).length}개 · 입력 예산 ${escapeHtml(formatBudgetV15(totalScheduleBudgetV15()))}`;
    document.getElementById("travelerName").value = stored.name || "";
    document.getElementById("travelerDepartment").value = stored.department || "";
    document.getElementById("travelerPosition").value = stored.position || "";
    document.getElementById("travelerContact").value = stored.contact || "";
    const savedTemplate = localStorage.getItem("tripday_business_template_v1");
    document.getElementById("businessTripTemplate").value = savedTemplate === "playful" || savedTemplate === "classic" ? "playful" : "formal";
    showSheet("businessTripSheet");
  }, 180);
};

businessTripPdfPayloadV17 = function (traveler, documentNumber, exportedAt) {
  return {
    documentNumber, exportDate: businessDateV15(exportedAt), title: trip.title || "",
    purpose: trip.note || "", period: businessTripPeriodV15(),
    destinations: businessTripLocationsV15(), institutions: businessTripInstitutionsV16(),
    modes: businessTripModesV15(), transportModesSelected: selectedTransportModesV18(),
    travelerName: traveler.name, department: traveler.department, position: traveler.position, contact: traveler.contact,
    scheduleGroups: scheduleGroupsV18(),
    budgets: businessBudgetRowsV15().map((row) => ({ label: row.label, name: row.basis, amount: formatBudgetV15(row.amount) })),
    totalBudget: formatBudgetV15(totalScheduleBudgetV15()),
  };
};

createBusinessTripPdf = function () {
  const traveler = { name: value("travelerName"), department: value("travelerDepartment"), position: value("travelerPosition"), contact: value("travelerContact") };
  if (!traveler.name) return toast("출장자 이름을 입력하세요");
  const template = value("businessTripTemplate") === "playful" ? "playful" : "formal";
  localStorage.setItem("tripday_business_traveler_v1", JSON.stringify(traveler));
  localStorage.setItem("tripday_business_template_v1", template);
  const now = new Date(), documentNumber = businessDocumentNumberV15(now);
  const payload = businessTripPdfPayloadV17(traveler, documentNumber, now);
  const styleName = template === "playful" ? "장난형" : "공문형";
  const fileName = `${trip.title || "출장"}_출장계획서_${styleName}.pdf`;
  closeSheet();
  if (window.TripDayPdf && typeof TripDayPdf.savePdf === "function") {
    TripDayPdf.savePdf(JSON.stringify(payload), fileName, template);
    toast("PDF를 다운로드 폴더에 저장하고 있어요");
  } else toast("PDF 직접 저장은 안드로이드 앱에서 사용할 수 있어요");
};

store.trips.forEach(normalizeTrip);
selectTrip(store.activeId, true);
save();
renderAll();
