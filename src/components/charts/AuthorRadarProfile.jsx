import React, { useEffect, useRef, useState } from 'react'
import * as echarts from 'echarts'
import { getAuthorRadarProfile } from '../../services/dataService'
import './Chart.css'

const AuthorRadarProfile = ({ isActive }) => {
  const chartRef = useRef(null)
  const chartInstance = useRef(null)
  const [selectedDomain, setSelectedDomain] = useState('all')

  useEffect(() => {
    if (!chartRef.current) return

    const loadData = async () => {
      try {
        const radarData = await getAuthorRadarProfile()
        
        if (!radarData || !radarData.authors || radarData.authors.length === 0) {
          console.warn('作者雷达画像数据为空')
          return
        }
        
        renderChart(radarData, selectedDomain)
      } catch (error) {
        console.error('加载作者雷达画像数据失败:', error)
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
    const authors = domain === 'all'
      ? radarData.authors
      : radarData.authors.filter(a => a.domain === domain)
    
    // 按领域分组，每个领域取Top4
    const domainGroups = {}
    authors.forEach(author => {
      const dom = author.domain || 'Other'
      if (!domainGroups[dom]) {
        domainGroups[dom] = []
      }
      domainGroups[dom].push(author)
    })
    
    // 构建雷达图数据
    const radarSeries = []
    Object.keys(domainGroups).forEach(domain => {
      const domainAuthors = domainGroups[domain].slice(0, 4) // 每个领域Top4
      domainAuthors.forEach(author => {
        radarSeries.push({
          name: author.name || author.author_id,
          value: [
            author.productivity_norm || 0,
            author.influence_norm || 0,
            author.collaboration_norm || 0,
            author.interdisciplinarity_norm || 0,
            author.growth_potential_norm || 0
          ],
          domain: author.domain,
          tags: author.tags || []
        })
      })
    })
    
    const option = {
      title: {
        text: '作者多维度画像动态聚类雷达看板',
        subtext: `共 ${radarSeries.length} 位核心作者`,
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
        data: radarSeries.map(s => s.name),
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
          { name: '产量', max: 10 },
          { name: '影响力', max: 10 },
          { name: '合作度', max: 10 },
          { name: '跨学科度', max: 10 },
          { name: '增长潜力', max: 10 }
        ],
        radius: isActive ? '60%' : '50%',
        center: isActive ? ['40%', '55%'] : ['40%', '50%'],
        axisName: {
          fontSize: isActive ? 12 : 10
        }
      },
      series: radarSeries.map((series, index) => ({
        name: series.name,
        type: 'radar',
        data: [{
          value: series.value,
          name: series.name,
          areaStyle: {
            color: `rgba(46, 125, 50, ${0.3 + series.value[1] / 10 * 0.3})`, // 绿色渐变
            opacity: 0.6
          },
          lineStyle: {
            color: `rgba(46, 125, 50, ${0.5 + series.value[1] / 10 * 0.5})`,
            width: 2
          },
          itemStyle: {
            color: '#2E7D32'
          }
        }]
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

export default AuthorRadarProfile

