import React from 'react'
import './ChartCard.css'

const ChartCard = ({ 
  title, 
  children, 
  isActive, 
  onClick,
  position = 'center', // 'center' | 'top' | 'right' | 'bottom' | 'left'
  style = {}
}) => {
  return (
    <div 
      className={`chart-card ${isActive ? 'active' : ''} position-${position}`}
      onClick={onClick}
      style={style}
    >
      <div className="chart-header">
        <h3>{title}</h3>
      </div>
      <div className="chart-content">
        {children}
      </div>
    </div>
  )
}

export default ChartCard

