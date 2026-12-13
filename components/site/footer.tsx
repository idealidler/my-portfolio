import Link from "next/link";

export function Footer() {
  return (
    <footer className="border-t border-border py-8">
      <div className="flex flex-col gap-4 text-sm text-ink-muted sm:flex-row sm:items-center sm:justify-between">
        <p>Akshay Jain &copy; {new Date().getFullYear()}</p>
        <div className="flex flex-wrap items-center gap-5">
          <Link href="/" className="hover:text-accent">
            Home
          </Link>
          <Link href="/recruiter-fit" className="hover:text-accent">
            Recruiter Tool
          </Link>
          <Link href="/akshaygpt" className="hover:text-accent">
            AkshayGPT
          </Link>
          <a href="/resume.pdf" className="hover:text-accent">
            Resume PDF
          </a>
        </div>
      </div>
    </footer>
  );
}
