"use strict";

/* Yeojeongpyo v1.15 — collapsed budget rows with on-demand editing and
   user-defined attachment titles. */

let itemBudgetEditingIndexV115 = null;

function attachmentTitleV115(file) {
  return String(file && (file.displayName || file.title) || "").trim() || "첨부 서류";
}

function originalAttachmentNameV115(file) {
  return String(file && (file.originalName || file.name) || "attachment").trim() || "attachment";
}

function attachmentDefaultTitleV115(file) {
  const name = originalAttachmentNameV115(file);
  const withoutExtension = name.replace(/\.[^.]+$/, "").trim();
  return withoutExtension || "첨부 서류";
}

function normalizeAttachmentV115(file) {
  const normalized = file || {};
  normalized.originalName = originalAttachmentNameV115(normalized);
  normalized.name = normalized.originalName;
  normalized.displayName = String(normalized.displayName || normalized.title || "").trim()
    || attachmentDefaultTitleV115(normalized);
  normalized.type = attachmentTypeV11(normalized);
  return normalized;
}

const normalizeAttachmentBeforeV115 = normalizeAttachmentV11;
normalizeAttachmentV11 = function (file) {
  const normalized = normalizeAttachmentBeforeV115(file);
  normalized.originalName = String(file && (file.originalName || file.name) || normalized.name || "attachment");
  normalized.name = normalized.originalName;
  normalized.displayName = String(file && (file.displayName || file.title) || "").trim()
    || attachmentDefaultTitleV115(normalized);
  return normalized;
};

const normalizeTripBeforeV115 = normalizeTrip;
normalizeTrip = function (target) {
  const normalized = normalizeTripBeforeV115(target);
  (normalized.items || []).forEach((item) => {
    item.attachments = (item.attachments || []).map(normalizeAttachmentV115);
  });
  return normalized;
};

function budgetEntryIsCompleteV115(entry) {
  return Boolean(String(entry && entry.category || "").trim()
    && String(entry && entry.name || "").trim()
    && Number(entry && entry.amount) > 0);
}

function finishItemBudgetEditV115(index, quiet) {
  const entry = itemBudgetEntriesV18[index];
  if (!entry || !budgetEntryIsCompleteV115(entry)) {
    if (!quiet) toast("분류, 이름, 금액을 모두 입력해주세요");
    return false;
  }
  itemBudgetEditingIndexV115 = null;
  renderItemBudgetEntriesV18();
  return true;
}

function editItemBudgetEntryV115(index) {
  if (itemBudgetEditingIndexV115 !== null && itemBudgetEditingIndexV115 !== index
      && !finishItemBudgetEditV115(itemBudgetEditingIndexV115, true)) {
    return toast("작성 중인 예산 항목을 먼저 완료해주세요");
  }
  itemBudgetEditingIndexV115 = index;
  renderItemBudgetEntriesV18();
  requestAnimationFrame(() => {
    const input = document.querySelector(`[data-budget-fields-v115="${index}"] input`);
    if (input) input.focus();
  });
}

renderItemBudgetEntriesV18 = function () {
  const box = document.getElementById("itemBudgetList");
  if (!box) return;
  if (!itemBudgetEntriesV18.length) {
    box.innerHTML = '<div class="budget-items-empty">추가한 예산 항목이 없습니다.</div>';
  } else {
    box.innerHTML = itemBudgetEntriesV18.map((entry, index) => {
      const editing = index === itemBudgetEditingIndexV115;
      return `<div class="budget-entry budget-entry-v113 budget-entry-v115${editing ? " editing" : ""}">
        <div class="budget-entry-head"><span>예산 항목 ${index + 1}</span><button class="budget-entry-remove" type="button" onclick="removeItemBudgetEntryV18(${index})" aria-label="예산 항목 삭제">×</button></div>
        <div class="budget-entry-preview-v113 budget-entry-preview-v115">
          <span id="budgetPreviewCategoryV113-${index}" class="budget-preview-category-v113">${escapeHtml(entry.category || "분류 선택")}</span>
          <strong id="budgetPreviewNameV113-${index}" class="budget-preview-name-v113">${escapeHtml(entry.name || "항목 이름")}</strong>
          <b id="budgetPreviewAmountV113-${index}" class="budget-preview-amount-v113">${escapeHtml(formatBudgetV15(entry.amount || 0))}</b>
          <button class="budget-edit-toggle-v115" type="button" onclick="editItemBudgetEntryV115(${index})"${editing ? " disabled" : ""}>수정</button>
        </div>
        ${editing ? `<div class="budget-entry-fields-v113 budget-entry-fields-v115" data-budget-fields-v115="${index}">
          <label class="field"><span>분류</span><select onchange="updateItemBudgetEntryV113(${index},'category',this.value)">${budgetCategoryOptionsV18(entry.category)}</select></label>
          <label class="field"><span>이름</span><input type="text" value="${escapeHtml(entry.name)}" placeholder="예: 아메리카노" oninput="updateItemBudgetEntryV113(${index},'name',this.value)"></label>
          <label class="field budget-amount-field-v113"><span>금액(원)</span><input type="number" inputmode="numeric" min="0" step="100" value="${entry.amount || ""}" placeholder="0" oninput="updateItemBudgetEntryV113(${index},'amount',this.value)"></label>
          <button class="budget-edit-done-v115" type="button" onclick="finishItemBudgetEditV115(${index})">${budgetEntryIsCompleteV115(entry) ? "수정 완료" : "항목 완료"}</button>
        </div>` : ""}
      </div>`;
    }).join("");
  }
  updateBudgetTotalV113();
};

