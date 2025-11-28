import React, { useState } from 'react'
import ChartCard from '../components/ChartCard'
import YearlyPaperProduction from '../components/charts/YearlyPaperProduction'
import YearlyCitations from '../components/charts/YearlyCitations'
import TopicShare from '../components/charts/TopicShare'
import TopOrgs from '../components/charts/TopOrgs'
import KeywordTimeline from '../components/charts/KeywordTimeline'
import './Overview.css'

const Overview = () => {
  const [activeChart, setActiveChart] = useState(0)

  const charts = [
    {
      id: 0,
      title: '年度论文产量',
      component: YearlyPaperProduction,
      position: 'center'
    },
    {
      id: 1,
      title: '年度累计引用与平均引用',
      component: YearlyCitations,
      position: 'top'
    },
    {
      id: 2,
      title: '领域（主题）份额',
      component: TopicShare,
      position: 'right'
    },
    {
      id: 3,
      title: '机构Top排行榜',
      component: TopOrgs,
      position: 'bottom'
    },
    {
      id: 4,
      title: '主题/关键词热度时间轴',
      component: KeywordTimeline,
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
        <h1>概览板</h1>
        <p>总体趋势与宏观指标 - 展示2000年后学术生态的宏观走向</p>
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

export default Overview
