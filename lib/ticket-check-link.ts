export function ticketCheckerHref(date?: string, ticket?: string) {
  const query = new URLSearchParams();
  if (date && /^\d{4}-\d{2}-\d{2}$/.test(date)) query.set("date", date);
  if (ticket && /^[0-9๐-๙၀-၉]{6}$/.test(ticket)) query.set("ticket", ticket);
  return `/${query.size ? `?${query}` : ""}#ticket-checker`;
}
