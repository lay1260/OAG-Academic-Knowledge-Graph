import React, { useState } from 'react'
import ChartCard from '../components/ChartCard'
import Galaxy3D from '../components/charts/Galaxy3D'
import OrgVenueSankey from '../components/charts/OrgVenueSankey'
import SpatiotemporalFlow from '../components/charts/SpatiotemporalFlow'
import Pareto3DEnhanced from '../components/charts/Pareto3DEnhanced'
import './Page.css'
import './Overview.css'

const Influence = () => {
  const [activeChart, setActiveChart] = useState(0)

  const charts = [
    {
      id: 0,
      title: '3D分层影响力 · 人才星系图',
      component: Galaxy3D
    },
    {
      id: 1,
      title: '机构→期刊桑基图',
      component: OrgVenueSankey
    },
    {
      id: 2,
      title: '人才-引用 时空耦合流图',
      component: SpatiotemporalFlow
    },
    {
      id: 3,
      title: '帕累托多维分析',
      component: Pareto3DEnhanced
    }
  ]

  const handleChartClick = (chartId) => {
    if (chartId !== activeChart) {
      setActiveChart(chartId)
    }
  }

  const getChartPosition = (chartId) => {
    if (chartId === activeChart) {
      return 'center'
    }
    
    const activeIndex = charts.findIndex(c => c.id === activeChart)
    const currentIndex = charts.findIndex(c => c.id === chartId)
    
    if (currentIndex === activeIndex) {
      return 'center'
    }
    
    let relativeIndex = currentIndex - activeIndex
    const total = charts.length
    if (relativeIndex < 0) relativeIndex += total
    
    const positions = ['top', 'right', 'bottom']
    const positionIndex = (relativeIndex - 1 + positions.length) % positions.length
    return positions[positionIndex] || 'top'
  }

  return (
    <div className="overview-page">
      <div className="page-header">
        <h1>影响力 · 时空耦合板</h1>
        <p>从“论文-作者-机构-期刊”的四维关系出发，结合地理与时间，洞察科研影响力的演化轨迹。</p>
      </div>
      
      <div className="charts-container">
        {/* 中心大图表 */}
        {charts.map((chart) => {
          if (chart.id === activeChart) {
            const ChartComponent = chart.component
            return (
              <ChartCard
                key={chart.id}
                title={chart.title}
                isActive={true}
                position="center"
                onClick={() => handleChartClick(chart.id)}
                style={{
                  display: 'block',
                  opacity: 1,
                  visibility: 'visible'
                }}
              >
                <ChartComponent isActive={true} />
              </ChartCard>
            )
          }
          return null
        })}
        
        {/* 小图表容器 */}
        <div className="charts-mini-container charts-mini-container-3cols">
          {charts.map((chart) => {
            if (chart.id !== activeChart) {
              const ChartComponent = chart.component
              const position = getChartPosition(chart.id)
              return (
                <ChartCard
                  key={chart.id}
                  title={chart.title}
                  isActive={false}
                  position={position}
                  onClick={() => handleChartClick(chart.id)}
                  style={{
                    display: 'block',
                    opacity: 1,
                    visibility: 'visible'
                  }}
                >
                  <ChartComponent isActive={false} />
                </ChartCard>
              )
            }
            return null
          })}
        </div>
      </div>
    </div>
  )
}

export default Influence

