export const CAMBODIA_LOCATIONS = [
  "Banteay Meanchey",
  "Battambang",
  "Kampong Cham",
  "Kampong Chhnang",
  "Kampong Speu",
  "Kampong Thom",
  "Kampot",
  "Kandal",
  "Kep",
  "Koh Kong",
  "Kratie",
  "Mondulkiri",
  "Oddar Meanchey",
  "Pailin",
  "Phnom Penh",
  "Preah Sihanouk",
  "Preah Vihear",
  "Prey Veng",
  "Pursat",
  "Ratanakiri",
  "Siem Reap",
  "Stung Treng",
  "Svay Rieng",
  "Takeo",
  "Tboung Khmum"
];

export function populateLocationSelect(select, { includeAll = false } = {}) {
  if (!select) return;
  select.replaceChildren();
  if (includeAll) {
    select.add(new Option("All locations", "All locations"));
  } else {
    select.add(new Option("Select province", ""));
  }
  CAMBODIA_LOCATIONS.forEach((location) => {
    select.add(new Option(location, location));
  });
}
