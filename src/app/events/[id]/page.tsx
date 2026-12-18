import { GroupPage } from "../../groups/group-page";

export default function EventPage({ params }: PageProps<"/events/[id]">) {
  return <GroupPage kind="event" id={params.then((p) => p.id)} />;
}
