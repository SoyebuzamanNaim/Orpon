import { TasksList } from "@/features/rescue/operations/tasks";

// PortalShell intentionally omits children while loading or unauthenticated.
export const instant = false;

export default function Page() {
  return <TasksList />;
}
