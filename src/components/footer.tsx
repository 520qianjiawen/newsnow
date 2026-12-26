import { Link } from "@tanstack/react-router"

export function Footer() {
  const year = new Date().getFullYear()
  const displayYear = year === 2024 ? "2024" : `2024-${year}`

  return (
    <span>
      <Link to="/" className="hover:underline">
        新闻与实时热搜
      </Link>
      <span>
        {" "}
        ©
        {displayYear}
        {" "}
        By
        {" "}
      </span>
      <a href="https://www.neutemu.com/" target="_blank" rel="noopener noreferrer" className="hover:underline">
        Neutemu
      </a>
    </span>
  )
}
