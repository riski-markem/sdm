import {
  tanganiKlik,
  tanganiPerubahan,
  tanganiSubmit,
  tanganiTombolKeyboard,
} from './inti/event.js';
import { mulaiAplikasi } from './inti/startup.js';
import { tanganiInputKeuangan, tanganiKlikKeuangan } from './keuangan/aksi.js';
import { tanganiKlikProduksi, tanganiUbahModeProduksi } from './produksi/aksi.js';

import './inti/angka.js';
import './inti/instal.js';
 
document.addEventListener('click', tanganiKlikProduksi);
document.addEventListener('change', tanganiUbahModeProduksi);
document.addEventListener('click', tanganiKlikKeuangan);
document.addEventListener('input', tanganiInputKeuangan);
document.addEventListener('change', tanganiInputKeuangan);
document.addEventListener('click', tanganiKlik);
document.addEventListener('submit', tanganiSubmit);
document.addEventListener('input', tanganiPerubahan);
document.addEventListener('change', tanganiPerubahan);
document.addEventListener('keydown', tanganiTombolKeyboard);

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', mulaiAplikasi);
} else {
  mulaiAplikasi();
}
