import { WindChimes } from "@/components/WindChimes";

export default function Home() {
  return (
    <section className="scene">
      <WindChimes />
      <header className="wordmark-pill paper">
        <span className="wordmark">
          fleur<span>de</span>lisa
        </span>
      </header>
      <main className="card paper">
        <h1>Welcome to my Digital Garden</h1>
        <p>This is where I tend to ideas and cultivate my creative practice.</p>
      </main>
      <p className="caption paper">
        Hanafurin: glass wind chimes holding hydrangea blossoms, hung along garden walkways in early summer.
      </p>
    </section>
  );
}
