"use strict";

/* TripDay v1.11 — restore business-trip wording for the exported plan. */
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
