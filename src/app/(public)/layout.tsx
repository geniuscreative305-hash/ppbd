import React from "react";
import { getCmsSettings } from "@/lib/queries";
import { PublicShell } from "@/components/public/PublicShell";

export default async function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const cms = await getCmsSettings();

  return (
    <PublicShell identity={cms.siteIdentity} contactWa={cms.contactWa}>
      {children}
    </PublicShell>
  );
}

