import { cocokKlien } from '../customer/riwayat.js';
import { cariRecord, dataApp } from '../data/penyimpanan.js';
import { escapeHtml } from './format.js';
import { filterDocPicker } from './pencarian.js';
import { fieldHtml, opsiSelect } from '../inti/elemen.js';
import { KLIEN_MANUAL } from '../inti/state.js';

function cocokkanCustomer(klien) {
  if (!klien) return null;
  return (
    dataApp.customers.find(function (c) {
      return cocokKlien(c, { klien: klien });
    }) || null
  );
}

function opsiCustomer(terpilihId) {
  return dataApp.customers
    .filter(function (c) {
      return c.aktif !== false || c.id === terpilihId;
    })
    .sort(function (a, b) {
      return a.nama.toLowerCase() < b.nama.toLowerCase() ? -1 : 1;
    })
    .map(function (c) {
      return { nilai: c.id, label: c.nama + (c.aktif === false ? ' (nonaktif)' : '') };
    });
}

function fieldCustomerHtml(klien, customerId, izinManual) {
  const cocok = customerId ? cariRecord('customers', customerId) : cocokkanCustomer(klien);
  const manual = !cocok && !!klien && izinManual;
  const daftar = opsiCustomer(cocok ? cocok.id : '');
  if (izinManual)
    daftar.push({ nilai: KLIEN_MANUAL, label: 'Tulis nama manual (di luar master)' });
  let html = fieldHtml(
    'Customer',
    '<select class="input" name="customerId" required data-pilih-customer>' +
      opsiSelect(daftar, manual ? KLIEN_MANUAL : cocok ? cocok.id : '', 'Pilih customer...') +
      '</select>'
  );
  if (izinManual) {
    html +=
      '<div data-klien-manual style="' +
      (manual ? '' : 'display:none') +
      '">' +
      fieldHtml(
        'Nama klien',
        '<input class="input" type="text" name="klien" maxlength="120" value="' +
          escapeHtml(manual ? klien : '') +
          '">'
      ) +
      '</div>';
  }
  return html;
}

function ambilKlienForm(form) {
  const f = form.elements;
  const pilih = f.customerId.value;
  if (pilih === KLIEN_MANUAL) return f.klien ? f.klien.value.trim() : '';
  const customer = cariRecord('customers', pilih);
  return customer ? customer.nama : '';
}

function tampilkanKlienManual(form) {
  const blok = form.querySelector('[data-klien-manual]');
  if (blok)
    blok.style.display = form.elements.customerId.value === KLIEN_MANUAL ? '' : 'none';
}

function aturCustomerForm(form, klien) {
  const select = form.elements.customerId;
  if (!select) return;
  if (select.docOptions) {
    select.replaceChildren(...select.docOptions.map((o) => new Option(o.label, o.value)));
    const search = form.querySelector('[data-doc-picker=customer]');
    if (search) {
      search.value = '';
      filterDocPicker(search);
    }
  }
  const cocok = cocokkanCustomer(klien);
  let target = cocok ? cocok.id : KLIEN_MANUAL;
  const ada = Array.prototype.some.call(select.options, function (o) {
    return o.value === target;
  });
  if (!ada) target = KLIEN_MANUAL;
  select.value = target;
  if (target === KLIEN_MANUAL && form.elements.klien) form.elements.klien.value = klien;
  tampilkanKlienManual(form);
}

function tanganiPilihCustomer(select) {
  const form = select.form;
  if (!form) return;
  tampilkanKlienManual(form);
  const customer = cariRecord('customers', select.value);
  if (!customer) return;
  const f = form.elements;
  if (f.alamat) f.alamat.value = customer.alamat || '';
  if (f.pic) f.pic.value = customer.pic || '';
  if (f.picPelanggan) f.picPelanggan.value = customer.pic || '';
  if (f.npwp) f.npwp.value = customer.npwp || '';
  if (f.nitku) f.nitku.value = customer.nitku || '';
}

export {
  ambilKlienForm,
  aturCustomerForm,
  fieldCustomerHtml,
  opsiCustomer,
  tanganiPilihCustomer,
};
