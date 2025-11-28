import React, { useEffect, useRef, useState } from 'react'
import * as echarts from 'echarts'
import { getTeamSizeEvolution } from '../../services/dataService'
import './Chart.css'

const TeamSizeEvolution = ({ isActive }) => {
  const chartRef = useRef(null)
  const chartInstance = useRef(null)
  const [selectedYearRange, setSelectedYearRange] = useState([2010, 2024])

  useEffect(() => {
    if (!chartRef.current) return

    const loadData = async () => {
      try {
        const evolutionData = await getTeamSizeEvolution()
        
        if (!evolutionData || !evolutionData.data || evolutionData.data.length === 0) {
          console.warn('团队规模演化数据为空')
          return
        }
        
        renderChart(evolutionData, selectedYearRange)
      } catch (error) {
        console.error('加载团队规模演化数据失败:', error)
      }
    }
    
    loadData()
    
    return () => {
      if (chartInstance.current) {
        chartInstance.current.dispose()
        chartInstance.current = null
      }
    }
  }, [isActive, selectedYearRange])

  const renderChart = (evolutionData, yearRange) => {
    if (!chartRef.current) return
    
    if (chartInstance.current) {
      chartInstance.current.dispose()
    }
    
    chartInstance.current = echarts.init(chartRef.current)
    
    // 过滤年份范围
    const filteredData = evolutionData.data.filter(d => 
      d.year >= yearRange[0] && d.year <= yearRange[1]
    )
    
    // 构建3D柱状图数据（用2D堆叠柱状图模拟）
    const sizeRanges = ['1人', '2-5人', '6-10人', '11-20人', '20人以上']
    const years = [...new Set(filteredData.map(d => d.year))].sort()
    
    const series = sizeRanges.map((range, rangeIdx) => {
      const data = years.map(year => {
        const item = filteredData.find(d => d.year === year && d.size_range === range)
        return item ? Math.sqrt(item.paper_count || 0) * 2 : 0 // Z轴高度映射
      })
      
      return {
        name: range,
        type: 'bar',
        stack: 'team',
        data: data,
        itemStyle: {
          color: `rgba(255, 152, 0, ${0.3 + rangeIdx * 0.15})`, // 橙色渐变
          opacity: 0.8
        }
      }
    })
    
    const option = {
      title: {
        text: '团队规模演化 3D 分层热力直方图',
        left: 'center',
        top: 10,
        textStyle: {
          fontSize: isActive ? 18 : 14,
          color: '#87CEEB'
        }
      },
      tooltip: {
        trigger: 'axis',
        axisPointer: {
          type: 'shadow'
        }
      },
      legend: {
        data: sizeRanges,
        top: 40,
        textStyle: {
          fontSize: isActive ? 11 : 9,
          color: '#87CEEB'
        }
      },
      grid: {
        left: isActive ? '10%' : '8%',
        right: isActive ? '10%' : '8%',
        top: isActive ? '20%' : '25%',
        bottom: isActive ? '15%' : '20%',
        containLabel: true
      },
      xAxis: {
        type: 'category',
        data: years,
        axisLabel: {
          rotate: 45,
          interval: 1,
          fontSize: isActive ? 11 : 9
        },
        name: '年份',
        nameLocation: 'middle',
        nameGap: 30
      },
      yAxis: {
        type: 'value',
        name: '论文数（平方根映射）',
        nameLocation: 'middle',
        nameGap: 50
      },
      series: series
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
      <div className="chart-controls" style={{ marginBottom: '10px' }}>
        <span style={{ marginRight: '10px', color: '#87CEEB' }}>年份范围:</span>
        <input
          type="range"
          min="2010"
          max="2024"
          value={selectedYearRange[0]}
          onChange={(e) => setSelectedYearRange([parseInt(e.target.value), selectedYearRange[1]])}
          style={{ marginRight: '10px' }}
        />
        <span style={{ color: '#87CEEB', marginRight: '10px' }}>{selectedYearRange[0]}</span>
        <input
          type="range"
          min="2010"
          max="2024"
          value={selectedYearRange[1]}
          onChange={(e) => setSelectedYearRange([selectedYearRange[0], parseInt(e.target.value)])}
        />
        <span style={{ color: '#87CEEB' }}>{selectedYearRange[1]}</span>
      </div>
      <div ref={chartRef} style={{ width: '100%', height: isActive ? '600px' : '280px' }}></div>
    </div>
  )
}

export default TeamSizeEvolution

