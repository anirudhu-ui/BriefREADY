import type { Metadata } from "next";
import { ReplyForm } from "./ReplyForm";

export const metadata: Metadata = {
  title: "A few quick questions | BriefReady",
  robots: { index: false, follow: false },
};

export default function ReplyPage() {
  return <ReplyForm />;
}
