// Kuvitteellinen lähtödata. Muokkaa nimiä, osastoja ja tarpeita tästä.
const INITIAL_DATA = {
  departments: [
    {
      id: "asiakaspalvelu",
      name: "Asiakaspalvelu",
      requirements: { A: 2, B: 2 },
    },
    { id: "varasto", name: "Varasto", requirements: { A: 1, B: 1, C: 1 } },
  ],
  employees: [
    { id: 1, name: "Matti Meikäläinen", departments: ["asiakaspalvelu"] },
    { id: 2, name: "Anna Esimerkki", departments: ["asiakaspalvelu"] },
    { id: 3, name: "Laura Laine", departments: ["asiakaspalvelu", "varasto"] },
    { id: 4, name: "Oskari Ojala", departments: ["asiakaspalvelu"] },
    { id: 5, name: "Pekka Pohja", departments: ["varasto"] },
    { id: 6, name: "Sari Salmi", departments: ["varasto"] },
    { id: 7, name: "Janne Järvi", departments: ["varasto"] },
    { id: 8, name: "Emmi Esko", departments: ["varasto", "asiakaspalvelu"] },
  ],
  shifts: {
    A: { name: "Aamuvuoro", start: "07:00", end: "15:00" },
    B: { name: "Iltavuoro", start: "14:00", end: "22:00" },
    C: { name: "Yövuoro", start: "22:00", end: "07:00" },
    D: { name: "Vapaapäivä", start: null, end: null },
  },
  absences: [
    { employeeId: 2, start: "2026-12-08", end: "2026-12-10", reason: "Loma" },
    {
      employeeId: 6,
      start: "2026-12-14",
      end: "2026-12-15",
      reason: "Poissaolo",
    },
  ],
};
