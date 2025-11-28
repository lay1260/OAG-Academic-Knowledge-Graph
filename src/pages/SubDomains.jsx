import React, { useState } from 'react'
import ChartCard from '../components/ChartCard'
import HotspotEvolutionSankey from '../components/charts/HotspotEvolutionSankey'
import CSSubtopicRing from '../components/charts/CSSubtopicRing'
import DomainEvolution from '../components/charts/DomainEvolution'
import CrossDomainRose from '../components/charts/CrossDomainRose'
import KeywordCooccurrence3D from '../components/charts/KeywordCooccurrence3D'
import './Page.css'
import './Overview.css'

const SubDomains = () => {
  const [activeChart, setActiveChart] = useState(0)

  const charts = [
    {
      id: 0,
      title: '热点演化动态分层桑基图',
      component: HotspotEvolutionSankey,
      position: 'center'
    },
    {
      id: 1,
      title: 'CS子主题环形面积流图',
      component: CSSubtopicRing,
      position: 'top'
    },
    {
      id: 2,
      title: '领域演化双轴差异折线图',
      component: DomainEvolution,
      position: 'right'
    },
    {
      id: 3,
      title: '跨学科环形分层玫瑰图',
      component: CrossDomainRose,
      position: 'bottom'
    },
    {
      id: 4,
      title: '3D关键词共现聚类网络图',
      component: KeywordCooccurrence3D,
      position: 'left'
    }
  ]

  const handleChartClick = (chartId) => {
    if (chartId !== activeChart) {
      setActiveChart(chartId)
    }
  }

  // 计算每个图表的位置
  const getChartPosition = (chartId) => {
    if (chartId === activeChart) {
      return 'center'
    }
    
    // 找到当前激活图表的位置
    const activeIndex = charts.findIndex(c => c.id === activeChart)
    const currentIndex = charts.findIndex(c => c.id === chartId)
    
    // 如果当前图表是激活的，返回center
    if (currentIndex === activeIndex) {
      return 'center'
    }
    
    // 定义固定的位置映射（5个图表：中心1个，周围4个）
    // 根据索引顺序分配位置：0=center, 1=top, 2=right, 3=bottom, 4=left
    const positionMap = ['center', 'top', 'right', 'bottom', 'left']
    
    // 当某个图表在中心时，其他图表按顺序分布在周围
    // 计算相对位置
    let relativeIndex = currentIndex - activeIndex
    if (relativeIndex < 0) relativeIndex += 5
    
    // 跳过中心位置（索引0），从1开始
    const positions = ['top', 'right', 'bottom', 'left']
    const positionIndex = (relativeIndex - 1 + 4) % 4
    return positions[positionIndex] || 'top'
  }

  return (
    <div className="overview-page">
      <div className="page-header">
        <h1>领域纵深板</h1>
        <p>学科细分与跨域关联深挖 - 展示研究热点演化、领域竞争格局、关键词关联网络</p>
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

export default SubDomains
