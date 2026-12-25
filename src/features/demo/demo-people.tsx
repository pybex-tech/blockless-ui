"use client";

import { previewAs } from "@/lib/mock/server";
import { loadPage } from "@/lib/session";
import { Avatar } from "@/components/bits";

/** Only for the review of the mock. Remove this folder when the real backend is wired in. */
export const DEMO_PEOPLE = [
  { id: "rohan", name: "Rohan Deshmukh", role: "Employee", phone: "+91 55501 04821" },
  { id: "meera", name: "Meera Joshi", role: "Manager", phone: "+91 55501 04102" },
  { id: "sameer", name: "Sameer Khanna", role: "Admin", phone: "+91 55501 00101" },
];

export function viewAs(id: string) {
  previewAs(id);
  loadPage("/"); // a full load, so nothing of the last person stays on screen
}

export function DemoPeople() {
  return (
    <div className="mt-10 border-t border-line pt-6">
      <h2 className="text-base">Look around the demo as</h2>
      <ul className="mt-3 flex flex-col gap-2">
        {DEMO_PEOPLE.map((person) => (
          <li key={person.id}>
            <button type="button" onClick={() => viewAs(person.id)} className="flex min-h-14 w-full items-center gap-3 rounded-control bg-page px-3 text-left hover:bg-line">
              <Avatar person={person} /><span className="min-w-0 flex-1"><span className="block font-semibold">{person.name}</span><span className="block text-sm text-muted">{person.role} · {person.phone}</span></span>
            </button>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-sm text-muted">Or type one of these numbers above. The code is 123456. With Kavya&apos;s number, +91 55501 07736, you also see what a new employee is asked first.</p>
    </div>
  );
}
