const INITIAL_DATA = {
  departments: [
    { id: "internal", name: "Sisäinen kehitys", minimumStaff: 4 },
    { id: "ecommerce", name: "Verkkokauppa", minimumStaff: 4 },
  ],
  employees: [
    { id: 1, name: "H01 – Aino", departments: ["internal"] },
    { id: 2, name: "H02 – Elias", departments: ["internal"] },
    { id: 3, name: "H03 – Noora", departments: ["internal"] },
    { id: 4, name: "H04 – Oliver", departments: ["internal"] },
    { id: 5, name: "H05 – Sofia", departments: ["internal"] },
    { id: 6, name: "H06 – Eetu", departments: ["ecommerce"] },
    { id: 7, name: "H07 – Iida", departments: ["ecommerce"] },
    { id: 8, name: "H08 – Leo", departments: ["ecommerce"] },
    { id: 9, name: "H09 – Mila", departments: ["ecommerce"] },
    { id: 10, name: "H10 – Noel", departments: ["ecommerce"] },
    { id: 11, name: "H11 – Veera", departments: ["ecommerce"] },
    { id: 12, name: "H12 – Alex", departments: ["internal", "ecommerce"] },
    { id: 13, name: "H13 – Emilia", departments: ["internal", "ecommerce"] },
    { id: 14, name: "H14 – Leevi", departments: ["internal", "ecommerce"] },
  ],
  absences: [],
};
