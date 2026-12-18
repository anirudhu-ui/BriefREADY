import type { Metadata } from "next";
import { ApproveView } from "./ApproveView";

export const metadata: Metadata = {
  title: "Approve a brief | BriefReady",
  robots: { index: false, follow: false },
};

export default function ApprovePage() {
  return <ApproveView />;
}
