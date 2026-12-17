import { GroupList } from "../groups/group-list";

export const metadata = { title: "Events · Budget" };
export default function EventsPage() { return <GroupList kind="event" />; }
