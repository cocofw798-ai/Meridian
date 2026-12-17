/** Re-mounts on every navigation inside an organization: the page rises into view. */
export default function OrgTemplate({ children }: { children: React.ReactNode }) {
  return <div className="animate-page">{children}</div>;
}
