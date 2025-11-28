import React, { useEffect, useRef, useState } from 'react'
import * as echarts from 'echarts'
import { getAuthorOrgFlowsEnhanced } from '../../services/dataService'
import './Chart.css'

const AuthorOrgFlowSankey = ({ isActive }) => {
  const chartRef = useRef(null)
  const chartInstance = useRef(null)
  const [selectedYear, setSelectedYear] = useState(2020)

  useEffect(() => {
    if (!chartRef.current) return

    const loadData = async () => {
      try {
        const flowData = await getAuthorOrgFlowsEnhanced()
        
        if (!flowData || !flowData.flows || flowData.flows.length === 0) {
          console.warn('作者机构流动数据为空')
          return
        }
        
        renderChart(flowData, selectedYear)
      } catch (error) {
        console.error('加载作者机构流动数据失败:', error)
      }
    }
    
    loadData()
    
    return () => {
      if (chartInstance.current) {
        chartInstance.current.dispose()
        chartInstance.current = null
      }
    }
  }, [isActive, selectedYear])

  const renderChart = (flowData, year) => {
    if (!chartRef.current) return
    
    if (chartInstance.current) {
      chartInstance.current.dispose()
    }
    
    chartInstance.current = echarts.init(chartRef.current)
    
    // 过滤年份
    const yearFlows = flowData.flows.filter(f => f.year === year)
    
    // 构建节点和边
    const nodes = []
    const links = []
    const nodeMap = new Map()
    
    yearFlows.forEach(flow => {
      const sourceId = flow.source_org_id || flow.source_org_name
      const targetId = flow.target_org_id || flow.target_org_name
      const sourceName = flow.source_org_name || sourceId
      const targetName = flow.target_org_name || targetId
      
      if (!nodeMap.has(sourceId)) {
        nodes.push({
          id: sourceId,
          name: sourceName,
          value: flow.flow_count || 0,
          domain: flow.source_domain || 'Other',
          x: flow.source_longitude || 0,
          y: flow.source_latitude || 0
        })
        nodeMap.set(sourceId, true)
      }
      
      if (!nodeMap.has(targetId)) {
        nodes.push({
          id: targetId,
          name: targetName,
          value: flow.flow_count || 0,
          domain: flow.target_domain || 'Other',
          x: flow.target_longitude || 0,
          y: flow.target_latitude || 0
        })
        nodeMap.set(targetId, true)
      }
      
      links.push({
        source: sourceId,
        target: targetId,
        value: flow.flow_count || 0
      })
    })
    
    // 领域颜色映射
    const domainColors = {
      'Computer Science': '#1E88E5',
      'Medicine': '#D32F2F',
      'Physics': '#7B1FA2',
      'Mathematics': '#1976D2',
      'Biology': '#388E3C',
      'Chemistry': '#F57C00',
      'Engineering': '#455A64',
      'Other': '#9E9E9E'
    }
    
    const option = {
      title: {
        text: '作者机构流动时空双维桑基图',
        subtext: `年份: ${year}`,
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
          if (params.dataType === 'node') {
            return `${params.data.name}<br/>流动人数: ${params.data.value}`
          } else {
            return `${params.data.source} → ${params.data.target}<br/>流动人数: ${params.data.value}`
          }
        }
      },
      series: [{
        type: 'sankey',
        data: nodes.map(n => ({
          ...n,
          itemStyle: {
            color: domainColors[n.domain] || domainColors['Other']
          }
        })),
        links: links,
        emphasis: {
          focus: 'adjacency'
        },
        lineStyle: {
          color: 'gradient',
          curveness: 0.5
        }
      }]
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
        <span style={{ marginRight: '10px', color: '#87CEEB' }}>年份:</span>
        <input
          type="range"
          min="2010"
          max="2024"
          value={selectedYear}
          onChange={(e) => setSelectedYear(parseInt(e.target.value))}
        />
        <span style={{ marginLeft: '10px', color: '#87CEEB' }}>{selectedYear}</span>
      </div>
      <div ref={chartRef} style={{ width: '100%', height: isActive ? '600px' : '280px' }}></div>
    </div>
  )
}

export default AuthorOrgFlowSankey

