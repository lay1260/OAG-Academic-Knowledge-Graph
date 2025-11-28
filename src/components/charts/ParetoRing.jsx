import React, { useEffect, useRef, useState } from 'react'
import * as echarts from 'echarts'
import { getParetoEnhanced } from '../../services/dataService'
import './Chart.css'

const ParetoRing = ({ isActive }) => {
  const chartRef = useRef(null)
  const chartInstance = useRef(null)
  const [selectedDomain, setSelectedDomain] = useState('all')

  useEffect(() => {
    if (!chartRef.current) return

    const loadData = async () => {
      try {
        const paretoData = await getParetoEnhanced()
        
        if (!paretoData || !paretoData.groups || paretoData.groups.length === 0) {
          console.warn('帕累托数据为空')
          return
        }
        
        renderChart(paretoData, selectedDomain)
      } catch (error) {
        console.error('加载帕累托数据失败:', error)
      }
    }
    
    loadData()
    
    return () => {
      if (chartInstance.current) {
        chartInstance.current.dispose()
        chartInstance.current = null
      }
    }
  }, [isActive, selectedDomain])

  const renderChart = (paretoData, domain) => {
    if (!chartRef.current) return
    
    if (chartInstance.current) {
      chartInstance.current.dispose()
    }
    
    chartInstance.current = echarts.init(chartRef.current)
    
    // 使用新数据格式：明确标记的head_groups和tail_groups
    const groups = paretoData.groups || []
    const headGroups = paretoData.head_groups || groups.slice(0, 20)
    const tailGroups = paretoData.tail_groups || groups.slice(20)
    const paretoCriticalGroupId = paretoData.pareto_critical_group_id
    const headCitationPct = paretoData.head_citation_pct || (headGroups[headGroups.length - 1]?.citation_cum_pct || 0)
    
    // 构建环形数据（内环：论文占比，外环：引用占比）
    const innerData = groups.map((group, index) => ({
      name: `${index + 1}%`,
      value: 1, // 每个扇区代表1%论文
      paperPct: group.paper_cum_pct || 0,
      citationPct: group.citation_cum_pct || 0,
      isHead: group.group_id < 20, // 使用group_id判断
      isCritical: group.group_id === paretoCriticalGroupId // 标记临界点
    }))
    
    const outerData = groups.map((group, index) => ({
      name: `${index + 1}%`,
      value: group.citation_cum_pct || 0,
      paperPct: group.paper_cum_pct || 0,
      citationPct: group.citation_cum_pct || 0,
      isHead: group.group_id < 20,
      isCritical: group.group_id === paretoCriticalGroupId
    }))
    
    // 长尾数据（80%-100%）
    const tailData = tailGroups.map((group, index) => ({
      name: `${80 + index + 1}%`,
      value: group.citation_cum_pct - (groups[79]?.citation_cum_pct || 0),
      paperPct: group.paper_cum_pct - (groups[79]?.paper_cum_pct || 0),
      citationPct: group.citation_cum_pct - (groups[79]?.citation_cum_pct || 0)
    }))
    
    const option = {
      title: {
        text: '影响力分层环形帕累托图',
        subtext: `头部20%论文贡献引用占比: ${headCitationPct.toFixed(1)}%${paretoCriticalGroupId !== null && paretoCriticalGroupId !== undefined ? ` | 帕累托临界点: 第${paretoCriticalGroupId}组` : ''}`,
        left: 'center',
        top: 10,
        textStyle: {
          fontSize: isActive ? 18 : 14,
          color: '#87CEEB'
        },
        subtextStyle: {
          fontSize: isActive ? 14 : 12,
          color: '#87CEEB'
        }
      },
      tooltip: {
        trigger: 'item',
        formatter: (params) => {
          const data = params.data
          return `${params.name}<br/>论文占比: ${data.paperPct?.toFixed(2) || 0}%<br/>引用占比: ${data.citationPct?.toFixed(2) || 0}%`
        }
      },
      legend: {
        show: false
      },
      series: [
        // 内环：论文占比
        {
          name: '论文占比',
          type: 'pie',
          radius: isActive ? ['30%', '50%'] : ['25%', '40%'],
          center: isActive ? ['25%', '55%'] : ['25%', '50%'],
          data: innerData,
          itemStyle: {
            color: (params) => {
              return params.data.isHead ? '#1E88E5' : '#E0E0E0'
            },
            borderColor: (params) => {
              return params.data.isHead ? '#fff' : 'transparent'
            },
            borderWidth: (params) => {
              return params.data.isHead ? 2 : 0
            }
          },
          label: {
            show: false
          },
          emphasis: {
            itemStyle: {
              shadowBlur: 10,
              shadowOffsetX: 0,
              shadowColor: 'rgba(0, 0, 0, 0.5)'
            }
          }
        },
        // 外环：引用占比
        {
          name: '引用占比',
          type: 'pie',
          radius: isActive ? ['55%', '75%'] : ['45%', '65%'],
          center: isActive ? ['25%', '55%'] : ['25%', '50%'],
          data: outerData,
          itemStyle: {
            color: (params) => {
              const pct = params.data.citationPct || 0
              // 蓝色渐变
              const intensity = Math.min(1, pct / 100)
              const r = Math.floor(30 + intensity * 195)
              const g = Math.floor(136 + intensity * 119)
              const b = Math.floor(229 + intensity * 26)
              return `rgb(${r}, ${g}, ${b})`
            }
          },
          label: {
            show: false
          },
          emphasis: {
            itemStyle: {
              shadowBlur: 10,
              shadowOffsetX: 0,
              shadowColor: 'rgba(0, 0, 0, 0.5)'
            }
          }
        },
        // 长尾聚焦区（右侧条形图）
        {
          name: '长尾聚焦',
          type: 'bar',
          xAxisIndex: 0,
          yAxisIndex: 0,
          data: tailData.map(d => d.citationPct),
          itemStyle: {
            color: '#9E9E9E',
            opacity: 0.6
          }
        }
      ],
      xAxis: [
        {
          type: 'category',
          data: tailData.map(d => d.name),
          position: 'bottom',
          gridIndex: 0,
          show: true
        }
      ],
      yAxis: [
        {
          type: 'value',
          gridIndex: 0,
          show: true,
          name: '引用占比(%)'
        }
      ],
      grid: [
        {
          left: isActive ? '60%' : '55%',
          right: isActive ? '10%' : '8%',
          top: isActive ? '20%' : '25%',
          bottom: isActive ? '10%' : '15%'
        }
      ]
    }
    
    chartInstance.current.setOption(option)
    
    // 响应式调整
    const handleResize = () => {
      if (chartInstance.current) {
        chartInstance.current.resize()
      }
    }
    
    window.addEventListener('resize', handleResize)
    
    return () => {
      window.removeEventListener('resize', handleResize)
    }
  }

  return (
    <div className="chart-container">
      <div ref={chartRef} style={{ width: '100%', height: isActive ? '600px' : '280px' }}></div>
    </div>
  )
}

export default ParetoRing

