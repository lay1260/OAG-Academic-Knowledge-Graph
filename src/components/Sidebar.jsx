import React from 'react'
import './Sidebar.css'

const Sidebar = ({ activePage, onPageChange, pages }) => {
  const pageIcons = {
    overview: '📊',
    subdomains: '🔬',
    networks: '🕸️',
    influence: '📈'
  }

  return (
    <aside className="sidebar">
      <div className="sidebar-header">
        <div className="logo">
          <div className="logo-icon">📚</div>
          <div className="logo-text">
            <h1>OAG</h1>
            <p>学术可视化系统</p>
          </div>
        </div>
      </div>
      <nav className="sidebar-nav">
        {Object.entries(pages).map(([key, { name }]) => (
          <button
            key={key}
            className={`nav-item ${activePage === key ? 'active' : ''}`}
            onClick={() => onPageChange(key)}
          >
            <span className="nav-icon">{pageIcons[key]}</span>
            <span className="nav-text">{name}</span>
            {activePage === key && <div className="nav-indicator" />}
          </button>
        ))}
      </nav>
      <div className="sidebar-footer">
        <div className="footer-info">
          <p>数据范围: 2000-2024</p>
        </div>
      </div>
    </aside>
  )
}

export default Sidebar

