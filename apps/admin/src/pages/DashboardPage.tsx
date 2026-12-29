import { VisitorsPage } from "./VisitorsPage";

// The reference admin treats the visitor/submission dashboard as its landing
// screen (`/` and `/admin`), with daily stats in the header. Keep `/dashboard`
// on the same reference layout so login lands 1:1 on the reference experience.
export function DashboardPage() {
  return <VisitorsPage />;
}
