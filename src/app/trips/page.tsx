import { GroupList } from "../groups/group-list";

export const metadata = { title: "Trips · Budget" };
export default function TripsPage() { return <GroupList kind="trip" />; }
