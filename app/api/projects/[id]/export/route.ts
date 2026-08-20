// app/api/projects/[id]/export/route.ts — the one permitted route handler:
// streams a zip of all generated documents, the PRD, and the intake JSON.
// The operator session is verified before any project data is read (the
// Convex queries additionally enforce requireOperator server-side).
import { NextRequest, NextResponse } from "next/server";
import JSZip from "jszip";
import { convexAuthNextjsToken } from "@convex-dev/auth/nextjs/server";
import { fetchQuery } from "convex/nextjs";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { buildExportEntries } from "@/components/kickoff/lib/exportBundle";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const token = await convexAuthNextjsToken();
  if (!token) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }

  const { id } = await params;
  const projectId = id as Id<"projects">;

  let project;
  try {
    project = await fetchQuery(api.projects.get, { projectId }, { token });
  } catch {
    return NextResponse.json({ error: "Not authorised." }, { status: 403 });
  }
  if (!project) {
    return NextResponse.json({ error: "Project not found." }, { status: 404 });
  }

  const [documents, intake] = await Promise.all([
    fetchQuery(api.documents.list, { projectId }, { token }),
    fetchQuery(api.intake.get, { projectId }, { token }),
  ]);

  const zip = new JSZip();
  for (const entry of buildExportEntries(documents, intake)) {
    zip.file(entry.name, entry.content);
  }
  const bytes = await zip.generateAsync({ type: "uint8array" });

  return new NextResponse(Buffer.from(bytes), {
    status: 200,
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="${project.slug}-bundle.zip"`,
      "Cache-Control": "no-store",
    },
  });
}
