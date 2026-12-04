/** Today in Colby's timezone as YYYY-MM-DD (servers run in UTC, which is tomorrow after 7pm ET). */
export function todayLocal(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date());
}
