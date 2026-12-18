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
  return <div className="adminShell adminDesign officeFrame">
    <AdminHeader />
    {children}
  </div>;
}


