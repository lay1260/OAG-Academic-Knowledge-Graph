import React, { useEffect, useMemo, useRef, useState } from 'react'
import * as echarts from 'echarts'
import { getStage11OrbitData } from '../../services/dataService'
import './Chart.css'

const RADIUS_MAP = {
  inner: 60,
  middle: 100,
  outer: 140
}

const TopicOrbit = ({ isActive }) => {
  const chartRef = useRef(null)
  const chartInstance = useRef(null)
  const [orbitData, setOrbitData] = useState(null)
  const [selectedTopic, setSelectedTopic] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!chartRef.current) return
    let mounted = true

    const loadData = async () => {
      setLoading(true)
      const data = await getStage11OrbitData()
      if (!mounted) return
      setOrbitData(data)
      setSelectedTopic(data?.topics?.[0]?.topic || '')
      setLoading(false)
    }

    loadData()

    return () => {
      mounted = false
      if (chartInstance.current) {
        chartInstance.current.dispose()
        chartInstance.current = null
      }
    }
  }, [isActive])

  const selectedTopicData = useMemo(() => {
    if (!orbitData || !selectedTopic) return null
    return orbitData.topics?.find((t) => t.topic === selectedTopic) || null
  }, [orbitData, selectedTopic])

  useEffect(() => {
    if (!selectedTopicData || !chartRef.current) return
    renderChart()
  }, [selectedTopicData, isActive])

  const renderChart = () => {
    if (chartInstance.current) {
      chartInstance.current.dispose()
    }
    chartInstance.current = echarts.init(chartRef.current)

    const { nodes, links } = buildOrbit(selectedTopicData)

    const option = {
      title: {
        text: `${selectedTopic} 主题轨道`,
        left: 'center',
        top: 10,
        textStyle: { color: '#87CEEB', fontSize: isActive ? 18 : 14 }
      },
      tooltip: {
        formatter: (params) => {
          const data = params.data
          if (data.type === 'topic') {
            return `${data.name}<br/>论文数: ${data.paper_count}<br/>引用量: ${data.total_citations}`
          }
          if (data.type === 'author') {
            return `${data.name}<br/>h-index: ${data.hIndex}<br/>论文: ${data.paperCount} 篇<br/>引用: ${data.citations}`
          }
          if (data.type === 'keyword') {
            return `关键词: ${data.name}`
          }
          return data.name
        }
      },
      animation: true,
      series: [
        {
          type: 'graph',
          layout: 'none',
          data: nodes,
          links,
          roam: true,
          label: {
            show: true,
            color: '#ECEFF1',
            fontSize: isActive ? 12 : 10
          },
          lineStyle: {
            color: '#B39DDB',
            width: 1,
            opacity: 0.7
          },
          symbolKeepAspect: true
        }
      ]
    }

    chartInstance.current.setOption(option)

    const handleResize = () => {
      if (chartInstance.current) chartInstance.current.resize()
    }
    window.addEventListener('resize', handleResize)
  }

  const buildOrbit = (topicData) => {
    const nodes = []
    const links = []

    const centerNode = {
      id: `topic-${topicData.topic}`,
      name: topicData.topic,
      x: 0,
      y: 0,
      symbolSize: Math.max(40, Math.min(80, Math.sqrt(topicData.total_citations || 1) / 4)),
      itemStyle: { color: '#9575CD' },
      type: 'topic',
      paper_count: topicData.total_papers,
      total_citations: topicData.total_citations
    }
    nodes.push(centerNode)

    const tiers = ['inner', 'middle', 'outer']
    tiers.forEach((tier) => {
      const tierAuthors = topicData.authors_by_tier?.[tier] || []
      tierAuthors.forEach((author, idx) => {
        const angle = (idx / tierAuthors.length) * Math.PI * 2
        const radius = RADIUS_MAP[tier]
        const node = {
          id: author.author_id,
          name: author.name || author.author_id,
          x: radius * Math.cos(angle),
          y: radius * Math.sin(angle),
          symbolSize: Math.max(12, Math.min(28, Math.sqrt(author.citations || 1))),
          itemStyle: { color: tier === 'inner' ? '#4DD0E1' : tier === 'middle' ? '#81C784' : '#FFB74D' },
          type: 'author',
          hIndex: author.h_index,
          paperCount: author.paper_count,
          citations: author.citations
        }
        nodes.push(node)
        links.push({
          source: centerNode.id,
          target: node.id,
          value: author.paper_count
        })

        // keywords
        ;(author.top_keywords || []).slice(0, 3).forEach((keyword, kIdx) => {
          const kwNode = {
            id: `${author.author_id}-kw-${kIdx}`,
            name: keyword,
            x: node.x + (15 + kIdx * 8) * Math.cos(angle + 0.4),
            y: node.y + (15 + kIdx * 8) * Math.sin(angle + 0.4),
            symbolSize: 8,
            itemStyle: { color: '#FFEE58' },
            type: 'keyword'
          }
          nodes.push(kwNode)
          links.push({
            source: node.id,
            target: kwNode.id,
            value: 1
          })
        })
      })
    })

    return { nodes, links }
  }

  const topics = orbitData?.topics || []

  return (
    <div className="chart-container">
      {loading && <div className="chart-loading">加载主题轨道数据...</div>}
      <div className="chart-controls">
        <span style={{ color: '#87CEEB' }}>主题选择:</span>
        <select
          value={selectedTopic}
          onChange={(e) => setSelectedTopic(e.target.value)}
          style={{
            padding: '6px 10px',
            borderRadius: '4px',
            background: 'rgba(255,255,255,0.05)',
            color: '#ECEFF1',
            border: '1px solid rgba(255,255,255,0.2)'
          }}
        >
          {topics.map((topic) => (
            <option key={topic.topic} value={topic.topic}>{topic.topic}</option>
          ))}
        </select>
      </div>
      <div
        ref={chartRef}
        style={{ width: '100%', height: isActive ? '620px' : '320px' }}
      />
    </div>
  )
}

export default TopicOrbit


