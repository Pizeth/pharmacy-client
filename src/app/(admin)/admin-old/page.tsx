"use client";

import Link from "next/link";
import { useEffect } from "react";
import { legacyAdminDestination } from "./legacyAdminDestination";

export default function Page() {
  useEffect(() => {
    window.location.replace(legacyAdminDestination(window.location.hash));
  }, []);

  return <Link href="/admin/users">Continue to Users</Link>;
}
