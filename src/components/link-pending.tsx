"use client";

import { useLinkStatus } from "next/link";

/** Inside a Link: shows at once that the tap worked while the next page loads. */
export function LinkPending() {
  const { pending } = useLinkStatus();
  return <span className="link-pending" data-pending={pending || undefined} aria-hidden="true" />;
}
