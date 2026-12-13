// Reference data.
// Provinces: all 52 Spanish provinces. Canary Islands use Atlantic/Canary, the rest Europe/Madrid.
// Procedures: common Cita Previa trámites. Checklists are "common documents" from public guides
// (see FEASIBILITY.md sources) and are always shown with "confirm on the official page".

const CANARY = 'Atlantic/Canary';
const MADRID = 'Europe/Madrid';

const PROVINCES = [
  ['a-coruna', 'A Coruña'], ['alava', 'Araba/Álava'], ['albacete', 'Albacete'], ['alicante', 'Alicante'],
  ['almeria', 'Almería'], ['asturias', 'Asturias'], ['avila', 'Ávila'], ['badajoz', 'Badajoz'],
  ['barcelona', 'Barcelona'], ['bizkaia', 'Bizkaia'], ['burgos', 'Burgos'], ['caceres', 'Cáceres'],
  ['cadiz', 'Cádiz'], ['cantabria', 'Cantabria'], ['castellon', 'Castellón'], ['ceuta', 'Ceuta'],
  ['ciudad-real', 'Ciudad Real'], ['cordoba', 'Córdoba'], ['cuenca', 'Cuenca'], ['gipuzkoa', 'Gipuzkoa'],
  ['girona', 'Girona'], ['granada', 'Granada'], ['guadalajara', 'Guadalajara'], ['huelva', 'Huelva'],
  ['huesca', 'Huesca'], ['illes-balears', 'Illes Balears'], ['jaen', 'Jaén'], ['la-rioja', 'La Rioja'],
  ['las-palmas', 'Las Palmas'], ['leon', 'León'], ['lleida', 'Lleida'], ['lugo', 'Lugo'],
  ['madrid', 'Madrid'], ['malaga', 'Málaga'], ['melilla', 'Melilla'], ['murcia', 'Murcia'],
  ['navarra', 'Navarra'], ['ourense', 'Ourense'], ['palencia', 'Palencia'], ['pontevedra', 'Pontevedra'],
  ['salamanca', 'Salamanca'], ['santa-cruz-de-tenerife', 'Santa Cruz de Tenerife'], ['segovia', 'Segovia'],
  ['sevilla', 'Sevilla'], ['soria', 'Soria'], ['tarragona', 'Tarragona'], ['teruel', 'Teruel'],
  ['toledo', 'Toledo'], ['valencia', 'Valencia'], ['valladolid', 'Valladolid'], ['zamora', 'Zamora'],
  ['zaragoza', 'Zaragoza'],
].map(([id, name]) => ({ id, name, tz: ['las-palmas', 'santa-cruz-de-tenerife'].includes(id) ? CANARY : MADRID }));

const OFFICIAL_URL = 'https://icp.administracionelectronica.gob.es/icpplus/index.html';

const PROCEDURES = [
  {
    id: 'fingerprints',
    en: 'Fingerprints for TIE (card issue)', es: 'Toma de huellas (expedición de TIE)',
    hint: {
      en: 'Book this after your residence authorisation has been approved. In some provinces the appointment is now assigned automatically with your approval letter, so check it first.',
      es: 'Pídela después de que te aprueben la autorización de residencia. En algunas provincias la cita ya llega asignada con la resolución, así que revísala primero.',
    },
    docs: {
      en: ['EX-17 application form, completed and signed', 'Passport (original and copy)', 'Approval letter (resolution) of your authorisation', 'Recent passport-size colour photo', 'Fee receipt: form 790, code 012 (paid)', 'Appointment confirmation (justificante)', 'For renewals: your current or expired TIE'],
      es: ['Formulario EX-17 cumplimentado y firmado', 'Pasaporte (original y copia)', 'Resolución de concesión de la autorización', 'Fotografía reciente en color tamaño carné', 'Justificante de la tasa: modelo 790, código 012 (pagada)', 'Justificante de la cita', 'En renovaciones: tu TIE actual o caducada'],
    },
  },
  {
    id: 'nie',
    en: 'NIE number assignment', es: 'Asignación de NIE',
    hint: {
      en: 'For people who need a foreigner identity number for a specific reason, such as buying property or starting a job.',
      es: 'Para quien necesita un número de identidad de extranjero por un motivo concreto, como comprar una vivienda o empezar un trabajo.',
    },
    docs: {
      en: ['EX-15 application form, completed and signed', 'Passport (original and copy)', 'Document showing why you need the NIE (for example a job offer or purchase contract)', 'Fee receipt: form 790, code 012 (paid)', 'Appointment confirmation (justificante)'],
      es: ['Formulario EX-15 cumplimentado y firmado', 'Pasaporte (original y copia)', 'Documento que justifique el motivo (por ejemplo, oferta de trabajo o contrato de compra)', 'Justificante de la tasa: modelo 790, código 012 (pagada)', 'Justificante de la cita'],
    },
  },
  {
    id: 'eu_certificate',
    en: 'EU citizen registration certificate', es: 'Certificado de registro de ciudadano de la UE',
    hint: {
      en: 'For EU, EEA and Swiss citizens living in Spain for more than three months.',
      es: 'Para ciudadanos de la UE, el EEE y Suiza que residen en España más de tres meses.',
    },
    docs: {
      en: ['EX-18 application form, completed and signed', 'Passport or national ID card (original and copy)', 'Proof of work, self-employment, studies, or enough funds and health insurance', 'Fee receipt: form 790, code 012 (paid)', 'Appointment confirmation (justificante)'],
      es: ['Formulario EX-18 cumplimentado y firmado', 'Pasaporte o documento nacional de identidad (original y copia)', 'Justificante de trabajo, actividad por cuenta propia, estudios, o medios económicos y seguro médico', 'Justificante de la tasa: modelo 790, código 012 (pagada)', 'Justificante de la cita'],
    },
  },
  {
    id: 'tie_collection',
    en: 'TIE card collection', es: 'Recogida de TIE',
    hint: {
      en: 'Collect your card at the office shown on the receipt you got at your fingerprint appointment.',
      es: 'Recoge la tarjeta en la oficina indicada en el resguardo que te dieron en la cita de huellas.',
    },
    docs: {
      en: ['Passport', 'Receipt (resguardo) from your fingerprint appointment', 'Appointment confirmation (justificante), if your office asks for one'],
      es: ['Pasaporte', 'Resguardo de la cita de toma de huellas', 'Justificante de la cita, si tu oficina lo pide'],
    },
  },
];

// Demo-only fictional offices (used by the simulator, never in real requests).
const DEMO_OFFICES = {};
for (const p of PROVINCES) {
  DEMO_OFFICES[p.id] = [1, 2, 3].map((n) => ({ id: `${p.id}-${n}`, name: `${p.name} Demo Office ${n}`, address: `Calle Ejemplo ${n * 10}, ${p.name} (demo)` }));
}

const findProvince = (id) => PROVINCES.find((p) => p.id === id);
const findProcedure = (id) => PROCEDURES.find((p) => p.id === id);
const findDemoOffice = (id) => Object.values(DEMO_OFFICES).flat().find((o) => o.id === id);

module.exports = { PROVINCES, PROCEDURES, DEMO_OFFICES, OFFICIAL_URL, findProvince, findProcedure, findDemoOffice };
