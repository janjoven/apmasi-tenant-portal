import { NavLink } from 'react-router-dom'

export function Tabs({ items }: { items: { to: string; label: string }[] }) {
  return (
    <nav className="flex gap-1 border-b border-gray-200">
      {items.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          className={({ isActive }) =>
            `border-b-2 px-4 py-2 text-sm font-medium ${
              isActive ? 'border-brand-orange text-brand-navy' : 'border-transparent text-gray-500 hover:text-brand-navy'
            }`
          }
        >
          {item.label}
        </NavLink>
      ))}
    </nav>
  )
}
