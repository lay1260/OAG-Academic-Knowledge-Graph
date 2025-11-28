import React, { useState } from 'react'
import ChartCard from '../components/ChartCard'
import CoreNetwork3D from '../components/charts/CoreNetwork3D'
import AuthorCoauthorDandelion from '../components/charts/AuthorCoauthorDandelion'
import TopicPaperTree from '../components/charts/TopicPaperTree'
import './Page.css'
import './Overview.css'

const Networks = () => {
  const [activeChart, setActiveChart] = useState(0)

  const charts = [
    {
      id: 0,
      title: '核心论文关系网络',
      component: CoreNetwork3D,
      position: 'center'
    },
    {
      id: 1,
      title: '作者合著社群',
      component: AuthorCoauthorDandelion,
      position: 'right'
    },
    {
      id: 2,
      title: '主题-论文关联',
      component: TopicPaperTree,
      position: 'left'
    },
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
    
    // 计算相对位置（3个图表：中心1个，周围2个）
    let relativeIndex = currentIndex - activeIndex
    if (relativeIndex < 0) relativeIndex += 3
    
    // 跳过中心位置（索引0），从1开始
    const positions = ['right', 'left']  // 只有左右两个位置
    const positionIndex = (relativeIndex - 1 + 2) % 2
    return positions[positionIndex] || 'right'
  }

  return (
    <div className="overview-page">
      <div className="page-header">
        <h1>网络关系板</h1>
        <p>"Attention Is All You Need" 多维度网络与深度钻取</p>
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
        
        {/* 小图表容器 - 第三板块使用2列布局 */}
        <div className="charts-mini-container charts-mini-container-2cols">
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

export default Networks
