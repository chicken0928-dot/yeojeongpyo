"use strict";

/* TripDay v1.9 — category-total budgets and readable, time-only PDF schedules. */
function scheduleTimeOnlyV19(rawValue) {
  const value = stripScheduleIconsV18(rawValue);
  const matches = [...value.matchAll(/(?:^|[^0-9])([01]?\d|2[0-3]):([0-5]\d)(?::[0-5]\d)?/g)];
  if (matches.length) {
    const match = matches[matches.length - 1];
    return `${String(Number(match[1])).padStart(2, "0")}:${match[2]}`;
  }
  const koreanTime = value.match(/(?:오전|오후)?\s*(\d{1,2})시(?:\s*(\d{1,2})분)?/);
  if (!koreanTime) return "";
  let hour = Number(koreanTime[1]);
  if (/오후/.test(koreanTime[0]) && hour < 12) hour += 12;
  if (/오전/.test(koreanTime[0]) && hour === 12) hour = 0;
  if (hour > 23) return "";
  return `${String(hour).padStart(2, "0")}:${String(Number(koreanTime[2]) || 0).padStart(2, "0")}`;
}

function scheduleTextV19(...parts) {
  return parts.map((part) => stripScheduleIconsV18(part)).filter(Boolean).join("\n");
}

function transportDayIndexV19(transport, tripDays) {
  const source = `${transport.departure || ""} ${transport.arrival || ""}`;
  const fullDate = source.match(/(\d{4})[.\/-](\d{1,2})[.\/-](\d{1,2})/);
  if (fullDate) {
    const key = `${fullDate[1]}-${String(Number(fullDate[2])).padStart(2, "0")}-${String(Number(fullDate[3])).padStart(2, "0")}`;
    const index = tripDays.findIndex((day) => day.key === key);
    if (index >= 0) return index;
  }
  const shortDate = source.match(/(?:^|\s)(\d{1,2})[.\/-](\d{1,2})(?:\s|$)/);
  if (shortDate) {
    const suffix = `-${String(Number(shortDate[1])).padStart(2, "0")}-${String(Number(shortDate[2])).padStart(2, "0")}`;
    const index = tripDays.findIndex((day) => String(day.key).endsWith(suffix));
    if (index >= 0) return index;
  }
  return 0;
}

function scheduleGroupsV19() {
  const tripDays = buildDays(trip);
  const groups = tripDays.map((day, index) => ({ title: scheduleDayTitleV18(day.key, index), rows: [] }));
  if (!groups.length) groups.push({ title: "1일차", rows: [] });
  const transportLabels = { air: "항공", train: "기차", ship: "선박" };
  (trip.transports || []).forEach((transport) => {
    const groupIndex = Math.min(transportDayIndexV19(transport, tripDays), groups.length - 1);
    groups[groupIndex].rows.push({
      time: [scheduleTimeOnlyV19(transport.departure), scheduleTimeOnlyV19(transport.arrival)].filter(Boolean).join(" ~ "),
      place: stripScheduleIconsV18([transport.fromCity || transport.fromCode, transport.toCity || transport.toCode].filter(Boolean).join(" → ")),
      content: scheduleTextV19([transportLabels[transport.mode] || "기타", transport.number].filter(Boolean).join(" · "), transport.memo),
      note: "",
    });
  });
  (trip.items || []).slice().sort((a, b) => String(a.day || "").localeCompare(String(b.day || "")) || String(a.time || "").localeCompare(String(b.time || ""))).forEach((item) => {
    const matchedIndex = tripDays.findIndex((day) => day.key === item.day);
    const groupIndex = Math.min(Math.max(0, matchedIndex), groups.length - 1);
    groups[groupIndex].rows.push({
      time: [scheduleTimeOnlyV19(item.time), scheduleTimeOnlyV19(item.endTime)].filter(Boolean).join(" ~ "),
      place: stripScheduleIconsV18(item.place || (item.cat === "move" ? item.move : "")),
      content: scheduleTextV19(item.name, item.memo),
      note: "",
    });
  });
  return groups;
}

function categoryBudgetRowsV19() {
  const totals = new Map();
  businessBudgetRowsV15().forEach((row) => {
    const category = row.label || "기타경비";
    totals.set(category, (totals.get(category) || 0) + (Number(row.amount) || 0));
  });
  return [...totals.entries()].map(([label, amount]) => ({ label, amount }));
}

const businessTripPdfPayloadV18ForV19 = businessTripPdfPayloadV17;
businessTripPdfPayloadV17 = function (traveler, documentNumber, exportedAt) {
  const payload = businessTripPdfPayloadV18ForV19(traveler, documentNumber, exportedAt);
  payload.scheduleGroups = scheduleGroupsV19();
  payload.budgets = categoryBudgetRowsV19().map((row) => ({
    label: row.label, amount: formatBudgetV15(row.amount),
  }));
  return payload;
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
  const fileName = `${trip.title || "여행"}_여행계획서_${styleName}.pdf`;
  closeSheet();
  if (window.TripDayPdf && typeof TripDayPdf.savePdf === "function") {
    TripDayPdf.savePdf(JSON.stringify(payload), fileName, template);
    toast("PDF를 다운로드 폴더에 저장하고 있어요");
  } else toast("PDF 직접 저장은 안드로이드 앱에서 사용할 수 있어요");
};
