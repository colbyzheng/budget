import { GroupPage } from "../../groups/group-page";

export default function ChapterPage({ params }: PageProps<"/chapters/[id]">) {
  return <GroupPage kind="chapter" id={params.then((p) => p.id)} />;
}
