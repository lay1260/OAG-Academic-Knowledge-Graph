import React, { useEffect, useRef, useState } from 'react'
import * as echarts from 'echarts'
import { getStage5CSSubtopics } from '../../services/dataService'

// CS子主题颜色（基于CS主色#1E88E5衍生）
const csSubtopicColors = {
  'Machine Learning': '#1565C0',
  'Natural Language Processing': '#1976D2',
  'Computer Vision': '#1E88E5',
  'Data Mining': '#2196F3',
  'Information Retrieval': '#42A5F5',
  'Databases': '#64B5F6',
  'Computer Networks': '#90CAF9',
  'Security & Privacy': '#BBDEFB',
  'Software Engineering': '#C5E1F5',
  'Theoretical CS': '#D1E7F0',
  'Robotics': '#E1F5FE',
  'Human-Computer Interaction': '#E3F2FD',
  'Computer Graphics': '#E8F4F8',
  'Other': '#E3F2FD'
}

const CSSubtopicRing = ({ isActive }) => {
  const chartRef = useRef(null)
  const chartInstance = useRef(null)
  const [selectedYear, setSelectedYear] = useState(2024)

  useEffect(() => {
    if (!chartRef.current) return

    if (!chartInstance.current) {
      chartInstance.current = echarts.init(chartRef.current)
    }

    const loadData = async () => {
      const csSubtopicsData = await getStage5CSSubtopics()
      
      if (!csSubtopicsData) {
        console.warn('数据加载失败')
        return
      }

      const yearData = csSubtopicsData.yearly?.[selectedYear]
      if (!yearData) return

      const subtopicList = (csSubtopicsData.list || []).filter(s => s !== 'Other')
      const total = yearData.total || 0

      // 准备数据，过滤占比<5%的合并为Other
      const data = []
      let otherCount = 0

      subtopicList.forEach(subtopic => {
        const count = yearData.counts?.[subtopic] || 0
        const ratio = total > 0 ? count / total : 0
        
        if (ratio >= 0.05) {
          data.push({
            name: subtopic,
            value: count,
            ratio: ratio * 100,
            itemStyle: {
              color: csSubtopicColors[subtopic] || '#E3F2FD'
            }
          })
        } else {
          otherCount += count
        }
      })

      if (otherCount > 0) {
        data.push({
          name: 'Other',
          value: otherCount,
          ratio: (otherCount / total) * 100,
          itemStyle: {
            color: '#E3F2FD'
          }
        })
      }

      const option = {
        backgroundColor: 'transparent',
        title: {
          text: `CS子主题分布 (${selectedYear}年)`,
          left: 'center',
          top: isActive ? 15 : 10,
          textStyle: {
            fontSize: isActive ? 16 : 12,
            color: '#333'
          }
        },
        grid: {
          left: isActive ? '5%' : '3%',
          right: isActive ? '15%' : '3%',
          top: isActive ? '20%' : '25%',
          bottom: isActive ? '20%' : '30%',
          containLabel: false
        },
        tooltip: {
          trigger: 'item',
          formatter: (params) => {
            return `${params.name}<br/>论文数: ${params.value?.toLocaleString() || 0}篇<br/>占比: ${params.data.ratio?.toFixed(1) || 0}%`
          }
        },
        legend: {
          show: isActive,
          orient: 'vertical',
          right: 10,
          top: 'middle',
          textStyle: {
            fontSize: 11
          }
        },
        series: [{
          type: 'pie',
          radius: isActive ? ['20%', '85%'] : ['25%', '70%'],
          center: ['50%', '50%'],
          roseType: 'radius',
          avoidLabelOverlap: false,
          itemStyle: {
            borderRadius: 4,
            shadowBlur: 4,
            shadowOffsetX: 0,
            shadowOffsetY: 2,
            shadowColor: 'rgba(0,0,0,0.1)'
          },
          label: {
            show: isActive,
            formatter: (params) => {
              return `${params.name}\n${params.data.ratio?.toFixed(1) || 0}%`
            },
            fontSize: isActive ? 11 : 9
          },
          labelLine: {
            show: isActive,
            length: 10,
            length2: 5
          },
          emphasis: {
            itemStyle: {
              shadowBlur: 10,
              shadowOffsetX: 0,
              shadowOffsetY: 0
            },
            label: {
              fontSize: isActive ? 13 : 11
            }
          },
          data: data,
          animationDuration: 500,
          animationEasingUpdate: 'quinticInOut'
        }]
      }

      chartInstance.current.setOption(option, true)
    }

    loadData()

    const handleResize = () => {
      if (chartInstance.current) {
        chartInstance.current.resize()
      }
    }

    window.addEventListener('resize', handleResize)
    return () => {
      window.removeEventListener('resize', handleResize)
    }
  }, [isActive, selectedYear])

  return (
    <div style={{ width: '100%', height: '100%', position: 'relative' }}>
      <div style={{ 
        position: 'absolute', 
        bottom: 10, 
        left: '50%', 
        transform: 'translateX(-50%)',
        zIndex: 10,
        display: 'flex',
        gap: '10px',
        alignItems: 'center'
      }}>
        <input
          type="range"
          min="2000"
          max="2024"
          value={selectedYear}
          onChange={(e) => setSelectedYear(parseInt(e.target.value))}
          style={{ width: isActive ? '200px' : '150px' }}
        />
        <span style={{ fontSize: '12px', color: '#666' }}>{selectedYear}</span>
      </div>

      <div ref={chartRef} style={{ width: '100%', height: '100%' }} />
    </div>
  )
}

export default CSSubtopicRing

