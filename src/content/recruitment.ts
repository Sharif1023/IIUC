export function isOpenVacancy(
  item: { kind: string; meta: Record<string, string> },
  campusDay: string,
) {
  const { closesOn, section, vacancyState } = item.meta;
  if (item.kind !== "vacancy" || section !== "careers" || vacancyState !== "open") return false;
  if (!closesOn) return true;
  const deadline = new Date(closesOn + "T00:00:00Z");
  return /^\d{4}-\d{2}-\d{2}$/.test(closesOn) &&
    Number.isFinite(deadline.getTime()) && deadline.toISOString().slice(0, 10) === closesOn &&
    closesOn >= campusDay;
}
