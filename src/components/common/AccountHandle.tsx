import { createElement, type ReactNode } from 'react';

export default function AccountHandle({
  user,
  children,
}: {
  user: { service_admin?: boolean };
  children: ReactNode;
}) {
  if (user.service_admin !== true) return <>{children}</>;
  return (
    <span className="practice-operator-handle">
      <span>{children}</span>
      {createElement('zoj-service-master-badge')}
    </span>
  );
}
