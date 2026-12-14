// Categories shown to buyers and sellers, in the order the admin set (Admin → Categories).
// The API marks them with in_catalog; older seed categories stay for products already filed there.
export function catalogCategories(categories) {
  const list = Array.isArray(categories) ? categories : [];
  return list
    .filter((c) => c.in_catalog)
    .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0) || a.name.localeCompare(b.name));
}
