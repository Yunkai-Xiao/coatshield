import { NotFoundBody } from "@/components/NotFoundBody";

// Rendered by notFound() inside the default layout (e.g. an unknown template slug).
export default function NotFound() {
  return <NotFoundBody standalone={false} />;
}
