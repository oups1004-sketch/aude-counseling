import AdminHeader from "./AdminHeader";

import "./bulk.css";
import "./workspace.css";
import "./intake-colors.css";
import "./admin-design.css";
import "./office.css";
import "./type.css";
import "./finish.css";
import "./office-system.css";

export default function AdminLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <div className="adminShell adminDesign officeFrame" suppressHydrationWarning>
    <script dangerouslySetInnerHTML={{__html:`
      try {
        const frame = document.currentScript.parentElement;
        const age = Date.now() - Number(sessionStorage.getItem('aude:welcome'));
        if (location.pathname === '/admin' && age >= 0 && age < 30000 && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
          frame.dataset.arriving = 'true';
          setTimeout(() => delete frame.dataset.arriving, 10000);
        }
      } catch {}
    `}} />
    <AdminHeader />
    {children}
  </div>;
}


