import "@openuidev/react-ui/styles/index.css";

import ProfilePage from "@/bluewater/profile-page";
import type { Metadata } from "next";
import { headers } from "next/headers";

export const metadata: Metadata = {
  title: "Bluewater Vacation Homes | Comparent",
  description: "Vacation rental manager in San Diego, California: ratings, markets, services and size.",
};

export default async function Page() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const protocol = h.get("x-forwarded-proto") ?? "http";
  return <ProfilePage assets={`${protocol}://${host}/bluewater`} />;
}
