import type { ReactNode } from "react";
import { ProductIcon, type ProductIconName } from "./product-icon";

export function PageHeading({
  title,
  children,
  actions,
  icon,
  level = 1,
}: {
  title: ReactNode;
  children?: ReactNode;
  actions?: ReactNode;
  icon?: ProductIconName;
  level?: 1 | 2;
}) {
  return (
    <header className="page-heading page-heading-component">
      <div className="page-heading-copy">
        {icon && (
          <span className="page-heading-icon">
            <ProductIcon name={icon} size={25} />
          </span>
        )}
        <div>
          {level === 1 ? <h1>{title}</h1> : <h2>{title}</h2>}
          {children && <div className="page-description">{children}</div>}
        </div>
      </div>
      {actions && <div className="actions page-heading-actions">{actions}</div>}
    </header>
  );
}
