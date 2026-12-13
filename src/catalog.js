// Demo reference data. Office names and addresses are fictional.
// Procedure names are simplified versions of common Cita Previa trámites.
const PROVINCES = [
  { id: 'madrid', name: 'Madrid' },
  { id: 'barcelona', name: 'Barcelona' },
  { id: 'valencia', name: 'Valencia' },
  { id: 'malaga', name: 'Málaga' },
  { id: 'alicante', name: 'Alicante' },
];

const PROCEDURES = [
  { id: 'fingerprints', en: 'Police: fingerprints (TIE issue)', es: 'Policía: toma de huellas (expedición de TIE)' },
  { id: 'nie', en: 'Police: NIE assignment', es: 'Policía: asignación de NIE' },
  { id: 'eu_certificate', en: 'Police: EU citizen registration certificate', es: 'Policía: certificado de registro de ciudadano UE' },
  { id: 'tie_collection', en: 'Police: TIE card collection', es: 'Policía: recogida de TIE' },
];

const OFFICES = {};
for (const p of PROVINCES) {
  OFFICES[p.id] = [1, 2, 3].map((n) => ({
    id: `${p.id}-${n}`,
    name: `${p.name} Demo Office ${n}`,
    address: `Calle Ejemplo ${n * 10}, ${p.name} (demo address)`,
  }));
}

const findOffice = (id) => Object.values(OFFICES).flat().find((o) => o.id === id);
const findProvince = (id) => PROVINCES.find((p) => p.id === id);
const findProcedure = (id) => PROCEDURES.find((p) => p.id === id);

module.exports = { PROVINCES, PROCEDURES, OFFICES, findOffice, findProvince, findProcedure };
