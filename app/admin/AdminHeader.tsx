import Link from "next/link";
import {
  House,
  Inbox,
  Users,
  CalendarDays,
  Wallet,
  ChartNoAxesColumn,
  ArrowUpRight,
} from "lucide-react";

const sections = [
  { key: "home", href: "/admin", label: "홈", icon: House },
  { key: "intake", href: "/admin/inbox", label: "접수관리", icon: Inbox },
  {
    key: "calendar",
    href: "/admin/calendar",
    label: "일정관리",
    icon: CalendarDays,
  },
  { key: "clients", href: "/admin/clients", label: "내담자", icon: Users },
  {
    key: "assessments",
    href: "/admin/assessments",
    label: "심리검사",
    icon: ChartNoAxesColumn,
  },
  { key: "finance", href: "/admin/finance", label: "수납·지출", icon: Wallet },
] as const;

type Section = (typeof sections)[number]["key"];

export default function AdminHeader({
  active,
  onLogout,
}: {
  active: Section;
  onLogout?: () => void;
}) {
  return (
    <header className="officeNav">
      <Link href="/admin" className="officeLogo">
        AUDE <span>Office</span>
      </Link>
      <nav aria-label="관리 메뉴">
        {sections.map(({ key, href, label, icon: Icon }) => (
          <Link
            key={key}
            href={href}
            aria-current={active === key ? "page" : undefined}
          >
            <Icon size={19} strokeWidth={1.7} />
            {label}
          </Link>
        ))}
      </nav>
      <div className="officeUtilities">
        <Link href="/" target="_blank" rel="noopener noreferrer">
          홈페이지 보기 <ArrowUpRight size={15} />
        </Link>
        {onLogout && (
          <button type="button" onClick={onLogout}>
            로그아웃
          </button>
        )}
      </div>
    </header>
  );
}
