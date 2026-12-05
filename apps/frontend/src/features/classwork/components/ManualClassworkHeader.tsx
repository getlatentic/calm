export function ManualClassworkHeader() {
  return (
    <header className="space-y-1">
      <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">
        Manual classwork
      </p>
      <h1 className="text-2xl font-semibold text-foreground">Enter the lesson&apos;s classwork</h1>
      <p className="text-sm text-muted-foreground">
        Transcribe the classwork the teacher already gave, tagged to this lesson&apos;s objectives.
        It becomes the post-class diagnostic — no separate assessment is generated.
      </p>
    </header>
  );
}
