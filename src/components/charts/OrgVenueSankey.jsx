import React, { useEffect, useRef, useState } from 'react'
import * as echarts from 'echarts'
import { getStage11SankeyData } from '../../services/dataService'
import './Chart.css'

const DOMAIN_COLORS = {
  'Computer Science': '#42A5F5',
  'Mathematics': '#7E57C2',
  'Physics': '#FF7043',
  'Chemistry': '#26C6DA',
  'Biology': '#66BB6A',
  'Medicine': '#EF5350',
  'Economics': '#FFCA28',
  'Public Health': '#26A69A',
  'Other': '#B0BEC5'
}

const VENUE_COLORS = {
  Journal: '#2196F3',
  Conference: '#FFA726',
  Other: '#AB47BC'
}

const OrgVenueSankey = ({ isActive }) => {
  const chartRef = useRef(null)
  const chartInstance = useRef(null)
  const [loading, setLoading] = useState(true)
  const [flowThreshold, setFlowThreshold] = useState(3)
  const [maxLinks, setMaxLinks] = useState(250)
  const [sortMode, setSortMode] = useState('volume')

  useEffect(() => {
    if (!chartRef.current) return
    let mounted = true

    const loadData = async () => {
      setLoading(true)
      const data = await getStage11SankeyData()
      if (!mounted || !data) return
      renderChart(data)
      setLoading(false)
    }

    loadData()

    return () => {
      mounted = false
      if (chartInstance.current) {
        if (chartInstance.current.__resizeHandler) {
          window.removeEventListener('resize', chartInstance.current.__resizeHandler)
        }
        chartInstance.current.dispose()
        chartInstance.current = null
      }
    }
  }, [isActive, flowThreshold, maxLinks, sortMode])

  const renderChart = (data) => {
    if (!chartRef.current) return

    const container = chartRef.current
    if (!container) return
    if (container.clientWidth === 0 || container.clientHeight === 0) {
      requestAnimationFrame(() => renderChart(data))
      return
    }

    if (chartInstance.current) {
      chartInstance.current.dispose()
    }
    chartInstance.current = echarts.init(container)

    const { nodes, links } = normalizeData(data, flowThreshold, maxLinks, sortMode)

    chartInstance.current.__linkMeta = links

    const option = {
      title: {
        text: '机构 → 期刊',
        left: 'center',
        top: 10,
        textStyle: {
          color: '#87CEEB',
          fontSize: isActive ? 18 : 14
        }
      },
      tooltip: {
        trigger: 'item',
        formatter: (params) => {
          if (params.dataType === 'edge') {
            return `${params.data.sourceName} → ${params.data.targetName}<br/>论文数: ${params.data.flow_volume}<br/>平均引用: ${params.data.flow_quality?.toFixed(1) || 0}`
          }
          const node = params.data
          if (node.type === 'org') {
            return `${node.name}<br/>论文数: ${node.paper_count}<br/>总引用: ${node.total_citations}`
          }
          return `${node.name}<br/>论文数: ${node.paper_count}<br/>总引用: ${node.total_citations}<br/>类型: ${node.venue_type}`
        }
      },
      series: [
        {
          type: 'sankey',
          emphasis: { focus: 'adjacency' },
          nodeAlign: 'justify',
          data: nodes,
      links,
      lineStyle: {
        color: 'source',
        opacity: 0.5,
        curveness: 0.35
      },
          label: {
            color: '#ECEFF1',
            fontSize: isActive ? 12 : 10
          }
        }
      ]
    }

    chartInstance.current.setOption(option)

    const handleResize = () => {
      if (chartInstance.current) {
        chartInstance.current.resize()
      }
    }
    window.addEventListener('resize', handleResize)
    chartInstance.current.__resizeHandler = handleResize
  }

  const normalizeData = (data, minVolume, maxLinksCount, sortMode) => {
    const sourceNodes = data.nodes || []
    const rawLinks = data.links || []

    const allNodes = sourceNodes.map((node) => ({
      name: node.name || node.id,
      type: node.type,
      paper_count: node.paper_count,
      total_citations: node.total_citations,
      venue_type: node.venue_type,
      domain: node.domain || 'Other'
    }))

    let processedLinks = rawLinks.reduce((acc, link) => {
      const sourceNode = sourceNodes[link.source]
      const targetNode = sourceNodes[link.target]
      if (!sourceNode || !targetNode) return acc
      
      // 简单的颜色映射：基于源节点领域
      const domainColor = DOMAIN_COLORS[sourceNode.domain || 'Other'] || DOMAIN_COLORS.Other

      acc.push({
        source: sourceNode.name || sourceNode.id,
        target: targetNode.name || targetNode.id,
        value: Math.max(1, Math.sqrt(link.flow_volume || 1)),
        flow_volume: link.flow_volume,
        flow_quality: link.flow_quality,
        sourceName: sourceNode.name || sourceNode.id,
        targetName: targetNode.name || targetNode.id,
        sourceDomain: sourceNode.domain || 'Other',
        targetVenueType: targetNode.venue_type || 'Journal',
        lineStyle: {
          color: domainColor,
          width: Math.max(1.2, Math.log(link.flow_volume || 2)),
          opacity: 0.6
        }
      })
      return acc
    }, [])

    processedLinks = processedLinks
      .filter((link) => (link.flow_volume || 0) >= minVolume)
      .sort((a, b) => {
        if (sortMode === 'quality') {
          return (b.flow_quality || 0) - (a.flow_quality || 0)
        }
        return (b.flow_volume || 0) - (a.flow_volume || 0)
      })
      .slice(0, maxLinksCount)

    const activeNodes = new Set()
    processedLinks.forEach((link) => {
      activeNodes.add(link.source)
      activeNodes.add(link.target)
    })

    const filteredNodes = allNodes.filter((node) => activeNodes.has(node.name))

    return { nodes: filteredNodes, links: processedLinks }
  }

  return (
    <div className="chart-container">
      {loading && <div className="chart-loading">加载桑基图数据...</div>}
      <div className="chart-controls sankey-controls">
        <div className="control-group">
          <span>最小论文量：{flowThreshold}</span>
          <input
            type="range"
            min="1"
            max="20"
            value={flowThreshold}
            onChange={(e) => setFlowThreshold(Number(e.target.value))}
          />
        </div>
        <div className="control-group">
          <span>展示流向数：</span>
          <select value={maxLinks} onChange={(e) => setMaxLinks(Number(e.target.value))}>
            {[150, 250, 400, 600, 800].map((count) => (
              <option key={count} value={count}>{count}</option>
            ))}
          </select>
        </div>
        <div className="chart-pill-switch">
          <button
            className={sortMode === 'volume' ? 'active' : ''}
            onClick={() => setSortMode('volume')}
          >
            按论文量
          </button>
          <button
            className={sortMode === 'quality' ? 'active' : ''}
            onClick={() => setSortMode('quality')}
          >
            按平均引用
          </button>
        </div>
      </div>
      <div
        ref={chartRef}
        style={{ width: '100%', height: isActive ? '600px' : '320px' }}
      />
    </div>
  )
}

export default OrgVenueSankey
