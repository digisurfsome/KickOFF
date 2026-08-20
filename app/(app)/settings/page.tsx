// app/(app)/settings/page.tsx — Kickoff settings: Defaults, Standard Text,
// GitHub. Profile/password moved to /account. The boilerplate AI card is
// intentionally absent: v1 ships with AI_PROVIDER unset and all AI controls
// hidden.
import { DefaultsSection } from "@/components/kickoff/settings/DefaultsSection";
import { GithubSection } from "@/components/kickoff/settings/GithubSection";
import { StandardTextSection } from "@/components/kickoff/settings/StandardTextSection";

export default function SettingsPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-6 md:px-8">
      <div className="mb-6">
        <h1 className="text-xl font-semibold tracking-tight">Settings</h1>
        <p className="mt-0.5 text-sm text-muted-foreground">
          Defaults, Standard Text blocks, and GitHub access.
        </p>
      </div>

      <div className="space-y-10 pb-20 md:pb-6">
        <section>
          <h2 className="text-lg font-semibold">Defaults</h2>
          <p className="mt-0.5 mb-4 text-sm text-muted-foreground">
            Pre-filled into every new project intake.
          </p>
          <DefaultsSection />
        </section>

        <section>
          <h2 className="text-lg font-semibold">Standard Text</h2>
          <p className="mt-0.5 mb-4 text-sm text-muted-foreground">
            The editable blocks used by the document generator. Saving bumps the
            block&apos;s version.
          </p>
          <StandardTextSection />
        </section>

        <section>
          <h2 className="text-lg font-semibold">GitHub</h2>
          <p className="mt-0.5 mb-4 text-sm text-muted-foreground">
            Personal access token for one-tap repo creation from the
            boilerplate template.
          </p>
          <GithubSection />
        </section>
      </div>
    </div>
  );
}
