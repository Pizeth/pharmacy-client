"use client";

import { useEffect } from "react";
import { legacyAdminDestination } from "./legacyAdminDestination";

export default function Page() {
  useEffect(() => {
    window.location.replace(legacyAdminDestination(window.location.hash));
  }, []);

  return <a href="/admin/users">Continue to Users</a>;
}
