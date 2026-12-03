import { NavLink } from "react-router-dom";
import "./BottomNav.css";
import PixelIcon from "./PixelIcon";

const NAV_ITEMS = [
  { to: "/", label: "Companion", icon: "pumpkin" },
  { to: "/deals", label: "Deals", icon: "tag" },
  { to: "/feed", label: "Feed", icon: "receipt" },
  { to: "/savings", label: "Savings", icon: "coin" },
  { to: "/settings", label: "Settings", icon: "gear" },
] as const;

export default function BottomNav() {
  return (
    <nav className="bottom-nav" aria-label="Main navigation">
      {NAV_ITEMS.map(({ to, label, icon }) => (
        <NavLink
          key={to}
          to={to}
          end={to === "/"}
          data-testid={`nav-${label.toLowerCase()}`}
          className={({ isActive }) =>
            ["bottom-nav__item", isActive ? "bottom-nav__item--active" : ""].join(" ").trim()
          }
        >
          <span className="bottom-nav__icon">
            <PixelIcon name={icon} />
          </span>
          <span className="bottom-nav__label">{label}</span>
        </NavLink>
      ))}
    </nav>
  );
}
