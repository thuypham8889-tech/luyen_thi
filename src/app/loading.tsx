import { LoadingSkeleton } from "@/components/ui/UxStates";

export default function Loading() {
  return <LoadingSkeleton variant="certificates" count={3} />;
}
