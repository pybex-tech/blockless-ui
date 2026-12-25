import { Chips } from "@/components/ui/field";

export function StatusChips({ value, onChange }: { value: string; onChange: (status: string) => void }) {
  return (
    <Chips label="Status" value={value} onChange={onChange}
      choices={[{ value: "", label: "All" }, { value: "BLOCKED", label: "Blocked" }, { value: "ON_TRACK", label: "On track" }, { value: "COMPLETED", label: "Completed" }, { value: "PENDING", label: "Pending" }]} />
  );
}
