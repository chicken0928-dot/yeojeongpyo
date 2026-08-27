"use strict";

/* Native A4 PDF payload. This override bypasses Android's print UI completely. */
function businessTripPdfPayloadV17(traveler, documentNumber, exportedAt) {
  const budgets = businessBudgetRowsV15().map((row) => ({
    label: row.label || "기타경비",
    name: row.basis || "예산",
    amount: formatBudgetV15(row.amount),
  }));
  const attachments = (trip.items || [])
    .flatMap((item) => (item.attachments || []).map((file) => file.name))
    .filter(Boolean).join(", ");
  return {
    documentNumber,
    exportDate: businessDateV15(exportedAt),
    title: trip.title || "",
    purpose: trip.note || "",
    period: businessTripPeriodV15(),
    destinations: businessTripLocationsV15(),
    institutions: businessTripInstitutionsV16(),
    modes: businessTripModesV15(),
    travelerName: traveler.name,
    department: traveler.department,
    position: traveler.position,
    contact: traveler.contact,
    schedule: scheduleRowsV15(),
    budgets,
    totalBudget: formatBudgetV15(totalScheduleBudgetV15()),
    attachments,
  };
}

createBusinessTripPdf = function () {
  const traveler = {
    name: value("travelerName"), department: value("travelerDepartment"),
    position: value("travelerPosition"), contact: value("travelerContact"),
  };
  if (!traveler.name) return toast("출장자 이름을 입력하세요");
  const template = value("businessTripTemplate") || "formal";
  localStorage.setItem("tripday_business_traveler_v1", JSON.stringify(traveler));
  localStorage.setItem("tripday_business_template_v1", template);
  const now = new Date();
  const documentNumber = businessDocumentNumberV15(now);
  const payload = businessTripPdfPayloadV17(traveler, documentNumber, now);
  const styleName = template === "classic" ? "기본형" : "공문형";
  const fileName = `${trip.title || "출장"}_출장계획서_${styleName}.pdf`;
  closeSheet();
  if (window.TripDayPdf && typeof TripDayPdf.savePdf === "function") {
    TripDayPdf.savePdf(JSON.stringify(payload), fileName, template);
    toast("PDF를 다운로드 폴더에 저장하고 있어요");
  } else {
    toast("PDF 직접 저장은 안드로이드 앱에서 사용할 수 있어요");
  }
};
