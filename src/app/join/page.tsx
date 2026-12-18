import type { Metadata } from "next";
import { GroupForm } from "./GroupForm";

export const metadata: Metadata = {
  title: "You're expected, Cadet!",
  description: "Earth developers, the agentic era is already out here. Come aboard.",
};

export default function JoinPage() {
  return <GroupForm />;
}
