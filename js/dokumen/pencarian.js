import { escapeHtml } from './format.js';
import { KLIEN_MANUAL } from '../inti/state.js';

function docPickerSearch(label, type) {
  return (
    '<input type="search" class="input doc-picker-search" aria-label="' +
    escapeHtml(label) +
    '" placeholder="' +
    escapeHtml(label) +
    '" data-doc-picker="' +
    type +
    '">'
  );
}
function filterDocPicker(input) {
  const form = input.form;
  let select;
  if (input.dataset.docPicker === 'barang')
    select = input.closest('[data-baris]').querySelector('[data-field="itemId"]');
  else if (input.dataset.docPicker === 'customer') select = form.elements.customerId;
  else select = form.querySelector('[data-tarik-sph]');
  if (!select) return;
  if (!select.docOptions)
    select.docOptions = Array.from(select.options).map((o) => ({
      value: o.value,
      label: o.textContent,
    }));
  const current = select.value,
    q = input.value.trim().toLowerCase();
  select.replaceChildren(
    ...select.docOptions
      .filter(
        (o) =>
          !o.value ||
          o.value === KLIEN_MANUAL ||
          o.value === current ||
          o.label.toLowerCase().includes(q)
      )
      .map((o) => new Option(o.label, o.value, false, o.value === current))
  );
  select.value = current;
  const n = select.docOptions.filter(
    (o) => o.value && o.value !== KLIEN_MANUAL && o.label.toLowerCase().includes(q)
  ).length;
  input.nextElementSibling.textContent = n + ' pilihan sesuai pencarian';
}
function docSearchBlock(label, type) {
  return (
    '<div class="doc-search-block">' +
    docPickerSearch(label, type) +
    ('<small class="doc-picker-count" aria-live="polite">' +
      'Ketik untuk menyaring pilihan di bawah.</small></div>')
  );
}

export { docSearchBlock, filterDocPicker };
