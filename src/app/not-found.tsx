import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="content-row">
      <div className="prose">
        <h1>Page not found</h1>
        <p>That page does not exist. Try the <Link href="/">home page</Link> or press <kbd>/</kbd> to search.</p>
      </div>
    </div>
  );
}
