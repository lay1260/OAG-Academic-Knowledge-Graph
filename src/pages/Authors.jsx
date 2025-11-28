import React, { useState } from 'react'
import ChartCard from '../components/ChartCard'
import AuthorOrgFlowSankey from '../components/charts/AuthorOrgFlowSankey'
import AuthorRadarProfile from '../components/charts/AuthorRadarProfile'
import TeamSizeEvolution from '../components/charts/TeamSizeEvolution'
import CooperationDoubleRing from '../components/charts/CooperationDoubleRing'
import OrgCollabChordHeatmap from '../components/charts/OrgCollabChordHeatmap'
import './Page.css'
import './Overview.css'

const Authors = () => {
  const [activeChart, setActiveChart] = useState(0)

  const charts = [
    {
      id: 0,
      title: '作者机构流动时空双维桑基图',
      component: AuthorOrgFlowSankey,
      position: 'center'
    },
    {
      id: 1,
      title: '作者多维度画像动态聚类雷达看板',
      component: AuthorRadarProfile,
      position: 'top'
    },
    {
      id: 2,
      title: '团队规模演化 3D 分层热力直方图',
      component: TeamSizeEvolution,
      position: 'right'
    },
    {
      id: 3,
      title: '核心-边缘双环合作网络圈图',
      component: CooperationDoubleRing,
      position: 'bottom'
    },
    {
      id: 4,
      title: '跨机构合作模式和弦热力图',
      component: OrgCollabChordHeatmap,
      position: 'left'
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
    if (relativeIndex < 0) relativeIndex += 5
    
    const positions = ['top', 'right', 'bottom', 'left']
    const positionIndex = (relativeIndex - 1 + 4) % 4
    return positions[positionIndex] || 'top'
  }

  return (
    <div className="overview-page">
      <div className="page-header">
        <h1>人才生态板</h1>
        <p>人才画像、流动与合作 - 分析作者职业轨迹、团队规模、跨机构流动、合作模式</p>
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
        <div className="charts-mini-container">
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

export default Authors

