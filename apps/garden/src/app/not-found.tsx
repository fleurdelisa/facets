import Link from "next/link";

export default function NotFound() {
  return (
    <main className="not-found">
      <h1>Nothing grows here</h1>
      <p>That page doesn&rsquo;t exist, or it hasn&rsquo;t been planted yet.</p>
      <Link href="/">← Back to the garden</Link>
    </main>
  );
}