addItemBudgetEntryV18 = function () {
  if (itemBudgetEditingIndexV115 !== null
      && !finishItemBudgetEditV115(itemBudgetEditingIndexV115, true)) {
    return toast("작성 중인 예산 항목을 먼저 완료해주세요");
  }
  itemBudgetEntriesV18.push({
    id: makeId("budget-"), category: defaultBudgetCategoryV17(selectedCategory), name: "", amount: 0,
  });
  itemBudgetEditingIndexV115 = itemBudgetEntriesV18.length - 1;
  renderItemBudgetEntriesV18();
};

removeItemBudgetEntryV18 = function (index) {
  itemBudgetEntriesV18.splice(index, 1);
  if (itemBudgetEditingIndexV115 === index) itemBudgetEditingIndexV115 = null;
  else if (itemBudgetEditingIndexV115 !== null && itemBudgetEditingIndexV115 > index) itemBudgetEditingIndexV115--;
  renderItemBudgetEntriesV18();
};

const openItemEditorBeforeV115 = openItemEditor;
openItemEditor = function (itemId, day) {
  const result = openItemEditorBeforeV115(itemId, day);
  itemBudgetEditingIndexV115 = null;
  attachmentBuffer = (attachmentBuffer || []).map(normalizeAttachmentV115);
  renderItemBudgetEntriesV18();
  renderAttachmentEditor();
  return result;
};

attachFile = function (event) {
  const file = event.target.files && event.target.files[0];
  if (!file) return;
  if (file.size > 7 * 1024 * 1024) {
    toast("파일은 7MB 이하로 첨부해주세요");
    event.target.value = "";
    return;
  }
  const reader = new FileReader();
  reader.onload = () => {
    attachmentBuffer.push({
      id: makeId("file-"), name: file.name, originalName: file.name,
      displayName: "", type: file.type || "application/octet-stream", data: reader.result,
    });
    renderAttachmentEditor();
    requestAnimationFrame(() => {
      const input = document.querySelector(`[data-attachment-name-v115="${attachmentBuffer.length - 1}"]`);
      if (input) input.focus();
    });
  };
  reader.readAsDataURL(file);
  event.target.value = "";
};

function updateAttachmentTitleV115(index, value) {
  if (attachmentBuffer[index]) attachmentBuffer[index].displayName = value;
}

renderAttachmentEditor = function () {
  const box = document.getElementById("attachmentList");
  if (!box) return;
  box.innerHTML = attachmentBuffer.map((file, index) => `<div class="attachment-edit attachment-edit-v115">
    <span class="attachment-edit-icon-v115">📎</span>
    <label><span>서류 이름</span><input data-attachment-name-v115="${index}" type="text" value="${escapeHtml(file.displayName || "")}" placeholder="예: KTX 승차권" oninput="updateAttachmentTitleV115(${index},this.value)"></label>
    <button type="button" data-remove="${index}" aria-label="첨부 파일 삭제">×</button>
  </div>`).join("");
  box.querySelectorAll("button[data-remove]").forEach((button) => {
    button.onclick = () => {
      attachmentBuffer.splice(Number(button.dataset.remove), 1);
      renderAttachmentEditor();
    };
  });
};

renderDocuments = function () {
  const list = allAttachments();
  const box = document.getElementById("documentList");
  document.getElementById("documentCount").textContent = list.length ? `${list.length}개` : "";
  document.getElementById("documentSection").style.display = list.length ? "block" : "none";
  box.innerHTML = list.map((entry, index) => `<div class="document-card" data-doc="${index}"><span class="document-icon">${entry.file.type && entry.file.type.includes("pdf") ? "📄" : "🖼️"}</span><div class="document-info"><b>${escapeHtml(attachmentTitleV115(entry.file))}</b><small>${escapeHtml(entry.item.name)} · ${escapeHtml(entry.item.day)}</small></div><button class="document-open" type="button">열기</button></div>`).join("");
  box.querySelectorAll(".document-card").forEach((element) => {
    element.querySelector("button").onclick = () => openAttachment(list[Number(element.dataset.doc)].file);
  });
};

openAttachment = function (file) {
  if (!file) return;
  const title = attachmentTitleV115(file);
  const originalName = originalAttachmentNameV115(file);
  document.getElementById("attachmentTitle").textContent = title;
  const preview = document.getElementById("attachmentPreview");
  if ((file.type || "").startsWith("image/")) {
    preview.innerHTML = `<img src="${file.data}" alt="${escapeHtml(title)}">`;
  } else {
    preview.innerHTML = `<div class="pdf-preview"><span>📄</span><b>${escapeHtml(title)}</b><small>아래 버튼을 눌러 파일을 여세요.</small></div>`;
  }
  const openButton = document.getElementById("attachmentOpenButton");
  openButton.textContent = "파일 열기";
  openButton.onclick = () => {
    if (window.TripDayNative) {
      TripDayNative.openAttachment(file.data, originalName, file.type || "application/octet-stream");
    } else {
      const link = document.createElement("a");
      link.href = file.data;
      link.download = originalName;
      link.click();
    }
  };
  showSheet("attachmentSheet");
};

const saveItemBeforeV115 = saveItem;
saveItem = function () {
  if ((attachmentBuffer || []).some((file) => !String(file.displayName || "").trim())) {
    return toast("첨부한 서류의 이름을 입력해주세요");
  }
  attachmentBuffer = attachmentBuffer.map(normalizeAttachmentV115);
  return saveItemBeforeV115();
};

store.trips.forEach(normalizeTrip);
selectTrip(store.activeId, true);
save();
renderAll();
