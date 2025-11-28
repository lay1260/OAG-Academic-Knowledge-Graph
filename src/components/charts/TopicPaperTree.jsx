import React, { useEffect, useRef, useState } from 'react'
import * as echarts from 'echarts'
import { getStage9PaperNodes, getStage9PaperTopicAffinity, getStage5CSSubtopics } from '../../services/dataService'

const TopicPaperTree = ({ isActive }) => {
  const chartRef = useRef(null)
  const chartInstance = useRef(null)
  const [networkData, setNetworkData] = useState(null)
  const [subtopics, setSubtopics] = useState(null)
  const [selectedTopic, setSelectedTopic] = useState(null)

  useEffect(() => {
    loadData()
  }, [])

  useEffect(() => {
    if (networkData && subtopics && chartRef.current) {
      initChart()
    }
    return () => {
      if (chartInstance.current) {
        chartInstance.current.dispose()
        chartInstance.current = null
      }
    }
  }, [networkData, subtopics, selectedTopic, isActive])

  const loadData = async () => {
    try {
      const [papers, topicAffinity, csSubtopics] = await Promise.all([
        getStage9PaperNodes(),
        getStage9PaperTopicAffinity(),
        getStage5CSSubtopics()
      ])
      setNetworkData({ paperNodes: papers, paperTopicAffinity: topicAffinity })
      setSubtopics(csSubtopics)
    } catch (error) {
      console.error('加载主题数据失败:', error)
    }
  }

  const initChart = () => {
    if (!chartRef.current || !networkData || !subtopics) return

    if (chartInstance.current) {
      chartInstance.current.dispose()
    }

    chartInstance.current = echarts.init(chartRef.current)

    const paperNodes = networkData.paperNodes || networkData.paper_nodes || []
    const paperTopicAffinity = networkData.paperTopicAffinity || {}
    // Stage5数据格式：cs_subtopics.yearly 或直接 yearly
    const yearly = subtopics?.yearly || subtopics?.cs_subtopics?.yearly || {}

    // 获取所有CS子主题（从Stage5或从主题关联数据中提取）
    const topicSet = new Set()
    Object.values(paperTopicAffinity).forEach(affinities => {
      Object.keys(affinities).forEach(topic => topicSet.add(topic))
    })
    const topicList = Array.from(topicSet).sort()
    
    if (topicList.length === 0) {
      chartInstance.current.setOption({
        backgroundColor: 'transparent',
        title: {
          text: '暂无主题数据',
          left: 'center',
          top: 'middle',
          textStyle: { color: '#87CEEB' }
        }
      })
      return
    }

    // 构建环形层级树：内环（核心主题）→ 中环（子主题）→ 外环（论文）
    const nodes = []
    const links = []

    // 核心主题节点（内环）
    const coreTopic = {
      id: 'core',
      name: 'Transformer Architecture',
      value: 100,
      category: 'core',
      symbolSize: 40,
      itemStyle: { color: '#FFD700' },
      x: 0,
      y: 0
    }
    nodes.push(coreTopic)

    // 子主题节点（中环）- 只显示Top子主题
    const topTopics = topicList
      .map(topic => {
        const totalPapers = Object.values(yearly).reduce((sum, yearData) => {
          return sum + (yearData.counts?.[topic] || 0)
        }, 0)
        return { topic, totalPapers }
      })
      .sort((a, b) => b.totalPapers - a.totalPapers)
      .slice(0, isActive ? 8 : 5)
      .map(item => item.topic)

    const topicColors = [
      '#1E88E5', '#43A047', '#F18F01', '#C73E1D',
      '#6A994E', '#BC4749', '#06A77D', '#7209B7'
    ]

    topTopics.forEach((topic, index) => {
      const angle = (index / topTopics.length) * Math.PI * 2
      const radius = 80
      const topicNode = {
        id: `topic-${topic}`,
        name: topic.length > 15 ? topic.substring(0, 15) + '...' : topic,
        value: 50,
        category: 'topic',
        symbolSize: 25,
        itemStyle: { color: topicColors[index % topicColors.length] },
        x: Math.cos(angle) * radius,
        y: Math.sin(angle) * radius
      }
      nodes.push(topicNode)

      // 连接到核心主题
      links.push({
        source: 'core',
        target: `topic-${topic}`,
        value: 1,
        lineStyle: {
          width: 2,
          color: topicColors[index % topicColors.length],
          curveness: 0
        }
      })
    })

    // 论文节点（外环）- 只显示与选中主题相关的论文
    const selectedTopicName = selectedTopic || topTopics[0]
    console.log('选中的主题:', selectedTopicName, '主题关联数据:', paperTopicAffinity)
    
    const relatedPapers = paperNodes
      .filter(paper => {
        const affinities = paperTopicAffinity[paper.paper_id] || {}
        // 尝试精确匹配和模糊匹配
        const affinity = affinities[selectedTopicName] || 
          Object.keys(affinities).find(k => k.includes(selectedTopicName) || selectedTopicName.includes(k)) 
            ? affinities[Object.keys(affinities).find(k => k.includes(selectedTopicName) || selectedTopicName.includes(k))]
            : 0
        return affinity && affinity > 0.1
      })
      .sort((a, b) => {
        const affA = (paperTopicAffinity[a.paper_id] || {})[selectedTopicName] || 
          Object.values(paperTopicAffinity[a.paper_id] || {}).find(v => v > 0.1) || 0
        const affB = (paperTopicAffinity[b.paper_id] || {})[selectedTopicName] || 
          Object.values(paperTopicAffinity[b.paper_id] || {}).find(v => v > 0.1) || 0
        return affB - affA
      })
      .slice(0, isActive ? 30 : 15)
    
    console.log('相关论文数量:', relatedPapers.length, '论文列表:', relatedPapers.map(p => p.title).slice(0, 5))

    relatedPapers.forEach((paper, index) => {
      const angle = (index / relatedPapers.length) * Math.PI * 2
      const radius = 150
      const affinity = paperTopicAffinity[paper.paper_id]?.[selectedTopicName] || 0
      const paperNode = {
        id: paper.paper_id,
        name: (paper.title || `Paper ${paper.paper_id}`).substring(0, 20) + '...',
        value: affinity * 100,
        category: 'paper',
        symbolSize: 10 + affinity * 15,
        itemStyle: {
          color: topicColors[topTopics.indexOf(selectedTopicName) % topicColors.length],
          opacity: 0.8
        },
        x: Math.cos(angle) * radius,
        y: Math.sin(angle) * radius
      }
      nodes.push(paperNode)

      // 连接到对应主题
      links.push({
        source: `topic-${selectedTopicName}`,
        target: paper.paper_id,
        value: affinity,
        lineStyle: {
          width: Math.max(1, affinity * 5),
          color: topicColors[topTopics.indexOf(selectedTopicName) % topicColors.length],
          opacity: 0.6,
          curveness: 0.3
        }
      })
    })

    const option = {
      backgroundColor: 'transparent',
      tooltip: {
        trigger: 'item',
        formatter: (params) => {
          if (params.dataType === 'node') {
            const node = params.data
            if (node.category === 'paper') {
              const paper = paperNodes.find(p => p.paper_id === node.id)
              const affinity = paperTopicAffinity[paper?.paper_id]?.[selectedTopicName] || 0
              return `
                <div style="padding: 10px;">
                  <div style="font-weight: bold;">${node.name}</div>
                  <div>关联强度: ${(affinity * 100).toFixed(1)}%</div>
                  ${paper?.year ? `<div>年份: ${paper.year}</div>` : ''}
                </div>
              `
            } else if (node.category === 'topic') {
              return `
                <div style="padding: 10px;">
                  <div style="font-weight: bold;">${node.name}</div>
                  <div>点击查看相关论文</div>
                </div>
              `
            }
          }
          return ''
        }
      },
      series: [{
        type: 'graph',
        layout: 'none',
        data: nodes,
        links: links,
        categories: [
          { name: 'core' },
          { name: 'topic' },
          { name: 'paper' }
        ],
        roam: isActive,
        focusNodeAdjacency: true,
        label: {
          show: isActive,
          position: 'right',
          formatter: '{b}',
          fontSize: 9
        },
        labelLayout: {
          hideOverlap: true
        },
        lineStyle: {
          curveness: 0.3,
          width: 1
        },
        emphasis: {
          focus: 'adjacency',
          lineStyle: {
            width: 3
          }
        }
      }]
    }

    chartInstance.current.setOption(option, true)

    // 节点点击事件
    chartInstance.current.off('click') // 移除旧的事件监听
    chartInstance.current.on('click', (params) => {
      if (params.dataType === 'node' && params.data.category === 'topic') {
        // 从节点ID中提取完整主题名称（去掉'topic-'前缀）
        const topicId = params.data.id
        const topicName = topicId.replace('topic-', '')
        console.log('点击主题:', topicName, '完整主题列表:', topTopics)
        // 在topTopics中查找完整匹配的主题名称
        const fullTopicName = topTopics.find(t => t === topicName || t.startsWith(topicName))
        if (fullTopicName) {
          setSelectedTopic(fullTopicName)
        } else {
          setSelectedTopic(topicName)
        }
      }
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

  if (!networkData || !subtopics) {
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
      {selectedTopic && (
        <div style={{
          position: 'absolute',
          top: 10,
          left: 10,
          zIndex: 100,
          background: 'rgba(6, 18, 35, 0.8)',
          padding: '10px',
          borderRadius: '8px',
          color: '#87CEEB',
          fontSize: '12px'
        }}>
          当前主题: {selectedTopic}
        </div>
      )}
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

export default TopicPaperTree

