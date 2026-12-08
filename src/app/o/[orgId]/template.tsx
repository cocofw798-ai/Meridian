/** Re-mounts on every navigation inside an organization: a gentle page entrance. */
export default function OrgTemplate({ children }: { children: React.ReactNode }) {
  return <div className="animate-enter">{children}</div>;
}
