import Link from "next/link";

export default function PublicNotFound() {
  return (
    <div id="main">
      <article className="post">
        <header>
          <div className="title">
            <h2>Page not found</h2>
            <p>That story seems to have wandered off.</p>
          </div>
        </header>
        <footer>
          <ul className="actions">
            <li>
              <Link href="/" className="button large">
                Back to the home feed
              </Link>
            </li>
          </ul>
        </footer>
      </article>
    </div>
  );
}
