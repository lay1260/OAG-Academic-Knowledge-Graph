import React, { useEffect, useRef, useState } from 'react'
import * as echarts from 'echarts'
import { getBurstRadar } from '../../services/dataService'
import './Chart.css'

const BurstRadar = ({ isActive }) => {
  const chartRef = useRef(null)
  const chartInstance = useRef(null)
  const [selectedDomain, setSelectedDomain] = useState('all')

  useEffect(() => {
    if (!chartRef.current) return

    const loadData = async () => {
      try {
        const radarData = await getBurstRadar()
        
        if (!radarData || !radarData.topics || radarData.topics.length === 0) {
          console.warn('突现主题雷达数据为空')
          return
        }
        
        renderChart(radarData, selectedDomain)
      } catch (error) {
        console.error('加载突现主题雷达数据失败:', error)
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

  const renderChart = (radarData, domain) => {
    if (!chartRef.current) return
    
    if (chartInstance.current) {
      chartInstance.current.dispose()
    }
    
    chartInstance.current = echarts.init(chartRef.current)
    
    // 过滤数据
    const topics = domain === 'all'
      ? radarData.topics
      : radarData.topics.filter(t => t.domain === domain)
    
    // 按领域分组
    const domainGroups = {}
    topics.forEach(topic => {
      const dom = topic.domain || 'Other'
      if (!domainGroups[dom]) {
        domainGroups[dom] = []
      }
      domainGroups[dom].push(topic)
    })
    
    // 构建雷达图数据（每个主题一个雷达图）
    const radarCharts = []
    Object.keys(domainGroups).forEach(domain => {
      const domainTopics = domainGroups[domain].slice(0, 4) // 每个领域Top4
      domainTopics.forEach(topic => {
        // 新数据格式：完整的4维度values数组
        radarCharts.push({
          domain,
          topic: topic.keyword || topic.name,
          value: topic.values || [0, 0, 0, 0], // 确保有4个维度
          size: topic.size || 0,
          isTopBurst: topic.is_top_burst || false,
          isHighPenetration: topic.is_high_penetration || false,
          domainCount: topic.domain_count || 0 // 新增：领域数量
        })
      })
    })
    
    // 使用ECharts的radar类型，但需要多个雷达图组合
    // 这里简化为一个综合雷达图，显示所有主题的平均值
    const avgValues = [
      radarCharts.reduce((sum, c) => sum + c.value[0], 0) / radarCharts.length,
      radarCharts.reduce((sum, c) => sum + c.value[1], 0) / radarCharts.length,
      radarCharts.reduce((sum, c) => sum + c.value[2], 0) / radarCharts.length,
      radarCharts.reduce((sum, c) => sum + c.value[3], 0) / radarCharts.length
    ]
    
    const option = {
      title: {
        text: '突现主题多维度动态雷达图',
        subtext: `共 ${radarCharts.length} 个突现主题`,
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
        trigger: 'item'
      },
      legend: {
        data: radarCharts.map(c => c.topic),
        type: 'scroll',
        orient: 'vertical',
        right: 10,
        top: 60,
        textStyle: {
          fontSize: isActive ? 11 : 9
        }
      },
      radar: {
        indicator: [
          { name: '突现速率', max: 10 },
          { name: '绝对体量', max: 10 },
          { name: '引用热度', max: 10 },
          { name: '跨领域渗透力', max: 10 }
        ],
        radius: isActive ? '60%' : '50%',
        center: isActive ? ['40%', '55%'] : ['40%', '50%'],
        axisName: {
          fontSize: isActive ? 12 : 10
        }
      },
      series: radarCharts.map((chart, index) => ({
        name: chart.topic,
        type: 'radar',
        data: [{
          value: chart.value,
          name: chart.topic,
          areaStyle: {
            color: `rgba(46, 125, 50, ${0.3 + chart.value[0] / 10 * 0.3})`, // 绿色渐变
            opacity: 0.6
          },
          lineStyle: {
            color: `rgba(46, 125, 50, ${0.5 + chart.value[0] / 10 * 0.5})`,
            width: 2
          },
          itemStyle: {
            color: '#2E7D32'
          }
        }],
        symbolSize: chart.isTopBurst ? 10 : 6
      }))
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
        <span style={{ marginRight: '10px', color: '#87CEEB' }}>领域筛选:</span>
        <select
          value={selectedDomain}
          onChange={(e) => setSelectedDomain(e.target.value)}
          style={{
            padding: '5px 10px',
            backgroundColor: 'transparent',
            color: '#87CEEB',
            border: '1px solid #87CEEB',
            borderRadius: '4px',
            cursor: 'pointer'
          }}
        >
          <option value="all">全部</option>
          <option value="Computer Science">Computer Science</option>
          <option value="Medicine">Medicine</option>
          <option value="Physics">Physics</option>
          <option value="Mathematics">Mathematics</option>
        </select>
      </div>
      <div ref={chartRef} style={{ width: '100%', height: isActive ? '600px' : '280px' }}></div>
    </div>
  )
}

export default BurstRadar

