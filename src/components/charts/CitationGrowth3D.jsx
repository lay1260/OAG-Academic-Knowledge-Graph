import React, { useEffect, useRef, useState } from 'react'
import * as echarts from 'echarts'
import { getCorePaperCitationGrowth } from '../../services/dataService'

// 领域颜色映射（复用Stage5颜色体系）
const domainColors = {
  'Computer Science': '#1E88E5',
  'Mathematics': '#43A047',
  'Physics': '#F18F01',
  'Chemistry': '#C73E1D',
  'Biology': '#6A994E',
  'Medicine': '#BC4749',
  'Public Health': '#06A77D',
  'Neuroscience': '#7B2CBF',
  'Economics': '#FFB300',
  'Business & Management': '#E91E63',
  'Other': '#9E9E9E'
}

const CitationGrowth3D = ({ isActive }) => {
  const chartRef = useRef(null)
  const chartInstance = useRef(null)
  const [citationData, setCitationData] = useState(null)
  const [selectedYear, setSelectedYear] = useState(null)
  const [selectedDomain, setSelectedDomain] = useState(null)

  useEffect(() => {
    loadData()
  }, [])

  useEffect(() => {
    if (citationData && chartRef.current) {
      initChart()
    }
    return () => {
      if (chartInstance.current) {
        chartInstance.current.dispose()
        chartInstance.current = null
      }
    }
  }, [citationData, selectedYear, selectedDomain, isActive])

  const loadData = async () => {
    try {
      const data = await getCorePaperCitationGrowth()
      setCitationData(data)
    } catch (error) {
      console.error('加载引用增长数据失败:', error)
    }
  }

  const initChart = () => {
    if (!chartRef.current || !citationData) return

    if (chartInstance.current) {
      chartInstance.current.dispose()
    }

    chartInstance.current = echarts.init(chartRef.current)

    // 适配v3数据格式：by_year_domain 或旧格式 by_year
    const byYearDomain = citationData.by_year_domain || {}
    const byYear = citationData.by_year || {}
    
    // 优先使用v3格式
    const dataSource = Object.keys(byYearDomain).length > 0 ? byYearDomain : byYear
    const years = Object.keys(dataSource).sort().map(Number)
    
    if (years.length === 0) {
      chartInstance.current.setOption({
        backgroundColor: 'transparent',
        title: {
          text: '暂无数据',
          left: 'center',
          top: 'middle',
          textStyle: { color: '#87CEEB' }
        }
      })
      return
    }

    // 获取所有领域
    const allDomains = new Set()
    Object.values(dataSource).forEach(yearData => {
      // v3格式：yearData直接是 {domain: count}
      // 旧格式：yearData.by_domain
      const domains = yearData.by_domain || yearData || {}
      Object.keys(domains).forEach(domain => {
        allDomains.add(domain)
      })
    })
    const domainList = Array.from(allDomains).sort()

    // 构建堆叠柱状图数据（2D模拟3D效果）
    const series = []

    domainList.forEach((domain) => {
      const domainData = []
      years.forEach((year) => {
        const yearData = dataSource[String(year)]
        // v3格式：yearData直接是 {domain: count}
        // 旧格式：yearData.by_domain[domain]
        const count = yearData?.by_domain?.[domain] || yearData?.[domain] || 0
        domainData.push(count)
      })

      series.push({
        name: domain,
        type: 'bar',
        stack: 'citation',
        data: domainData,
        itemStyle: {
          color: domainColors[domain] || domainColors['Other'],
          opacity: selectedDomain && selectedDomain !== domain ? 0.3 : 1
        },
        emphasis: {
          itemStyle: {
            color: domainColors[domain] || domainColors['Other']
          }
        }
      })
    })

    const option = {
      backgroundColor: 'transparent',
      tooltip: {
        trigger: 'axis',
        axisPointer: {
          type: 'shadow'
        },
        formatter: (params) => {
          let result = `<div style="padding: 10px;"><div style="font-weight: bold; margin-bottom: 5px;">${params[0].axisValue}年</div>`
          let total = 0
          params.forEach(param => {
            if (param.value > 0) {
              result += `<div style="margin-bottom: 3px;">
                <span style="display: inline-block; width: 10px; height: 10px; background: ${param.color}; margin-right: 5px;"></span>
                ${param.seriesName}: ${param.value}
              </div>`
              total += param.value
            }
          })
          result += `<div style="margin-top: 5px; font-weight: bold; border-top: 1px solid rgba(255,255,255,0.3); padding-top: 5px;">总计: ${total}</div></div>`
          return result
        }
      },
      grid: {
        left: isActive ? '10%' : '8%',
        right: isActive ? '20%' : '15%',
        top: isActive ? '15%' : '12%',
        bottom: isActive ? '15%' : '25%'
      },
      xAxis: {
        type: 'category',
        data: years,
        name: '年份',
        nameTextStyle: { color: '#87CEEB' },
        axisLabel: { color: '#87CEEB', rotate: isActive ? 0 : -45 },
        axisLine: { lineStyle: { color: '#87CEEB' } }
      },
      yAxis: {
        type: 'value',
        name: '引用数',
        nameTextStyle: { color: '#87CEEB' },
        axisLabel: { color: '#87CEEB' },
        axisLine: { lineStyle: { color: '#87CEEB' } },
        splitLine: {
          lineStyle: { color: 'rgba(135, 206, 235, 0.1)' }
        }
      },
      series: series,
      legend: {
        data: domainList,
        orient: isActive ? 'vertical' : 'horizontal',
        right: isActive ? 10 : 'auto',
        top: isActive ? 'center' : 'top',
        left: isActive ? 'auto' : 'center',
        textStyle: { color: '#87CEEB', fontSize: isActive ? 12 : 10 },
        selectedMode: 'single',
        selected: selectedDomain ? { [selectedDomain]: true } : {},
        itemWidth: isActive ? 25 : 20,
        itemHeight: isActive ? 14 : 12
      }
    }

    chartInstance.current.setOption(option, true)

    // 图例点击事件
    chartInstance.current.on('legendselectchanged', (params) => {
      const selected = params.selected
      const selectedDomains = Object.keys(selected).filter(key => selected[key])
      setSelectedDomain(selectedDomains.length === 1 ? selectedDomains[0] : null)
    })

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

  if (!citationData) {
    return (
      <div style={{ 
        display: 'flex', 
        justifyContent: 'center', 
        alignItems: 'center', 
        height: '100%',
        color: '#87CEEB'
      }}>
        加载数据中...
      </div>
    )
  }

  return (
    <div style={{ width: '100%', height: '100%', position: 'relative' }}>
      <div 
        ref={chartRef} 
        style={{ 
          width: '100%', 
          height: isActive ? 'calc(100vh - 250px)' : '100%',
          minHeight: isActive ? '600px' : '250px',
          maxHeight: isActive ? '800px' : '280px'
        }} 
      />
    </div>
  )
}

export default CitationGrowth3D

