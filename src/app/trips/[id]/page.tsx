import { GroupPage } from "../../groups/group-page";

export default function TripPage({ params }: PageProps<"/trips/[id]">) {
  return <GroupPage kind="trip" id={params.then((p) => p.id)} />;
}
